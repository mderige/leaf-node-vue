import type { ProfileRow } from './db/schema.ts'

/**
 * The shared account-status check: whether a collector is suspended, so may read their own content
 * but not change it. Routes that change anything go through `requireActiveCollector`
 * (`routes/requireProfile.ts`), which asks here.
 *
 * PLACEHOLDER until Accounts Step 5, which adds the account status (active, suspended, deleting)
 * to profiles: no collector can be suspended yet, so this always answers false. Step 5 replaces
 * the body with a check of the profile's status; every route that already calls it is then covered.
 */
export function isSuspended(_profile: ProfileRow): boolean {
  return false
}
