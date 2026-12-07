import { and, desc, eq } from 'drizzle-orm'
import type { Plant, PlantChanges, PlantCreateValues } from '@leaf-node/shared'
import type { Database } from './db/client.ts'
import { cultivars, plants, species, type PlantRow } from './db/schema.ts'
import { speciesSummaryColumns } from './species.ts'

/** A plant with its species and cultivar, which every plant response needs. */
function selectPlants(db: Database) {
  return db
    .select({
      plant: plants,
      species: speciesSummaryColumns,
      cultivar: { id: cultivars.id, name: cultivars.name },
    })
    .from(plants)
    .innerJoin(species, eq(plants.speciesId, species.id))
    .leftJoin(cultivars, eq(plants.cultivarId, cultivars.id))
}

type PlantWithNames = Awaited<ReturnType<ReturnType<typeof selectPlants>['execute']>>[number]

/** The plant as the API returns it to its owner. The owner's profile id stays on the server. */
function toPlantResponse({ plant, species, cultivar }: PlantWithNames): Plant {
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
    createdAt: plant.createdAt.toISOString(),
    updatedAt: plant.updatedAt.toISOString(),
  }
}

/** The plant's row, whoever owns it. Callers decide who may see it (see `permissions.ts`). */
export async function findPlantRow(db: Database, plantId: string): Promise<PlantRow | undefined> {
  const [row] = await db.select().from(plants).where(eq(plants.id, plantId)).limit(1)
  return row
}

export async function findPlant(db: Database, plantId: string): Promise<Plant | undefined> {
  const [row] = await selectPlants(db).where(eq(plants.id, plantId)).limit(1)
  return row && toPlantResponse(row)
}

/** A collector's plants, newest first. */
export async function listPlants(db: Database, profileId: string): Promise<Plant[]> {
  const rows = await selectPlants(db)
    .where(eq(plants.profileId, profileId))
    .orderBy(desc(plants.createdAt), desc(plants.id))
  return rows.map(toPlantResponse)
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
  profileId: string,
  values: PlantCreateValues,
): Promise<Plant> {
  const [created] = await db
    .insert(plants)
    .values({ ...values, profileId })
    .returning({ id: plants.id })
  const plant = created && (await findPlant(db, created.id))
  if (!plant) throw new Error('The new plant could not be read back')
  return plant
}

/**
 * Changes only the fields given and returns the plant as saved, or undefined if it no longer
 * exists. Ownership must have been checked.
 */
export async function updatePlant(
  db: Database,
  plantId: string,
  changes: PlantChanges,
): Promise<Plant | undefined> {
  const updated = await db
    .update(plants)
    .set(changes)
    .where(eq(plants.id, plantId))
    .returning({ id: plants.id })
  return updated.length > 0 ? findPlant(db, plantId) : undefined
}

/**
 * Deletes a plant, and returns whether it existed. Ownership must have been checked. A later step
 * adds the full deletion rules: photos, care log, greenhouse slot, sensor and listing.
 */
export async function deletePlant(db: Database, plantId: string): Promise<boolean> {
  const deleted = await db.delete(plants).where(eq(plants.id, plantId)).returning({ id: plants.id })
  return deleted.length > 0
}
