import { z } from 'zod'

/**
 * The greenhouse's plant models: one per growth habit, plus a default sprout for a plant whose
 * custom species name is pending review or whose species has no growth habit. The API works out
 * which one each plant uses from its species and sends it as the plant's `modelKey`; each is a file
 * of the same name in the frontend's `src/assets/models/`.
 */
export const MODEL_KEYS = [
  'upright',
  'trailing',
  'climbing',
  'rosette',
  'clumping',
  'default',
] as const
export const modelKeySchema = z.enum(MODEL_KEYS).meta({ id: 'ModelKey' })
export type ModelKey = z.infer<typeof modelKeySchema>
