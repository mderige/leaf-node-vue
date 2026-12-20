import express, { Router } from 'express'
import { z } from 'zod'
import type { ZodOpenApiPathsObject } from 'zod-openapi'
import {
  collectionSummarySchema,
  plantCreateSchema,
  plantDeleteResponseSchema,
  plantListQuerySchema,
  plantListResponseSchema,
  plantResponseSchema,
  plantSaveResponseSchema,
  plantUpdateSchema,
} from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { documentAnswers, jsonBody, plantPath } from '../openapi/describe.ts'
import type { PhotoStorage } from '../photoStorage/photoStorage.ts'
import {
  createPlant,
  deletePlant,
  findPlant,
  findSpeciesProblems,
  listPlantsPage,
  summarizeCollection,
  updatePlant,
} from '../plants.ts'
import { ownedPlantGuard, requireOwnedPlant } from './requireOwnedPlant.ts'
import { collectorGuard, requireCollector } from './requireProfile.ts'
import { responder } from './responder.ts'

const sendList = responder(plantListResponseSchema, { found: 200, invalid: 400, 'not-found': 404 })
const sendSummary = responder(collectionSummarySchema, 200)
const sendCreated = responder(plantSaveResponseSchema, { saved: 201, invalid: 400 })
const sendPlant = responder(plantResponseSchema, { found: 200, 'not-found': 404 })
const sendUpdated = responder(plantSaveResponseSchema, {
  saved: 200,
  invalid: 400,
  'not-found': 404,
})
const sendDeleted = responder(plantDeleteResponseSchema, { deleted: 200, 'not-found': 404 })

export const plantsPaths: ZodOpenApiPathsObject = {
  '/api/plants': {
    get: {
      operationId: 'listPlants',
      summary: 'A page of the signed-in collector’s plants, searched, filtered and sorted',
      tags: ['Plants'],
      requestParams: { query: plantListQuerySchema },
      responses: documentAnswers(sendList, collectorGuard),
    },
    post: {
      operationId: 'createPlant',
      summary: 'Add a plant to the signed-in collector’s collection',
      tags: ['Plants'],
      requestBody: jsonBody(plantCreateSchema),
      responses: documentAnswers(sendCreated, collectorGuard),
    },
  },
  '/api/plants/summary': {
    get: {
      operationId: 'getCollectionSummary',
      summary: 'Statistics for the signed-in collector’s whole collection',
      tags: ['Plants'],
      responses: documentAnswers(sendSummary, collectorGuard),
    },
  },
  '/api/plants/{plantId}': {
    get: {
      operationId: 'getPlant',
      summary: 'One of the signed-in collector’s plants',
      tags: ['Plants'],
      requestParams: { path: plantPath },
      responses: documentAnswers(sendPlant, ownedPlantGuard),
    },
    patch: {
      operationId: 'updatePlant',
      summary: 'Change any of a plant’s fields',
      tags: ['Plants'],
      requestParams: { path: plantPath },
      requestBody: jsonBody(plantUpdateSchema),
      responses: documentAnswers(sendUpdated, ownedPlantGuard),
    },
    delete: {
      operationId: 'deletePlant',
      summary: 'Delete a plant, with its photos and care log',
      tags: ['Plants'],
      requestParams: { path: plantPath },
      responses: documentAnswers(sendDeleted, ownedPlantGuard),
    },
  },
}

/**
 * The signed-in collector's plants:
 * - `GET /api/plants` lists their own plants a page at a time, searched, filtered and sorted as
 *   the query string asks (see `plantListQuerySchema`).
 * - `GET /api/plants/summary` gives the statistics for their whole collection.
 * - `POST /api/plants` adds a plant, always owned by whoever is signed in.
 * - `GET`, `PATCH` and `DELETE /api/plants/:plantId` read, change or delete one of their plants.
 *   Deleting a plant deletes its photos and their files, and its care log, too.
 *
 * Every route about one plant goes through `requireOwnedPlant`, so another collector's plant
 * answers 404, exactly like one that doesn't exist.
 */
export function plantsRouter({ db, storage }: { db: Database; storage: PhotoStorage }) {
  const router = Router()

  router.get('/plants', async (req, res) => {
    const signedIn = await requireCollector(db, req, res)
    if (!signedIn) return

    const options = plantListQuerySchema.safeParse(req.query)
    if (!options.success) {
      sendList(res, { status: 'invalid', errors: z.flattenError(options.error) })
      return
    }
    const page = await listPlantsPage(db, storage, signedIn.profile.id, options.data)
    sendList(res, page ? { status: 'found', ...page } : { status: 'not-found' })
  })

  // Before `/plants/:plantId`, which would otherwise take "summary" for a plant id.
  router.get('/plants/summary', async (req, res) => {
    const signedIn = await requireCollector(db, req, res)
    if (!signedIn) return
    sendSummary(res, await summarizeCollection(db, signedIn.profile.id))
  })

  router.post('/plants', express.json(), async (req, res) => {
    const signedIn = await requireCollector(db, req, res)
    if (!signedIn) return

    const body = plantCreateSchema.safeParse(req.body)
    if (!body.success) {
      sendCreated(res, { status: 'invalid', errors: z.flattenError(body.error) })
      return
    }
    const problems = await findSpeciesProblems(db, {
      speciesId: body.data.speciesId,
      cultivarId: body.data.cultivarId ?? null,
    })
    if (problems) {
      sendCreated(res, { status: 'invalid', errors: { formErrors: [], fieldErrors: problems } })
      return
    }

    const plant = await createPlant(db, storage, signedIn.profile.id, body.data)
    sendCreated(res, { status: 'saved', plant })
  })

  router.get('/plants/:plantId', async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return
    const plant = await findPlant(db, storage, owned.plant.id)
    sendPlant(res, plant ? { status: 'found', plant } : { status: 'not-found' })
  })

  router.patch('/plants/:plantId', express.json(), async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const changes = plantUpdateSchema.safeParse(req.body)
    if (!changes.success) {
      sendUpdated(res, { status: 'invalid', errors: z.flattenError(changes.error) })
      return
    }
    // The cultivar must belong to the species the plant will have, whichever of them changes.
    if (changes.data.speciesId !== undefined || changes.data.cultivarId !== undefined) {
      const problems = await findSpeciesProblems(db, {
        speciesId: changes.data.speciesId ?? owned.plant.speciesId,
        cultivarId:
          changes.data.cultivarId === undefined ? owned.plant.cultivarId : changes.data.cultivarId,
      })
      if (problems) {
        sendUpdated(res, { status: 'invalid', errors: { formErrors: [], fieldErrors: problems } })
        return
      }
    }

    const plant = await updatePlant(db, storage, owned.plant.id, changes.data)
    sendUpdated(res, plant ? { status: 'saved', plant } : { status: 'not-found' })
  })

  router.delete('/plants/:plantId', async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return
    const deleted = await deletePlant(db, storage, owned.plant.id)
    sendDeleted(res, { status: deleted ? 'deleted' : 'not-found' })
  })

  return router
}
