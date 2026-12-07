import { z } from 'zod'
import { profileSchema } from './profile.ts'

/**
 * The answer from the "who am I" endpoint, `GET /api/me`:
 * - `signed-out`: the request has no valid Clerk session (sent with HTTP 401).
 * - `profile-pending`: signed in, but Clerk's sign-up webhook hasn't created the profile yet.
 * - `ready`: signed in, with the collector's profile.
 */
export const meResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('signed-out') }),
  z.object({ status: z.literal('profile-pending') }),
  z.object({ status: z.literal('ready'), profile: profileSchema }),
])

export type MeResponse = z.infer<typeof meResponseSchema>
