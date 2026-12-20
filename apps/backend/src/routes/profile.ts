import express, { Router } from 'express'
import { z } from 'zod'
import type { ZodOpenApiPathsObject } from 'zod-openapi'
import { profileUpdateResponseSchema, profileUpdateSchema } from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { documentAnswers, jsonBody } from '../openapi/describe.ts'
import { toProfileResponse, updateProfile } from '../profiles.ts'
import { collectorGuard, requireCollector } from './requireProfile.ts'
import { responder } from './responder.ts'

const send = responder(profileUpdateResponseSchema, {
  saved: 200,
  invalid: 400,
  'profile-pending': 409,
})

export const profilePaths: ZodOpenApiPathsObject = {
  '/api/me/profile': {
    patch: {
      operationId: 'updateProfile',
      summary: 'Change the signed-in collector’s name, bio, avatar or temperature unit',
      tags: ['Profile'],
      requestBody: jsonBody(profileUpdateSchema),
      responses: documentAnswers(send, collectorGuard),
    },
  },
}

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
      send(res, { status: 'invalid', errors: z.flattenError(update.error) })
      return
    }

    const updated = await updateProfile(db, signedIn.profile.id, update.data)
    if (!updated) {
      // The profile was removed while the request was in flight.
      send(res, { status: 'profile-pending' })
      return
    }
    send(res, { status: 'saved', profile: toProfileResponse(updated) })
  })

  return router
}
