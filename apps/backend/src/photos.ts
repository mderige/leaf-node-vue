import { randomUUID } from 'node:crypto'
import { and, asc, count, eq, gt, inArray, lt, sql } from 'drizzle-orm'
import {
  PHOTO_LIMIT_PER_PLANT,
  PHOTO_MAX_BYTES,
  PHOTO_UPLOAD_TTL_MINUTES,
  type Photo,
  type PhotoConfirmResponse,
  type PhotoContentType,
  type PhotoOrderResponse,
  type PhotoUploadRequestResponse,
} from '@leaf-node/shared'
import type { Database } from './db/client.ts'
import {
  photoUploads,
  plantPhotos,
  plants,
  type PhotoUploadRow,
  type PlantPhotoRow,
} from './db/schema.ts'
import type { PhotoStorage } from './photoStorage/photoStorage.ts'

/**
 * A plant's photos, and the three upload steps: request an address, receive the file, confirm.
 * Callers must have checked that the collector owns the plant (`requireOwnedPlant`).
 *
 * Every change to a plant's photos first locks the plant's row, so changes to one plant happen
 * one at a time: two tabs can't both take the 10th place, and positions stay 0, 1, 2… without
 * gaps or repeats.
 */

export function toPhotoResponse(row: PlantPhotoRow, storage: PhotoStorage): Photo {
  return {
    id: row.id,
    position: row.position,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    url: storage.viewLink(row),
    createdAt: row.createdAt.toISOString(),
  }
}

/** Waits for, then holds until the transaction ends, the right to change the plant's photos. */
async function lockPlant(tx: Database, plantId: string): Promise<void> {
  await tx.select({ id: plants.id }).from(plants).where(eq(plants.id, plantId)).for('update')
}

async function attachedCount(tx: Database, plantId: string): Promise<number> {
  const [row] = await tx
    .select({ total: count() })
    .from(plantPhotos)
    .where(eq(plantPhotos.plantId, plantId))
  return row?.total ?? 0
}

/** Upload addresses issued for the plant that can still be used or confirmed. */
async function pendingUploadCount(tx: Database, plantId: string): Promise<number> {
  const [row] = await tx
    .select({ total: count() })
    .from(photoUploads)
    .where(and(eq(photoUploads.plantId, plantId), gt(photoUploads.expiresAt, sql`now()`)))
  return row?.total ?? 0
}

/** The plant's photos, cover first. */
export async function listPhotos(
  db: Database,
  storage: PhotoStorage,
  plantId: string,
): Promise<Photo[]> {
  const rows = await db
    .select()
    .from(plantPhotos)
    .where(eq(plantPhotos.plantId, plantId))
    .orderBy(asc(plantPhotos.position))
  return rows.map((row) => toPhotoResponse(row, storage))
}

/** One of the plant's photos, or undefined if it isn't one of them. */
export async function findPhotoRow(
  db: Database,
  plantId: string,
  photoId: string,
): Promise<PlantPhotoRow | undefined> {
  const [row] = await db
    .select()
    .from(plantPhotos)
    .where(and(eq(plantPhotos.id, photoId), eq(plantPhotos.plantId, plantId)))
    .limit(1)
  return row
}

// ---------------------------------------------------------------------------------------------
// Step 1: an upload address
// ---------------------------------------------------------------------------------------------

/**
 * Issues an upload address for one file, valid for 15 minutes, if the plant has room: its photos
 * plus the addresses already issued and still valid must be fewer than 10, so uploads in several
 * tabs can't together go over the limit.
 */
export async function requestPhotoUpload(
  db: Database,
  storage: PhotoStorage,
  request: { profileId: string; plantId: string; contentType: PhotoContentType; sizeBytes: number },
): Promise<Exclude<PhotoUploadRequestResponse, { status: 'invalid' | 'not-found' }>> {
  return db.transaction(async (tx) => {
    await lockPlant(tx, request.plantId)
    const taken =
      (await attachedCount(tx, request.plantId)) + (await pendingUploadCount(tx, request.plantId))
    if (taken >= PHOTO_LIMIT_PER_PLANT) {
      return { status: 'limit-reached', limit: PHOTO_LIMIT_PER_PLANT }
    }

    const [upload] = await tx
      .insert(photoUploads)
      .values({
        ...request,
        storageKey: `plant-photos/${randomUUID()}`,
        expiresAt: sql`now() + make_interval(mins => ${PHOTO_UPLOAD_TTL_MINUTES})`,
      })
      .returning()
    if (!upload) throw new Error('The upload address could not be saved')

    return {
      status: 'ready',
      upload: {
        uploadId: upload.id,
        ...storage.uploadAddress(upload),
        expiresAt: upload.expiresAt.toISOString(),
      },
    }
  })
}

