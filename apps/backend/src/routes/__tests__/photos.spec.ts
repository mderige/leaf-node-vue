import request from 'supertest'
import { eq, sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { PHOTO_MAX_BYTES, type Photo, type PhotoUploadAddress } from '@leaf-node/shared'
import { createApp } from '../../app.ts'
import {
  photoFiles,
  photoUploads,
  plantPhotos,
  plants,
  profiles,
  species,
} from '../../db/schema.ts'
import { seedSpecies } from '../../seed/seedSpecies.ts'
import { createTestDatabase } from '../../testing/database.ts'
import { SIGNED_IN_AS } from '../../testing/fakeClerk.ts'
import { TEST_SIGNING_SECRET } from '../../testing/webhooks.ts'

// Clerk's auth is faked: a request is signed in as whoever its SIGNED_IN_AS header names.
vi.mock('@clerk/express', () => import('../../testing/fakeClerk.ts'))

const { db, close } = await createTestDatabase()
const app = createApp({ db, authorizedParties: [], webhookSigningSecret: TEST_SIGNING_SECRET })

const FERN = 'user_fern'
const MOSS = 'user_moss'
const UNKNOWN_ID = '0b0e1f2a-3c4d-4e5f-8a9b-0c1d2e3f4a5b'

/** Bytes that start like a JPEG, PNG or WebP file: the server checks only the signature. */
const fakeFile = {
  jpeg: (size = 1000, fill = 1) =>
    Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(size - 4, fill)]),
  png: (size = 1000) =>
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(size - 8, 2),
    ]),
  webp: (size = 1000) =>
    Buffer.concat([
      Buffer.from('RIFF'),
      Buffer.from([0, 0, 0, 0]),
      Buffer.from('WEBP'),
      Buffer.alloc(size - 12, 3),
    ]),
  gif: (size = 1000) => Buffer.concat([Buffer.from('GIF89a'), Buffer.alloc(size - 6, 4)]),
}

let speciesId = ''
let fernPlant = ''
let fernOtherPlant = ''
let mossPlant = ''

beforeAll(async () => {
  await seedSpecies(db, [
    {
      genus: 'Monstera',
      speciesName: 'deliciosa',
      commonName: 'Monstera',
      growthHabit: 'climbing',
      care: {
        soilMoisturePct: [40, 70],
        airTemperatureF: [65, 85],
        humidityPct: [50, 80],
        dailyLightMol: [6, 15],
      },
      cultivars: [],
    },
  ])
  speciesId = (await db.select().from(species))[0]!.id
})

beforeEach(async () => {
  await db.delete(photoFiles)
  await db.delete(plants)
  await db.delete(profiles)
  const [fern, moss] = await db
    .insert(profiles)
    .values([
      { clerkUserId: FERN, username: 'FernQueen', temperatureUnit: 'celsius' },
      { clerkUserId: MOSS, username: 'MossKing', temperatureUnit: 'fahrenheit' },
    ])
    .returning()
  const added = await db
    .insert(plants)
    .values([
      { profileId: fern!.id, speciesId, nickname: 'Constance' },
      { profileId: fern!.id, speciesId, nickname: 'Second' },
      { profileId: moss!.id, speciesId, nickname: 'Moss’s plant' },
    ])
    .returning()
  ;[fernPlant, fernOtherPlant, mossPlant] = added.map((plant) => plant.id) as [
    string,
    string,
    string,
  ]
})
afterAll(() => close())

function as(clerkUserId: string | null, req: request.Test) {
  return clerkUserId ? req.set(SIGNED_IN_AS, clerkUserId) : req
}

