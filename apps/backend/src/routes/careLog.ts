import express, { Router } from 'express'
import { z } from 'zod'
import type { ZodOpenApiPathsObject } from 'zod-openapi'
import {
  careLogDeleteResponseSchema,
  careLogEntryInputSchema,
  careLogResponseSchema,
  careLogSaveResponseSchema,
} from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { addCareLogEntry, deleteCareLogEntry, listCareLog, updateCareLogEntry } from '../careLog.ts'
import { documentAnswers, jsonBody, plantPath } from '../openapi/describe.ts'
import { ownedPlantGuard, requireOwnedPlant } from './requireOwnedPlant.ts'
import { responder } from './responder.ts'

const entryIdSchema = z.uuid()

const sendLog = responder(careLogResponseSchema, 200)
const sendAdded = responder(careLogSaveResponseSchema, { saved: 201, invalid: 400 })
const sendReplaced = responder(careLogSaveResponseSchema, {
  saved: 200,
  invalid: 400,
  'not-found': 404,
})
const sendDeleted = responder(careLogDeleteResponseSchema, { deleted: 200, 'not-found': 404 })

const entryPath = plantPath.extend({ entryId: entryIdSchema })

export const careLogPaths: ZodOpenApiPathsObject = {
  '/api/plants/{plantId}/care-log': {
    get: {
      operationId: 'listCareLog',
      summary: 'A plant’s care log, newest first',
      tags: ['Care log'],
      requestParams: { path: plantPath },
      responses: documentAnswers(sendLog, ownedPlantGuard),
    },
    post: {
      operationId: 'addCareLogEntry',
      summary: 'Add an entry to a plant’s care log',
      tags: ['Care log'],
      requestParams: { path: plantPath },
      requestBody: jsonBody(careLogEntryInputSchema),
      responses: documentAnswers(sendAdded, ownedPlantGuard),
    },
  },
  '/api/plants/{plantId}/care-log/{entryId}': {
    put: {
      operationId: 'replaceCareLogEntry',
      summary: 'Replace an entry’s type, date and note',
      tags: ['Care log'],
      requestParams: { path: entryPath },
      requestBody: jsonBody(careLogEntryInputSchema),
      responses: documentAnswers(sendReplaced, ownedPlantGuard),
    },
    delete: {
      operationId: 'deleteCareLogEntry',
      summary: 'Delete an entry from a plant’s care log',
      tags: ['Care log'],
      requestParams: { path: entryPath },
      responses: documentAnswers(sendDeleted, ownedPlantGuard),
    },
  },
}

/**
 * A plant's care log, for its owner only:
 * - `GET /api/plants/:plantId/care-log` lists the entries, newest first.
 * - `POST /api/plants/:plantId/care-log` adds an entry.
 * - `PUT /api/plants/:plantId/care-log/:entryId` replaces an entry's type, date and note.
 * - `DELETE /api/plants/:plantId/care-log/:entryId` deletes an entry.
 *
 * Every change answers with the plant's whole care log. Every route goes through
 * `requireOwnedPlant`, so another collector's plant answers 404, exactly like one that doesn't
 * exist; an entry of another plant answers 404 too.
 */
export function careLogRouter({ db }: { db: Database }) {
  const router = Router()

  router.get('/plants/:plantId/care-log', async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return
    sendLog(res, { entries: await listCareLog(db, owned.plant.id) })
  })

  router.post('/plants/:plantId/care-log', express.json(), async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const entry = careLogEntryInputSchema.safeParse(req.body)
    if (!entry.success) {
      sendAdded(res, { status: 'invalid', errors: z.flattenError(entry.error) })
      return
    }
    const entries = await addCareLogEntry(db, owned.plant.id, entry.data)
    sendAdded(res, { status: 'saved', entries })
  })

  router.put('/plants/:plantId/care-log/:entryId', express.json(), async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const entry = careLogEntryInputSchema.safeParse(req.body)
    if (!entry.success) {
      sendReplaced(res, { status: 'invalid', errors: z.flattenError(entry.error) })
      return
    }
    const entryId = entryIdSchema.safeParse(req.params.entryId)
    const entries = entryId.success
      ? await updateCareLogEntry(db, owned.plant.id, entryId.data, entry.data)
      : null
    sendReplaced(res, entries ? { status: 'saved', entries } : { status: 'not-found' })
  })

  router.delete('/plants/:plantId/care-log/:entryId', async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const entryId = entryIdSchema.safeParse(req.params.entryId)
    const entries = entryId.success
      ? await deleteCareLogEntry(db, owned.plant.id, entryId.data)
      : null
    sendDeleted(res, entries ? { status: 'deleted', entries } : { status: 'not-found' })
  })

  return router
}
