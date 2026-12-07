import { eq } from 'drizzle-orm'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { profiles } from '../db/schema.ts'
import { chooseUsername } from '../profiles.ts'
import { createTestDatabase } from '../testing/database.ts'

const { db, close } = await createTestDatabase()

beforeEach(async () => {
  await db.delete(profiles)
  await db.insert(profiles).values([{ clerkUserId: 'user_fern' }, { clerkUserId: 'user_moss' }])
})
afterAll(() => close())

describe('chooseUsername', () => {
  it('lets the unique index decide when both claims pass the availability check', async () => {
    // Started together, both claims check availability before either saves, so the second save
    // is refused by the database's unique index rather than by the check.
    const results = await Promise.all([
      chooseUsername(db, 'user_fern', { username: 'FernQueen', temperatureUnit: 'celsius' }),
      chooseUsername(db, 'user_moss', { username: 'FERNQUEEN', temperatureUnit: 'celsius' }),
    ])

    expect(results.map((result) => result.status)).toEqual(['saved', 'unavailable'])
    const owners = await db.select().from(profiles).where(eq(profiles.usernameLower, 'fernqueen'))
    expect(owners).toEqual([expect.objectContaining({ clerkUserId: 'user_fern' })])
  })

  it('lets one collector save only once when they send two claims at once', async () => {
    const results = await Promise.all([
      chooseUsername(db, 'user_fern', { username: 'FernQueen', temperatureUnit: 'celsius' }),
      chooseUsername(db, 'user_fern', { username: 'MossKing', temperatureUnit: 'fahrenheit' }),
    ])

    expect(results.map((result) => result.status)).toEqual(['saved', 'already-set'])
    const [profile] = await db.select().from(profiles).where(eq(profiles.clerkUserId, 'user_fern'))
    expect(profile).toMatchObject({ username: 'FernQueen', temperatureUnit: 'celsius' })
  })
})

describe('the profiles table', () => {
  it('refuses a username that differs from a taken one only in letter case', async () => {
    await db
      .update(profiles)
      .set({ username: 'fernqueen' })
      .where(eq(profiles.clerkUserId, 'user_fern'))

    await expect(
      db
        .update(profiles)
        .set({ username: 'FernQueen' })
        .where(eq(profiles.clerkUserId, 'user_moss')),
    ).rejects.toMatchObject({
      cause: { code: '23505', constraint: 'profiles_username_lower_unique' },
    })
  })
})
