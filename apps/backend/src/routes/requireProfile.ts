import type { Request, Response } from 'express'
import { z } from 'zod'
import { getAuth } from '@clerk/express'
import {
  notFoundSchema,
  profilePendingSchema,
  signedOutSchema,
  usernameRequiredSchema,
} from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { findProfileByClerkUserId } from '../profiles.ts'
import { responder } from './responder.ts'

/** Every answer a guard can refuse a request with. */
export const guardAnswerSchema = z.discriminatedUnion('status', [
  signedOutSchema,
  profilePendingSchema,
  usernameRequiredSchema,
  notFoundSchema,
])

/** The answers `requireProfile` refuses a request with, which every signed-in route can send. */
export const profileGuard = responder(guardAnswerSchema, {
  'signed-out': 401,
  'profile-pending': 409,
})

/** The answers `requireCollector` refuses a request with. */
export const collectorGuard = responder(guardAnswerSchema, {
  'signed-out': 401,
  'profile-pending': 409,
  'username-required': 409,
})

/**
 * The signed-in collector's profile, or null once it has answered the request: 401 "signed-out"
 * without a session, 409 "profile-pending" before Clerk's sign-up webhook has created the profile.
 */
export async function requireProfile(db: Database, req: Request, res: Response) {
  const { isAuthenticated, userId } = getAuth(req)
  if (!isAuthenticated) {
    profileGuard(res, { status: 'signed-out' })
    return null
  }
  const profile = await findProfileByClerkUserId(db, userId)
  if (!profile) {
    profileGuard(res, { status: 'profile-pending' })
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
    collectorGuard(res, { status: 'username-required' })
    return null
  }
  return signedIn
}
