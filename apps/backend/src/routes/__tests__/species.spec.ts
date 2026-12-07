import request from 'supertest'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { SPECIES_SEARCH_LIMIT } from '@leaf-node/shared'
import { createApp } from '../../app.ts'
import { profiles, species } from '../../db/schema.ts'
import { seedSpecies } from '../../seed/seedSpecies.ts'
import { STARTER_SPECIES } from '../../seed/starterSpecies.ts'
import { createTestDatabase } from '../../testing/database.ts'
import { SIGNED_IN_AS } from '../../testing/fakeClerk.ts'
import { TEST_SIGNING_SECRET } from '../../testing/webhooks.ts'

// Clerk's auth is faked: a request is signed in as whoever its SIGNED_IN_AS header names.
vi.mock('@clerk/express', () => import('../../testing/fakeClerk.ts'))

const { db, close } = await createTestDatabase()
const app = createApp({ db, authorizedParties: [], webhookSigningSecret: TEST_SIGNING_SECRET })

beforeAll(async () => {
  await seedSpecies(db, STARTER_SPECIES)
  await db
    .insert(profiles)
    .values([
      { clerkUserId: 'user_fern', username: 'FernQueen', temperatureUnit: 'celsius' },
      { clerkUserId: 'user_new' },
    ])
})
afterAll(() => close())

function search(q: string, as: string | null = 'user_fern') {
  const req = request(app).get('/api/species').query({ q })
  return as ? req.set(SIGNED_IN_AS, as) : req
}

async function botanicalNamesFor(q: string) {
  const response = await search(q)
  expect(response.status).toBe(200)
  return (response.body.species as { botanicalName: string }[]).map((found) => found.botanicalName)
}

async function speciesId(botanicalName: string) {
  const [row] = await db.select().from(species).where(eq(species.botanicalName, botanicalName))
  if (!row) throw new Error(`${botanicalName} isn't in the starter list`)
  return row.id
}

describe('GET /api/species?q=…', () => {
  it('finds a species by common name, with its botanical name', async () => {
    const response = await search('Monstera')

    expect(response.body.species[0]).toEqual({
      id: await speciesId('Monstera deliciosa'),
      genus: 'Monstera',
      speciesName: 'deliciosa',
      botanicalName: 'Monstera deliciosa',
      commonName: 'Monstera',
      growthHabit: 'climbing',
    })
  })

  it.each([
    ['monstra', 'Monstera deliciosa'],
    ['filodendron melanochrysum', 'Philodendron melanochrysum'],
    ['anthurim crystallinum', 'Anthurium crystallinum'],
    ['calthea orbifolia', 'Goeppertia orbifolia'],
    ['pepromia', 'Peperomia argyreia'],
    ['hoyya carnosa', 'Hoya carnosa'],
    ['pothso', 'Epipremnum aureum'],
    ['string of perals', 'Curio rowleyanus'],
  ])('finds the right plant despite the typo in %j', async (typo, botanicalName) => {
    expect(await botanicalNamesFor(typo)).toContain(botanicalName)
  })

  it('finds a species by botanical name, and by part of a word as the collector types', async () => {
    expect((await botanicalNamesFor('Goeppertia orbifolia'))[0]).toBe('Goeppertia orbifolia')
    expect((await botanicalNamesFor('orbif'))[0]).toBe('Goeppertia orbifolia')
    expect(await botanicalNamesFor('Calathea orb')).toContain('Goeppertia orbifolia')
  })

  it('puts names that start with the text first', async () => {
    const names = await botanicalNamesFor('hoya')

    expect(names.length).toBe(SPECIES_SEARCH_LIMIT)
    expect(names.every((name) => name.startsWith('Hoya '))).toBe(true)
  })

  it('returns a small number of matches', async () => {
    expect((await botanicalNamesFor('a')).length).toBeLessThanOrEqual(SPECIES_SEARCH_LIMIT)
  })

  it('returns nothing for empty text, or text that matches nothing', async () => {
    expect(await botanicalNamesFor('')).toEqual([])
    expect(await botanicalNamesFor('   ')).toEqual([])
    expect(await botanicalNamesFor('zzqqxx')).toEqual([])
  })

  it('treats % and _ as plain characters', async () => {
    expect(await botanicalNamesFor('%')).toEqual([])
    expect(await botanicalNamesFor('_')).toEqual([])
  })

  it('refuses very long text', async () => {
    expect((await search('m'.repeat(101))).status).toBe(400)
  })

  it('refuses a signed-out request', async () => {
    const response = await search('monstera', null)

    expect(response.status).toBe(401)
    expect(response.body).toEqual({ status: 'signed-out' })
  })

  it('refuses a collector who has not chosen a username yet', async () => {
    const response = await search('monstera', 'user_new')

    expect(response.status).toBe(409)
    expect(response.body).toEqual({ status: 'username-required' })
  })
})

describe('GET /api/species/:id/cultivars', () => {
  function cultivarsOf(id: string, as: string | null = 'user_fern') {
    const req = request(app).get(`/api/species/${id}/cultivars`)
    return as ? req.set(SIGNED_IN_AS, as) : req
  }

  it('lists the species’ cultivars in alphabetical order', async () => {
    const response = await cultivarsOf(await speciesId('Monstera deliciosa'))

    expect(response.status).toBe(200)
    expect(response.body.cultivars.map((cultivar: { name: string }) => cultivar.name)).toEqual([
      'Albo Variegata',
      'Aurea',
      'Thai Constellation',
    ])
  })

  it('lists nothing for a species without cultivars', async () => {
    const response = await cultivarsOf(await speciesId('Monstera obliqua'))

    expect(response.body).toEqual({ cultivars: [] })
  })

  it('answers not found for an unknown species', async () => {
    expect((await cultivarsOf('0b0e1f2a-3c4d-4e5f-8a9b-0c1d2e3f4a5b')).status).toBe(404)
    expect((await cultivarsOf('not-an-id')).status).toBe(404)
  })

  it('refuses a signed-out request', async () => {
    expect((await cultivarsOf(await speciesId('Monstera deliciosa'), null)).status).toBe(401)
  })
})
