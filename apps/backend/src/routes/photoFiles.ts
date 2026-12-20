import express, { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import type { ZodOpenApiPathsObject } from 'zod-openapi'
import {
  notFoundSchema,
  PHOTO_CONTENT_TYPES,
  PHOTO_MAX_BYTES,
  photoFileUploadResponseSchema,
} from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { documentAnswers, plantPath } from '../openapi/describe.ts'
import { detectPhotoType } from '../photoFileType.ts'
import { findPhotoRow, findUploadOf, storeUploadedFile } from '../photos.ts'
import type { PhotoStorage } from '../photoStorage/photoStorage.ts'
import { ownedPlantGuard, requireOwnedPlant } from './requireOwnedPlant.ts'
import { collectorGuard, requireCollector } from './requireProfile.ts'
import { responder } from './responder.ts'

const idSchema = z.uuid()

/** How long the collector's own browser may keep a photo. Shared caches never may. */
const PHOTO_CACHE_CONTROL = 'private, max-age=3600'

const readRawBody = express.raw({ type: () => true, limit: PHOTO_MAX_BYTES })
const sendUpload = responder(photoFileUploadResponseSchema, {
  uploaded: 200,
  invalid: 400,
  'not-found': 404,
  used: 409,
  expired: 410,
  'too-large': 413,
})
const sendNotFound = responder(notFoundSchema, 404)

/** A photo file's bytes, in any of the types the API stores. */
const photoFile = Object.fromEntries(
  PHOTO_CONTENT_TYPES.map((type) => [type, { schema: z.string().meta({ format: 'binary' }) }]),
)

export const photoFilesPaths: ZodOpenApiPathsObject = {
  '/api/photo-uploads/{uploadId}': {
    put: {
      operationId: 'uploadPhotoFile',
      summary: 'Upload step 2: send the photo file to the address from step 1',
      description:
        'The file must be the type and size given in step 1, sent with that `Content-Type`.',
      tags: ['Photos'],
      requestParams: { path: z.object({ uploadId: idSchema }) },
      requestBody: { required: true, content: photoFile },
      responses: documentAnswers(sendUpload, collectorGuard),
    },
  },
  '/api/plants/{plantId}/photos/{photoId}/file': {
    get: {
      operationId: 'getPhotoFile',
      summary: 'A photo’s file',
      tags: ['Photos'],
      requestParams: { path: plantPath.extend({ photoId: idSchema }) },
      responses: {
        ...documentAnswers(sendNotFound, ownedPlantGuard),
        200: { description: 'OK', content: photoFile },
      },
    },
  },
}

/**
 * The photo files that pass through our own API in v1:
 * - `PUT /api/photo-uploads/:uploadId` receives a file sent to an upload address (upload step 2).
 * - `GET /api/plants/:plantId/photos/:photoId/file` serves a photo, after checking permission.
 *
 * After the move to S3 the browser sends files to S3 and loads them from there, so this whole
 * router goes (see `photoStorage.ts`).
 */
export function photoFilesRouter({ db, storage }: { db: Database; storage: PhotoStorage }) {
  const router = Router()

  router.put('/photo-uploads/:uploadId', async (req, res) => {
    const signedIn = await requireCollector(db, req, res)
    if (!signedIn) return

    // An address works only for the collector it was issued to; for anyone else it doesn't exist.
    const uploadId = idSchema.safeParse(req.params.uploadId)
    const upload = uploadId.success
      ? await findUploadOf(db, uploadId.data, signedIn.profile.id)
      : undefined
    if (!upload) return sendUpload(res, { status: 'not-found' })
    // Answered before the file is read, so a dead address doesn't cost a 10 MB transfer.
    if (upload.uploadedAt) return sendUpload(res, { status: 'used' })
    if (upload.expiresAt <= new Date()) return sendUpload(res, { status: 'expired' })

    let bytes: Buffer
    try {
      bytes = await readBody(req, res)
    } catch (error) {
      if (isTooLarge(error)) return sendUpload(res, { status: 'too-large' })
      throw error
    }

    const problem = fileProblem(req, bytes, upload)
    if (problem) {
      return sendUpload(res, {
        status: 'invalid',
        errors: { formErrors: [problem], fieldErrors: {} },
      })
    }

    sendUpload(res, { status: await storeUploadedFile(db, storage, upload, bytes) })
  })

  router.get('/plants/:plantId/photos/:photoId/file', async (req, res) => {
    const owned = await requireOwnedPlant(db, req, res)
    if (!owned) return

    const photoId = idSchema.safeParse(req.params.photoId)
    const photo = photoId.success ? await findPhotoRow(db, owned.plant.id, photoId.data) : undefined
    const file = photo && (await storage.read(photo.storageKey))
    if (!file) {
      sendNotFound(res, { status: 'not-found' })
      return
    }

    res.set({
      'Content-Type': file.contentType,
      'Cache-Control': PHOTO_CACHE_CONTROL,
      // The browser must treat the file as exactly the image type stored, never guess.
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
      'Cross-Origin-Resource-Policy': 'same-origin',
    })
    res.send(file.bytes)
  })

  return router
}

/**
 * What's wrong with a file sent to an upload address, or null if nothing: it must be the declared
 * type, by its header and by its contents, and exactly the declared size.
 */
function fileProblem(
  req: Request,
  bytes: Buffer,
  upload: { contentType: string; sizeBytes: number },
): string | null {
  const headerType = req.header('content-type')?.split(';')[0]?.trim().toLowerCase()
  if (headerType !== upload.contentType) {
    return `Send the file as ${upload.contentType}, the type given when the upload was requested.`
  }
  if (bytes.length !== upload.sizeBytes) {
    return 'The file isn’t the size given when the upload was requested.'
  }
  if (detectPhotoType(bytes) !== upload.contentType) {
    return 'The file’s contents don’t match its type. Photos must be JPEG, PNG or WebP files.'
  }
  return null
}

/** The request body, read only now that the address has been checked. */
function readBody(req: Request, res: Response): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    readRawBody(req, res, (error?: unknown) => {
      if (error) reject(error)
      else resolve(Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0))
    })
  })
}

function isTooLarge(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    error.type === 'entity.too.large'
  )
}
