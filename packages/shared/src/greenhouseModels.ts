import { z } from 'zod'
import type { GrowthHabit } from './species.ts'

// ---------------------------------------------------------------------------------------------
// Which model a plant uses
// ---------------------------------------------------------------------------------------------

/**
 * The greenhouse's plant models: one per growth habit, plus a default sprout for a plant whose
 * custom species name is pending review or whose species has no growth habit. Each is a file of
 * the same name in the frontend's `src/assets/models/`.
 */
export const MODEL_KEYS = [
  'upright',
  'trailing',
  'climbing',
  'rosette',
  'clumping',
  'default',
] as const
export const modelKeySchema = z.enum(MODEL_KEYS)
export type ModelKey = z.infer<typeof modelKeySchema>

const MODEL_FOR_HABIT: Record<GrowthHabit, ModelKey> = {
  upright: 'upright',
  trailing: 'trailing',
  climbing: 'climbing',
  rosette: 'rosette',
  clumping: 'clumping',
}

/**
 * The model for a plant of this species: the one for its growth habit, or the default sprout
 * when it has none. The server sends it with each placed plant.
 *
 * Custom species names (Personal Collection Step 6) don't exist yet. When they do, a species
 * whose custom name is pending review must get 'default' here, even if a habit is set, so add
 * that check first: `if (species.status === 'pending') return 'default'`.
 */
export function modelKeyForSpecies(species: { growthHabit: GrowthHabit | null }): ModelKey {
  return species.growthHabit ? MODEL_FOR_HABIT[species.growthHabit] : 'default'
}

// ---------------------------------------------------------------------------------------------
// The models' colours
// ---------------------------------------------------------------------------------------------

/**
 * The plant models' shared palette, from the app's palette. The preparation script paints the
 * models in these colours, and the greenhouse scene gives each plant one of the leaf greens.
 * Plain colours only: the models have no textures.
 */
export const PLANT_PALETTE = {
  /** The greens a plant's leaves can be, one per plant, chosen from its id. */
  leafGreens: [
    '#3f7d4e', // the greenhouse's foliage green
    '#3e9b5f', // --healthy
    '#5c9a5f', // the greenhouse's leaf green
  ],
  /** Darker leaf markings, such as the Sansevieria's bands. */
  accentGreen: '#24503a', // --forest-700
  terracotta: '#c4683f',
  soil: '#3b2a1e',
  /** The climbing plant's moss pole. */
  mossPole: '#6b5b3a',
} as const

/** The parts of a model that the scene colours, named so in each model file's materials. */
export const MODEL_PARTS = ['leaf', 'leafAccent', 'pot', 'soil', 'mossPole'] as const
export type ModelPart = (typeof MODEL_PARTS)[number]

// ---------------------------------------------------------------------------------------------
// Files written by the preparation script, next to the models
// ---------------------------------------------------------------------------------------------

/** The most the six model files may weigh together: 1.5 MB. */
export const MODEL_BUDGET_BYTES = 1.5 * 1024 * 1024

const licenceSchema = z.literal('CC0')

/** One source model a greenhouse model is made from. */
export const modelSourceSchema = z.object({
  name: z.string().min(1),
  creator: z.string().min(1),
  link: z.url(),
  licence: licenceSchema,
})

/** The model pack the greenhouse's models come from. */
export const modelPackSchema = z.object({
  title: z.string().min(1),
  creator: z.string().min(1),
  link: z.url(),
  licence: licenceSchema,
})

/**
 * `credits.json`: who made each greenhouse model, for the "About this demo" page. Parts made in
 * the preparation script, such as the moss pole, are listed as made for Leaf Node.
 */
export const modelCreditsSchema = z
  .object({
    pack: modelPackSchema,
    models: z.array(
      z.object({
        key: modelKeySchema,
        sources: z.array(modelSourceSchema).min(1),
        madeForLeafNode: z.array(z.string().min(1)),
      }),
    ),
  })
  .refine(
    ({ models }) =>
      models.length === MODEL_KEYS.length &&
      MODEL_KEYS.every((key) => models.some((model) => model.key === key)),
    { error: 'Every model key must be credited exactly once.' },
  )
export type ModelCredits = z.infer<typeof modelCreditsSchema>

/**
 * A model's size as prepared, in its own units, with the base of its pot at the origin:
 * `height` is the top above the pot's base, `hang` how far any leaves trail below it, and
 * `width` and `depth` its spread across and front to back, and `potWidth` the pot's own width.
 */
export const modelSizeSchema = z.object({
  height: z.number().positive(),
  hang: z.number().nonnegative(),
  width: z.number().positive(),
  depth: z.number().positive(),
  potWidth: z.number().positive(),
})
export type ModelSize = z.infer<typeof modelSizeSchema>

/** `model-sizes.json`: every model's size, so the scene can fit plants before they load. */
export const modelSizesSchema = z.record(modelKeySchema, modelSizeSchema)
export type ModelSizes = z.infer<typeof modelSizesSchema>
