import express, { Router } from 'express'
import { z } from 'zod'
import { profileUpdateResponseSchema, profileUpdateSchema } from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { toProfileResponse, updateProfile } from '../profiles.ts'
import { requireCollector } from './requireProfile.ts'
import { responder } from './responder.ts'

const send = responder(profileUpdateResponseSchema)

/**
 * `PATCH /api/me/profile`: the signed-in collector updates their own name, bio, avatar or
 * temperature unit, any of them at once. It only ever changes the profile of whoever is signed in,
 * and refuses any field it doesn't know, the username included.
 */
export function profileRouter({ db }: { db: Database }) {
  const router = Router()

  router.patch('/me/profile', express.json(), async (req, res) => {
    const signedIn = await requireCollector(db, req, res)
    if (!signedIn) return

    const update = profileUpdateSchema.safeParse(req.body)
    if (!update.success) {
      send(res, 400, { status: 'invalid', errors: z.flattenError(update.error) })
      return
    }

    const updated = await updateProfile(db, signedIn.profile.id, update.data)
    if (!updated) {
      // The profile was removed while the request was in flight.
      send(res, 409, { status: 'profile-pending' })
      return
    }
    send(res, 200, { status: 'saved', profile: toProfileResponse(updated) })
  })

  return router
}
