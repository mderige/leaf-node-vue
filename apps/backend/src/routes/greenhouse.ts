import express, { Router } from 'express'
import { z } from 'zod'
import type { ZodOpenApiPathsObject } from 'zod-openapi'
import {
  greenhouseLayoutSaveSchema,
  greenhouseSaveResponseSchema,
  greenhouseSchema,
} from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { loadOwnGreenhouse, saveGreenhouseLayout } from '../greenhouse.ts'
import { documentAnswers, jsonBody } from '../openapi/describe.ts'
import type { PhotoStorage } from '../photoStorage/photoStorage.ts'
import { collectorGuard, requireCollector } from './requireProfile.ts'
import { responder } from './responder.ts'

const sendGreenhouse = responder(greenhouseSchema, 200)
const sendSaved = responder(greenhouseSaveResponseSchema, {
  saved: 200,
  invalid: 400,
  'version-conflict': 409,
})

export const greenhousePaths: ZodOpenApiPathsObject = {
  '/api/greenhouse': {
    get: {
      operationId: 'getGreenhouse',
      summary: 'The signed-in collector’s own greenhouse, created on first use',
      tags: ['Greenhouse'],
      responses: documentAnswers(sendGreenhouse, collectorGuard),
    },
  },
  '/api/greenhouse/layout': {
    put: {
      operationId: 'saveGreenhouseLayout',
      summary: 'Save the whole layout, based on the version it was loaded at',
      tags: ['Greenhouse'],
      requestBody: jsonBody(greenhouseLayoutSaveSchema),
      responses: documentAnswers(sendSaved, collectorGuard),
    },
  },
}

/**
 * The signed-in collector's own greenhouse. Owner only: the public view (a later step) gets its
 * own route and shape, so private details can't leak through these.
 * - `GET /api/greenhouse` returns it, creating it on first use.
 * - `PUT /api/greenhouse/layout` saves the whole layout (see `saveGreenhouseLayout`).
 */
export function greenhouseRouter({ db, storage }: { db: Database; storage: PhotoStorage }) {
  const router = Router()

  router.get('/greenhouse', async (req, res) => {
    const signedIn = await requireCollector(db, req, res)
    if (!signedIn) return
    sendGreenhouse(res, await loadOwnGreenhouse(db, storage, signedIn.profile))
  })

  router.put('/greenhouse/layout', express.json(), async (req, res) => {
    const signedIn = await requireCollector(db, req, res)
    if (!signedIn) return

    const body = greenhouseLayoutSaveSchema.safeParse(req.body)
    if (!body.success) {
      sendSaved(res, { status: 'invalid', errors: z.flattenError(body.error) })
      return
    }
    sendSaved(res, await saveGreenhouseLayout(db, storage, signedIn.profile, body.data))
  })

  return router
}