const api = {
  requestUpload: (plantId: string, body: object, who: string | null = FERN) =>
    as(who, request(app).post(`/api/plants/${plantId}/photo-uploads`)).send(body),
  send: (url: string, bytes: Buffer, contentType: string, who: string | null = FERN) =>
    as(who, request(app).put(url)).set('Content-Type', contentType).send(bytes),
  confirm: (plantId: string, uploadId: string, who: string | null = FERN) =>
    as(who, request(app).post(`/api/plants/${plantId}/photos`)).send({ uploadId }),
  list: (plantId: string, who: string | null = FERN) =>
    as(who, request(app).get(`/api/plants/${plantId}/photos`)),
  view: (url: string, who: string | null = FERN) => as(who, request(app).get(url)),
  reorder: (plantId: string, photoIds: string[], who: string | null = FERN) =>
    as(who, request(app).put(`/api/plants/${plantId}/photos/order`)).send({ photoIds }),
  remove: (plantId: string, photoId: string, who: string | null = FERN) =>
    as(who, request(app).delete(`/api/plants/${plantId}/photos/${photoId}`)),
  plant: (plantId: string, who: string | null = FERN) =>
    as(who, request(app).get(`/api/plants/${plantId}`)),
}

/** Upload step 1, which must succeed. */
async function requestAddress(
  plantId: string,
  bytes: Buffer,
  contentType = 'image/jpeg',
): Promise<PhotoUploadAddress> {
  const response = await api.requestUpload(plantId, { contentType, sizeBytes: bytes.length })
  expect(response.body).toMatchObject({ status: 'ready' })
  return response.body.upload
}

/** All three upload steps, which must succeed. Returns the attached photo. */
async function addPhoto(
  plantId: string,
  bytes: Buffer = fakeFile.jpeg(),
  contentType = 'image/jpeg',
): Promise<Photo> {
  const address = await requestAddress(plantId, bytes, contentType)
  const sent = await api.send(address.url, bytes, contentType)
  expect(sent.body).toEqual({ status: 'uploaded' })
  const confirmed = await api.confirm(plantId, address.uploadId)
  expect(confirmed.status).toBe(201)
  return confirmed.body.photo
}

async function storedFileCount(): Promise<number> {
  const [row] = await db.select({ total: sql<number>`count(*)::int` }).from(photoFiles)
  return row!.total
}

describe('uploading a photo', () => {
  it('requests an address, sends the file and attaches it to the plant', async () => {
    const bytes = fakeFile.jpeg(2048)

    const requested = await api.requestUpload(fernPlant, {
      contentType: 'image/jpeg',
      sizeBytes: bytes.length,
    })
    expect(requested.status).toBe(201)
    const address: PhotoUploadAddress = requested.body.upload
    expect(address).toEqual({
      uploadId: expect.any(String),
      url: `/api/photo-uploads/${address.uploadId}`,
      method: 'PUT',
      headers: { 'Content-Type': 'image/jpeg' },
      expiresAt: expect.any(String),
    })
    const minutesLeft = (Date.parse(address.expiresAt) - Date.now()) / 60_000
    expect(minutesLeft).toBeGreaterThan(14)
    expect(minutesLeft).toBeLessThanOrEqual(15)

    const sent = await api.send(address.url, bytes, 'image/jpeg')
    expect(sent.status).toBe(200)
    expect(sent.body).toEqual({ status: 'uploaded' })

    const confirmed = await api.confirm(fernPlant, address.uploadId)
    expect(confirmed.status).toBe(201)
    const photo: Photo = confirmed.body.photo
    expect(photo).toEqual({
      id: expect.any(String),
      position: 0,
      contentType: 'image/jpeg',
      sizeBytes: 2048,
      url: `/api/plants/${fernPlant}/photos/${photo.id}/file`,
      createdAt: expect.any(String),
    })

    const listed = await api.list(fernPlant)
    expect(listed.body).toEqual({ photos: [photo] })

    // The upload address is used up once its photo is attached.
    expect(await db.select().from(photoUploads)).toEqual([])
    expect((await api.confirm(fernPlant, address.uploadId)).status).toBe(404)
  })

  it('serves the stored file to its owner, with private caching', async () => {
    const bytes = fakeFile.png(1500)
    const photo = await addPhoto(fernPlant, bytes, 'image/png')

    const viewed = await api.view(photo.url).buffer(true)
    expect(viewed.status).toBe(200)
    expect(viewed.headers['content-type']).toBe('image/png')
    expect(viewed.headers['cache-control']).toBe('private, max-age=3600')
    expect(viewed.headers['x-content-type-options']).toBe('nosniff')
    expect(Buffer.compare(viewed.body as Buffer, bytes)).toBe(0)
  })

  it.each([
    ['image/jpeg', fakeFile.jpeg],
    ['image/png', fakeFile.png],
    ['image/webp', fakeFile.webp],
  ])('accepts %s files', async (contentType, file) => {
    const photo = await addPhoto(fernPlant, file(), contentType)
    expect(photo.contentType).toBe(contentType)
  })

  it('adds each photo at the end, and the first is the plant’s cover', async () => {
    const first = await addPhoto(fernPlant)
    const second = await addPhoto(fernPlant, fakeFile.png(), 'image/png')

    expect(second.position).toBe(1)
    expect((await api.list(fernPlant)).body.photos.map((photo: Photo) => photo.id)).toEqual([
      first.id,
      second.id,
    ])
    expect((await api.plant(fernPlant)).body.plant.coverPhoto).toEqual({
      id: first.id,
      url: first.url,
    })
    expect((await api.plant(fernOtherPlant)).body.plant.coverPhoto).toBeNull()
  })
})

