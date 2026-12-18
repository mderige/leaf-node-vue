import { and, asc, count, desc, eq, inArray, sql, type AnyColumn, type SQL } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import type { z } from 'zod'
import type {
  CollectionSummary,
  Cultivar,
  ModelKey,
  Plant,
  PlantCreateValues,
  plantListQuerySchema,
  PlantSort,
  plantUpdateSchema,
  SpeciesSummary,
} from '@leaf-node/shared'
import type { Database } from './db/client.ts'
import {
  cultivars,
  plantPhotos,
  plants,
  species,
  type GrowthHabit,
  type PlantRow,
} from './db/schema.ts'
import { fuzzyMatch, withFuzzySearch } from './fuzzySearch.ts'
import { deletePhotoFilesOfPlants } from './photos.ts'
import type { PhotoStorage } from './photoStorage/photoStorage.ts'
import { speciesSummaryColumns } from './species.ts'

/** How many plants the collection shows at first, and how many more each "Load more" adds. */
export const PLANT_PAGE_SIZE = 24

/** A plant update once validated: trimmed, with cleared text as null. */
export type PlantChanges = z.output<typeof plantUpdateSchema>

/** A page of the list as asked for, checked, with the default sort filled in. */
export type PlantListOptions = z.output<typeof plantListQuerySchema>

/**
 * The name shown for a plant everywhere in the app: its nickname if it has one, otherwise the
 * species' common name, plus the cultivar in single quotes if set, such as
 * "Monstera 'Thai Constellation'". The list's name order (`sortName`) follows the same rule.
 */
export function plantDisplayName(plant: {
  nickname: string | null
  species: Pick<SpeciesSummary, 'commonName'>
  cultivar: Pick<Cultivar, 'name'> | null
}): string {
  if (plant.nickname) return plant.nickname
  const { commonName } = plant.species
  return plant.cultivar ? `${commonName} '${plant.cultivar.name}'` : commonName
}

const MODEL_FOR_HABIT: Record<GrowthHabit, ModelKey> = {
  upright: 'upright',
  trailing: 'trailing',
  climbing: 'climbing',
  rosette: 'rosette',
  clumping: 'clumping',
}

/**
 * The greenhouse model for a plant of this species: the one for its growth habit, or the default
 * sprout when it has none.
 *
 * Custom species names (Personal Collection Step 6) don't exist yet. When they do, a species
 * whose custom name is pending review must get 'default' here, even if a habit is set, so add
 * that check first: `if (species.status === 'pending') return 'default'`.
 */
export function modelKeyForSpecies(species: { growthHabit: GrowthHabit | null }): ModelKey {
  return species.growthHabit ? MODEL_FOR_HABIT[species.growthHabit] : 'default'
}

/**
 * A plant with its species, cultivar and cover photo, which every plant response needs, and the
 * species' growth habit, which picks its model. The cover is the photo in position 0.
 */
function selectPlants(db: Database) {
  return db
    .select({
      plant: plants,
      species: speciesSummaryColumns,
      growthHabit: species.growthHabit,
      cultivar: { id: cultivars.id, name: cultivars.name },
      cover: { id: plantPhotos.id, storageKey: plantPhotos.storageKey },
    })
    .from(plants)
    .innerJoin(species, eq(plants.speciesId, species.id))
    .leftJoin(cultivars, eq(plants.cultivarId, cultivars.id))
    .leftJoin(plantPhotos, and(eq(plantPhotos.plantId, plants.id), eq(plantPhotos.position, 0)))
}

type PlantWithNames = Awaited<ReturnType<ReturnType<typeof selectPlants>['execute']>>[number]

/** The plant as the API returns it to its owner. The owner's profile id stays on the server. */
function toPlantResponse(
  { plant, species, growthHabit, cultivar, cover }: PlantWithNames,
  storage: PhotoStorage,
): Plant {
  return {
    id: plant.id,
    displayName: plantDisplayName({ nickname: plant.nickname, species, cultivar }),
    species,
    cultivar,
    nickname: plant.nickname,
    growthStage: plant.growthStage,
    nodeCount: plant.nodeCount,
    variegation: plant.variegation,
    variegationNote: plant.variegationNote,
    acquiredOn: plant.acquiredOn,
    acquisitionSource: plant.acquisitionSource,
    pricePaidCents: plant.pricePaidCents,
    estimatedValueCents: plant.estimatedValueCents,
    notes: plant.notes,
    coverPhoto: cover && {
      id: cover.id,
      url: storage.viewLink({ ...cover, plantId: plant.id }),
    },
    modelKey: modelKeyForSpecies({ growthHabit }),
    createdAt: plant.createdAt.toISOString(),
    updatedAt: plant.updatedAt.toISOString(),
  }
}

