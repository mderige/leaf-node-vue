import { sql } from 'drizzle-orm'
import { fromPglite } from 'pg-boss'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import {
  photoFiles,
  photoUploads,
  plantPhotos,
  plants,
  profiles,
  species,
} from '../../db/schema.ts'
import { PostgresPhotoStorage } from '../../photoStorage/postgres.ts'
import { seedSpecies } from '../../seed/seedSpecies.ts'
import { createTestDatabase } from '../../testing/database.ts'
import { cleanUpPhotoUploads } from '../cleanUpPhotoUploads.ts'
import { JOBS } from '../index.ts'
import { startJobQueue } from '../queue.ts'

const { db, client, close } = await createTestDatabase()
const photoStorage = new PostgresPhotoStorage(db)
afterAll(() => close())

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4])
let plantId = ''
let profileId = ''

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

beforeEach(async () => {
  await db.delete(photoFiles)
  await db.delete(plants)
  await db.delete(profiles)
  const [profile] = await db
    .insert(profiles)
    .values({ clerkUserId: 'user_fern', username: 'FernQueen' })
    .returning()
  profileId = profile!.id
  const [plant] = await db
    .insert(plants)
    .values({ profileId, speciesId: (await db.select().from(species))[0]!.id })
    .returning()
  plantId = plant!.id
})

/** An upload address issued `hoursAgo`, with its file stored if it was `sent`. */
async function upload(key: string, { hoursAgo, sent }: { hoursAgo: number; sent: boolean }) {
  const issued = sql`now() - make_interval(hours => ${hoursAgo})`
  await db.insert(photoUploads).values({
    profileId,
    plantId,
    storageKey: key,
    contentType: 'image/jpeg',
    sizeBytes: JPEG.length,
    createdAt: issued,
    expiresAt: sql`${issued} + interval '15 minutes'`,
    uploadedAt: sent ? issued : null,
  })
  if (sent) await photoStorage.save(key, { contentType: 'image/jpeg', bytes: JPEG })
}

/** A photo attached to the plant a long time ago. */
async function attachedPhoto(key: string, position: number) {
  await photoStorage.save(key, { contentType: 'image/jpeg', bytes: JPEG })
  await db.insert(plantPhotos).values({
    plantId,
    storageKey: key,
    position,
    sizeBytes: JPEG.length,
    contentType: 'image/jpeg',
    createdAt: sql`now() - interval '30 days'`,
  })
}

async function remaining() {
  const uploads = await db.select({ key: photoUploads.storageKey }).from(photoUploads)
  const files = await db.select({ key: photoFiles.storageKey }).from(photoFiles)
  return {
    uploads: uploads.map((row) => row.key).sort(),
    files: files.map((row) => row.key).sort(),
  }
}

describe('cleanUpPhotoUploads', () => {
  it('deletes uploads never attached that are more than 24 hours old, with their files', async () => {
    await upload('old-sent', { hoursAgo: 25, sent: true })
    await upload('old-unsent', { hoursAgo: 48, sent: false })
    await upload('recent-sent', { hoursAgo: 23, sent: true })
    await upload('recent-unsent', { hoursAgo: 1, sent: false })
    await attachedPhoto('attached-1', 0)
    await attachedPhoto('attached-2', 1)

    const result = await cleanUpPhotoUploads.run({ db, photoStorage })

    expect(result).toEqual({ uploadsDeleted: 2, filesDeleted: 1 })
    expect(await remaining()).toEqual({
      uploads: ['recent-sent', 'recent-unsent'],
      files: ['attached-1', 'attached-2', 'recent-sent'],
    })
  })

  it('never deletes the file of an attached photo', async () => {
    await attachedPhoto('attached', 0)
    // A leftover upload row pointing at an attached photo's file, which shouldn't exist.
    await db.insert(photoUploads).values({
      profileId,
      plantId,
      storageKey: 'attached',
      contentType: 'image/jpeg',
      sizeBytes: JPEG.length,
      createdAt: sql`now() - interval '2 days'`,
      expiresAt: sql`now() - interval '2 days'`,
      uploadedAt: sql`now() - interval '2 days'`,
    })

    expect(await cleanUpPhotoUploads.run({ db, photoStorage })).toEqual({
      uploadsDeleted: 1,
      filesDeleted: 0,
    })
    expect((await remaining()).files).toEqual(['attached'])
  })

  it('has nothing to do when nothing is abandoned', async () => {
    await attachedPhoto('attached', 0)
    expect(await cleanUpPhotoUploads.run({ db, photoStorage })).toEqual({
      uploadsDeleted: 0,
      filesDeleted: 0,
    })
  })
})

describe('the job queue', () => {
  it('schedules the cleanup daily and runs it when sent', async () => {
    await upload('old-sent', { hoursAgo: 25, sent: true })
    const queue = await startJobQueue(
      { db: fromPglite(client), backend: 'pglite' },
      JOBS,
      { db, photoStorage },
      { pollingIntervalSeconds: 0.5 },
    )
    try {
      const [schedule] = await queue.getSchedules(cleanUpPhotoUploads.name)
      expect(schedule).toMatchObject({
        name: 'clean-up-photo-uploads',
        cron: '15 3 * * *',
        timezone: 'UTC',
      })

      const jobId = await queue.send(cleanUpPhotoUploads.name)
      await expect
        .poll(
          async () => (await queue.findJobs(cleanUpPhotoUploads.name, { id: jobId! }))[0]?.state,
          {
            timeout: 10_000,
            interval: 200,
          },
        )
        .toBe('completed')
      expect(await remaining()).toEqual({ uploads: [], files: [] })
    } finally {
      await queue.stop({ graceful: false, close: false })
    }
  }, 20_000)
})
