import { Router } from 'express'
import { getAuth } from '@clerk/express'
import type { ZodOpenApiPathsObject } from 'zod-openapi'
import { meResponseSchema } from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { documentAnswers } from '../openapi/describe.ts'
import { findProfileByClerkUserId, toProfileResponse } from '../profiles.ts'
import { responder } from './responder.ts'

const send = responder(meResponseSchema, {
  'signed-out': 401,
  'profile-pending': 200,
  ready: 200,
})

export const mePaths: ZodOpenApiPathsObject = {
  '/api/me': {
    get: {
      operationId: 'getMe',
      summary: 'Who the signed-in collector is, with their profile',
      tags: ['Profile'],
      responses: documentAnswers(send),
    },
  },
}

/** `GET /api/me`: the "who am I" endpoint for the signed-in collector. */
export function meRouter({ db }: { db: Database }) {
  const router = Router()

  router.get('/me', async (req, res) => {
    const { isAuthenticated, userId } = getAuth(req)
    if (!isAuthenticated) {
      send(res, { status: 'signed-out' })
      return
    }

    const profile = await findProfileByClerkUserId(db, userId)
    send(
      res,
      profile
        ? { status: 'ready', profile: toProfileResponse(profile) }
        : { status: 'profile-pending' },
    )
  })

  return router
}
