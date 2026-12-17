import { describe, expect, it, vi } from 'vitest'
import { PHOTO_MAX_BYTES } from '@leaf-node/shared'
import {
  checkBeforePreparing,
  checkPrepared,
  PHOTO_MAX_ORIGINAL_BYTES,
  pickedPhotoKind,
  photoProblemMessage,
  preparePhoto,
  savedTypeFor,
  type PhotoTools,
} from '../preparePhoto'

/** A file of the given name, type and size, without allocating that many bytes. */
function fakeFile(name: string, type: string, size = 1000): File {
  const file = new File([new Uint8Array(8)], name, { type })
  Object.defineProperty(file, 'size', { value: size })
  return file
}

/** Stand-ins for the browser's decoding and canvas, recording what they were asked to do. */
function fakeTools(outputSize = 500, outputType?: string) {
  const picture = { width: 40, height: 20, close: vi.fn<() => void>() } as unknown as ImageBitmap
  const tools = {
    decode: vi.fn<PhotoTools['decode']>(async () => picture),
    encode: vi.fn<PhotoTools['encode']>(async (_picture, type) => {
      const blob = new Blob([new Uint8Array(8)], { type: outputType ?? type })
      Object.defineProperty(blob, 'size', { value: outputSize })
      return blob
    }),
  }
  return { tools, picture }
}

describe('pickedPhotoKind', () => {
  it.each([
    ['leaf.jpg', 'image/jpeg', 'jpeg'],
    ['leaf.png', 'image/png', 'png'],
    ['leaf.webp', 'image/webp', 'webp'],
    ['IMG_0001.HEIC', 'image/heic', 'heic'],
    ['IMG_0001.heif', 'image/heif', 'heic'],
    // Some browsers don't know HEIC and leave the type empty.
    ['IMG_0001.HEIC', '', 'heic'],
    ['leaf.JPEG', '', 'jpeg'],
  ])('knows %s (%j) is %s', (name, type, kind) => {
    expect(pickedPhotoKind({ name, type })).toBe(kind)
  })

  it.each([
    ['leaf.gif', 'image/gif'],
    ['leaf.svg', 'image/svg+xml'],
    ['notes.pdf', 'application/pdf'],
    ['leaf', ''],
    // A known extension doesn't override a type the browser did give.
    ['sneaky.jpg', 'text/html'],
  ])('refuses %s (%j)', (name, type) => {
    expect(pickedPhotoKind({ name, type })).toBeNull()
  })
})

describe('savedTypeFor', () => {
  it('saves JPEG and HEIC as JPEG, and keeps PNG and WebP', () => {
    expect(savedTypeFor('jpeg')).toBe('image/jpeg')
    expect(savedTypeFor('heic')).toBe('image/jpeg')
    expect(savedTypeFor('png')).toBe('image/png')
    expect(savedTypeFor('webp')).toBe('image/webp')
  })
})

describe('checkBeforePreparing', () => {
  it('accepts a photo of up to 30 MB', () => {
    expect(PHOTO_MAX_ORIGINAL_BYTES).toBe(30 * 1024 * 1024)
    expect(
      checkBeforePreparing(fakeFile('leaf.jpg', 'image/jpeg', PHOTO_MAX_ORIGINAL_BYTES)),
    ).toBeNull()
  })

  it('refuses a file over 30 MB before any work', () => {
    expect(
      checkBeforePreparing(fakeFile('leaf.jpg', 'image/jpeg', PHOTO_MAX_ORIGINAL_BYTES + 1)),
    ).toBe('too-large-to-prepare')
  })

  it('refuses a type it can’t prepare', () => {
    expect(checkBeforePreparing(fakeFile('leaf.gif', 'image/gif'))).toBe('unsupported')
  })
})

describe('checkPrepared', () => {
  it('allows up to 10 MB once prepared', () => {
    expect(checkPrepared({ size: PHOTO_MAX_BYTES })).toBeNull()
    expect(checkPrepared({ size: PHOTO_MAX_BYTES + 1 })).toBe('too-large')
  })
})