/** The plant's row, whoever owns it. Callers decide who may see it (see `permissions.ts`). */
export async function findPlantRow(db: Database, plantId: string): Promise<PlantRow | undefined> {
  const [row] = await db.select().from(plants).where(eq(plants.id, plantId)).limit(1)
  return row
}

export async function findPlant(
  db: Database,
  storage: PhotoStorage,
  plantId: string,
): Promise<Plant | undefined> {
  const [row] = await selectPlants(db).where(eq(plants.id, plantId)).limit(1)
  return row && toPlantResponse(row, storage)
}

/** The columns a plant's sort values come from, in the tables or in aliases of them. */
type SortColumns = {
  plant: { id: AnyColumn; createdAt: AnyColumn; nickname: AnyColumn }
  species: { genus: AnyColumn; commonName: AnyColumn }
  cultivar: { name: AnyColumn }
}

/**
 * The name the app shows for a plant, lowercased for sorting. It must build the name exactly as
 * `plantDisplayName` does, in SQL: the nickname, or else the common name plus the cultivar in single
 * quotes. (In SQL, '' within quotes is one single quote, so ' ''' is a space and a quote.)
 */
function sortName({ plant, species, cultivar }: SortColumns): SQL {
  return sql`lower(coalesce(${plant.nickname}, ${species.commonName} || coalesce(' ''' || ${cultivar.name} || '''', '')))`
}

/**
 * The values a sort order compares, most important first. The plant's id comes last, so no two
 * plants tie and each has one place in the order.
 */
function sortValues(sort: PlantSort, columns: SortColumns): SQL[] {
  const id = sql`${columns.plant.id}`
  switch (sort) {
    case 'newest':
      return [sql`${columns.plant.createdAt}`, id]
    case 'name':
      return [sortName(columns), id]
    case 'genus':
      return [sql`lower(${columns.species.genus})`, sortName(columns), id]
  }
}

const afterPlant = alias(plants, 'after_plant')
const afterSpecies = alias(species, 'after_species')
const afterCultivar = alias(cultivars, 'after_cultivar')

/** A subquery for the sort values of one of the collector's plants. */
function sortValuesOf(db: Database, sort: PlantSort, profileId: string, plantId: string) {
  const values = sortValues(sort, {
    plant: afterPlant,
    species: afterSpecies,
    cultivar: afterCultivar,
  })
  return db
    .select(Object.fromEntries(values.map((value, index) => [`value${index}`, value])))
    .from(afterPlant)
    .innerJoin(afterSpecies, eq(afterSpecies.id, afterPlant.speciesId))
    .leftJoin(afterCultivar, eq(afterCultivar.id, afterPlant.cultivarId))
    .where(and(eq(afterPlant.id, plantId), eq(afterPlant.profileId, profileId)))
}

/**
 * A page of a collector's plants, searched, filtered and sorted as asked: up to PLANT_PAGE_SIZE
 * plants, and whether there are more.
 *
 * With `after`, the page continues from that plant by comparing sort values rather than counting,
 * so plants added or removed in the meantime don't make the list skip or repeat plants. Returns
 * null if the `after` plant isn't one of the collector's, for example because it was deleted.
 */
export async function listPlantsPage(
  db: Database,
  storage: PhotoStorage,
  profileId: string,
  { q = '', sort, genus, growthStage, after }: PlantListOptions,
): Promise<{ plants: Plant[]; hasMore: boolean } | null> {
  if (after !== undefined) {
    const [found] = await db
      .select({ id: plants.id })
      .from(plants)
      .where(and(eq(plants.id, after), eq(plants.profileId, profileId)))
      .limit(1)
    if (!found) return null
  }

  const values = sortValues(sort, { plant: plants, species, cultivar: cultivars })
  const newestFirst = sort === 'newest'
  const page = (tx: Database) =>
    selectPlants(tx)
      .where(
        and(
          eq(plants.profileId, profileId),
          genus === undefined ? undefined : eq(species.genus, genus),
          growthStage === undefined ? undefined : eq(plants.growthStage, growthStage),
          q === ''
            ? undefined
            : fuzzyMatch(q, [
                plants.nickname,
                species.commonName,
                species.botanicalName,
                cultivars.name,
              ]),
          after === undefined
            ? undefined
            : sql`(${sql.join(values, sql`, `)}) ${newestFirst ? sql`<` : sql`>`} ${sortValuesOf(tx, sort, profileId, after)}`,
        ),
      )
      .orderBy(...values.map((value) => (newestFirst ? desc(value) : asc(value))))
      // One more than a page, to know whether there are more.
      .limit(PLANT_PAGE_SIZE + 1)

  const rows = await (q === '' ? page(db) : withFuzzySearch(db, page))
  return {
    plants: rows.slice(0, PLANT_PAGE_SIZE).map((row) => toPlantResponse(row, storage)),
    hasMore: rows.length > PLANT_PAGE_SIZE,
  }
}

