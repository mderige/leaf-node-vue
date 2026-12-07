import { eq, inArray, sql } from 'drizzle-orm'
import type { Database } from '../db/client.ts'
import { photoFiles } from '../db/schema.ts'
import { detectPhotoType, PHOTO_SIGNATURE_LENGTH } from '../photoFileType.ts'
import type {
  PendingUpload,
  PhotoFile,
  PhotoLocation,
  PhotoStorage,
  StoredFileDetails,
  UploadAddress,
} from './photoStorage.ts'

/**
 * v1's photo storage: files in the `photo_files` table of our own PostgreSQL database. Uploads go
 * to our own API (`PUT /api/photo-uploads/:uploadId`, in `routes/photos.ts`), and photos are served
 * by our own API (`postgresPhotoFilesRouter`), which checks permission on every request.
 *
 * Replaced by an S3 version after v1: see `photoStorage.ts`.
 */
export class PostgresPhotoStorage implements PhotoStorage {
  readonly #db: Database

  constructor(db: Database) {
    this.#db = db
  }

  uploadAddress(upload: PendingUpload): UploadAddress {
    return {
      url: `/api/photo-uploads/${upload.id}`,
      method: 'PUT',
      headers: { 'Content-Type': upload.contentType },
    }
  }

  async save(storageKey: string, file: PhotoFile): Promise<void> {
    await this.#db.insert(photoFiles).values({ storageKey, ...file })
  }

  async describe(storageKey: string): Promise<StoredFileDetails | null> {
    const [found] = await this.#db
      .select({
        sizeBytes: sql<number>`octet_length(${photoFiles.bytes})`.mapWith(Number),
        head: sql<Uint8Array>`substring(${photoFiles.bytes} from 1 for ${PHOTO_SIGNATURE_LENGTH})`,
      })
      .from(photoFiles)
      .where(eq(photoFiles.storageKey, storageKey))
      .limit(1)
    return found ? { sizeBytes: found.sizeBytes, contentType: detectPhotoType(found.head) } : null
  }

  viewLink(photo: PhotoLocation): string {
    return `/api/plants/${photo.plantId}/photos/${photo.id}/file`
  }

  async delete(storageKeys: readonly string[]): Promise<void> {
    if (storageKeys.length === 0) return
    await this.#db.delete(photoFiles).where(inArray(photoFiles.storageKey, [...storageKeys]))
  }

  within(transaction: Database): PostgresPhotoStorage {
    return new PostgresPhotoStorage(transaction)
  }

  /**
   * A stored file, for serving it. Only the v1 storage has this: after the move to S3, browsers
   * load photos from S3 itself.
   */
  async read(storageKey: string): Promise<PhotoFile | null> {
    const [found] = await this.#db
      .select({ contentType: photoFiles.contentType, bytes: photoFiles.bytes })
      .from(photoFiles)
      .where(eq(photoFiles.storageKey, storageKey))
      .limit(1)
    return found ?? null
  }
}