/** An upload address, if it was issued to this collector. */
export async function findUploadOf(
  db: Database,
  uploadId: string,
  profileId: string,
): Promise<PhotoUploadRow | undefined> {
  const [row] = await db
    .select()
    .from(photoUploads)
    .where(and(eq(photoUploads.id, uploadId), eq(photoUploads.profileId, profileId)))
    .limit(1)
  return row
}

// ---------------------------------------------------------------------------------------------
// Step 2: the file, sent to a v1 upload address
// ---------------------------------------------------------------------------------------------

/**
 * Stores the file sent to an upload address, which must not have been used and must not have
 * expired. Marking the address used and storing the file happen together, so a file is stored at
 * most once per address even when two arrive at the same moment. The file itself must already
 * have been checked against the address.
 */
export async function storeUploadedFile(
  db: Database,
  storage: PhotoStorage,
  upload: PhotoUploadRow,
  bytes: Buffer,
): Promise<'uploaded' | 'used' | 'expired'> {
  return db.transaction(async (tx) => {
    const [claimed] = await tx
      .update(photoUploads)
      .set({ uploadedAt: sql`now()` })
      .where(
        and(
          eq(photoUploads.id, upload.id),
          sql`${photoUploads.uploadedAt} is null`,
          gt(photoUploads.expiresAt, sql`now()`),
        ),
      )
      .returning({ id: photoUploads.id })
    if (!claimed) {
      const [now] = await tx.select().from(photoUploads).where(eq(photoUploads.id, upload.id))
      return now?.uploadedAt ? 'used' : 'expired'
    }
    await storage.within(tx).save(upload.storageKey, { contentType: upload.contentType, bytes })
    return 'uploaded'
  })
}

// ---------------------------------------------------------------------------------------------
// Step 3: attaching the file to the plant
// ---------------------------------------------------------------------------------------------

/**
 * Attaches an uploaded file to the plant as its last photo, checking the limit again and that the
 * stored file is what was declared. The upload address is used up: its row is deleted, so every
 * row left in `photo_uploads` is an upload not attached to a plant.
 */
export async function attachUploadedPhoto(
  db: Database,
  storage: PhotoStorage,
  { profileId, plantId, uploadId }: { profileId: string; plantId: string; uploadId: string },
): Promise<PhotoConfirmResponse> {
  return db.transaction(async (tx) => {
    await lockPlant(tx, plantId)
    const files = storage.within(tx)

    const [upload] = await tx
      .select()
      .from(photoUploads)
      .where(
        and(
          eq(photoUploads.id, uploadId),
          eq(photoUploads.plantId, plantId),
          eq(photoUploads.profileId, profileId),
        ),
      )
      .limit(1)
    if (!upload) return { status: 'not-found' }

    const stored = upload.uploadedAt ? await files.describe(upload.storageKey) : null
    if (!stored) return { status: 'not-uploaded' }

    if (stored.contentType !== upload.contentType || stored.sizeBytes > PHOTO_MAX_BYTES) {
      await files.delete([upload.storageKey])
      await tx.delete(photoUploads).where(eq(photoUploads.id, upload.id))
      return {
        status: 'invalid',
        errors: {
          formErrors: ['The uploaded file isn’t the photo that was declared.'],
          fieldErrors: {},
        },
      }
    }

    const position = await attachedCount(tx, plantId)
    if (position >= PHOTO_LIMIT_PER_PLANT) {
      return { status: 'limit-reached', limit: PHOTO_LIMIT_PER_PLANT }
    }

    const [photo] = await tx
      .insert(plantPhotos)
      .values({
        plantId,
        storageKey: upload.storageKey,
        position,
        sizeBytes: stored.sizeBytes,
        contentType: upload.contentType,
      })
      .returning()
    if (!photo) throw new Error('The photo could not be saved')
    await tx.delete(photoUploads).where(eq(photoUploads.id, upload.id))

    return { status: 'attached', photo: toPhotoResponse(photo, storage) }
  })
}

// ---------------------------------------------------------------------------------------------
// Reordering and deleting
// ---------------------------------------------------------------------------------------------

/**
 * Puts the plant's photos in the given order, which must list each of them exactly once. The
 * first becomes the cover.
 */
