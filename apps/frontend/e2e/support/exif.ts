/**
 * Whether a JPEG file carries GPS data: an EXIF segment (APP1, "Exif") whose first directory
 * points to a GPS directory (tag 0x8825). Enough to check that a photo's location was removed.
 */
export function jpegHasGps(bytes: Uint8Array): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = 2 // after the start-of-image marker

  while (offset + 4 <= bytes.length && bytes[offset] === 0xff) {
    const marker = bytes[offset + 1]
    // The image data starts here; metadata segments all come before it.
    if (marker === 0xda) break
    const length = view.getUint16(offset + 2)
    if (marker === 0xe1 && ascii(bytes, offset + 4, 6) === 'Exif\0\0') {
      if (exifHasGps(view, offset + 10)) return true
    }
    offset += 2 + length
  }
  return false
}

function exifHasGps(view: DataView, tiff: number): boolean {
  const littleEndian = view.getUint16(tiff) === 0x4949 // "II"
  const firstDirectory = tiff + view.getUint32(tiff + 4, littleEndian)
  const entries = view.getUint16(firstDirectory, littleEndian)
  for (let index = 0; index < entries; index++) {
    const tag = view.getUint16(firstDirectory + 2 + index * 12, littleEndian)
    if (tag === 0x8825) return true
  }
  return false
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length))
}