describe('the 10-photo limit', () => {
  it('refuses an 11th photo', async () => {
    for (let n = 0; n < 10; n += 1) await addPhoto(fernPlant)

    const response = await api.requestUpload(fernPlant, {
      contentType: 'image/jpeg',
      sizeBytes: 10,
    })
    expect(response.status).toBe(409)
    expect(response.body).toEqual({ status: 'limit-reached', limit: 10 })
    // Another plant has its own 10.
    expect(
      (await api.requestUpload(fernOtherPlant, { contentType: 'image/jpeg', sizeBytes: 10 }))
        .status,
    ).toBe(201)
  })

  it('counts addresses not yet confirmed, so several at once can’t go over', async () => {
    const answers = await Promise.all(
      Array.from({ length: 12 }, () =>
        api.requestUpload(fernPlant, { contentType: 'image/jpeg', sizeBytes: 1000 }),
      ),
    )
    const statuses = answers.map((answer) => answer.body.status)
    expect(statuses.filter((status) => status === 'ready')).toHaveLength(10)
    expect(statuses.filter((status) => status === 'limit-reached')).toHaveLength(2)
  })

  it('stops counting addresses once they expire', async () => {
    for (let n = 0; n < 10; n += 1) await requestAddress(fernPlant, fakeFile.jpeg())
    expect(
      (await api.requestUpload(fernPlant, { contentType: 'image/jpeg', sizeBytes: 10 })).status,
    ).toBe(409)

    await db.update(photoUploads).set({ expiresAt: sql`now() - interval '1 minute'` })
    expect(
      (await api.requestUpload(fernPlant, { contentType: 'image/jpeg', sizeBytes: 10 })).status,
    ).toBe(201)
  })

  it('checks again when the photo is attached', async () => {
    for (let n = 0; n < 9; n += 1) await addPhoto(fernPlant)
    // An upload sent but left unconfirmed until its address expired no longer holds a place…
    const late = fakeFile.jpeg()
    const lateAddress = await requestAddress(fernPlant, late)
    await api.send(lateAddress.url, late, 'image/jpeg')
    await db
      .update(photoUploads)
      .set({ expiresAt: sql`now() - interval '1 minute'` })
      .where(eq(photoUploads.id, lateAddress.uploadId))
    // …so another photo takes the 10th place,
    await addPhoto(fernPlant)

    // and the late one is refused when it's confirmed.
    const confirmed = await api.confirm(fernPlant, lateAddress.uploadId)
    expect(confirmed.status).toBe(409)
    expect(confirmed.body).toEqual({ status: 'limit-reached', limit: 10 })
    expect((await api.list(fernPlant)).body.photos).toHaveLength(10)
  })
})

