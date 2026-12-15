import { and, desc, eq, inArray } from 'drizzle-orm'
import type { Plant, PlantChanges, PlantCreateValues } from '@leaf-node/shared'
import type { Database } from './db/client.ts'
import { cultivars, plantPhotos, plants, species, type PlantRow } from './db/schema.ts'
import { deletePhotoFilesOfPlants } from './photos.ts'
import type { PhotoStorage } from './photoStorage/photoStorage.ts'
import { speciesSummaryColumns } from './species.ts'

/**
 * A plant with its species, cultivar and cover photo, which every plant response needs. The
 * cover is the photo in position 0.
 */
function selectPlants(db: Database) {
  return db
    .select({
      plant: plants,
      species: speciesSummaryColumns,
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
  { plant, species, cultivar, cover }: PlantWithNames,
  storage: PhotoStorage,
): Plant {
  return {
    id: plant.id,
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

/** A collector's plants, newest first. */
export async function listPlants(
  db: Database,
  storage: PhotoStorage,
  profileId: string,
): Promise<Plant[]> {
  const rows = await selectPlants(db)
    .where(eq(plants.profileId, profileId))
    .orderBy(desc(plants.createdAt), desc(plants.id))
  return rows.map((row) => toPlantResponse(row, storage))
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
