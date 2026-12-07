# Photo fixtures

Test photos for `e2e/photos.spec.ts`. Both are 320×240 pictures of a green gradient with a dark diagonal band.

- `photo-with-gps.jpg`: a JPEG whose EXIF data holds GPS coordinates (51°30′26″N 0°7′39″W). The test checks that the file has them before upload and that the stored file doesn't.
- `iphone-photo.heic`: the same picture saved as HEIC, as iPhones save photos.

They were made on macOS. The picture was written as a PNG and converted to JPEG with `sips -s format jpeg`. An EXIF segment with a GPS directory was then written into the JPEG by hand, and `sips -s format heic photo-with-gps.jpg --out iphone-photo.heic` made the HEIC. Any JPEG with GPS data and any HEIC photo of the same size will do as replacements. If the size changes, update the expected size in the spec.