describe('photoProblemMessage', () => {
  it('names the file and says what to do', () => {
    expect(photoProblemMessage('unsupported', 'leaf.gif')).toBe(
      '“leaf.gif” isn’t a JPEG, PNG, WebP or HEIC photo.',
    )
    expect(photoProblemMessage('too-large-to-prepare', 'big.jpg')).toBe(
      '“big.jpg” is over 30 MB, too large to prepare. Choose a smaller photo.',
    )
    expect(photoProblemMessage('too-large', 'big.png')).toBe(
      '“big.png” is over 10 MB, even after preparing it. Choose a smaller photo.',
    )
  })
})

describe('preparePhoto', () => {
  it('re-saves a JPEG as JPEG at 90% quality', async () => {
    const { tools, picture } = fakeTools()
    const file = fakeFile('leaf.jpg', 'image/jpeg')

    const result = await preparePhoto(file, tools)

    expect(tools.decode).toHaveBeenCalledWith(file, 'jpeg')
    expect(tools.encode).toHaveBeenCalledWith(picture, 'image/jpeg', 0.9)
    expect(result).toEqual({
      ok: true,
      photo: { blob: expect.any(Blob), contentType: 'image/jpeg' },
    })
    expect(picture.close).toHaveBeenCalled()
  })

  it('converts a HEIC photo to JPEG', async () => {
    const { tools, picture } = fakeTools()

    const result = await preparePhoto(fakeFile('IMG_0001.HEIC', ''), tools)

    expect(tools.decode).toHaveBeenCalledWith(expect.any(File), 'heic')
    expect(tools.encode).toHaveBeenCalledWith(picture, 'image/jpeg', 0.9)
    expect(result.ok && result.photo.contentType).toBe('image/jpeg')
  })

  it.each([
    ['leaf.png', 'image/png'],
    ['leaf.webp', 'image/webp'],
  ])('keeps %s in its own type', async (name, type) => {
    const { tools } = fakeTools()

    const result = await preparePhoto(fakeFile(name, type), tools)

    expect(tools.encode).toHaveBeenCalledWith(expect.anything(), type, 0.9)
    expect(result.ok && result.photo.contentType).toBe(type)
  })

  it('uploads as PNG when the browser can’t save WebP', async () => {
    const { tools } = fakeTools(500, 'image/png')
    const result = await preparePhoto(fakeFile('leaf.webp', 'image/webp'), tools)
    expect(result.ok && result.photo.contentType).toBe('image/png')
  })

  it('refuses a file over 30 MB without decoding it', async () => {
    const { tools } = fakeTools()

    const result = await preparePhoto(
      fakeFile('big.jpg', 'image/jpeg', PHOTO_MAX_ORIGINAL_BYTES + 1),
      tools,
    )

    expect(result).toEqual({ ok: false, problem: 'too-large-to-prepare' })
    expect(tools.decode).not.toHaveBeenCalled()
  })

  it('refuses an unsupported type without decoding it', async () => {
    const { tools } = fakeTools()
    expect(await preparePhoto(fakeFile('leaf.gif', 'image/gif'), tools)).toEqual({
      ok: false,
      problem: 'unsupported',
    })
    expect(tools.decode).not.toHaveBeenCalled()
  })

  it('refuses a photo still over 10 MB once re-saved', async () => {
    const { tools } = fakeTools(PHOTO_MAX_BYTES + 1)
    expect(await preparePhoto(fakeFile('big.png', 'image/png', 20 * 1024 * 1024), tools)).toEqual({
      ok: false,
      problem: 'too-large',
    })
  })

  it('accepts a photo of exactly 10 MB once re-saved', async () => {
    const { tools } = fakeTools(PHOTO_MAX_BYTES)
    expect((await preparePhoto(fakeFile('big.png', 'image/png', 20 * 1024 * 1024), tools)).ok).toBe(
      true,
    )
  })

  it('says when a file can’t be read as a photo', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { tools } = fakeTools()
    tools.decode.mockRejectedValue(new Error('not an image'))

    expect(await preparePhoto(fakeFile('broken.jpg', 'image/jpeg'), tools)).toEqual({
      ok: false,
      problem: 'unreadable',
    })
    vi.restoreAllMocks()
  })
})
