import request from 'supertest'
import { eq } from 'drizzle-orm'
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
  await db.insert(profiles).values([
    { clerkUserId: 'user_fern', username: 'FernQueen', temperatureUnit: 'celsius' },
    { clerkUserId: 'user_moss', username: 'MossKing', temperatureUnit: 'fahrenheit' },
  ])
})
afterAll(() => close())

function updateProfile(body: unknown, as: string | null = 'user_fern') {
  const req = request(app).patch('/api/me/profile')
  return as ? req.set(SIGNED_IN_AS, as).send(body as object) : req.send(body as object)
}

async function rowOf(clerkUserId: string) {
  const [row] = await db.select().from(profiles).where(eq(profiles.clerkUserId, clerkUserId))
  if (!row) throw new Error(`No profile for ${clerkUserId}`)
  return row
}

async function whoAmI(as = 'user_fern') {
  const response = await request(app).get('/api/me').set(SIGNED_IN_AS, as)
  return response.body.profile
}

describe('PATCH /api/me/profile', () => {
  it.each([
    ['name', 'Mara Lindqvist'],
    ['bio', 'Aroids, mostly.\nToo many Anthuriums.'],
    ['avatarId', 'monstera-leaf'],
    ['temperatureUnit', 'fahrenheit'],
  ])('saves the %s, and "who am I" returns it', async (field, value) => {
    const response = await updateProfile({ [field]: value })

    expect(response.status).toBe(200)
    expect(response.body.status).toBe('saved')
    expect(response.body.profile[field]).toBe(value)
    expect((await whoAmI())[field]).toBe(value)
  })

  it('saves several fields at once', async () => {
    const response = await updateProfile({
      name: 'Mara',
      bio: 'Hoyas',
      avatarId: 'fern-frond',
      temperatureUnit: 'fahrenheit',
    })

    expect(response.status).toBe(200)
    expect(await whoAmI()).toMatchObject({
      username: 'FernQueen',
      name: 'Mara',
      bio: 'Hoyas',
      avatarId: 'fern-frond',
      temperatureUnit: 'fahrenheit',
    })
  })

  it('leaves the other fields unchanged in a partial update', async () => {
    await updateProfile({ name: 'Mara', bio: 'Hoyas', avatarId: 'fern-frond' })

    await updateProfile({ bio: 'Ferns now' })

    expect(await whoAmI()).toMatchObject({
      username: 'FernQueen',
      name: 'Mara',
      bio: 'Ferns now',
      avatarId: 'fern-frond',
      temperatureUnit: 'celsius',
    })
  })

  it('trims the name and bio, and clears them when empty', async () => {
    await updateProfile({ name: '  Mara  ', bio: '  Hoyas  ' })
    expect(await whoAmI()).toMatchObject({ name: 'Mara', bio: 'Hoyas' })

    await updateProfile({ name: '   ', bio: '' })
    expect(await whoAmI()).toMatchObject({ name: null, bio: null })
  })

  describe('refuses, changing nothing', () => {
    beforeEach(async () => {
      await updateProfile({ name: 'Mara', bio: 'Hoyas', avatarId: 'fern-frond' })
    })

    async function expectUnchanged() {
      expect(await rowOf('user_fern')).toMatchObject({
        username: 'FernQueen',
        name: 'Mara',
        bio: 'Hoyas',
        avatarId: 'fern-frond',
        temperatureUnit: 'celsius',
      })
    }

    it('an avatar that is not a preset', async () => {
      const response = await updateProfile({ avatarId: 'rose', name: 'Changed' })

      expect(response.status).toBe(400)
      expect(response.body).toEqual({
        status: 'invalid',
        errors: {
          formErrors: [],
          fieldErrors: { avatarId: ['Choose one of the preset avatars.'] },
        },
      })
      await expectUnchanged()
    })

    it('a name over 50 characters', async () => {
      const response = await updateProfile({ name: 'n'.repeat(51), bio: 'Changed' })

      expect(response.status).toBe(400)
      expect(response.body.errors.fieldErrors).toEqual({
        name: ['Names can have at most 50 characters.'],
      })
      await expectUnchanged()
    })

    it('a bio over 160 characters', async () => {
      const response = await updateProfile({ bio: 'b'.repeat(161) })

      expect(response.status).toBe(400)
      expect(response.body.errors.fieldErrors).toEqual({
        bio: ['Bios can have at most 160 characters.'],
      })
      await expectUnchanged()
    })

    it.each([{ username: 'NewName' }, { username: 'NewName', name: 'Changed' }])(
      'a username, as in %o',
      async (body) => {
        const response = await updateProfile(body)

        expect(response.status).toBe(400)
        expect(response.body.errors.formErrors).toEqual(['Usernames can’t be changed.'])
        await expectUnchanged()
      },
    )

    it('other unknown fields', async () => {
      const response = await updateProfile({ name: 'Changed', clerkUserId: 'user_moss' })

      expect(response.status).toBe(400)
      expect(response.body.errors.formErrors).toEqual([
        'Unknown field: clerkUserId. You can update name, bio, avatarId, temperatureUnit.',
      ])
      await expectUnchanged()
    })

    it('an empty update', async () => {
      const response = await updateProfile({})

      expect(response.status).toBe(400)
      await expectUnchanged()
    })

    it('a body that is not valid JSON', async () => {
      const response = await request(app)
        .patch('/api/me/profile')
        .set(SIGNED_IN_AS, 'user_fern')
        .set('Content-Type', 'application/json')
        .send('{"name": ')

      expect(response.status).toBe(400)
      await expectUnchanged()
    })
  })

  it('refuses a collector who has not chosen a username', async () => {
    await db.insert(profiles).values({ clerkUserId: 'user_new' })

    const response = await updateProfile({ name: 'Newcomer' }, 'user_new')

    expect(response.status).toBe(409)
    expect(response.body).toEqual({ status: 'username-required' })
    expect(await rowOf('user_new')).toMatchObject({ name: null })
  })

  it('answers profile-pending before the profile exists', async () => {
    const response = await updateProfile({ name: 'Newcomer' }, 'user_unknown')

    expect(response.status).toBe(409)
    expect(response.body).toEqual({ status: 'profile-pending' })
  })

  it('refuses a signed-out request', async () => {
    const response = await updateProfile({ name: 'Anyone' }, null)

    expect(response.status).toBe(401)
    expect(response.body).toEqual({ status: 'signed-out' })
    expect(await rowOf('user_fern')).toMatchObject({ name: null })
  })

  it("only ever changes the signed-in collector's own profile", async () => {
    const moss = await rowOf('user_moss')

    // Naming the other profile is refused outright...
    expect((await updateProfile({ id: moss.id, name: 'Hacked' })).status).toBe(400)
    // ...and a normal update only touches the sender's profile.
    expect((await updateProfile({ name: 'Mara', avatarId: 'seedling' })).status).toBe(200)

    expect(await rowOf('user_moss')).toEqual(moss)
    expect(await rowOf('user_fern')).toMatchObject({ name: 'Mara', avatarId: 'seedling' })
  })
})
