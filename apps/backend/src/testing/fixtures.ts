import type request from 'supertest'
import { createApp } from '../app.ts'
import type { Database } from '../db/client.ts'
import { profiles } from '../db/schema.ts'
import type { SpeciesEntry } from '../seed/speciesEntry.ts'
import { SIGNED_IN_AS } from './fakeClerk.ts'
import { TEST_SIGNING_SECRET } from './webhooks.ts'

/** The API on a test database, with Clerk faked (see `fakeClerk.ts`). */
export function createTestApp(db: Database) {
  return createApp({ db, authorizedParties: [], webhookSigningSecret: TEST_SIGNING_SECRET })
}

/** Signs a test request in as that Clerk user; null leaves it signed out. */
export function as(clerkUserId: string | null, req: request.Test): request.Test {
  return clerkUserId ? req.set(SIGNED_IN_AS, clerkUserId) : req
}

/** Care ranges for test species, where the numbers don't matter. */
export const TEST_CARE = {
  soilMoisturePct: [40, 70],
  airTemperatureF: [65, 85],
  humidityPct: [50, 80],
  dailyLightMol: [6, 15],
} satisfies SpeciesEntry['care']

/** A species for `seedSpecies`, with the test care ranges and, unless given, no cultivars. */
export function testSpecies(
  entry: Omit<SpeciesEntry, 'care' | 'cultivars'> & { cultivars?: string[] },
): SpeciesEntry {
  return { care: TEST_CARE, cultivars: [], ...entry }
}

/** Monstera deliciosa: the species of most test plants. */
export const MONSTERA = testSpecies({
  genus: 'Monstera',
  speciesName: 'deliciosa',
  commonName: 'Monstera',
  growthHabit: 'climbing',
})

/**
 * Deletes every profile, and with them their plants and greenhouses, then adds the test
 * collectors: `user_fern` and `user_moss` have chosen usernames, and `user_new` has signed up but
 * not chosen one yet.
 */
export async function resetCollectors(db: Database) {
  await db.delete(profiles)
  const [fern, moss, newcomer] = await db
    .insert(profiles)
    .values([
      { clerkUserId: 'user_fern', username: 'FernQueen', temperatureUnit: 'celsius' },
      { clerkUserId: 'user_moss', username: 'MossKing', temperatureUnit: 'fahrenheit' },
      { clerkUserId: 'user_new' },
    ])
    .returning()
  if (!fern || !moss || !newcomer) throw new Error('The test collectors could not be added')
  return { fern, moss, newcomer }
}
