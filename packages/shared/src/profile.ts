import { z } from 'zod'

/**
 * A collector's profile, as the API returns it to its owner. For now it is only the record itself:
 * username, name, bio, avatar and preferences arrive in later steps.
 */
export const profileSchema = z.object({
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})

export type Profile = z.infer<typeof profileSchema>
