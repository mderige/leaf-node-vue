import express, { Router } from 'express'
import { z } from 'zod'
import type { ZodOpenApiPathsObject } from 'zod-openapi'
import {
  PHOTO_LIMIT_PER_PLANT,
  photoConfirmRequestSchema,
  photoConfirmResponseSchema,
  photoDeleteResponseSchema,
  photoListResponseSchema,
  photoOrderRequestSchema,
  photoOrderResponseSchema,
  photoUploadRequestResponseSchema,
  photoUploadRequestSchema,
} from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { documentAnswers, jsonBody, plantPath } from '../openapi/describe.ts'
import type { PhotoStorage } from '../photoStorage/photoStorage.ts'
import {
  attachUploadedPhoto,
  deletePhoto,
  listPhotos,
  reorderPhotos,
  requestPhotoUpload,
} from '../photos.ts'
import { ownedPlantGuard, requireOwnedPlant } from './requireOwnedPlant.ts'
import { responder } from './responder.ts'

const photoIdSchema = z.uuid()

const sendPhotos = responder(photoListResponseSchema, 200)
const sendUploadRequest = responder(photoUploadRequestResponseSchema, {
  ready: 201,
  invalid: 400,
  'limit-reached': 409,
})
const sendConfirm = responder(photoConfirmResponseSchema, {
  attached: 201,
  invalid: 400,
  'not-found': 404,
  'not-uploaded': 409,
  'limit-reached': 409,
})
const sendOrder = responder(photoOrderResponseSchema, { reordered: 200, invalid: 400 })
const sendDeleted = responder(photoDeleteResponseSchema, { deleted: 200, 'not-found': 404 })

export const photosPaths: ZodOpenApiPathsObject = {
  '/api/plants/{plantId}/photos': {
    get: {
      operationId: 'listPhotos',
      summary: 'A plant’s photos, cover first, and the most it can have',
      tags: ['Photos'],
      requestParams: { path: plantPath },
      responses: documentAnswers(sendPhotos, ownedPlantGuard),
    },
    post: {
      operationId: 'attachPhoto',
      summary: 'Upload step 3: attach an uploaded file as the plant’s last photo',
      tags: ['Photos'],
      requestParams: { path: plantPath },
      requestBody: jsonBody(photoConfirmRequestSchema),
      responses: documentAnswers(sendConfirm, ownedPlantGuard),
    },
  },
  '/api/plants/{plantId}/photo-uploads': {
    post: {
      operationId: 'requestPhotoUpload',
      summary: 'Upload step 1: get an address to send a photo file to',
      tags: ['Photos'],
      requestParams: { path: plantPath },
      requestBody: jsonBody(photoUploadRequestSchema),
      responses: documentAnswers(sendUploadRequest, ownedPlantGuard),
    },
  },
  '/api/plants/{plantId}/photos/order': {
    put: {
      operationId: 'reorderPhotos',
      summary: 'Put all of a plant’s photos in a new order; the first is the cover',
      tags: ['Photos'],
      requestParams: { path: plantPath },
      requestBody: jsonBody(photoOrderRequestSchema),
      responses: documentAnswers(sendOrder, ownedPlantGuard),
    },
  },
  '/api/plants/{plantId}/photos/{photoId}': {
    delete: {
      operationId: 'deletePhoto',
      summary: 'Delete one of a plant’s photos, with its file',
      tags: ['Photos'],
      requestParams: { path: plantPath.extend({ photoId: photoIdSchema }) },
      responses: documentAnswers(sendDeleted, ownedPlantGuard),
    },
  },
}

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
    sendPhotos(res, { photos, limit: PHOTO_LIMIT_PER_PLANT })
  })

  router.post('/plants/:plantId/photo-uploads', express.json(), async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const body = photoUploadRequestSchema.safeParse(req.body)
    if (!body.success) {
      sendUploadRequest(res, { status: 'invalid', errors: z.flattenError(body.error) })
      return
    }
    const answer = await requestPhotoUpload(db, storage, {
      profileId: owned.profile.id,
      plantId: owned.plant.id,
      ...body.data,
    })
    sendUploadRequest(res, answer)
  })

  router.post('/plants/:plantId/photos', express.json(), async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const body = photoConfirmRequestSchema.safeParse(req.body)
    if (!body.success) {
      sendConfirm(res, { status: 'invalid', errors: z.flattenError(body.error) })
      return
    }
    const answer = await attachUploadedPhoto(db, storage, {
      profileId: owned.profile.id,
      plantId: owned.plant.id,
      uploadId: body.data.uploadId,
    })
    sendConfirm(res, answer)
  })

  router.put('/plants/:plantId/photos/order', express.json(), async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const body = photoOrderRequestSchema.safeParse(req.body)
    if (!body.success) {
      sendOrder(res, { status: 'invalid', errors: z.flattenError(body.error) })
      return
    }
    sendOrder(res, await reorderPhotos(db, storage, owned.plant.id, body.data.photoIds))
  })

  router.delete('/plants/:plantId/photos/:photoId', async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const photoId = photoIdSchema.safeParse(req.params.photoId)
    const photos = photoId.success
      ? await deletePhoto(db, storage, owned.plant.id, photoId.data)
      : null
    sendDeleted(res, photos ? { status: 'deleted', photos } : { status: 'not-found' })
  })

  return router
}
