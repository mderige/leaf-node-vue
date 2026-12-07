import { cleanUpPhotoUploads } from './cleanUpPhotoUploads.ts'
import type { Job } from './queue.ts'

/** Every background job the API process runs. Add new jobs here. */
export const JOBS: readonly Job[] = [cleanUpPhotoUploads]
