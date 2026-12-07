import { Router } from 'express'
import { getAuth } from '@clerk/express'
import { meResponseSchema, type MeResponse } from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { findProfileByClerkUserId, toProfileResponse } from '../profiles.ts'

/** `GET /api/me`: the "who am I" endpoint for the signed-in collector. */
export function meRouter({ db }: { db: Database }) {
  const router = Router()

  router.get('/me', async (req, res) => {
    const { isAuthenticated, userId } = getAuth(req)
    if (!isAuthenticated) {
      res.status(401).json(meResponseSchema.parse({ status: 'signed-out' } satisfies MeResponse))
      return
    }

    const profile = await findProfileByClerkUserId(db, userId)
    const body: MeResponse = profile
      ? { status: 'ready', profile: toProfileResponse(profile) }
      : { status: 'profile-pending' }
    res.json(meResponseSchema.parse(body))
  })

  return router
}
