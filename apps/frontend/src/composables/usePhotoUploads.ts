import { computed, ref, type Ref } from 'vue'
import { requestPhotoUpload, sendPhotoFile } from '@/api/photos'
import {
  checkBeforePreparing,
  photoProblemMessage,
  preparePhoto,
  type PreparedPhoto,
} from '@/lib/preparePhoto'
import { useCollectionStore } from '@/stores/collection'

/** Where an upload is: waiting its turn, one of the four steps, or stopped with a message. */
export type UploadStage = 'waiting' | 'preparing' | 'requesting' | 'sending' | 'saving' | 'failed'

export interface PhotoUpload {
  id: number
  name: string
  stage: UploadStage
  /** Why it stopped, when it has. */
  message: string | null
  /** Whether trying again might work, as it might after a dropped connection. */
  retryable: boolean
  file: File
  /** The prepared photo, kept so a retry doesn't prepare it again. */
  prepared: PreparedPhoto | null
}

/** The steps, in order, for showing progress: "Step 2 of 4: Getting ready to upload". */
export const UPLOAD_STEPS: { stage: UploadStage; label: string }[] = [
  { stage: 'preparing', label: 'Preparing the photo' },
  { stage: 'requesting', label: 'Getting ready to upload' },
  { stage: 'sending', label: 'Uploading' },
  { stage: 'saving', label: 'Adding it to the plant' },
]

/** What to say when a plant already has as many photos as it can. */
export function limitMessage(limit: number): string {
  return `This plant already has ${limit} photos. Remove one to add another.`
}

/** Raised inside an upload to stop it with a message. */
class UploadStopped extends Error {
  readonly retryable: boolean
  constructor(message: string, retryable = false) {
    super(message)
    this.retryable = retryable
  }
}

/**
 * Uploads photos to a plant, one at a time: each file is prepared in the browser (HEIC converted,
 * location data removed), then goes through the three upload steps. Files that can't be added
 * stay in the list with a message, and failed uploads can be tried again. `photoLimit` is the API's
 * limit, null until it's known, when nothing can be added yet.
 */
export function usePhotoUploads(
  plantId: Ref<string>,
  photoCount: Ref<number>,
  photoLimit: Ref<number | null>,
) {
  const collection = useCollectionStore()
  const uploads = ref<PhotoUpload[]>([])
  /** The latest news, for screen readers: "“leaf.jpg” added." */
  const announcement = ref('')
  let nextId = 1
  let running = false

  const inProgress = computed(
    () => uploads.value.filter((upload) => upload.stage !== 'failed').length,
  )
  /** Photos that can still be added, counting those on their way. */
  const room = computed(() =>
    photoLimit.value === null
      ? 0
      : Math.max(0, photoLimit.value - photoCount.value - inProgress.value),
  )

  function add(files: Iterable<File>) {
    const limit = photoLimit.value
    if (limit === null) return
    let free = room.value
    for (const file of files) {
      const problem = checkBeforePreparing(file)
      const message = problem
        ? photoProblemMessage(problem, file.name)
        : free <= 0
          ? `“${file.name}” wasn’t added. ${limitMessage(limit)}`
          : null
      if (!message) free -= 1
      uploads.value.push({
        id: nextId++,
        name: file.name,
        stage: message ? 'failed' : 'waiting',
        message,
        retryable: false,
        file,
        prepared: null,
      })
    }
    void work()
  }

  function retry(id: number) {
    const upload = uploads.value.find((candidate) => candidate.id === id)
    if (!upload?.retryable) return
    Object.assign(upload, { stage: 'waiting', message: null, retryable: false })
    void work()
  }

  function dismiss(id: number) {
    uploads.value = uploads.value.filter((upload) => upload.id !== id)
  }

  /** Works through the waiting uploads, one at a time, so big photos don't all decode at once. */
  async function work() {
    if (running) return
    running = true
    try {
      for (;;) {
        const upload = uploads.value.find((candidate) => candidate.stage === 'waiting')
        if (!upload) break
        await uploadOne(upload)
      }
    } finally {
      running = false
    }
  }

  async function uploadOne(upload: PhotoUpload) {
    const plant = plantId.value
    try {
      upload.stage = 'preparing'
      if (!upload.prepared) {
        const result = await preparePhoto(upload.file)
        if (!result.ok) throw new UploadStopped(photoProblemMessage(result.problem, upload.name))
        upload.prepared = result.photo
      }
      const { blob, contentType } = upload.prepared

      upload.stage = 'requesting'
      const requested = await requestPhotoUpload(plant, { contentType, sizeBytes: blob.size })
      if (requested.status === 'limit-reached') {
        throw new UploadStopped(limitMessage(requested.limit))
      }
      if (requested.status === 'not-found') throw new UploadStopped(GONE)
      if (requested.status === 'invalid') {
        throw new UploadStopped(
          firstError(requested.errors) ?? photoProblemMessage('unsupported', upload.name),
        )
      }

      upload.stage = 'sending'
      const sent = await sendPhotoFile(requested.upload, blob)
      if (sent.status === 'too-large')
        throw new UploadStopped(photoProblemMessage('too-large', upload.name))
      if (sent.status === 'invalid')
        throw new UploadStopped(firstError(sent.errors) ?? uploadFailed(upload.name))
      // A used or expired address just needs a fresh one.
      if (sent.status !== 'uploaded') throw new UploadStopped(uploadFailed(upload.name), true)

      upload.stage = 'saving'
      const attached = await collection.attachPhoto(plant, requested.upload.uploadId)
      if (attached.status === 'limit-reached') throw new UploadStopped(limitMessage(attached.limit))
      if (attached.status !== 'attached') throw new UploadStopped(uploadFailed(upload.name), true)

      dismiss(upload.id)
      announcement.value = `“${upload.name}” added.`
    } catch (error) {
      if (!(error instanceof UploadStopped)) console.error(error)
      const stopped =
        error instanceof UploadStopped ? error : new UploadStopped(uploadFailed(upload.name), true)
      Object.assign(upload, {
        stage: 'failed',
        message: stopped.message,
        retryable: stopped.retryable,
      })
      announcement.value = stopped.message
    }
  }

  return { uploads, announcement, room, add, retry, dismiss }
}

const GONE = 'This plant is no longer in your collection.'

function uploadFailed(name: string) {
  return `“${name}” couldn’t be uploaded. Check your connection, then try again.`
}

function firstError(errors: {
  formErrors: string[]
  fieldErrors: Record<string, string[] | undefined>
}) {
  return errors.formErrors[0] ?? Object.values(errors.fieldErrors).flat()[0]
}
