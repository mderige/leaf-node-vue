import express, { Router } from 'express'
import { z } from 'zod'
import type { ZodOpenApiPathsObject } from 'zod-openapi'
import {
  chooseUsernameRequestSchema,
  chooseUsernameResponseSchema,
  errorMessageSchema,
  findUsernameProblem,
  usernameAvailabilitySchema,
  usernameSchema,
} from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { documentAnswers, jsonBody } from '../openapi/describe.ts'
import { chooseUsername, isUsernameAvailable, toProfileResponse } from '../profiles.ts'
import { profileGuard, requireProfile } from './requireProfile.ts'
import { responder } from './responder.ts'

const sendAvailability = responder(usernameAvailabilitySchema, {
  available: 200,
  invalid: 200,
  unavailable: 200,
})
const sendChoice = responder(chooseUsernameResponseSchema, {
  saved: 200,
  invalid: 400,
  unavailable: 409,
  'already-set': 409,
  'profile-pending': 409,
})
const sendMalformed = responder(errorMessageSchema, 400)

/**
 * The document shows the username format, `usernameSchema`, on both routes, though they take any
 * text: a username without it is answered `invalid`, with the reason.
 */
const usernameDescription =
  'A username that isn’t 3–30 letters, numbers, underscores and hyphens is answered `invalid`, with the reason. Taken, reserved and retired usernames are all `unavailable`.'

export const usernamePaths: ZodOpenApiPathsObject = {
  '/api/me/username-availability': {
    get: {
      operationId: 'checkUsernameAvailability',
      summary: 'Whether the signed-in collector could choose a username',
      description: usernameDescription,
      tags: ['Profile'],
      requestParams: { query: z.object({ username: usernameSchema }) },
      responses: documentAnswers(sendAvailability, profileGuard),
    },
  },
  '/api/me/username': {
    post: {
      operationId: 'chooseUsername',
      summary: 'Set the username and temperature unit, once',
      description: usernameDescription,
      tags: ['Profile'],
      requestBody: jsonBody(
        chooseUsernameRequestSchema
          .extend({ username: usernameSchema })
          .meta({ id: 'ChooseUsernameRequest' }),
      ),
      responses: documentAnswers(sendChoice, sendMalformed, profileGuard),
    },
  },
}

/**
 * Choosing a username, for the signed-in collector:
 * - `GET /api/me/username-availability?username=…` checks a name as they type.
 * - `POST /api/me/username` sets the username and temperature unit, once.
 */
export function usernameRouter({ db }: { db: Database }) {
  const router = Router()

  router.get('/me/username-availability', async (req, res) => {
    if (!(await requireProfile(db, req, res))) return

    const username = typeof req.query.username === 'string' ? req.query.username : ''
    const problem = findUsernameProblem(username)
    sendAvailability(
      res,
      problem
        ? { status: 'invalid', reason: problem }
        : { status: (await isUsernameAvailable(db, username)) ? 'available' : 'unavailable' },
    )
  })

  router.post('/me/username', express.json(), async (req, res) => {
    const signedIn = await requireProfile(db, req, res)
    if (!signedIn) return

    const request = chooseUsernameRequestSchema.safeParse(req.body)
    if (!request.success) {
      sendMalformed(res, { error: 'Invalid request' })
      return
    }
    const problem = findUsernameProblem(request.data.username)
    if (problem) {
      sendChoice(res, { status: 'invalid', reason: problem })
      return
    }

    const result = await chooseUsername(db, signedIn.clerkUserId, request.data)
    sendChoice(
      res,
      result.status === 'saved'
        ? { status: 'saved', profile: toProfileResponse(result.profile) }
        : result,
    )
  })

  return router
}
