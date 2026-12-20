import type { Request, Response } from 'express'
import { z } from 'zod'
import type { Database } from '../db/client.ts'
import { canManagePlant } from '../permissions.ts'
import { findPlantRow } from '../plants.ts'
import { guardAnswerSchema, requireCollector } from './requireProfile.ts'
import { responder } from './responder.ts'

const plantIdSchema = z.uuid()

/** The answers `requireOwnedPlant` refuses a request with. */
export const ownedPlantGuard = responder(guardAnswerSchema, {
  'signed-out': 401,
  'profile-pending': 409,
  'username-required': 409,
  'not-found': 404,
})

/**
 * The shared "must own this plant" check that every route about one plant (`/plants/:plantId`)
 * goes through, rather than each route checking for itself. Returns the signed-in collector and
 * the plant, or null once it has answered the request:
 * - 401, 409 as `requireCollector`, when nobody is signed in or they have no username yet;
 * - 404 "not-found" when the plant doesn't exist *or belongs to someone else*, so the API never
 *   reveals that another collector's plant exists.
 *
 * The ownership rule itself is `canManagePlant`, which moves into the shared permission rules
 * when Accounts Step 4 builds them.
 */
export async function requireOwnedPlant(db: Database, req: Request, res: Response) {
  const signedIn = await requireCollector(db, req, res)
  if (!signedIn) return null

  const plantId = plantIdSchema.safeParse(req.params.plantId)
  const plant = plantId.success ? await findPlantRow(db, plantId.data) : undefined
  if (!plant || !canManagePlant(signedIn.profile, plant)) {
    ownedPlantGuard(res, { status: 'not-found' })
    return null
  }
  return { ...signedIn, plant }
}