export async function reorderPhotos(
  db: Database,
  storage: PhotoStorage,
  plantId: string,
  photoIds: readonly string[],
): Promise<PhotoOrderResponse> {
  return db.transaction(async (tx) => {
    await lockPlant(tx, plantId)
    const current = await tx
      .select({ id: plantPhotos.id, position: plantPhotos.position })
      .from(plantPhotos)
      .where(eq(plantPhotos.plantId, plantId))

    const known = new Set(current.map((photo) => photo.id))
    if (photoIds.length !== current.length || !photoIds.every((id) => known.has(id))) {
      return {
        status: 'invalid',
        errors: {
          formErrors: ['List every one of the plant’s photos once, in their new order.'],
          fieldErrors: {},
        },
      }
    }

    const positionOf = new Map(current.map((photo) => [photo.id, photo.position]))
    for (const [position, id] of photoIds.entries()) {
      if (positionOf.get(id) === position) continue
      await tx.update(plantPhotos).set({ position }).where(eq(plantPhotos.id, id))
    }
    return { status: 'reordered', photos: await listPhotos(tx, storage, plantId) }
  })
}

/**
 * Deletes one of the plant's photos and its file together, and closes the gap in the order.
 * Returns the photos that remain, or null if the photo isn't one of the plant's.
 */
export async function deletePhoto(
  db: Database,
  storage: PhotoStorage,
  plantId: string,
  photoId: string,
): Promise<Photo[] | null> {
  return db.transaction(async (tx) => {
    await lockPlant(tx, plantId)
    const [deleted] = await tx
      .delete(plantPhotos)
      .where(and(eq(plantPhotos.id, photoId), eq(plantPhotos.plantId, plantId)))
      .returning()
    if (!deleted) return null

    await storage.within(tx).delete([deleted.storageKey])
    await tx
      .update(plantPhotos)
      .set({ position: sql`${plantPhotos.position} - 1` })
      .where(and(eq(plantPhotos.plantId, plantId), gt(plantPhotos.position, deleted.position)))
    return listPhotos(tx, storage, plantId)
  })
}

/**
 * Deletes the files of plants about to be deleted: their photos' and any uploads in progress. The
 * rows themselves go with the plants. Call it in the same transaction that deletes the plants,
 * with `storage.within(tx)`, so the plants and their files go together.
 */
export async function deletePhotoFilesOfPlants(
  tx: Database,
  storage: PhotoStorage,
  plantIds: readonly string[],
): Promise<void> {
  if (plantIds.length === 0) return
  const ids = [...plantIds]
  const photoKeys = await tx
    .select({ key: plantPhotos.storageKey })
    .from(plantPhotos)
    .where(inArray(plantPhotos.plantId, ids))
  const uploadKeys = await tx
    .select({ key: photoUploads.storageKey })
    .from(photoUploads)
    .where(inArray(photoUploads.plantId, ids))
  await storage.delete([...photoKeys, ...uploadKeys].map((row) => row.key))
}

// ---------------------------------------------------------------------------------------------
// Cleaning up
// ---------------------------------------------------------------------------------------------

/** How old an upload never attached to a plant must be before the cleanup job deletes it. */
export const ABANDONED_UPLOAD_HOURS = 24

/**
 * Deletes uploads never attached to a plant that are more than 24 hours old: their upload
 * addresses, used or not, and any files sent to them. Attached photos are never touched.
 */
export async function deleteAbandonedUploads(
  db: Database,
  storage: PhotoStorage,
): Promise<{ uploadsDeleted: number; filesDeleted: number }> {
  return db.transaction(async (tx) => {
    const deleted = await tx
      .delete(photoUploads)
      .where(
        lt(photoUploads.createdAt, sql`now() - make_interval(hours => ${ABANDONED_UPLOAD_HOURS})`),
      )
      .returning({ storageKey: photoUploads.storageKey, uploadedAt: photoUploads.uploadedAt })

    const sent = deleted.filter((upload) => upload.uploadedAt).map((upload) => upload.storageKey)
    // An attached photo's upload row is deleted when it's attached, but never risk its file.
    const attached =
      sent.length === 0
        ? new Set<string>()
        : new Set(
            (
              await tx
                .select({ key: plantPhotos.storageKey })
                .from(plantPhotos)
                .where(inArray(plantPhotos.storageKey, sent))
            ).map((row) => row.key),
          )
    const abandoned = sent.filter((key) => !attached.has(key))
    await storage.within(tx).delete(abandoned)
    return { uploadsDeleted: deleted.length, filesDeleted: abandoned.length }
  })
}
