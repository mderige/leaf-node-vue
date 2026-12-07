import { z } from 'zod'
import { validationErrorsSchema } from './text.ts'

// ---------------------------------------------------------------------------------------------
// Limits
// ---------------------------------------------------------------------------------------------

/** The most photos one plant can have. */
export const PHOTO_LIMIT_PER_PLANT = 10

const MEGABYTE = 1024 * 1024

/** The largest photo the API accepts: the file as uploaded, after the browser has re-saved it. */
export const PHOTO_MAX_BYTES = 10 * MEGABYTE

/**
 * The largest file the browser will try to prepare. Bigger files are refused before processing,
 * so decoding a huge image can't freeze the page.
 */
export const PHOTO_MAX_ORIGINAL_BYTES = 30 * MEGABYTE

/** The file types the API stores. HEIC photos are converted to JPEG in the browser first. */
export const PHOTO_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export type PhotoContentType = (typeof PHOTO_CONTENT_TYPES)[number]

/** How long an upload address can be used for. */
export const PHOTO_UPLOAD_TTL_MINUTES = 15

export const PHOTO_LIMIT_MESSAGE = `A plant can have at most ${PHOTO_LIMIT_PER_PLANT} photos.`
export const PHOTO_TOO_LARGE_MESSAGE = 'Photos can be at most 10 MB.'
export const PHOTO_TYPE_MESSAGE = 'Photos must be JPEG, PNG or WebP files.'

export const photoContentTypeSchema = z.enum(PHOTO_CONTENT_TYPES, { error: PHOTO_TYPE_MESSAGE })

/** A photo's size in bytes, from 1 byte to 10 MB. */
export const photoSizeSchema = z
  .number({ error: 'Send the photo’s size in bytes.' })
  .int({ error: 'Send the photo’s size in whole bytes.' })
  .min(1, { error: 'The photo is empty.' })
  .max(PHOTO_MAX_BYTES, { error: PHOTO_TOO_LARGE_MESSAGE })

// ---------------------------------------------------------------------------------------------
// Photos
// ---------------------------------------------------------------------------------------------

/**
 * One of a plant's photos, in the plant's order: position 0 is the cover. `url` is where the
 * browser shows it from; it comes from the photo storage, so it may point somewhere else later.
 */
export const photoSchema = z.object({
  id: z.uuid(),
  position: z.number().int().min(0),
  contentType: photoContentTypeSchema,
  sizeBytes: z.number().int().positive(),
  url: z.string().min(1),
  createdAt: z.iso.datetime(),
})
export type Photo = z.infer<typeof photoSchema>

/** A plant's cover photo, as plant responses carry it: the first photo, or null. */
export const coverPhotoSchema = z.object({ id: z.uuid(), url: z.string().min(1) })
export type CoverPhoto = z.infer<typeof coverPhotoSchema>

const notFound = z.object({ status: z.literal('not-found') })
const limitReached = z.object({ status: z.literal('limit-reached'), limit: z.number().int() })
const invalid = z.object({ status: z.literal('invalid'), errors: validationErrorsSchema })

/** The answer from `GET /api/plants/:plantId/photos`: the plant's photos, cover first. */
export const photoListResponseSchema = z.object({ photos: z.array(photoSchema) })
export type PhotoListResponse = z.infer<typeof photoListResponseSchema>

// ---------------------------------------------------------------------------------------------
// Uploading: 1. request an address, 2. send the file there, 3. confirm
// ---------------------------------------------------------------------------------------------

/** Step 1, `POST /api/plants/:plantId/photo-uploads`: what the browser is about to send. */
export const photoUploadRequestSchema = z.strictObject({
  contentType: photoContentTypeSchema,
  sizeBytes: photoSizeSchema,
})
export type PhotoUploadRequest = z.infer<typeof photoUploadRequestSchema>

/**
 * Where to send the file, and how. In v1 the address is on our own API; after the move to S3 it
 * will be a short-lived S3 upload link. Either way the browser sends the file with `method` and
 * exactly these `headers`. The address works once, until `expiresAt`.
 */
