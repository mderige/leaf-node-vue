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
