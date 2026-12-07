import { z } from 'zod'
import { temperatureUnitSchema } from './username.ts'

/**
 * A collector's profile, as the API returns it to its owner. `username` and `temperatureUnit` are
 * null until the collector has chosen them, together, on the "Choose your username" screen. Name,
 * bio, avatar and the other preferences arrive in later steps.
 */
export const profileSchema = z.object({
  id: z.uuid(),
  username: z.string().nullable(),
  temperatureUnit: temperatureUnitSchema.nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})

export type Profile = z.infer<typeof profileSchema>
