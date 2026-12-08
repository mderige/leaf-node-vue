import express, { Router } from 'express'
import { z } from 'zod'
import {
  greenhouseLayoutSaveSchema,
  greenhouseSaveResponseSchema,
  greenhouseSchema,
} from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { loadOwnGreenhouse, saveGreenhouseLayout } from '../greenhouse.ts'
import type { PhotoStorage } from '../photoStorage/photoStorage.ts'
import type { WhenPlantLeavesGreenhouseStep } from '../whenPlantLeavesGreenhouse.ts'
import { requireActiveCollector, requireCollector } from './requireProfile.ts'

/**
 * The signed-in collector's own greenhouse. Owner only: the public view (a later step) gets its
 * own route and shape, so private details can't leak through these.
 * - `GET /api/greenhouse` returns it, creating it on first use.
 * - `PUT /api/greenhouse/layout` saves the whole layout (see `saveGreenhouseLayout`). Refused for
 *   suspended collectors.
 */
export function greenhouseRouter({
  db,
  storage,
  whenPlantLeaves,
}: {
  db: Database
  storage: PhotoStorage
  whenPlantLeaves?: readonly WhenPlantLeavesGreenhouseStep[]
}) {
  const router = Router()

  router.get('/greenhouse', async (req, res) => {
    const signedIn = await requireCollector(db, req, res)
    if (!signedIn) return
    const greenhouse = await loadOwnGreenhouse(db, storage, signedIn.profile)
    res.json(greenhouseSchema.parse(greenhouse))
  })

  router.put('/greenhouse/layout', express.json(), async (req, res) => {
    const signedIn = await requireActiveCollector(db, req, res)
    if (!signedIn) return

    const body = greenhouseLayoutSaveSchema.safeParse(req.body)
    if (!body.success) {
      res.status(400).json(
        greenhouseSaveResponseSchema.parse({
          status: 'invalid',
          errors: z.flattenError(body.error),
        }),
      )
      return
    }

    const answer = await saveGreenhouseLayout(
      db,
      storage,
      signedIn.profile,
      body.data,
      whenPlantLeaves,
    )
    res
      .status(answer.status === 'saved' ? 200 : 409)
      .json(greenhouseSaveResponseSchema.parse(answer))
  })

  return router
}
