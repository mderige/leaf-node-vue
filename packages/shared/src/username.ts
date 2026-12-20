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
  .meta({ id: 'Username' })

/** Why a username doesn't have the right format. */
export const usernameProblemSchema = z
  .enum(['invalid-characters', 'too-short', 'too-long'])
  .meta({ id: 'UsernameProblem' })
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

/** How a collector wants temperatures shown. The database's `temperature_unit` enum uses these. */
export const TEMPERATURE_UNITS = ['fahrenheit', 'celsius'] as const
export const temperatureUnitSchema = z.enum(TEMPERATURE_UNITS).meta({ id: 'TemperatureUnit' })
export type TemperatureUnit = z.infer<typeof temperatureUnitSchema>

/** The body of `POST /api/me/username`. */
export const chooseUsernameRequestSchema = z.object({
  username: z.string(),
  temperatureUnit: temperatureUnitSchema,
})
export type ChooseUsernameRequest = z.infer<typeof chooseUsernameRequestSchema>