describe('checking files', () => {
  it.each([
    [
      { contentType: 'image/gif', sizeBytes: 100 },
      'contentType',
      'Photos must be JPEG, PNG or WebP files.',
    ],
    [
      { contentType: 'image/heic', sizeBytes: 100 },
      'contentType',
      'Photos must be JPEG, PNG or WebP files.',
    ],
    [
      { contentType: 'image/jpeg', sizeBytes: PHOTO_MAX_BYTES + 1 },
      'sizeBytes',
      'Photos can be at most 10 MB.',
    ],
    [{ contentType: 'image/jpeg', sizeBytes: 0 }, 'sizeBytes', 'The photo is empty.'],
  ])('refuses an address for %j', async (body, field, message) => {
    const response = await api.requestUpload(fernPlant, body)
    expect(response.status).toBe(400)
    expect(response.body.errors.fieldErrors).toEqual({ [field]: [message] })
    expect(await db.select().from(photoUploads)).toEqual([])
  })

  it('refuses a file over 10 MB', async () => {
    const address = await requestAddress(fernPlant, fakeFile.jpeg())

    const sent = await api.send(address.url, fakeFile.jpeg(PHOTO_MAX_BYTES + 1), 'image/jpeg')
    expect(sent.status).toBe(413)
    expect(sent.body).toEqual({ status: 'too-large' })
    expect(await storedFileCount()).toBe(0)
  })

  // Storing 10 MB in PGlite can take over 5 seconds on a CI runner.
  it('accepts a file of exactly 10 MB', async () => {
    const photo = await addPhoto(fernPlant, fakeFile.jpeg(PHOTO_MAX_BYTES))
    expect(photo.sizeBytes).toBe(PHOTO_MAX_BYTES)
  }, 20_000)

  it.each([
    ['a PNG declared as a JPEG', 'image/jpeg', fakeFile.png()],
    ['a WebP declared as a PNG', 'image/png', fakeFile.webp()],
    ['a GIF declared as a JPEG', 'image/jpeg', fakeFile.gif()],
    ['text declared as a JPEG', 'image/jpeg', Buffer.alloc(1000, 'a')],
  ])('refuses %s, whose contents don’t match its type', async (_case, declared, bytes) => {
    const address = await requestAddress(fernPlant, bytes, declared)

    const sent = await api.send(address.url, bytes, declared)
    expect(sent.status).toBe(400)
    expect(sent.body.errors.formErrors).toEqual([
      'The file’s contents don’t match its type. Photos must be JPEG, PNG or WebP files.',
    ])
    expect(await storedFileCount()).toBe(0)
    expect((await api.confirm(fernPlant, address.uploadId)).body).toEqual({
      status: 'not-uploaded',
    })
  })

  it('refuses a file sent as another type than the address was for', async () => {
    const bytes = fakeFile.png()
    const address = await requestAddress(fernPlant, bytes, 'image/jpeg')

    const sent = await api.send(address.url, bytes, 'image/png')
    expect(sent.status).toBe(400)
    expect(sent.body.errors.formErrors).toEqual([
      'Send the file as image/jpeg, the type given when the upload was requested.',
    ])
  })

  it('refuses a file of another size than the address was for', async () => {
    const address = await requestAddress(fernPlant, fakeFile.jpeg(1000))

    const sent = await api.send(address.url, fakeFile.jpeg(1200), 'image/jpeg')
    expect(sent.status).toBe(400)
    expect(sent.body.errors.formErrors).toEqual([
      'The file isn’t the size given when the upload was requested.',
    ])
  })

  it('still accepts the right file after a refused one', async () => {
    const bytes = fakeFile.jpeg()
    const address = await requestAddress(fernPlant, bytes)
    expect((await api.send(address.url, fakeFile.png(), 'image/jpeg')).status).toBe(400)

    expect((await api.send(address.url, bytes, 'image/jpeg')).body).toEqual({ status: 'uploaded' })
  })
})

