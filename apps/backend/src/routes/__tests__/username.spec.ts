import express from 'express'
import request from 'supertest'
import { eq } from 'drizzle-orm'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../app.ts'
import { profiles, retiredUsernames } from '../../db/schema.ts'
import { createTestDatabase } from '../../testing/database.ts'
import { SIGNED_IN_AS } from '../../testing/fakeClerk.ts'
import { TEST_SIGNING_SECRET } from '../../testing/webhooks.ts'

// Clerk's auth is faked: a request is signed in as whoever its SIGNED_IN_AS header names.
vi.mock('@clerk/express', () => import('../../testing/fakeClerk.ts'))

const { db, close } = await createTestDatabase()
const app = createApp({ db, authorizedParties: [], webhookSigningSecret: TEST_SIGNING_SECRET })

beforeEach(async () => {
  await db.delete(profiles)
  await db.delete(retiredUsernames)
})
afterAll(() => close())

/** A profile as Clerk's sign-up webhook creates it, optionally with a username already chosen. */
async function insertProfile(clerkUserId: string, username: string | null = null) {
  await db
    .insert(profiles)
    .values({ clerkUserId, username, temperatureUnit: username ? 'celsius' : null })
}

async function profileOf(clerkUserId: string) {
  const [profile] = await db.select().from(profiles).where(eq(profiles.clerkUserId, clerkUserId))
  return profile
}

function checkAvailability(username: string, as = 'user_fern') {
  return request(app).get('/api/me/username-availability').query({ username }).set(SIGNED_IN_AS, as)
}

function chooseUsername(body: object, as: string | null = 'user_fern', server = app) {
  const req = request(server).post('/api/me/username')
  return as ? req.set(SIGNED_IN_AS, as).send(body) : req.send(body)
}

/**
 * The app behind a gate that holds requests until `count` have arrived, then lets them through
 * together, so they really are handled at the same time. The gate reads the JSON bodies first:
 * reading them afterwards would wait on the network and put the requests one after the other.
 */
function startingTogether(count: number) {
  let arrived = 0
  let releaseAll = () => {}
  const allArrived = new Promise<void>((resolve) => (releaseAll = resolve))
  const gate = express()
  gate.use(express.json())
  gate.use(async (_req, _res, next) => {
    arrived += 1
    if (arrived === count) releaseAll()
    await allArrived
    next()
  })
  gate.use(app)
  return gate
}

describe('GET /api/me/username-availability', () => {
  beforeEach(() => insertProfile('user_fern'))

  it('answers available for a free name', async () => {
    const response = await checkAvailability('FernQueen')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'available' })
  })

  it.each([
    ['fq', 'too-short'],
    ['a'.repeat(31), 'too-long'],
    ['fern queen', 'invalid-characters'],
    ['fern.queen', 'invalid-characters'],
  ])('answers invalid for %s, with the reason', async (username, reason) => {
    const response = await checkAvailability(username)

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'invalid', reason })
  })

  it('answers invalid when no username is given', async () => {
    const response = await request(app)
      .get('/api/me/username-availability')
      .set(SIGNED_IN_AS, 'user_fern')

    expect(response.body).toEqual({ status: 'invalid', reason: 'too-short' })
  })

  it.each(['fernqueen', 'FernQueen', 'FERNQUEEN'])(
    'answers unavailable for %s when fernqueen is taken',
    async (username) => {
      await insertProfile('user_moss', 'fernqueen')

      expect((await checkAvailability(username)).body).toEqual({ status: 'unavailable' })
    },
  )

  it.each(['admin', 'Admin', 'discover', 'Settings', 'sign-in', 'choose-username'])(
    'answers unavailable for the reserved name %s',
    async (username) => {
      expect((await checkAvailability(username)).body).toEqual({ status: 'unavailable' })
    },
  )

  it('answers unavailable for a retired name, in any letter case', async () => {
    await db.insert(retiredUsernames).values({ usernameLower: 'oldfern' })

    expect((await checkAvailability('oldfern')).body).toEqual({ status: 'unavailable' })
    expect((await checkAvailability('OldFern')).body).toEqual({ status: 'unavailable' })
  })

  it('refuses a signed-out request', async () => {
    const response = await request(app)
      .get('/api/me/username-availability')
      .query({ username: 'FernQueen' })

    expect(response.status).toBe(401)
    expect(response.body).toEqual({ status: 'signed-out' })
  })

  it('answers profile-pending before the profile exists', async () => {
    const response = await checkAvailability('FernQueen', 'user_new')

    expect(response.status).toBe(409)
    expect(response.body).toEqual({ status: 'profile-pending' })
  })
})

