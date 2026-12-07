import { deleteAbandonedUploads } from '../photos.ts'
import type { Job } from './queue.ts'

/**
 * Every day at 03:15 UTC, deletes uploads never attached to a plant that are more than 24 hours
 * old: upload addresses used or not, and the files sent to them.
 */
export const cleanUpPhotoUploads: Job = {
  name: 'clean-up-photo-uploads',
  schedule: '15 3 * * *',
  run: ({ db, photoStorage }) => deleteAbandonedUploads(db, photoStorage),
}
