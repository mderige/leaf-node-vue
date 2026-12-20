import { z } from 'zod'
import { growthStageSchema } from './plants.ts'
import { modelKeySchema } from './greenhouseModels.ts'
import { cultivarSchema, speciesSummarySchema } from './species.ts'
import { invalidSchema } from './outcomes.ts'

// ---------------------------------------------------------------------------------------------
// The shelves
// ---------------------------------------------------------------------------------------------

/** Every greenhouse has 12 fixed shelf slots, numbered 1 to 12. */
export const GREENHOUSE_SLOT_COUNT = 12

/** A placed plant faces one of 8 directions, 45° apart: rotation steps 0 to 7. */
export const ROTATION_STEP_COUNT = 8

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
export const greenhouseLayoutEntrySchema = z
  .strictObject({
    slotNumber: slotNumberSchema,
    plantId: z.uuid({ error: 'Choose a plant from your collection.' }),
    rotationStep: rotationStepSchema,
  })
  .meta({ id: 'GreenhouseLayoutEntry' })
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
          message: 'Each spot can hold only one plant.',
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
  .meta({
    description:
      'Each slot holds at most one plant, and each plant is in at most one slot. Empty slots are left out.',
  })

/**
 * The body of `PUT /api/greenhouse/layout`: the whole layout, and the version it was based on, so
 * a save from an out-of-date tab is refused rather than overwriting newer changes.
 */
const VERSION_ERROR = 'Send the layout version this change is based on.'
export const greenhouseLayoutSaveSchema = z
  .strictObject({
    version: z
      .number({ error: VERSION_ERROR })
      .int({ error: VERSION_ERROR })
      .min(0, { error: VERSION_ERROR })
      // The database stores it as a 32-bit integer.
      .max(2_147_483_647, { error: VERSION_ERROR }),
    slots: greenhouseLayoutSchema,
  })
  .meta({ id: 'GreenhouseLayoutSave' })
export type GreenhouseLayoutSave = z.infer<typeof greenhouseLayoutSaveSchema>

// ---------------------------------------------------------------------------------------------
// Responses (owner only: the public view, a later step, gets its own smaller shape)
// ---------------------------------------------------------------------------------------------

/** A placed plant as the owner's greenhouse shows it. */
export const greenhousePlantSchema = z
  .object({
    id: z.uuid(),
    /** The plant's name, the same as its `displayName` in the collection. */
    displayName: z.string(),
    species: speciesSummarySchema,
    cultivar: cultivarSchema.nullable(),
    growthStage: growthStageSchema.nullable(),
    coverPhotoUrl: z.string().min(1).nullable(),
    /** Which plant model the greenhouse shows, the same as the plant's own `modelKey`. */
    modelKey: modelKeySchema,
  })
  .meta({ id: 'GreenhousePlant' })
export type GreenhousePlant = z.infer<typeof greenhousePlantSchema>

export const greenhouseSlotSchema = z
  .object({
    slotNumber: slotNumberSchema,
    rotationStep: rotationStepSchema,
    plant: greenhousePlantSchema,
  })
  .meta({ id: 'GreenhouseSlot' })
export type GreenhouseSlot = z.infer<typeof greenhouseSlotSchema>

/**
 * The signed-in collector's own greenhouse, from `GET /api/greenhouse`: its public setting, the
 * layout version and the occupied slots in slot order. Empty slots are left out.
 */
export const greenhouseSchema = z
  .object({
    isPublic: z.boolean(),
    version: z.number().int().min(0),
    slots: z.array(greenhouseSlotSchema).max(GREENHOUSE_SLOT_COUNT),
  })
  .meta({ id: 'Greenhouse' })
export type Greenhouse = z.infer<typeof greenhouseSchema>

/**
 * The answer from `PUT /api/greenhouse/layout`:
 * - `saved`: the layout as saved, with its new version. Plants that are no longer the collector's
 *   were left out.
 * - `invalid` (HTTP 400): the layout breaks the rules; nothing was saved.
 * - `version-conflict` (HTTP 409): the greenhouse was saved elsewhere since this layout was
 *   loaded; nothing was saved, and the current greenhouse comes back.
 */
export const greenhouseSaveResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('saved'), greenhouse: greenhouseSchema }),
  invalidSchema,
  z
    .object({ status: z.literal('version-conflict'), greenhouse: greenhouseSchema })
    .meta({ id: 'VersionConflict' }),
])
export type GreenhouseSaveResponse = z.infer<typeof greenhouseSaveResponseSchema>
