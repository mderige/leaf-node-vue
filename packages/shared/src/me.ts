import { z } from 'zod'
import { profileSchema } from './profile.ts'
import { usernameProblemSchema } from './username.ts'

const signedOut = z.object({ status: z.literal('signed-out') })
const profilePending = z.object({ status: z.literal('profile-pending') })

/**
 * The answer from the "who am I" endpoint, `GET /api/me`:
 * - `signed-out`: the request has no valid Clerk session (sent with HTTP 401).
 * - `profile-pending`: signed in, but Clerk's sign-up webhook hasn't created the profile yet.
 * - `ready`: signed in, with the collector's profile. Its username is null until chosen.
 */
export const meResponseSchema = z.discriminatedUnion('status', [
  signedOut,
  profilePending,
  z.object({ status: z.literal('ready'), profile: profileSchema }),
])

export type MeResponse = z.infer<typeof meResponseSchema>

/**
 * The answer from `GET /api/me/username-availability?username=…`: whether the signed-in collector
 * could choose that username. Taken, reserved and retired names all answer `unavailable`, so the
 * answer doesn't reveal which. `signed-out` (HTTP 401) and `profile-pending` are as for
 * `GET /api/me`.
 */
export const usernameAvailabilitySchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('available') }),
  z.object({ status: z.literal('invalid'), reason: usernameProblemSchema }),
  z.object({ status: z.literal('unavailable') }),
  signedOut,
  profilePending,
])

export type UsernameAvailability = z.infer<typeof usernameAvailabilitySchema>

/**
 * The answer from `POST /api/me/username`, which sets the username and temperature unit once:
 * - `saved`: both are set; returns the updated profile.
 * - `invalid`: the username's format is wrong (HTTP 400).
 * - `unavailable`: taken, reserved or retired, without saying which (HTTP 409).
 * - `already-set`: the collector already has a username, which can't change (HTTP 409).
 * - `signed-out` (HTTP 401) and `profile-pending` (HTTP 409), as for `GET /api/me`.
 */
export const chooseUsernameResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('saved'), profile: profileSchema }),
  z.object({ status: z.literal('invalid'), reason: usernameProblemSchema }),
  z.object({ status: z.literal('unavailable') }),
  z.object({ status: z.literal('already-set') }),
  signedOut,
  profilePending,
])

export type ChooseUsernameResponse = z.infer<typeof chooseUsernameResponseSchema>

/**
 * The answer from `PATCH /api/me/profile`, which updates the signed-in collector's own profile:
 * - `saved`: the changes are saved; returns the updated profile.
 * - `invalid`: nothing was saved (HTTP 400). `fieldErrors` explains each field that's wrong, and
 *   `formErrors` anything else, such as a field that can't be changed.
 * - `username-required`: the collector hasn't chosen a username yet (HTTP 409).
 * - `signed-out` (HTTP 401) and `profile-pending` (HTTP 409), as for `GET /api/me`.
 */
export const profileUpdateResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('saved'), profile: profileSchema }),
  z.object({
    status: z.literal('invalid'),
    errors: z.object({
      formErrors: z.array(z.string()),
      fieldErrors: z.record(z.string(), z.array(z.string()).optional()),
    }),
  }),
  z.object({ status: z.literal('username-required') }),
  signedOut,
  profilePending,
])

export type ProfileUpdateResponse = z.infer<typeof profileUpdateResponseSchema>
