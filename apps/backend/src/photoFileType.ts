import type { PhotoContentType } from '@leaf-node/shared'

/** How many bytes from the start of a file `detectPhotoType` needs. */
export const PHOTO_SIGNATURE_LENGTH = 12

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

function startsWith(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  return signature.every((byte, index) => bytes[offset + index] === byte)
}

function ascii(text: string): number[] {
  return [...text].map((character) => character.charCodeAt(0))
}

/**
 * The photo type a file really is, judged by its first bytes (its signature) rather than by what
 * the browser said it was; null if it's none of the types the API stores.
 * - JPEG starts `FF D8 FF`.
 * - PNG starts `89 50 4E 47 0D 0A 1A 0A`.
 * - WebP starts `RIFF`, four bytes of length, then `WEBP`.
 */
export function detectPhotoType(bytes: Uint8Array): PhotoContentType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (startsWith(bytes, PNG_SIGNATURE)) return 'image/png'
  if (startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WEBP'), 8)) return 'image/webp'
  return null
}
