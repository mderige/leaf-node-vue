import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../app.ts'
import { profiles } from '../../db/schema.ts'
import { createTestDatabase } from '../../testing/database.ts'
import { SIGNED_IN_AS } from '../../testing/fakeClerk.ts'
import { TEST_SIGNING_SECRET } from '../../testing/webhooks.ts'

// Clerk's auth is faked: a request is signed in as whoever its SIGNED_IN_AS header names.
vi.mock('@clerk/express', () => import('../../testing/fakeClerk.ts'))

const { db, close } = await createTestDatabase()
const app = createApp({ db, authorizedParties: [], webhookSigningSecret: TEST_SIGNING_SECRET })

beforeEach(async () => {
  await db.delete(profiles)
})
afterAll(() => close())

async function insertProfile(clerkUserId: string) {
  const [profile] = await db.insert(profiles).values({ clerkUserId }).returning()
  if (!profile) throw new Error('The insert returned no row')
  return profile
}

describe('GET /api/me', () => {
  it('answers "signed-out" when there is no session', async () => {
    const response = await request(app).get('/api/me')

    expect(response.status).toBe(401)
    expect(response.body).toEqual({ status: 'signed-out' })
  })

  it('answers "profile-pending" when signed in before the webhook has created the profile', async () => {
    const response = await request(app).get('/api/me').set(SIGNED_IN_AS, 'user_fern')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'profile-pending' })
  })

  it('returns the profile once it exists, without the Clerk user ID', async () => {
    const profile = await insertProfile('user_fern')

    const response = await request(app).get('/api/me').set(SIGNED_IN_AS, 'user_fern')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      status: 'ready',
      profile: {
        id: profile.id,
        username: null,
        temperatureUnit: null,
        name: null,
        bio: null,
        avatarId: null,
        createdAt: profile.createdAt.toISOString(),
        updatedAt: profile.updatedAt.toISOString(),
      },
    })
  })

  it('includes the username and temperature unit once chosen', async () => {
    await db
      .insert(profiles)
      .values({ clerkUserId: 'user_fern', username: 'FernQueen', temperatureUnit: 'celsius' })

    const response = await request(app).get('/api/me').set(SIGNED_IN_AS, 'user_fern')

    expect(response.body.profile).toMatchObject({
      username: 'FernQueen',
      temperatureUnit: 'celsius',
    })
  })

  it("doesn't return another collector's profile", async () => {
    await insertProfile('user_moss')

    const response = await request(app).get('/api/me').set(SIGNED_IN_AS, 'user_fern')

    expect(response.body).toEqual({ status: 'profile-pending' })
  })
})
