import express, { Router, type Response } from 'express'
import {
  chooseUsernameRequestSchema,
  chooseUsernameResponseSchema,
  findUsernameProblem,
  usernameAvailabilitySchema,
  type ChooseUsernameResponse,
  type UsernameAvailability,
} from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { chooseUsername, isUsernameAvailable, toProfileResponse } from '../profiles.ts'
import { requireProfile } from './requireProfile.ts'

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
    const body: UsernameAvailability = problem
      ? { status: 'invalid', reason: problem }
      : { status: (await isUsernameAvailable(db, username)) ? 'available' : 'unavailable' }
    res.json(usernameAvailabilitySchema.parse(body))
  })

  router.post('/me/username', express.json(), async (req, res) => {
    const signedIn = await requireProfile(db, req, res)
    if (!signedIn) return

    const request = chooseUsernameRequestSchema.safeParse(req.body)
    if (!request.success) {
      res.status(400).json({ error: 'Invalid request' })
      return
    }
    const problem = findUsernameProblem(request.data.username)
    if (problem) {
      send(res, 400, { status: 'invalid', reason: problem })
      return
    }

    const result = await chooseUsername(db, signedIn.clerkUserId, request.data)
    if (result.status === 'saved') {
      send(res, 200, { status: 'saved', profile: toProfileResponse(result.profile) })
    } else {
      send(res, 409, result)
    }
  })

  return router
}

function send(res: Response, status: number, body: ChooseUsernameResponse) {
  res.status(status).json(chooseUsernameResponseSchema.parse(body))
}
