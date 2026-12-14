import { eq, inArray } from 'drizzle-orm'
import type { Database } from '../db/client.ts'
import { photoFiles } from '../db/schema.ts'
import type {
  PendingUpload,
  PhotoFile,
  PhotoLocation,
  PhotoStorage,
  UploadAddress,
} from './photoStorage.ts'

/**
 * v1's photo storage: files in the `photo_files` table of our own PostgreSQL database. Our own API
 * receives uploads and serves photos (`routes/photoFiles.ts`), checking permission on every
 * request.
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

  async read(storageKey: string): Promise<PhotoFile | null> {
    const [found] = await this.#db
      .select({ contentType: photoFiles.contentType, bytes: photoFiles.bytes })
      .from(photoFiles)
      .where(eq(photoFiles.storageKey, storageKey))
      .limit(1)
    return found ?? null
  }
}
