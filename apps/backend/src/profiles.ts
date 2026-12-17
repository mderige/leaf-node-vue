import { and, eq, isNotNull, isNull } from 'drizzle-orm'
import type { z } from 'zod'
import type { Profile, profileUpdateSchema, TemperatureUnit } from '@leaf-node/shared'
import type { Database } from './db/client.ts'
import { profiles, retiredUsernames, type ProfileRow } from './db/schema.ts'
import { isReservedUsername, usernameKey } from './usernames.ts'

/** A profile update once validated: trimmed, with cleared text as null. */
export type ProfileChanges = z.output<typeof profileUpdateSchema>

/** The unique index that keeps usernames unique, ignoring letter case. */
const USERNAME_INDEX = 'profiles_username_lower_unique'

/**
 * Creates the profile for a Clerk user, unless it already exists. Returns whether a row was
 * created, so a repeated `user.created` event does nothing the second time.
 */
export async function createProfile(db: Database, clerkUserId: string): Promise<boolean> {
  const created = await db
    .insert(profiles)
    .values({ clerkUserId })
    .onConflictDoNothing({ target: profiles.clerkUserId })
    .returning({ id: profiles.id })
  return created.length > 0
}

export async function findProfileByClerkUserId(
  db: Database,
  clerkUserId: string,
): Promise<ProfileRow | undefined> {
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.clerkUserId, clerkUserId))
    .limit(1)
  return profile
}

/**
 * Whether anyone could choose this username now: it isn't reserved, retired or taken, ignoring
 * letter case. The format is checked separately, with the shared schema.
 */
export async function isUsernameAvailable(db: Database, username: string): Promise<boolean> {
  if (isReservedUsername(username)) return false
  const key = usernameKey(username)
  const [retired] = await db
    .select({ usernameLower: retiredUsernames.usernameLower })
    .from(retiredUsernames)
    .where(eq(retiredUsernames.usernameLower, key))
    .limit(1)
  if (retired) return false
  const [taken] = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.usernameLower, key))
    .limit(1)
  return !taken
}

export type ChooseUsernameResult =
  | { status: 'saved'; profile: ProfileRow }
  | { status: 'unavailable' }
  | { status: 'already-set' }
  | { status: 'profile-pending' }

/**
 * Sets a collector's username and temperature unit, once. The username's format must already have
 * been checked. A username that is already set is never changed: the update only matches a
 * profile without one.
 */
export async function chooseUsername(
  db: Database,
  clerkUserId: string,
  choice: { username: string; temperatureUnit: TemperatureUnit },
): Promise<ChooseUsernameResult> {
  const profile = await findProfileByClerkUserId(db, clerkUserId)
  if (!profile) return { status: 'profile-pending' }
  if (profile.username !== null) return { status: 'already-set' }
  if (!(await isUsernameAvailable(db, choice.username))) return { status: 'unavailable' }

  try {
    const [updated] = await db
      .update(profiles)
      .set(choice)
      .where(and(eq(profiles.id, profile.id), isNull(profiles.username)))
      .returning()
    // No row: another request from the same collector set a username in the meantime.
    return updated ? { status: 'saved', profile: updated } : { status: 'already-set' }
  } catch (error) {
    // Another collector claimed the same name (in any letter case) since the check above. The
    // unique index decides who gets it.
    if (violatesUniqueIndex(error, USERNAME_INDEX)) return { status: 'unavailable' }
    throw error
  }
}

/** Whether a database error is a unique violation of the given index or constraint. */
function violatesUniqueIndex(error: unknown, name: string): boolean {
  // Drizzle wraps the driver's error in its own, with the original as `cause`.
  for (let current = error; current instanceof Error; current = current.cause) {
    if ('code' in current && current.code === '23505' && 'constraint' in current) {
      return current.constraint === name
    }
  }
  return false
}

/**
 * Applies a collector's changes to their own profile, and returns the updated row. Only a profile
 * with a username can be updated, and the changes can only hold the fields the shared schema
 * allows, which never include the username. Returns undefined if no such profile exists.
 */
export async function updateProfile(
  db: Database,
  profileId: string,
  changes: ProfileChanges,
): Promise<ProfileRow | undefined> {
  const [updated] = await db
    .update(profiles)
    .set(changes)
    .where(and(eq(profiles.id, profileId), isNotNull(profiles.username)))
    .returning()
  return updated
}

/** The profile as the API returns it. The Clerk user ID stays on the server. */
export function toProfileResponse(row: ProfileRow): Profile {
  return {
    id: row.id,
    username: row.username,
    temperatureUnit: row.temperatureUnit,
    name: row.name,
    bio: row.bio,
    avatarId: row.avatarId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}