describe('upload addresses', () => {
  it('can be used only once', async () => {
    const bytes = fakeFile.jpeg()
    const address = await requestAddress(fernPlant, bytes)
    expect((await api.send(address.url, bytes, 'image/jpeg')).status).toBe(200)

    const again = await api.send(address.url, fakeFile.jpeg(1000, 9), 'image/jpeg')
    expect(again.status).toBe(409)
    expect(again.body).toEqual({ status: 'used' })
  })

  it('expire after 15 minutes', async () => {
    const bytes = fakeFile.jpeg()
    const address = await requestAddress(fernPlant, bytes)
    await db.update(photoUploads).set({ expiresAt: sql`now() - interval '1 second'` })

    const sent = await api.send(address.url, bytes, 'image/jpeg')
    expect(sent.status).toBe(410)
    expect(sent.body).toEqual({ status: 'expired' })
    expect(await storedFileCount()).toBe(0)
  })

  it('belong to one collector', async () => {
    const bytes = fakeFile.jpeg()
    const address = await requestAddress(fernPlant, bytes)

    expect((await api.send(address.url, bytes, 'image/jpeg', MOSS)).status).toBe(404)
  })

  it('belong to one plant', async () => {
    const bytes = fakeFile.jpeg()
    const address = await requestAddress(fernPlant, bytes)
    await api.send(address.url, bytes, 'image/jpeg')

    expect((await api.confirm(fernOtherPlant, address.uploadId)).status).toBe(404)
    expect((await api.confirm(fernPlant, address.uploadId)).status).toBe(201)
  })

  it('must have received a file before it can be confirmed', async () => {
    const address = await requestAddress(fernPlant, fakeFile.jpeg())

    const confirmed = await api.confirm(fernPlant, address.uploadId)
    expect(confirmed.status).toBe(409)
    expect(confirmed.body).toEqual({ status: 'not-uploaded' })
  })

  it('answer not found for an unknown upload', async () => {
    expect(
      (await api.send(`/api/photo-uploads/${UNKNOWN_ID}`, fakeFile.jpeg(), 'image/jpeg')).status,
    ).toBe(404)
    expect((await api.send('/api/photo-uploads/nope', fakeFile.jpeg(), 'image/jpeg')).status).toBe(
      404,
    )
    expect((await api.confirm(fernPlant, UNKNOWN_ID)).status).toBe(404)
  })
})

describe('reordering photos', () => {
  it('saves the new order in one request, and the first becomes the cover', async () => {
    const [a, b, c] = [
      await addPhoto(fernPlant),
      await addPhoto(fernPlant),
      await addPhoto(fernPlant),
    ]

    const response = await api.reorder(fernPlant, [c!.id, a!.id, b!.id])
    expect(response.status).toBe(200)
    expect(response.body.status).toBe('reordered')
    expect(response.body.photos.map((photo: Photo) => [photo.id, photo.position])).toEqual([
      [c!.id, 0],
      [a!.id, 1],
      [b!.id, 2],
    ])
    expect((await api.list(fernPlant)).body.photos.map((photo: Photo) => photo.id)).toEqual([
      c!.id,
      a!.id,
      b!.id,
    ])
    expect((await api.plant(fernPlant)).body.plant.coverPhoto.id).toBe(c!.id)
  })

  it('refuses an order that isn’t exactly the plant’s photos', async () => {
    const [a, b] = [await addPhoto(fernPlant), await addPhoto(fernPlant)]
    const other = await addPhoto(fernOtherPlant)

    for (const photoIds of [
      [a!.id],
      [a!.id, b!.id, other.id],
      [a!.id, other.id],
      [a!.id, UNKNOWN_ID],
    ]) {
      const response = await api.reorder(fernPlant, photoIds)
      expect(response.status).toBe(400)
      expect(response.body.status).toBe('invalid')
    }
    expect((await api.reorder(fernPlant, [a!.id, a!.id])).body.errors.fieldErrors).toEqual({
      photoIds: ['List each photo only once.'],
    })
    expect((await api.list(fernPlant)).body.photos.map((photo: Photo) => photo.id)).toEqual([
      a!.id,
      b!.id,
    ])
  })
})

