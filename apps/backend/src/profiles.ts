import { eq } from 'drizzle-orm'
import type { Profile } from '@leaf-node/shared'
import type { Database } from './db/client.ts'
import { profiles, type ProfileRow } from './db/schema.ts'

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

/** The profile as the API returns it. The Clerk user ID stays on the server. */
export function toProfileResponse(row: ProfileRow): Profile {
  return {
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}
