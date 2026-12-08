import type { Request, Response } from 'express'
import { getAuth } from '@clerk/express'
import { isSuspended } from '../accountStatus.ts'
import type { Database } from '../db/client.ts'
import { findProfileByClerkUserId } from '../profiles.ts'

/**
 * The signed-in collector's profile, or null once it has answered the request: 401 "signed-out"
 * without a session, 409 "profile-pending" before Clerk's sign-up webhook has created the profile.
 */
export async function requireProfile(db: Database, req: Request, res: Response) {
  const { isAuthenticated, userId } = getAuth(req)
  if (!isAuthenticated) {
    res.status(401).json({ status: 'signed-out' })
    return null
  }
  const profile = await findProfileByClerkUserId(db, userId)
  if (!profile) {
    res.status(409).json({ status: 'profile-pending' })
    return null
  }
  return { clerkUserId: userId, profile }
}

/**
 * Like `requireProfile`, for routes that need a collector who has chosen a username, as every
 * page of the app does: answers 409 "username-required" until they have one.
 */
export async function requireCollector(db: Database, req: Request, res: Response) {
  const signedIn = await requireProfile(db, req, res)
  if (!signedIn) return null
  if (signedIn.profile.username === null) {
    res.status(409).json({ status: 'username-required' })
    return null
  }
  return signedIn
}

/**
 * Like `requireCollector`, for routes that change something: answers 403 "suspended" to a
 * suspended collector, who can still read their own content but not change it. The rule itself
 * is the shared account-status check, `isSuspended`.
 */
export async function requireActiveCollector(db: Database, req: Request, res: Response) {
  const signedIn = await requireCollector(db, req, res)
  if (!signedIn) return null
  if (isSuspended(signedIn.profile)) {
    res.status(403).json({ status: 'suspended' })
    return null
  }
  return signedIn
}
