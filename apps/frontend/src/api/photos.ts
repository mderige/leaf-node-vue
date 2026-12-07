import {
  photoConfirmResponseSchema,
  photoDeleteResponseSchema,
  photoFileUploadResponseSchema,
  photoListResponseSchema,
  photoOrderResponseSchema,
  photoUploadRequestResponseSchema,
  type Photo,
  type PhotoConfirmResponse,
  type PhotoDeleteResponse,
  type PhotoFileUploadResponse,
  type PhotoOrderResponse,
  type PhotoUploadAddress,
  type PhotoUploadRequest,
  type PhotoUploadRequestResponse,
} from '@leaf-node/shared'
import { apiFetch, check, jsonBody } from './client'
import { plantPath } from './plants'

/** A plant's photos, cover first. */
export async function fetchPhotos(plantId: string): Promise<Photo[]> {
  const response = await apiFetch(`${plantPath(plantId)}/photos`)
  check(response, 'GET /api/plants/:id/photos')
  return photoListResponseSchema.parse(await response.json()).photos
}

/** Upload step 1: an address to send one file to. */
export async function requestPhotoUpload(
  plantId: string,
  request: PhotoUploadRequest,
): Promise<PhotoUploadRequestResponse> {
  const response = await apiFetch(`${plantPath(plantId)}/photo-uploads`, jsonBody('POST', request))
  check(response, 'POST /api/plants/:id/photo-uploads', [400, 404, 409])
  return photoUploadRequestResponseSchema.parse(await response.json())
}

/**
 * Upload step 2: sends the file to its upload address. In v1 the address is on our own API, so
 * the request carries the collector's session; an S3 upload link (after v1) is complete as it is.
 */
export async function sendPhotoFile(
  address: PhotoUploadAddress,
  file: Blob,
): Promise<PhotoFileUploadResponse> {
  const init: RequestInit = { method: address.method, headers: address.headers, body: file }
  const ownApi = address.url.startsWith('/api/')
  const response = ownApi
    ? await apiFetch(address.url.slice('/api'.length), init)
    : await fetch(address.url, init)
  check(response, 'Sending a photo', [400, 404, 409, 410, 413])
  return photoFileUploadResponseSchema.parse(await response.json())
}

/** Upload step 3: attaches the sent file to the plant as its last photo. */
export async function confirmPhoto(
  plantId: string,
  uploadId: string,
): Promise<PhotoConfirmResponse> {
  const response = await apiFetch(`${plantPath(plantId)}/photos`, jsonBody('POST', { uploadId }))
  check(response, 'POST /api/plants/:id/photos', [400, 404, 409])
  return photoConfirmResponseSchema.parse(await response.json())
}

/** Saves a new order for all of the plant's photos; the first is the cover. */
export async function putPhotoOrder(
  plantId: string,
  photoIds: string[],
): Promise<PhotoOrderResponse> {
  const response = await apiFetch(
    `${plantPath(plantId)}/photos/order`,
    jsonBody('PUT', { photoIds }),
  )
  check(response, 'PUT /api/plants/:id/photos/order', [400, 404])
  return photoOrderResponseSchema.parse(await response.json())
}

export async function deletePhoto(plantId: string, photoId: string): Promise<PhotoDeleteResponse> {
  const response = await apiFetch(`${plantPath(plantId)}/photos/${encodeURIComponent(photoId)}`, {
    method: 'DELETE',
  })
  check(response, 'DELETE /api/plants/:id/photos/:photoId', [404])
  return photoDeleteResponseSchema.parse(await response.json())
}
