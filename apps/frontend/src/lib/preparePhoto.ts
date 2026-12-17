import { PHOTO_MAX_BYTES, type PhotoContentType } from '@leaf-node/shared'

/**
 * Prepares a photo in the browser before it's uploaded: HEIC (iPhone) photos become JPEG, and
 * every photo is drawn afresh and saved again, which leaves behind its location and every other
 * camera detail. The pixels are kept as they are, at the same size, turned upright if the camera
 * recorded a rotation.
 *
 * The server stores what it's sent, so this is what keeps location data out of stored photos.
 */

/** What a picked file is, by its type or, when the browser doesn't say, its name. */
export type PickedPhotoKind = 'jpeg' | 'png' | 'webp' | 'heic'

const KIND_BY_TYPE: Record<string, PickedPhotoKind> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heic',
  'image/heic-sequence': 'heic',
  'image/heif-sequence': 'heic',
}

const KIND_BY_EXTENSION: Record<string, PickedPhotoKind> = {
  jpg: 'jpeg',
  jpeg: 'jpeg',
  png: 'png',
  webp: 'webp',
  heic: 'heic',
  heif: 'heic',
}

/** For the file picker: what it offers. */
export const PHOTO_PICKER_ACCEPT = [
  ...Object.keys(KIND_BY_TYPE),
  ...Object.keys(KIND_BY_EXTENSION).map((extension) => `.${extension}`),
].join(',')

/** JPEG and HEIC are saved as JPEG at this quality, as is WebP; PNG is lossless. */
export const RESAVE_QUALITY = 0.9

/**
 * The largest file the browser will try to prepare: 30 MB. Bigger files are refused before
 * processing, so decoding a huge image can't freeze the page.
 */
export const PHOTO_MAX_ORIGINAL_BYTES = 30 * 1024 * 1024

export function pickedPhotoKind(file: Pick<File, 'name' | 'type'>): PickedPhotoKind | null {
  const byType = KIND_BY_TYPE[file.type.toLowerCase()]
  if (byType) return byType
  // Some browsers leave the type empty for HEIC files.
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  return file.type === '' || file.type === 'application/octet-stream'
    ? (KIND_BY_EXTENSION[extension] ?? null)
    : null
}

/** The type a photo is saved as: HEIC and JPEG become JPEG; PNG and WebP keep their type. */
export function savedTypeFor(kind: PickedPhotoKind): PhotoContentType {
  return kind === 'png' ? 'image/png' : kind === 'webp' ? 'image/webp' : 'image/jpeg'
}

export type PhotoProblem = 'unsupported' | 'too-large-to-prepare' | 'too-large' | 'unreadable'

/** Why a photo can't be added, in words for the collector. */
export function photoProblemMessage(problem: PhotoProblem, fileName: string): string {
  switch (problem) {
    case 'unsupported':
      return `“${fileName}” isn’t a JPEG, PNG, WebP or HEIC photo.`
    case 'too-large-to-prepare':
      return `“${fileName}” is over 30 MB, too large to prepare. Choose a smaller photo.`
    case 'too-large':
      return `“${fileName}” is over 10 MB, even after preparing it. Choose a smaller photo.`
    case 'unreadable':
      return `“${fileName}” couldn’t be read as a photo. It may be damaged, or too large for this browser.`
  }
}

/** The checks made before any work: a type we can prepare, and at most 30 MB. */
export function checkBeforePreparing(
  file: Pick<File, 'name' | 'type' | 'size'>,
): PhotoProblem | null {
  if (!pickedPhotoKind(file)) return 'unsupported'
  if (file.size > PHOTO_MAX_ORIGINAL_BYTES) return 'too-large-to-prepare'
  return null
}

/** The check made after preparing: what will be uploaded is at most 10 MB. */
export function checkPrepared(photo: Pick<Blob, 'size'>): PhotoProblem | null {
  return photo.size > PHOTO_MAX_BYTES ? 'too-large' : null
}

export interface PreparedPhoto {
  blob: Blob
  contentType: PhotoContentType
}

export type PrepareResult =
  { ok: true; photo: PreparedPhoto } | { ok: false; problem: PhotoProblem }

/** The browser work, kept apart so the checks can be tested without a real browser. */
export interface PhotoTools {
  /** The picture, upright, with nothing but its pixels. */
  decode(file: Blob, kind: PickedPhotoKind): Promise<ImageBitmap>
  /** The picture saved as a new file of the given type. */
  encode(picture: ImageBitmap, type: PhotoContentType, quality: number): Promise<Blob>
}

export async function preparePhoto(
  file: File,
  tools: PhotoTools = browserTools,
): Promise<PrepareResult> {
  const early = checkBeforePreparing(file)
  if (early) return { ok: false, problem: early }
  const kind = pickedPhotoKind(file)!

  let blob: Blob
  try {
    const picture = await tools.decode(file, kind)
    try {
      blob = await tools.encode(picture, savedTypeFor(kind), RESAVE_QUALITY)
    } finally {
      picture.close()
    }
  } catch (error) {
    console.error(error)
    return { ok: false, problem: 'unreadable' }
  }

  const late = checkPrepared(blob)
  if (late) return { ok: false, problem: late }
  // A browser that can't save WebP saves PNG instead, and says so in the file's type.
  const contentType = blob.type as PhotoContentType
  return { ok: true, photo: { blob, contentType } }
}

const ACCEPTED_SAVED_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp']

/** The real browser work: decoding (HEIC through heic-to) and drawing onto a canvas. */
export const browserTools: PhotoTools = {
  async decode(file, kind) {
    if (kind === 'heic') {
      // Loaded only when a HEIC photo is picked: the decoder is large.
      const { heicTo } = await import('heic-to')
      return heicTo({ blob: file, type: 'bitmap', options: { imageOrientation: 'from-image' } })
    }
    return createImageBitmap(file, { imageOrientation: 'from-image' })
  },

  encode(picture, type, quality) {
    const canvas = document.createElement('canvas')
    canvas.width = picture.width
    canvas.height = picture.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('This browser can’t draw the photo')
    context.drawImage(picture, 0, 0)
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob && ACCEPTED_SAVED_TYPES.includes(blob.type)) resolve(blob)
          else reject(new Error(`The photo couldn’t be saved as ${type}`))
        },
        type,
        quality,
      )
    })
  },
}
