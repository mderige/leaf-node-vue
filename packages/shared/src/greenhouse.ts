import { z } from 'zod'
import { growthStageSchema, plantDisplayName, type Plant } from './plants.ts'
import { modelKeyForSpecies, modelKeySchema } from './greenhouseModels.ts'
import { cultivarSchema, speciesSummarySchema } from './species.ts'
import { validationErrorsSchema } from './text.ts'

// ---------------------------------------------------------------------------------------------
// The shelves
// ---------------------------------------------------------------------------------------------

/** Every greenhouse has 12 fixed shelf slots, numbered 1 to 12. */
export const GREENHOUSE_SLOT_COUNT = 12

/** A placed plant faces one of 8 directions, 45° apart: rotation steps 0 to 7. */
export const ROTATION_STEP_COUNT = 8

export type ShelfTier = 'top' | 'bottom'

/** Each tier of the shelf holds 6 slots. */
export const SLOTS_PER_TIER = 6

/**
 * Where the slots are: one wooden shelf with a top and a bottom tier of 6, each numbered left to
 * right as seen from the room. The List view lays its cards out from this, and the 3D view places
 * its plants from it.
 */
export const GREENHOUSE_SHELF: readonly { tier: ShelfTier; slotNumbers: readonly number[] }[] = [
  { tier: 'top', slotNumbers: [1, 2, 3, 4, 5, 6] },
  { tier: 'bottom', slotNumbers: [7, 8, 9, 10, 11, 12] },
]

/** Each slot's place on the shelf; `spot` counts 1 to 6 along its tier, left to right. */
export interface GreenhouseSlotPlace {
  slotNumber: number
  tier: ShelfTier
  spot: number
}

/** The 12 slots in number order, with where each one is. */
export const GREENHOUSE_SLOTS: readonly GreenhouseSlotPlace[] = GREENHOUSE_SHELF.flatMap(
  ({ tier, slotNumbers }) =>
    slotNumbers.map((slotNumber, index) => ({ slotNumber, tier, spot: index + 1 })),
)

/** Where a slot is on the shelf, or undefined for a number that isn't a slot. */
export function slotPlace(slotNumber: number): GreenhouseSlotPlace | undefined {
  return GREENHOUSE_SLOTS.find((place) => place.slotNumber === slotNumber)
}

export const TIER_NAMES: Record<ShelfTier, string> = { top: 'Top shelf', bottom: 'Bottom shelf' }

/** What a slot is called, such as "Top shelf, spot 4" or "Bottom shelf, spot 1". */
export function slotName(slotNumber: number): string {
  const place = slotPlace(slotNumber)
  return place ? `${TIER_NAMES[place.tier]}, spot ${place.spot}` : `Slot ${slotNumber}`
}

// ---------------------------------------------------------------------------------------------
// The layout: which plant is in which slot, and which way it faces
// ---------------------------------------------------------------------------------------------

const SLOT_RANGE = `Slot numbers run from 1 to ${GREENHOUSE_SLOT_COUNT}.`
export const slotNumberSchema = z
  .number({ error: SLOT_RANGE })
  .int({ error: SLOT_RANGE })
  .min(1, { error: SLOT_RANGE })
  .max(GREENHOUSE_SLOT_COUNT, { error: SLOT_RANGE })

const ROTATION_RANGE = `Rotation steps run from 0 to ${ROTATION_STEP_COUNT - 1}.`
export const rotationStepSchema = z
  .number({ error: ROTATION_RANGE })
  .int({ error: ROTATION_RANGE })
  .min(0, { error: ROTATION_RANGE })
  .max(ROTATION_STEP_COUNT - 1, { error: ROTATION_RANGE })

/** One placed plant in a layout to save. */
export const greenhouseLayoutEntrySchema = z.strictObject({
  slotNumber: slotNumberSchema,
  plantId: z.uuid({ error: 'Choose a plant from your collection.' }),
  rotationStep: rotationStepSchema,
})
export type GreenhouseLayoutEntry = z.infer<typeof greenhouseLayoutEntrySchema>

/**
 * A whole layout: at most 12 placed plants, each slot used once and each plant placed once. Empty
 * slots are simply left out.
 */
