import express, { Router } from 'express'
import { z } from 'zod'
import {
  careLogDeleteResponseSchema,
  careLogEntryInputSchema,
  careLogResponseSchema,
  careLogSaveResponseSchema,
} from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { addCareLogEntry, deleteCareLogEntry, listCareLog, updateCareLogEntry } from '../careLog.ts'
import { requireOwnedPlant } from './requireOwnedPlant.ts'
import { responder } from './responder.ts'

const entryIdSchema = z.uuid()

const sendSaved = responder(careLogSaveResponseSchema)
const sendDeleted = responder(careLogDeleteResponseSchema)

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
    const entries = await listCareLog(db, owned.plant.id)
    res.json(careLogResponseSchema.parse({ entries }))
  })

  router.post('/plants/:plantId/care-log', express.json(), async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const entry = careLogEntryInputSchema.safeParse(req.body)
    if (!entry.success) {
      sendSaved(res, 400, { status: 'invalid', errors: z.flattenError(entry.error) })
      return
    }
    const entries = await addCareLogEntry(db, owned.plant.id, entry.data)
    sendSaved(res, 201, { status: 'saved', entries })
  })

  router.put('/plants/:plantId/care-log/:entryId', express.json(), async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const entry = careLogEntryInputSchema.safeParse(req.body)
    if (!entry.success) {
      sendSaved(res, 400, { status: 'invalid', errors: z.flattenError(entry.error) })
      return
    }
    const entryId = entryIdSchema.safeParse(req.params.entryId)
    const entries = entryId.success
      ? await updateCareLogEntry(db, owned.plant.id, entryId.data, entry.data)
      : null
    sendSaved(
      res,
      entries ? 200 : 404,
      entries ? { status: 'saved', entries } : { status: 'not-found' },
    )
  })

  router.delete('/plants/:plantId/care-log/:entryId', async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const entryId = entryIdSchema.safeParse(req.params.entryId)
    const entries = entryId.success
      ? await deleteCareLogEntry(db, owned.plant.id, entryId.data)
      : null
    sendDeleted(
      res,
      entries ? 200 : 404,
      entries ? { status: 'deleted', entries } : { status: 'not-found' },
    )
  })

  return router
}