/** Statistics for a collector's whole collection: how many plants, and their genera, A–Z. */
export async function summarizeCollection(
  db: Database,
  profileId: string,
): Promise<CollectionSummary> {
  const [counted] = await db
    .select({ plantCount: count() })
    .from(plants)
    .where(eq(plants.profileId, profileId))
  const genera = await db
    .selectDistinct({ genus: species.genus })
    .from(plants)
    .innerJoin(species, eq(plants.speciesId, species.id))
    .where(eq(plants.profileId, profileId))
    .orderBy(asc(species.genus))
  return { plantCount: counted?.plantCount ?? 0, genera: genera.map(({ genus }) => genus) }
}

/**
 * Those of the plants with these ids that the collector owns, in no particular order. Ids of
 * other collectors' plants, or of plants that don't exist, are left out.
 */
export async function listOwnPlantsByIds(
  db: Database,
  storage: PhotoStorage,
  profileId: string,
  plantIds: readonly string[],
): Promise<Plant[]> {
  if (plantIds.length === 0) return []
  const rows = await selectPlants(db).where(
    and(eq(plants.profileId, profileId), inArray(plants.id, [...plantIds])),
  )
  return rows.map((row) => toPlantResponse(row, storage))
}

/**
 * Why the species and cultivar can't be used, by field, or null if they can: the species must be
 * on the list, and the cultivar, when set, must be one of that species' cultivars. The messages
 * match the shared schema's, as the form shows them.
 */
export async function findSpeciesProblems(
  db: Database,
  { speciesId, cultivarId }: { speciesId: string; cultivarId: string | null },
): Promise<Record<string, string[]> | null> {
  const [found] = await db
    .select({ id: species.id })
    .from(species)
    .where(eq(species.id, speciesId))
    .limit(1)
  if (!found) return { speciesId: ['Choose a species from the list.'] }
  if (cultivarId === null) return null

  const [cultivar] = await db
    .select({ id: cultivars.id })
    .from(cultivars)
    .where(and(eq(cultivars.id, cultivarId), eq(cultivars.speciesId, speciesId)))
    .limit(1)
  return cultivar ? null : { cultivarId: ['Choose a cultivar of the chosen species.'] }
}

/** Adds a plant to a collector's collection. The species and cultivar must have been checked. */
export async function createPlant(
  db: Database,
  storage: PhotoStorage,
  profileId: string,
  values: PlantCreateValues,
): Promise<Plant> {
  const [created] = await db
    .insert(plants)
    .values({ ...values, profileId })
    .returning({ id: plants.id })
  const plant = created && (await findPlant(db, storage, created.id))
  if (!plant) throw new Error('The new plant could not be read back')
  return plant
}

/**
 * Changes only the fields given and returns the plant as saved, or undefined if it no longer
 * exists. Ownership must have been checked.
 */
export async function updatePlant(
  db: Database,
  storage: PhotoStorage,
  plantId: string,
  changes: PlantChanges,
): Promise<Plant | undefined> {
  const updated = await db
    .update(plants)
    .set(changes)
    .where(eq(plants.id, plantId))
    .returning({ id: plants.id })
  return updated.length > 0 ? findPlant(db, storage, plantId) : undefined
}

/**
 * Deletes a plant with its photos and their files, and its care log, all in one operation, and
 * returns whether it existed. Ownership must have been checked. A later step adds the rest of the
 * deletion rules: greenhouse slot, sensor and listing.
 */
export async function deletePlant(
  db: Database,
  storage: PhotoStorage,
  plantId: string,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    await deletePhotoFilesOfPlants(tx, storage.within(tx), [plantId])
    const deleted = await tx
      .delete(plants)
      .where(eq(plants.id, plantId))
      .returning({ id: plants.id })
    return deleted.length > 0
  })
}
