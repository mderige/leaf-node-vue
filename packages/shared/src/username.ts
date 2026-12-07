import { z } from 'zod'

export const USERNAME_MIN_LENGTH = 3
export const USERNAME_MAX_LENGTH = 30

/**
 * The format every username must have: 3–30 letters, numbers, underscores and hyphens. It doesn't
 * cover availability (taken, reserved or retired names), which only the server can decide.
 *
 * The character check comes first, so a name with a character that isn't allowed is reported as
 * such whatever its length.
 */
export const usernameSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]*$/)
  .min(USERNAME_MIN_LENGTH)
  .max(USERNAME_MAX_LENGTH)

/** Why a username doesn't have the right format. */
export const usernameProblemSchema = z.enum(['invalid-characters', 'too-short', 'too-long'])
export type UsernameProblem = z.infer<typeof usernameProblemSchema>

/** What's wrong with a username's format, or null if the format is valid. */
export function findUsernameProblem(value: string): UsernameProblem | null {
  const result = usernameSchema.safeParse(value)
  if (result.success) return null
  switch (result.error.issues[0]?.code) {
    case 'too_small':
      return 'too-short'
    case 'too_big':
      return 'too-long'
    default:
      return 'invalid-characters'
  }
}

/**
 * The form a username is compared in: uniqueness, reserved and retired names all ignore letter
 * case. The database applies the same rule with `lower()`, which agrees for the ASCII characters
 * a username may contain.
 */
export function usernameKey(username: string): string {
  return username.toLowerCase()
}

/**
 * The first segment of every top-level path in the frontend's router. A username can't be one of
 * these, so a profile link based on it can never clash with one of the app's own pages. A test in
 * the frontend fails if the router gains a top-level path that isn't listed here.
 */
export const APP_ROUTE_NAMES = [
  'admin',
  'choose-username',
  'collection',
  'collectors',
  'discover',
  'following',
  'greenhouse',
  'inbox',
  'listings',
  'privacy',
  'setting-up',
  'settings',
  'sign-in',
  'sign-up',
  'terms',
  'wishlist',
] as const

/**
 * Other names nobody can choose: paths the backend serves on the app's origin, names that could
 * pass for Leaf Node itself or its staff, and words that read like a missing or removed account.
 */
export const OTHER_RESERVED_USERNAMES = [
  // Served on the app's own origin
  'api',
  'me',
  'www',
  // Leaf Node itself
  'help',
  'support',
  'about',
  'leafnode',
  'leaf-node',
  // Staff and system roles
  'admin',
  'administrator',
  'moderator',
  'staff',
  'root',
  'system',
  // Placeholder-looking names
  'deleted',
  'anonymous',
  'null',
  'undefined',
] as const

/** Usernames nobody can choose, in lowercase. */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set<string>([
  ...APP_ROUTE_NAMES,
  ...OTHER_RESERVED_USERNAMES,
])

/** Whether a username is reserved, ignoring letter case. */
export function isReservedUsername(username: string): boolean {
  return RESERVED_USERNAMES.has(usernameKey(username))
}

/** How a collector wants temperatures shown. The database's `temperature_unit` enum uses these. */
export const TEMPERATURE_UNITS = ['fahrenheit', 'celsius'] as const
export const temperatureUnitSchema = z.enum(TEMPERATURE_UNITS)
export type TemperatureUnit = z.infer<typeof temperatureUnitSchema>

/** The body of `POST /api/me/username`. */
export const chooseUsernameRequestSchema = z.object({
  username: z.string(),
  temperatureUnit: temperatureUnitSchema,
})
export type ChooseUsernameRequest = z.infer<typeof chooseUsernameRequestSchema>
