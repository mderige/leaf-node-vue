import type { Request, Response } from 'express'
import { getAuth } from '@clerk/express'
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
