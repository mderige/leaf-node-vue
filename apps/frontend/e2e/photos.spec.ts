import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test, type Locator } from '@playwright/test'
import {
  callApi,
  createPlant,
  deletePlant,
  fetchPhotoFile,
  signInAsCollector,
} from './support/collector.ts'
import { jpegHasGps } from './support/exif.ts'

/**
 * Plant photos, through the real browser processing, API and database. Both fixtures are 320×240:
 * a JPEG with GPS coordinates in its EXIF data, and a HEIC photo as an iPhone saves them.
 */
const fixture = (name: string) => resolve(import.meta.dirname, 'fixtures', name)
const JPEG_WITH_GPS = fixture('photo-with-gps.jpg')
const IPHONE_HEIC = fixture('iphone-photo.heic')

type PhotoList = { photos: { url: string; contentType: string }[] }

test.describe('Plant photos', () => {
  let plantId: string
  let nickname: string

  test.beforeEach(async ({ page }, testInfo) => {
    await signInAsCollector(page)
    nickname = `Photo test ${testInfo.project.name} ${Date.now()}`
    plantId = await createPlant(page, nickname)
    await page.goto(`/collection/${plantId}`)
    await expect(page.getByRole('heading', { name: 'Photos' })).toBeVisible()
  })

  test.afterEach(async ({ page }) => {
    await deletePlant(page, plantId)
  })

  test('a JPEG with GPS data is stored without its location', async ({ page }) => {
    expect(jpegHasGps(readFileSync(JPEG_WITH_GPS)), 'the fixture has GPS data').toBe(true)

    await page.getByTestId('photo-picker').setInputFiles(JPEG_WITH_GPS)

    const shown = page.getByRole('img', { name: `${nickname} — photo 1 of 1`, exact: true })
    await expect(shown).toBeVisible()
    await expect(page.getByText('Cover', { exact: true })).toBeVisible()

    const stored = await storedPhoto(page)
    expect(stored.contentType).toBe('image/jpeg')
    expect(stored.cacheControl).toContain('private')
    expect(jpegHasGps(stored.bytes)).toBe(false)
    expect(await naturalSize(shown)).toEqual({ width: 320, height: 240 })
  })

  test('an iPhone HEIC photo is converted to JPEG and displays', async ({ page }) => {
    await page.getByTestId('photo-picker').setInputFiles(IPHONE_HEIC)

    const shown = page.getByRole('img', { name: `${nickname} — photo 1 of 1`, exact: true })
    // Decoding HEIC loads a WebAssembly decoder the first time, which takes a moment.
    await expect(shown).toBeVisible({ timeout: 20_000 })

    const stored = await storedPhoto(page)
    expect(stored.contentType).toBe('image/jpeg')
    expect([...stored.bytes.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff])
    expect(jpegHasGps(stored.bytes)).toBe(false)
    expect(await naturalSize(shown)).toEqual({ width: 320, height: 240 })
  })

  /** The plant's only photo, as stored. */
  async function storedPhoto(page: Parameters<typeof callApi>[0]) {
    const list = await callApi<PhotoList>(page, 'GET', `/plants/${plantId}/photos`)
    expect(list.json.photos).toHaveLength(1)
    const file = await fetchPhotoFile(page, list.json.photos[0]!.url)
    expect(file.status).toBe(200)
    return file
  }
})

/** The size of the picture an image shows, once it has loaded: it has loaded if it's above 0. */
async function naturalSize(image: Locator) {
  await expect
    .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
    .toBeGreaterThan(0)
  return image.evaluate((element: HTMLImageElement) => ({
    width: element.naturalWidth,
    height: element.naturalHeight,
  }))
}