describe('POST /api/me/username', () => {
  beforeEach(() => insertProfile('user_fern'))

  it('saves the username, as typed, and the temperature unit', async () => {
    const response = await chooseUsername({ username: 'FernQueen', temperatureUnit: 'fahrenheit' })

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      status: 'saved',
      profile: expect.objectContaining({ username: 'FernQueen', temperatureUnit: 'fahrenheit' }),
    })
    expect(await profileOf('user_fern')).toMatchObject({
      username: 'FernQueen',
      usernameLower: 'fernqueen',
      temperatureUnit: 'fahrenheit',
    })
  })

  it('refuses a second attempt, whether to change the name or set it again', async () => {
    await chooseUsername({ username: 'FernQueen', temperatureUnit: 'celsius' })

    for (const username of ['MossKing', 'fernqueen', 'FernQueen']) {
      const response = await chooseUsername({ username, temperatureUnit: 'fahrenheit' })
      expect(response.status).toBe(409)
      expect(response.body).toEqual({ status: 'already-set' })
    }
    expect(await profileOf('user_fern')).toMatchObject({
      username: 'FernQueen',
      temperatureUnit: 'celsius',
    })
  })

  it('refuses a name taken in a different letter case', async () => {
    await insertProfile('user_moss', 'fernqueen')

    const response = await chooseUsername({ username: 'FernQueen', temperatureUnit: 'celsius' })

    expect(response.status).toBe(409)
    expect(response.body).toEqual({ status: 'unavailable' })
    expect(await profileOf('user_fern')).toMatchObject({ username: null, temperatureUnit: null })
  })

  it.each(['admin', 'ADMIN', 'greenhouse', 'Sign-Up', 'API', 'LeafNode', 'Moderator'])(
    'refuses the reserved name %s',
    async (username) => {
      const response = await chooseUsername({ username, temperatureUnit: 'celsius' })

      expect(response.status).toBe(409)
      expect(response.body).toEqual({ status: 'unavailable' })
    },
  )

  it('refuses a retired name', async () => {
    await db.insert(retiredUsernames).values({ usernameLower: 'oldfern' })

    const response = await chooseUsername({ username: 'OldFern', temperatureUnit: 'celsius' })

    expect(response.status).toBe(409)
    expect(response.body).toEqual({ status: 'unavailable' })
  })

  it.each([
    ['fq', 'too-short'],
    ['a'.repeat(31), 'too-long'],
    ['fern queen', 'invalid-characters'],
  ])('refuses %s, with the reason', async (username, reason) => {
    const response = await chooseUsername({ username, temperatureUnit: 'celsius' })

    expect(response.status).toBe(400)
    expect(response.body).toEqual({ status: 'invalid', reason })
    expect(await profileOf('user_fern')).toMatchObject({ username: null })
  })

  it.each([
    { username: 'FernQueen' },
    { username: 'FernQueen', temperatureUnit: 'kelvin' },
    { temperatureUnit: 'celsius' },
    { username: 42, temperatureUnit: 'celsius' },
  ])('refuses the malformed request %o', async (body) => {
    const response = await chooseUsername(body)

    expect(response.status).toBe(400)
    expect(await profileOf('user_fern')).toMatchObject({ username: null })
  })

  it('lets exactly one of two collectors claiming the same name at once have it', async () => {
    await insertProfile('user_moss')
    const server = startingTogether(2)

    const responses = await Promise.all([
      chooseUsername({ username: 'FernQueen', temperatureUnit: 'celsius' }, 'user_fern', server),
      chooseUsername({ username: 'fernqueen', temperatureUnit: 'celsius' }, 'user_moss', server),
    ])

    expect(responses.map((response) => response.body.status).sort()).toEqual([
      'saved',
      'unavailable',
    ])
    const owners = await db.select().from(profiles).where(eq(profiles.usernameLower, 'fernqueen'))
    expect(owners).toHaveLength(1)
  })

  it('refuses a signed-out request', async () => {
    const response = await chooseUsername(
      { username: 'FernQueen', temperatureUnit: 'celsius' },
      null,
    )

    expect(response.status).toBe(401)
    expect(response.body).toEqual({ status: 'signed-out' })
  })

  it('answers profile-pending before the profile exists', async () => {
    const response = await chooseUsername(
      { username: 'FernQueen', temperatureUnit: 'celsius' },
      'user_new',
    )

    expect(response.status).toBe(409)
    expect(response.body).toEqual({ status: 'profile-pending' })
  })
})
