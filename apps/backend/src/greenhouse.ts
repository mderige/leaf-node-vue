import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import {
  toGreenhousePlant,
  type Greenhouse,
  type GreenhouseLayoutSave,
  type GreenhouseSaveResponse,
} from '@leaf-node/shared'
import type { Database } from './db/client.ts'
import {
  greenhouseSlots,
  greenhouses,
  plants,
  type GreenhouseRow,
  type ProfileRow,
} from './db/schema.ts'
import { canManagePlant } from './permissions.ts'
import type { PhotoStorage } from './photoStorage/photoStorage.ts'
import { listPlantsByIds } from './plants.ts'

/**
 * Each collector's greenhouse and its layout. Callers must have checked who is signed in; these
 * functions only ever touch that collector's own greenhouse and plants.
 */

/**
 * The collector's greenhouse, created now if they don't have one yet. Creating does nothing if it
 * already exists, so two first requests at the same moment still make only one.
 */
export async function ensureGreenhouse(db: Database, profileId: string): Promise<GreenhouseRow> {
  await db
    .insert(greenhouses)
    .values({ profileId })
    .onConflictDoNothing({ target: greenhouses.profileId })
  const [row] = await db
    .select()
    .from(greenhouses)
    .where(eq(greenhouses.profileId, profileId))
    .limit(1)
  if (!row) throw new Error('The greenhouse could not be read back')
  return row
}

/**
 * The greenhouse as its owner sees it, slots in number order. A slot whose plant is no longer the
 * collector's (sold, before the sale transfer empties it) is left out.
 */
async function toOwnerGreenhouse(
  db: Database,
  storage: PhotoStorage,
  profile: ProfileRow,
  greenhouse: GreenhouseRow,
): Promise<Greenhouse> {
  const occupied = await db
    .select({ slot: greenhouseSlots, plant: plants })
    .from(greenhouseSlots)
    .innerJoin(plants, eq(plants.id, greenhouseSlots.plantId))
    .where(eq(greenhouseSlots.greenhouseId, greenhouse.id))
    .orderBy(asc(greenhouseSlots.slotNumber))
  const shown = occupied.filter(({ plant }) => canManagePlant(profile, plant))
  const details = await listPlantsByIds(
    db,
    storage,
    shown.map(({ plant }) => plant.id),
  )
  const detailsById = new Map(details.map((plant) => [plant.id, plant]))

  return {
    isPublic: greenhouse.isPublic,
    version: greenhouse.layoutVersion,
    slots: shown.flatMap(({ slot }) => {
      const plant = detailsById.get(slot.plantId)
      return plant
        ? [
            {
              slotNumber: slot.slotNumber,
              rotationStep: slot.rotationStep,
              plant: toGreenhousePlant(plant),
            },
          ]
        : []
    }),
  }
}

/**
 * The ids of those plants the collector owns, by the shared ownership rule. Call it in the saving
 * transaction: the rows are held until it ends, so none of them can be deleted between this check
 * and saving the layout.
 */
async function lockOwnedPlants(
  tx: Database,
  profile: ProfileRow,
  plantIds: readonly string[],
): Promise<Set<string>> {
  if (plantIds.length === 0) return new Set()
  const rows = await tx
    .select()
    .from(plants)
    .where(inArray(plants.id, [...new Set(plantIds)]))
    // Always lock in the same order, so two saves can't wait on each other.
    .orderBy(asc(plants.id))
    .for('key share')
  return new Set(rows.filter((plant) => canManagePlant(profile, plant)).map((plant) => plant.id))
}

/** The signed-in collector's greenhouse, created on first use. */
export async function loadOwnGreenhouse(
  db: Database,
  storage: PhotoStorage,
  profile: ProfileRow,
): Promise<Greenhouse> {
  return toOwnerGreenhouse(db, storage, profile, await ensureGreenhouse(db, profile.id))
}

/**
 * Saves the collector's whole layout, which must already have passed the shared layout schema, in
 * one all-or-nothing transaction:
 * - If the greenhouse has been saved since `version`, nothing changes and the current greenhouse
 *   comes back as a version conflict.
 * - Plants that aren't the collector's now (deleted, or someone else's) are quietly left out, and
 *   the rest is saved.
 * - Otherwise the slots are replaced and the version goes up by one.
 */
export async function saveGreenhouseLayout(
  db: Database,
  storage: PhotoStorage,
  profile: ProfileRow,
  layout: GreenhouseLayoutSave,
): Promise<Extract<GreenhouseSaveResponse, { status: 'saved' | 'version-conflict' }>> {
  const greenhouse = await ensureGreenhouse(db, profile.id)

  const saved = await db.transaction(async (tx) => {
    // Takes the next version only if nobody has saved since this layout was loaded. The row stays
    // locked until the transaction ends, so saves of one greenhouse happen one at a time.
    const [claimed] = await tx
      .update(greenhouses)
      .set({ layoutVersion: sql`${greenhouses.layoutVersion} + 1` })
      .where(and(eq(greenhouses.id, greenhouse.id), eq(greenhouses.layoutVersion, layout.version)))
      .returning()
    if (!claimed) return null

    const owned = await lockOwnedPlants(
      tx,
      profile,
      layout.slots.map((slot) => slot.plantId),
    )
    const kept = layout.slots.filter((entry) => owned.has(entry.plantId))

    await tx.delete(greenhouseSlots).where(eq(greenhouseSlots.greenhouseId, greenhouse.id))
    if (kept.length > 0) {
      await tx
        .insert(greenhouseSlots)
        .values(kept.map((entry) => ({ greenhouseId: greenhouse.id, ...entry })))
    }
    return toOwnerGreenhouse(tx, storage, profile, claimed)
  })

  if (saved) return { status: 'saved', greenhouse: saved }
  return { status: 'version-conflict', greenhouse: await loadOwnGreenhouse(db, storage, profile) }
}
