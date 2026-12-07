import express, { Router, type Response } from 'express'
import { z } from 'zod'
import {
  plantCreateSchema,
  plantDeleteResponseSchema,
  plantListResponseSchema,
  plantResponseSchema,
  plantSaveResponseSchema,
  plantUpdateSchema,
  type PlantSaveResponse,
} from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import type { PhotoStorage } from '../photoStorage/photoStorage.ts'
import {
  createPlant,
  deletePlant,
  findPlant,
  findSpeciesProblems,
  listPlants,
  updatePlant,
} from '../plants.ts'
import { requireOwnedPlant } from './requireOwnedPlant.ts'
import { requireCollector } from './requireProfile.ts'

/**
 * The signed-in collector's plants:
 * - `GET /api/plants` lists their own plants, newest first.
 * - `POST /api/plants` adds a plant, always owned by whoever is signed in.
 * - `GET`, `PATCH` and `DELETE /api/plants/:plantId` read, change or delete one of their plants.
 *   Deleting a plant deletes its photos and their files too.
 *
 * Every route about one plant goes through `requireOwnedPlant`, so another collector's plant
 * answers 404, exactly like one that doesn't exist.
 */
export function plantsRouter({ db, storage }: { db: Database; storage: PhotoStorage }) {
  const router = Router()

  router.get('/plants', async (req, res) => {
    const signedIn = await requireCollector(db, req, res)
    if (!signedIn) return
    const plants = await listPlants(db, storage, signedIn.profile.id)
    res.json(plantListResponseSchema.parse({ plants }))
  })

  router.post('/plants', express.json(), async (req, res) => {
    const signedIn = await requireCollector(db, req, res)
    if (!signedIn) return

    const body = plantCreateSchema.safeParse(req.body)
    if (!body.success) {
      sendSaved(res, 400, { status: 'invalid', errors: z.flattenError(body.error) })
      return
    }
    const problems = await findSpeciesProblems(db, {
      speciesId: body.data.speciesId,
      cultivarId: body.data.cultivarId ?? null,
    })
    if (problems) {
      sendSaved(res, 400, { status: 'invalid', errors: { formErrors: [], fieldErrors: problems } })
      return
    }

    const plant = await createPlant(db, storage, signedIn.profile.id, body.data)
    sendSaved(res, 201, { status: 'saved', plant })
  })

  router.get('/plants/:plantId', async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return
    const plant = await findPlant(db, storage, owned.plant.id)
    res
      .status(plant ? 200 : 404)
      .json(plantResponseSchema.parse(plant ? { status: 'found', plant } : { status: 'not-found' }))
  })

  router.patch('/plants/:plantId', express.json(), async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const changes = plantUpdateSchema.safeParse(req.body)
    if (!changes.success) {
      sendSaved(res, 400, { status: 'invalid', errors: z.flattenError(changes.error) })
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
        sendSaved(res, 400, {
          status: 'invalid',
          errors: { formErrors: [], fieldErrors: problems },
        })
        return
      }
    }

    const plant = await updatePlant(db, storage, owned.plant.id, changes.data)
    sendSaved(res, plant ? 200 : 404, plant ? { status: 'saved', plant } : { status: 'not-found' })
  })

  router.delete('/plants/:plantId', async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return
    const deleted = await deletePlant(db, storage, owned.plant.id)
    res
      .status(deleted ? 200 : 404)
      .json(plantDeleteResponseSchema.parse({ status: deleted ? 'deleted' : 'not-found' }))
  })

  return router
}

function sendSaved(res: Response, status: number, body: PlantSaveResponse) {
  res.status(status).json(plantSaveResponseSchema.parse(body))
}