describe('deleting', () => {
  it('a photo deletes its file data and closes the gap in the order', async () => {
    const [a, b, c] = [
      await addPhoto(fernPlant),
      await addPhoto(fernPlant),
      await addPhoto(fernPlant),
    ]
    expect(await storedFileCount()).toBe(3)

    const response = await api.remove(fernPlant, a!.id)
    expect(response.status).toBe(200)
    expect(response.body.photos.map((photo: Photo) => [photo.id, photo.position])).toEqual([
      [b!.id, 0],
      [c!.id, 1],
    ])
    expect(await storedFileCount()).toBe(2)
    expect((await api.view(a!.url)).status).toBe(404)
    expect((await api.plant(fernPlant)).body.plant.coverPhoto.id).toBe(b!.id)

    expect((await api.remove(fernPlant, a!.id)).status).toBe(404)
  })

  it('a plant deletes all its photos and their file data, uploads in progress included', async () => {
    await addPhoto(fernPlant)
    await addPhoto(fernPlant)
    const pending = fakeFile.jpeg()
    const address = await requestAddress(fernPlant, pending)
    await api.send(address.url, pending, 'image/jpeg')
    const kept = await addPhoto(fernOtherPlant)
    expect(await storedFileCount()).toBe(4)

    expect((await as(FERN, request(app).delete(`/api/plants/${fernPlant}`))).status).toBe(200)

    expect(await db.select().from(plantPhotos).where(eq(plantPhotos.plantId, fernPlant))).toEqual(
      [],
    )
    expect(await db.select().from(photoUploads)).toEqual([])
    const files = await db.select({ key: photoFiles.storageKey }).from(photoFiles)
    expect(files).toHaveLength(1)
    expect((await api.view(kept.url)).status).toBe(200)
  })
})

describe('privacy', () => {
  it('answers not found to another collector on every photo route', async () => {
    const photo = await addPhoto(fernPlant)
    const bytes = fakeFile.jpeg()
    const address = await requestAddress(fernPlant, bytes)
    await api.send(address.url, bytes, 'image/jpeg')

    const answers = {
      list: await api.list(fernPlant, MOSS),
      requestUpload: await api.requestUpload(
        fernPlant,
        { contentType: 'image/jpeg', sizeBytes: 10 },
        MOSS,
      ),
      send: await api.send(address.url, bytes, 'image/jpeg', MOSS),
      confirm: await api.confirm(fernPlant, address.uploadId, MOSS),
      confirmOnOwnPlant: await api.confirm(mossPlant, address.uploadId, MOSS),
      view: await api.view(photo.url, MOSS),
      reorder: await api.reorder(fernPlant, [photo.id], MOSS),
      remove: await api.remove(fernPlant, photo.id, MOSS),
      viewThroughOwnPlant: await api.view(`/api/plants/${mossPlant}/photos/${photo.id}/file`, MOSS),
      removeThroughOwnPlant: await api.remove(mossPlant, photo.id, MOSS),
    }
    const notFound = { status: 404, body: { status: 'not-found' } }
    expect(
      Object.fromEntries(
        Object.entries(answers).map(([route, answer]) => [
          route,
          { status: answer.status, body: answer.body },
        ]),
      ),
    ).toEqual(Object.fromEntries(Object.keys(answers).map((route) => [route, notFound])))

    // Nothing changed.
    expect((await api.list(fernPlant)).body.photos).toEqual([photo])
    expect((await api.confirm(fernPlant, address.uploadId)).status).toBe(201)
  })

  it('refuses signed-out requests on every photo route', async () => {
    const photo = await addPhoto(fernPlant)
    const bytes = fakeFile.jpeg()
    const address = await requestAddress(fernPlant, bytes)

    const answers = [
      await api.list(fernPlant, null),
      await api.requestUpload(fernPlant, { contentType: 'image/jpeg', sizeBytes: 10 }, null),
      await api.send(address.url, bytes, 'image/jpeg', null),
      await api.confirm(fernPlant, address.uploadId, null),
      await api.view(photo.url, null),
      await api.reorder(fernPlant, [photo.id], null),
      await api.remove(fernPlant, photo.id, null),
    ]
    expect(answers.map((answer) => answer.status)).toEqual(Array(answers.length).fill(401))
    expect((await api.list(fernPlant)).body.photos).toEqual([photo])
  })
})
