import { usernameSchema, type UsernameProblem } from '@leaf-node/shared'

/**
 * What's wrong with a username's format, or null if the format is valid. Only the API can say
 * whether a well-formed username is free.
 */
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
