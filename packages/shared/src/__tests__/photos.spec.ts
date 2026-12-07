import { describe, expect, it } from 'vitest'
import {
  PHOTO_CONTENT_TYPES,
  PHOTO_LIMIT_PER_PLANT,
  PHOTO_MAX_BYTES,
  PHOTO_MAX_ORIGINAL_BYTES,
  photoConfirmRequestSchema,
  photoOrderRequestSchema,
  photoUploadRequestSchema,
} from '../photos.ts'

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

/** The first error message for each field, as a form would show them. */
function errorsOf(result: {
  success: boolean
  error?: { issues: { path: PropertyKey[]; message: string }[] }
}) {
  return Object.fromEntries(
    (result.error?.issues ?? []).map((issue) => [issue.path.join('.') || '(form)', issue.message]),
  )
}

describe('photo limits', () => {
  it('allows 10 photos of up to 10 MB each, and prepares files of up to 30 MB', () => {
    expect(PHOTO_LIMIT_PER_PLANT).toBe(10)
    expect(PHOTO_MAX_BYTES).toBe(10 * 1024 * 1024)
    expect(PHOTO_MAX_ORIGINAL_BYTES).toBe(30 * 1024 * 1024)
  })

  it('stores JPEG, PNG and WebP only', () => {
    expect(PHOTO_CONTENT_TYPES).toEqual(['image/jpeg', 'image/png', 'image/webp'])
  })
})

describe('photoUploadRequestSchema', () => {
  it.each(PHOTO_CONTENT_TYPES)('accepts %s', (contentType) => {
    expect(photoUploadRequestSchema.parse({ contentType, sizeBytes: 1234 })).toEqual({
      contentType,
      sizeBytes: 1234,
    })
  })

  it.each(['image/heic', 'image/gif', 'image/svg+xml', 'application/pdf', ''])(
    'refuses %j',
    (contentType) => {
      expect(
        errorsOf(photoUploadRequestSchema.safeParse({ contentType, sizeBytes: 1234 })),
      ).toEqual({
        contentType: 'Photos must be JPEG, PNG or WebP files.',
      })
    },
  )

  it('accepts exactly 10 MB, and refuses a byte more', () => {
    expect(
      photoUploadRequestSchema.safeParse({ contentType: 'image/png', sizeBytes: PHOTO_MAX_BYTES })
        .success,
    ).toBe(true)
    expect(
      errorsOf(
        photoUploadRequestSchema.safeParse({
          contentType: 'image/png',
          sizeBytes: PHOTO_MAX_BYTES + 1,
        }),
      ),
    ).toEqual({ sizeBytes: 'Photos can be at most 10 MB.' })
  })

  it.each([
    [0, 'The photo is empty.'],
    [12.5, 'Send the photo’s size in whole bytes.'],
    ['1234', 'Send the photo’s size in bytes.'],
  ])('refuses a size of %j', (sizeBytes, message) => {
    expect(
      errorsOf(photoUploadRequestSchema.safeParse({ contentType: 'image/jpeg', sizeBytes })),
    ).toEqual({ sizeBytes: message })
  })

  it('refuses unknown fields', () => {
    expect(
      photoUploadRequestSchema.safeParse({
        contentType: 'image/jpeg',
        sizeBytes: 10,
        plantId: ID(1),
      }).success,
    ).toBe(false)
  })
})

describe('photoConfirmRequestSchema', () => {
  it('needs an upload id', () => {
    expect(photoConfirmRequestSchema.parse({ uploadId: ID(1) })).toEqual({ uploadId: ID(1) })
    expect(errorsOf(photoConfirmRequestSchema.safeParse({ uploadId: 'nope' }))).toEqual({
      uploadId: 'Send the upload’s id.',
    })
  })
})

describe('photoOrderRequestSchema', () => {
  it('accepts up to 10 photo ids', () => {
    const photoIds = Array.from({ length: 10 }, (_, n) => ID(n))
    expect(photoOrderRequestSchema.parse({ photoIds })).toEqual({ photoIds })
  })

  it('refuses more than 10, none, or the same photo twice', () => {
    expect(
      errorsOf(
        photoOrderRequestSchema.safeParse({
          photoIds: Array.from({ length: 11 }, (_, n) => ID(n)),
        }),
      ),
    ).toEqual({ photoIds: 'A plant can have at most 10 photos.' })
    expect(errorsOf(photoOrderRequestSchema.safeParse({ photoIds: [] }))).toEqual({
      photoIds: 'Send the photos’ ids.',
    })
    expect(errorsOf(photoOrderRequestSchema.safeParse({ photoIds: [ID(1), ID(1)] }))).toEqual({
      photoIds: 'List each photo only once.',
    })
  })
})
