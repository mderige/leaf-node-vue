import { z } from 'zod'
import { profileSchema } from './profile.ts'
import {
  invalidSchema,
  profilePendingSchema,
  signedOutSchema,
  usernameRequiredSchema,
} from './outcomes.ts'
import { usernameProblemSchema } from './username.ts'

/** The username's format is wrong, and why. */
const usernameInvalid = z
  .object({ status: z.literal('invalid'), reason: usernameProblemSchema })
  .meta({ id: 'UsernameInvalid' })

/** The username is taken, reserved or retired, without saying which. */
const usernameUnavailable = z
  .object({ status: z.literal('unavailable') })
  .meta({ id: 'UsernameUnavailable' })

/**
 * The answer from the "who am I" endpoint, `GET /api/me`:
 * - `signed-out`: the request has no valid Clerk session (sent with HTTP 401).
 * - `profile-pending`: signed in, but Clerk's sign-up webhook hasn't created the profile yet.
 * - `ready`: signed in, with the collector's profile. Its username is null until chosen.
 */
export const meResponseSchema = z.discriminatedUnion('status', [
  signedOutSchema,
  profilePendingSchema,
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
  usernameInvalid,
  usernameUnavailable,
  signedOutSchema,
  profilePendingSchema,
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
  usernameInvalid,
  usernameUnavailable,
  z.object({ status: z.literal('already-set') }).meta({ id: 'UsernameAlreadySet' }),
  signedOutSchema,
  profilePendingSchema,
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
  invalidSchema,
  usernameRequiredSchema,
  signedOutSchema,
  profilePendingSchema,
])

export type ProfileUpdateResponse = z.infer<typeof profileUpdateResponseSchema>