export const greenhouseLayoutSchema = z
  .array(greenhouseLayoutEntrySchema, { error: 'Send the layout as a list of placed plants.' })
  .max(GREENHOUSE_SLOT_COUNT, {
    error: `A greenhouse has only ${GREENHOUSE_SLOT_COUNT} shelf slots.`,
  })
  .superRefine((entries, context) => {
    const slots = new Set<number>()
    const plants = new Set<string>()
    entries.forEach((entry, index) => {
      if (slots.has(entry.slotNumber)) {
        context.addIssue({
          code: 'custom',
          message: `${slotName(entry.slotNumber)} can hold only one plant.`,
          path: [index, 'slotNumber'],
        })
      }
      if (plants.has(entry.plantId)) {
        context.addIssue({
          code: 'custom',
          message: 'A plant can be in only one spot at a time.',
          path: [index, 'plantId'],
        })
      }
      slots.add(entry.slotNumber)
      plants.add(entry.plantId)
    })
  })
export type GreenhouseLayout = z.infer<typeof greenhouseLayoutSchema>

/**
 * The body of `PUT /api/greenhouse/layout`: the whole layout, and the version it was based on, so
 * a save from an out-of-date tab is refused rather than overwriting newer changes.
 */
const VERSION_ERROR = 'Send the layout version this change is based on.'
export const greenhouseLayoutSaveSchema = z.strictObject({
  version: z
    .number({ error: VERSION_ERROR })
    .int({ error: VERSION_ERROR })
    .min(0, { error: VERSION_ERROR })
    // The database stores it as a 32-bit integer.
    .max(2_147_483_647, { error: VERSION_ERROR }),
  slots: greenhouseLayoutSchema,
})
export type GreenhouseLayoutSave = z.infer<typeof greenhouseLayoutSaveSchema>

// ---------------------------------------------------------------------------------------------
// Responses (owner only: the public view, a later step, gets its own smaller shape)
// ---------------------------------------------------------------------------------------------

/** A placed plant as the owner's greenhouse shows it. */
export const greenhousePlantSchema = z.object({
  id: z.uuid(),
  /** The plant's name by the app-wide rule (see `plantDisplayName`). */
  displayName: z.string(),
  species: speciesSummarySchema,
  cultivar: cultivarSchema.nullable(),
  growthStage: growthStageSchema.nullable(),
  coverPhotoUrl: z.string().min(1).nullable(),
  /** Which plant model the greenhouse shows, worked out on the server from the species. */
  modelKey: modelKeySchema,
})
export type GreenhousePlant = z.infer<typeof greenhousePlantSchema>

export const greenhouseSlotSchema = z.object({
  slotNumber: slotNumberSchema,
  rotationStep: rotationStepSchema,
  plant: greenhousePlantSchema,
})
export type GreenhouseSlot = z.infer<typeof greenhouseSlotSchema>

/**
 * The signed-in collector's own greenhouse, from `GET /api/greenhouse`: its public setting, the
 * layout version and the occupied slots in slot order. Empty slots are left out.
 */
export const greenhouseSchema = z.object({
  isPublic: z.boolean(),
  version: z.number().int().min(0),
  slots: z.array(greenhouseSlotSchema).max(GREENHOUSE_SLOT_COUNT),
})
export type Greenhouse = z.infer<typeof greenhouseSchema>

/**
 * The answer from `PUT /api/greenhouse/layout`:
 * - `saved`: the layout as saved, with its new version. Plants that are no longer the collector's
 *   were left out.
 * - `invalid` (HTTP 400): the layout breaks the rules; nothing was saved.
 * - `version-conflict` (HTTP 409): the greenhouse was saved elsewhere since this layout was
 *   loaded; nothing was saved, and the current greenhouse comes back.
 * - `suspended` (HTTP 403): suspended collectors can view their greenhouse but not change it.
 */
export const greenhouseSaveResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('saved'), greenhouse: greenhouseSchema }),
  z.object({ status: z.literal('invalid'), errors: validationErrorsSchema }),
  z.object({ status: z.literal('version-conflict'), greenhouse: greenhouseSchema }),
  z.object({ status: z.literal('suspended') }),
])
export type GreenhouseSaveResponse = z.infer<typeof greenhouseSaveResponseSchema>

/** A plant from the collection as the greenhouse shows it, once placed. */
export function toGreenhousePlant(plant: Plant): GreenhousePlant {
  return {
    id: plant.id,
    displayName: plantDisplayName(plant),
    species: plant.species,
    cultivar: plant.cultivar,
    growthStage: plant.growthStage,
    coverPhotoUrl: plant.coverPhoto?.url ?? null,
    modelKey: modelKeyForSpecies(plant.species),
  }
}
