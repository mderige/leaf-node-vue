import express, { Router, type Response } from 'express'
import { z } from 'zod'
import {
  photoConfirmRequestSchema,
  photoConfirmResponseSchema,
  photoDeleteResponseSchema,
  photoListResponseSchema,
  photoOrderRequestSchema,
  photoOrderResponseSchema,
  photoUploadRequestResponseSchema,
  photoUploadRequestSchema,
  type PhotoConfirmResponse,
  type PhotoOrderResponse,
  type PhotoUploadRequestResponse,
} from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import type { PhotoStorage } from '../photoStorage/photoStorage.ts'
import {
  attachUploadedPhoto,
  deletePhoto,
  listPhotos,
  reorderPhotos,
  requestPhotoUpload,
} from '../photos.ts'
import { requireOwnedPlant } from './requireOwnedPlant.ts'

const photoIdSchema = z.uuid()

/**
 * A plant's photos, for its owner:
 * - `GET /api/plants/:plantId/photos` lists them, cover first.
 * - `POST /api/plants/:plantId/photo-uploads` issues an upload address (upload step 1).
 * - `POST /api/plants/:plantId/photos` attaches an uploaded file as the last photo (step 3).
 * - `PUT /api/plants/:plantId/photos/order` reorders them all at once; the first is the cover.
 * - `DELETE /api/plants/:plantId/photos/:photoId` deletes one, with its file.
 *
 * Step 2, sending the file, goes wherever the upload address points: in v1 that's our own API
 * (`photoFiles.ts`). Every route goes through `requireOwnedPlant`, so another collector's plant
 * answers 404, exactly like one that doesn't exist.
 */
export function photosRouter({ db, storage }: { db: Database; storage: PhotoStorage }) {
  const router = Router()

  router.get('/plants/:plantId/photos', async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return
    const photos = await listPhotos(db, storage, owned.plant.id)
    res.json(photoListResponseSchema.parse({ photos }))
  })

  router.post('/plants/:plantId/photo-uploads', express.json(), async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const body = photoUploadRequestSchema.safeParse(req.body)
    if (!body.success) {
      sendUploadRequest(res, 400, { status: 'invalid', errors: z.flattenError(body.error) })
      return
    }
    const answer = await requestPhotoUpload(db, storage, {
      profileId: owned.profile.id,
      plantId: owned.plant.id,
      ...body.data,
    })
    sendUploadRequest(res, answer.status === 'ready' ? 201 : 409, answer)
  })

  router.post('/plants/:plantId/photos', express.json(), async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const body = photoConfirmRequestSchema.safeParse(req.body)
    if (!body.success) {
      sendConfirm(res, 400, { status: 'invalid', errors: z.flattenError(body.error) })
      return
    }
    const answer = await attachUploadedPhoto(db, storage, {
      profileId: owned.profile.id,
      plantId: owned.plant.id,
      uploadId: body.data.uploadId,
    })
    const status = {
      attached: 201,
      'not-uploaded': 409,
      invalid: 400,
      'limit-reached': 409,
      'not-found': 404,
    }
    sendConfirm(res, status[answer.status], answer)
  })

  router.put('/plants/:plantId/photos/order', express.json(), async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const body = photoOrderRequestSchema.safeParse(req.body)
    if (!body.success) {
      sendOrder(res, 400, { status: 'invalid', errors: z.flattenError(body.error) })
      return
    }
    const answer = await reorderPhotos(db, storage, owned.plant.id, body.data.photoIds)
    sendOrder(res, answer.status === 'reordered' ? 200 : 400, answer)
  })

  router.delete('/plants/:plantId/photos/:photoId', async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const photoId = photoIdSchema.safeParse(req.params.photoId)
    const photos = photoId.success
      ? await deletePhoto(db, storage, owned.plant.id, photoId.data)
      : null
    res
      .status(photos ? 200 : 404)
      .json(
        photoDeleteResponseSchema.parse(
          photos ? { status: 'deleted', photos } : { status: 'not-found' },
        ),
      )
  })

  return router
}

function sendUploadRequest(res: Response, status: number, body: PhotoUploadRequestResponse) {
  res.status(status).json(photoUploadRequestResponseSchema.parse(body))
}

function sendConfirm(res: Response, status: number, body: PhotoConfirmResponse) {
  res.status(status).json(photoConfirmResponseSchema.parse(body))
}

function sendOrder(res: Response, status: number, body: PhotoOrderResponse) {
  res.status(status).json(photoOrderResponseSchema.parse(body))
}
