import { z } from 'zod'
import { avatarIdSchema } from './avatars.ts'
import { optionalLine, optionalParagraphs } from './text.ts'
import { temperatureUnitSchema } from './username.ts'

export const NAME_MAX_LENGTH = 50
export const BIO_MAX_LENGTH = 160

/**
 * A collector's profile, as the API returns it to its owner. `username` and `temperatureUnit` are
 * null until the collector has chosen them, together, on the "Choose your username" screen. `name`,
 * `bio` and `avatarId` are null until the collector sets them in settings.
 */
export const profileSchema = z.object({
  id: z.uuid(),
  username: z.string().nullable(),
  temperatureUnit: temperatureUnitSchema.nullable(),
  name: z.string().nullable(),
  bio: z.string().nullable(),
  avatarId: avatarIdSchema.nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})

export type Profile = z.infer<typeof profileSchema>

/** The name shown for a collector: their name, or their username when they haven't set one. */
export function displayName(profile: Pick<Profile, 'name' | 'username'>): string {
  return profile.name ?? profile.username ?? ''
}

export const nameSchema = optionalLine(NAME_MAX_LENGTH, {
  tooLong: `Names can have at most ${NAME_MAX_LENGTH} characters.`,
  notOneLine: 'Names must be a single line of text.',
})

export const bioSchema = optionalParagraphs(BIO_MAX_LENGTH, {
  tooLong: `Bios can have at most ${BIO_MAX_LENGTH} characters.`,
  notPlain: 'Bios must be plain text.',
})

/** The fields `PATCH /api/me/profile` can change. */
export const PROFILE_UPDATE_FIELDS = ['name', 'bio', 'avatarId', 'temperatureUnit'] as const

/**
 * The body of `PATCH /api/me/profile`: any of name, bio, avatar and temperature unit, and nothing
 * else. Any other field is refused, so the update can never change the username (or anything else
 * the collector doesn't own).
 */
export const profileUpdateSchema = z
  .strictObject(
    {
      name: nameSchema.optional(),
      bio: bioSchema.optional(),
      avatarId: avatarIdSchema.optional(),
      temperatureUnit: temperatureUnitSchema.optional(),
    },
    {
      error: (issue) => {
        if (issue.code !== 'unrecognized_keys') return undefined
        if (issue.keys.includes('username')) return 'Usernames can’t be changed.'
        return `Unknown field${issue.keys.length > 1 ? 's' : ''}: ${issue.keys.join(', ')}. You can update ${PROFILE_UPDATE_FIELDS.join(', ')}.`
      },
    },
  )
  .refine((update) => Object.keys(update).length > 0, {
    error: `Send at least one of ${PROFILE_UPDATE_FIELDS.join(', ')}.`,
    // Only worth saying when nothing else is wrong.
    when: (payload) => payload.issues.length === 0,
  })

/** What the collector sends: a name or bio may be null or an empty string to clear it. */
export type ProfileUpdate = z.input<typeof profileUpdateSchema>
/** The update once validated: trimmed, with cleared text as null. */
export type ProfileChanges = z.output<typeof profileUpdateSchema>
