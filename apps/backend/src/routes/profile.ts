import express, { Router, type Response } from 'express'
import { z } from 'zod'
import {
  profileUpdateResponseSchema,
  profileUpdateSchema,
  type ProfileUpdateResponse,
} from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { toProfileResponse, updateProfile } from '../profiles.ts'
import { requireProfile } from './requireProfile.ts'

/**
 * `PATCH /api/me/profile`: the signed-in collector updates their own name, bio, avatar or
 * temperature unit, any of them at once. It only ever changes the profile of whoever is signed in,
 * and refuses any field it doesn't know, the username included.
 */
export function profileRouter({ db }: { db: Database }) {
  const router = Router()

  router.patch('/me/profile', express.json(), async (req, res) => {
    const signedIn = await requireProfile(db, req, res)
    if (!signedIn) return
    if (signedIn.profile.username === null) {
      send(res, 409, { status: 'username-required' })
      return
    }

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

function send(res: Response, status: number, body: ProfileUpdateResponse) {
  res.status(status).json(profileUpdateResponseSchema.parse(body))
}
