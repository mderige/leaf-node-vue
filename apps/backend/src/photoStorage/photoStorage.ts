import type { PhotoContentType } from '@leaf-node/shared'
import type { Database } from '../db/client.ts'

/**
 * The photo storage connection point: the only place that knows where photo files live. The rest
 * of the app asks it to save a file, give a link to view it, and delete it, and refers to files
 * only by storage key, never by where they are.
 *
 * v1 keeps the files in PostgreSQL (`postgres.ts`), and our own API receives and serves them
 * (`routes/photoFiles.ts`). After v1 an S3 version replaces it, chosen in `server.ts`:
 * - `uploadAddress` returns a short-lived S3 upload link instead of our own API's address, so the
 *   browser sends files straight to S3. Our API never sees the file then, so the confirm step
 *   has to check the stored file's size and first bytes itself.
 * - `viewLink` returns a signed link (through Cloudflare) instead of our own API's address.
 * - `delete` deletes the S3 objects, and `within` can't join a database transaction, so it
 *   deletes once the transaction has committed.
 * - `save`, `read`, `routes/photoFiles.ts` and the `photo_files` table go.
 */
export interface PhotoStorage {
  /**
   * Where the browser sends a new photo's file, and how. The address must work once, only until
   * `expiresAt`, and only for a file of the declared type.
   */
  uploadAddress(upload: PendingUpload): UploadAddress

  /** Stores a file under its storage key, replacing nothing: keys are never reused. */
  save(storageKey: string, file: PhotoFile): Promise<void>

  /** A stored file, for our own API to serve, or null if there isn't one. */
  read(storageKey: string): Promise<PhotoFile | null>

  /** Where the browser shows a photo from. Whoever opens the link must still be allowed to see it. */
  viewLink(photo: PhotoLocation): string

  /** Deletes files. Keys without a file are skipped, so deleting twice is harmless. */
  delete(storageKeys: readonly string[]): Promise<void>

  /**
   * This storage working inside a database transaction, so that files are saved or deleted
   * together with the rows that point at them: if the transaction rolls back, so do they.
   */
  within(transaction: Database): PhotoStorage
}

export interface PhotoFile {
  contentType: PhotoContentType
  bytes: Buffer
}

export interface PendingUpload {
  id: string
  storageKey: string
  contentType: PhotoContentType
  expiresAt: Date
}

export interface UploadAddress {
  url: string
  method: 'PUT'
  headers: Record<string, string>
}

/** What a view link may need: S3 needs only the key; our own API serves photos by plant and id. */
export interface PhotoLocation {
  id: string
  plantId: string
  storageKey: string
}