export const photoUploadAddressSchema = z.object({
  uploadId: z.uuid(),
  url: z.string().min(1),
  method: z.literal('PUT'),
  headers: z.record(z.string(), z.string()),
  expiresAt: z.iso.datetime(),
})
export type PhotoUploadAddress = z.infer<typeof photoUploadAddressSchema>

/**
 * The answer to step 1:
 * - `ready` (201): send the file to the address.
 * - `invalid` (400): the type or size isn't accepted.
 * - `limit-reached` (409): the plant has 10 photos, counting uploads still in progress.
 * - `not-found` (404): no such plant of the collector's.
 */
export const photoUploadRequestResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ready'), upload: photoUploadAddressSchema }),
  invalid,
  limitReached,
  notFound,
])
export type PhotoUploadRequestResponse = z.infer<typeof photoUploadRequestResponseSchema>

/**
 * The answer to step 2, sending the file to a v1 upload address (`PUT /api/photo-uploads/:id`):
 * - `uploaded` (200): stored; confirm it next.
 * - `invalid` (400): the file isn't the type or size that was declared, or isn't JPEG, PNG or WebP.
 * - `too-large` (413): over 10 MB.
 * - `used` (409): this address already received a file.
 * - `expired` (410): the address is more than 15 minutes old.
 * - `not-found` (404): no such upload address of the collector's.
 */
export const photoFileUploadResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('uploaded') }),
  invalid,
  z.object({ status: z.literal('too-large') }),
  z.object({ status: z.literal('used') }),
  z.object({ status: z.literal('expired') }),
  notFound,
])
export type PhotoFileUploadResponse = z.infer<typeof photoFileUploadResponseSchema>

/** Step 3, `POST /api/plants/:plantId/photos`: attach an uploaded file to the plant. */
export const photoConfirmRequestSchema = z.strictObject({
  uploadId: z.uuid({ error: 'Send the upload’s id.' }),
})
export type PhotoConfirmRequest = z.infer<typeof photoConfirmRequestSchema>

/**
 * The answer to step 3:
 * - `attached` (201): the photo is now the plant's last photo.
 * - `not-uploaded` (409): nothing has been sent to the upload address yet.
 * - `invalid` (400): the stored file isn't the type or size that was declared, so it was discarded.
 * - `limit-reached` (409): the plant already has 10 photos.
 * - `not-found` (404): no such plant, or no such upload for this plant.
 */
export const photoConfirmResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('attached'), photo: photoSchema }),
  z.object({ status: z.literal('not-uploaded') }),
  invalid,
  limitReached,
  notFound,
])
export type PhotoConfirmResponse = z.infer<typeof photoConfirmResponseSchema>

// ---------------------------------------------------------------------------------------------
// Reordering and removing
// ---------------------------------------------------------------------------------------------

/**
 * `PUT /api/plants/:plantId/photos/order`: every one of the plant's photos, once each, in the new
 * order. The first becomes the cover.
 */
export const photoOrderRequestSchema = z.strictObject({
  photoIds: z
    .array(z.uuid({ error: 'Photo ids must be UUIDs.' }), { error: 'Send the photos’ ids.' })
    .min(1, { error: 'Send the photos’ ids.' })
    .max(PHOTO_LIMIT_PER_PLANT, { error: PHOTO_LIMIT_MESSAGE })
    .refine((ids) => new Set(ids).size === ids.length, {
      error: 'List each photo only once.',
    }),
})
export type PhotoOrderRequest = z.infer<typeof photoOrderRequestSchema>

/**
 * The answer to a new order: `reordered` with the photos in their new order, `invalid` (400) when
 * the list isn't exactly the plant's photos, or `not-found`.
 */
export const photoOrderResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('reordered'), photos: z.array(photoSchema) }),
  invalid,
  notFound,
])
export type PhotoOrderResponse = z.infer<typeof photoOrderResponseSchema>

/**
 * The answer from `DELETE /api/plants/:plantId/photos/:photoId`: `deleted` with the photos that
 * remain, renumbered without a gap, or `not-found`.
 */
export const photoDeleteResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('deleted'), photos: z.array(photoSchema) }),
  notFound,
])
export type PhotoDeleteResponse = z.infer<typeof photoDeleteResponseSchema>
