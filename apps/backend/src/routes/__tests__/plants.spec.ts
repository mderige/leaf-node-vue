import request from 'supertest'
import { and, eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../app.ts'
import { cultivars, plants, profiles, species } from '../../db/schema.ts'
import { seedSpecies } from '../../seed/seedSpecies.ts'
import type { SpeciesEntry } from '../../seed/speciesEntry.ts'
import { createTestDatabase } from '../../testing/database.ts'
import { SIGNED_IN_AS } from '../../testing/fakeClerk.ts'
import { TEST_SIGNING_SECRET } from '../../testing/webhooks.ts'

// Clerk's auth is faked: a request is signed in as whoever its SIGNED_IN_AS header names.
vi.mock('@clerk/express', () => import('../../testing/fakeClerk.ts'))

const { db, close } = await createTestDatabase()
const app = createApp({ db, authorizedParties: [], webhookSigningSecret: TEST_SIGNING_SECRET })

const care = {
  soilMoisturePct: [40, 70],
  airTemperatureF: [65, 85],
  humidityPct: [50, 80],
  dailyLightMol: [6, 15],
} satisfies SpeciesEntry['care']

const ids = { monstera: '', pothos: '', thai: '', aurea: '', marbleQueen: '' }

beforeAll(async () => {
  await seedSpecies(db, [
    {
      genus: 'Monstera',
      speciesName: 'deliciosa',
      commonName: 'Monstera',
      growthHabit: 'climbing',
      care,
      cultivars: ['Thai Constellation', 'Aurea'],
    },
    {
      genus: 'Epipremnum',
      speciesName: 'aureum',
      commonName: 'Pothos',
      growthHabit: 'trailing',
      care,
      cultivars: ['Marble Queen'],
    },
  ])
  const idOf = async (botanicalName: string) =>
    (await db.select().from(species).where(eq(species.botanicalName, botanicalName)))[0]!.id
  const cultivarIdOf = async (speciesId: string, name: string) =>
    (
      await db
        .select()
        .from(cultivars)
        .where(and(eq(cultivars.speciesId, speciesId), eq(cultivars.name, name)))
    )[0]!.id
  ids.monstera = await idOf('Monstera deliciosa')
  ids.pothos = await idOf('Epipremnum aureum')
  ids.thai = await cultivarIdOf(ids.monstera, 'Thai Constellation')
  ids.aurea = await cultivarIdOf(ids.monstera, 'Aurea')
  ids.marbleQueen = await cultivarIdOf(ids.pothos, 'Marble Queen')
})

beforeEach(async () => {
  await db.delete(plants)
  await db.delete(profiles)
  await db
    .insert(profiles)
    .values([
      { clerkUserId: 'user_fern', username: 'FernQueen', temperatureUnit: 'celsius' },
      { clerkUserId: 'user_moss', username: 'MossKing', temperatureUnit: 'fahrenheit' },
      { clerkUserId: 'user_new' },
    ])
})
afterAll(() => close())

const UNKNOWN_ID = '0b0e1f2a-3c4d-4e5f-8a9b-0c1d2e3f4a5b'

function as(clerkUserId: string | null, req: request.Test) {
  return clerkUserId ? req.set(SIGNED_IN_AS, clerkUserId) : req
}
const api = {
  list: (who: string | null = 'user_fern') => as(who, request(app).get('/api/plants')),
  create: (body: object, who: string | null = 'user_fern') =>
    as(who, request(app).post('/api/plants')).send(body),
  get: (id: string, who: string | null = 'user_fern') =>
    as(who, request(app).get(`/api/plants/${id}`)),
  update: (id: string, body: object, who: string | null = 'user_fern') =>
    as(who, request(app).patch(`/api/plants/${id}`)).send(body),
  remove: (id: string, who: string | null = 'user_fern') =>
    as(who, request(app).delete(`/api/plants/${id}`)),
}

/** Every field of a plant but its species and cultivar. */
const plantDetails = {
  nickname: 'Big Swiss',
  growthStage: 'juvenile',
  nodeCount: 7,
  variegation: 'heavy',
  variegationNote: 'Half-moon on the third leaf',
  acquiredOn: '2025-03-14',
  acquisitionSource: 'Leaf Node trade',
  pricePaidCents: 12950,
  estimatedValueCents: 20000,
  notes: 'Repotted into bark mix.\nLoves the east window.',
}

async function createFullPlant(who = 'user_fern') {
  const response = await api.create(
    { speciesId: ids.monstera, cultivarId: ids.thai, ...plantDetails },
    who,
  )
  expect(response.status).toBe(201)
  return response.body.plant as { id: string; updatedAt: string }
}

async function plantRows() {
  return db.select().from(plants)
}

describe('POST /api/plants', () => {
  it('adds a plant with every field, owned by the signed-in collector', async () => {
    const response = await api.create({
      speciesId: ids.monstera,
      cultivarId: ids.thai,
      ...plantDetails,
    })

    expect(response.status).toBe(201)
    expect(response.body).toEqual({
      status: 'saved',
      plant: {
        ...plantDetails,
        id: expect.any(String),
        species: {
          id: ids.monstera,
          genus: 'Monstera',
          speciesName: 'deliciosa',
          botanicalName: 'Monstera deliciosa',
          commonName: 'Monstera',
          growthHabit: 'climbing',
        },
        cultivar: { id: ids.thai, name: 'Thai Constellation' },
        coverPhoto: null,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      },
    })
    expect(response.body.plant).not.toHaveProperty('profileId')
    const [row] = await plantRows()
    const [fern] = await db.select().from(profiles).where(eq(profiles.clerkUserId, 'user_fern'))
    expect(row).toMatchObject({
      profileId: fern!.id,
      pricePaidCents: 12950,
      acquiredOn: '2025-03-14',
    })
  })

  it('needs only a species, leaving every other field empty', async () => {
    const response = await api.create({ speciesId: ids.pothos })

    expect(response.status).toBe(201)
    expect(response.body.plant).toMatchObject({
      species: { commonName: 'Pothos' },
      cultivar: null,
      nickname: null,
      growthStage: null,
      nodeCount: null,
      variegation: null,
      variegationNote: null,
      acquiredOn: null,
      acquisitionSource: null,
      pricePaidCents: null,
      estimatedValueCents: null,
      notes: null,
    })
  })

  it('trims text and saves empty text as null', async () => {
    const response = await api.create({
      speciesId: ids.pothos,
      nickname: '  Trailing Tom ',
      notes: '  ',
    })

    expect(response.body.plant).toMatchObject({ nickname: 'Trailing Tom', notes: null })
  })

  describe('refuses invalid input, saving nothing', () => {
    it.each([
      // Leaves the species out: JSON drops undefined.
      [{ speciesId: undefined }, { speciesId: ['Choose a species from the list.'] }],
      [{ speciesId: UNKNOWN_ID }, { speciesId: ['Choose a species from the list.'] }],
      [
        { speciesId: 'MONSTERA', nickname: 'n'.repeat(51) },
        {
          speciesId: ['Choose a species from the list.'],
          nickname: ['Nicknames can have at most 50 characters.'],
        },
      ],
      [{ nodeCount: 1000 }, { nodeCount: ['Node count must be between 0 and 999.'] }],
      [{ pricePaidCents: 129.5 }, { pricePaidCents: ['Prices must be in whole cents.'] }],
      [
        { estimatedValueCents: 10_000_001 },
        { estimatedValueCents: ['Prices can be at most $100,000.'] },
      ],
      [
        { acquiredOn: '14/03/2025' },
        { acquiredOn: ['Enter a date as YYYY-MM-DD, such as 2025-03-14.'] },
      ],
      [{ growthStage: 'seedling' }, { growthStage: ['Choose one of the growth stages.'] }],
      [{ notes: 'n'.repeat(2001) }, { notes: ['Notes can have at most 2,000 characters.'] }],
    ])('%o', async (body, fieldErrors) => {
      const response = await api.create({ speciesId: ids.monstera, ...body })

      expect(response.status).toBe(400)
      expect(response.body).toEqual({ status: 'invalid', errors: { formErrors: [], fieldErrors } })
      expect(await plantRows()).toEqual([])
    })

    it('a cultivar of another species', async () => {
      const response = await api.create({ speciesId: ids.monstera, cultivarId: ids.marbleQueen })

      expect(response.status).toBe(400)
      expect(response.body.errors.fieldErrors).toEqual({
        cultivarId: ['Choose a cultivar of the chosen species.'],
      })
      expect(await plantRows()).toEqual([])
    })

    it('an owner or any other field a plant does not have', async () => {
      const [moss] = await db.select().from(profiles).where(eq(profiles.clerkUserId, 'user_moss'))

      const response = await api.create({ speciesId: ids.monstera, profileId: moss!.id })

      expect(response.status).toBe(400)
      expect(response.body.errors.formErrors).toEqual(['Unknown field: profileId.'])
      expect(await plantRows()).toEqual([])
    })

    it('a body that is not valid JSON', async () => {
      const response = await as('user_fern', request(app).post('/api/plants'))
        .set('Content-Type', 'application/json')
        .send('{"speciesId": ')

      expect(response.status).toBe(400)
      expect(await plantRows()).toEqual([])
    })
  })
})

describe('GET /api/plants/:id', () => {
  it('returns the plant to its owner', async () => {
    const created = await createFullPlant()

    const response = await api.get(created.id)

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'found', plant: created })
  })

  it.each([UNKNOWN_ID, 'not-a-plant-id'])('answers not found for %s', async (id) => {
    const response = await api.get(id)

    expect(response.status).toBe(404)
    expect(response.body).toEqual({ status: 'not-found' })
  })
})

describe('GET /api/plants', () => {
  it("lists only the collector's own plants, newest first", async () => {
    const first = await createFullPlant()
    const second = (await api.create({ speciesId: ids.pothos, nickname: 'Trailing Tom' })).body
      .plant
    await createFullPlant('user_moss')

    const response = await api.list()

    expect(response.status).toBe(200)
    expect(response.body.plants.map((plant: { id: string }) => plant.id)).toEqual([
      second.id,
      first.id,
    ])
  })

  it('lists nothing for a new collection', async () => {
    expect((await api.list()).body).toEqual({ plants: [] })
  })
})

describe('PATCH /api/plants/:id', () => {
  it('changes only the fields given, leaving the rest unchanged', async () => {
    const created = await createFullPlant()

    const response = await api.update(created.id, { nickname: 'Swiss Miss', nodeCount: 9 })

    expect(response.status).toBe(200)
    expect(response.body.plant).toMatchObject({
      ...plantDetails,
      cultivar: { name: 'Thai Constellation' },
      nickname: 'Swiss Miss',
      nodeCount: 9,
    })
    expect((await api.get(created.id)).body.plant).toEqual(response.body.plant)
  })

  it('can change every field', async () => {
    const created = await createFullPlant()

    const response = await api.update(created.id, {
      speciesId: ids.pothos,
      cultivarId: ids.marbleQueen,
      nickname: 'Marbles',
      growthStage: 'mature',
      nodeCount: 30,
      variegation: 'medium',
      variegationNote: 'Even marbling',
      acquiredOn: '2024-02-29',
      acquisitionSource: 'Garden centre',
      pricePaidCents: 999,
      estimatedValueCents: 1500,
      notes: 'Easy going.',
    })

    expect(response.status).toBe(200)
    expect(response.body.plant).toMatchObject({
      species: { botanicalName: 'Epipremnum aureum' },
      cultivar: { id: ids.marbleQueen, name: 'Marble Queen' },
      nickname: 'Marbles',
      growthStage: 'mature',
      nodeCount: 30,
      variegation: 'medium',
      variegationNote: 'Even marbling',
      acquiredOn: '2024-02-29',
      acquisitionSource: 'Garden centre',
      pricePaidCents: 999,
      estimatedValueCents: 1500,
      notes: 'Easy going.',
    })
  })

  it('clears optional fields with null or empty text', async () => {
    const created = await createFullPlant()

    const response = await api.update(created.id, {
      cultivarId: null,
      nickname: '',
      pricePaidCents: null,
      acquiredOn: null,
    })

    expect(response.body.plant).toMatchObject({
      cultivar: null,
      nickname: null,
      pricePaidCents: null,
      acquiredOn: null,
      estimatedValueCents: 20000,
    })
  })

  it('changes the species and cultivar together', async () => {
    const created = await createFullPlant()

    const response = await api.update(created.id, { speciesId: ids.pothos, cultivarId: null })

    expect(response.status).toBe(200)
    expect(response.body.plant).toMatchObject({ species: { commonName: 'Pothos' }, cultivar: null })
  })

  it('changes the cultivar within the species', async () => {
    const created = await createFullPlant()

    const response = await api.update(created.id, { cultivarId: ids.aurea })

    expect(response.body.plant.cultivar).toEqual({ id: ids.aurea, name: 'Aurea' })
  })

  describe('refuses invalid input, changing nothing', () => {
    let created: { id: string; updatedAt: string }
    let before: unknown

    beforeEach(async () => {
      created = await createFullPlant()
      before = (await api.get(created.id)).body
    })

    async function expectUnchanged() {
      expect((await api.get(created.id)).body).toEqual(before)
    }

    it.each([
      [
        { nickname: 'Swiss Miss', nodeCount: -1 },
        { nodeCount: ['Node count must be between 0 and 999.'] },
      ],
      [{ speciesId: null }, { speciesId: ['Choose a species from the list.'] }],
      [{ variegation: 'striped' }, { variegation: ['Choose one of the variegation levels.'] }],
      [
        { acquiredOn: '2025-02-30' },
        { acquiredOn: ['Enter a date as YYYY-MM-DD, such as 2025-03-14.'] },
      ],
      [{ pricePaidCents: -100 }, { pricePaidCents: ['Prices can’t be negative.'] }],
    ])('%o', async (body, fieldErrors) => {
      const response = await api.update(created.id, body)

      expect(response.status).toBe(400)
      expect(response.body.errors.fieldErrors).toEqual(fieldErrors)
      await expectUnchanged()
    })

    it('a new species that the current cultivar does not belong to', async () => {
      const response = await api.update(created.id, { speciesId: ids.pothos, nickname: 'Changed' })

      expect(response.status).toBe(400)
      expect(response.body.errors.fieldErrors).toEqual({
        cultivarId: ['Choose a cultivar of the chosen species.'],
      })
      await expectUnchanged()
    })

    it('a cultivar of another species', async () => {
      const response = await api.update(created.id, { cultivarId: ids.marbleQueen })

      expect(response.status).toBe(400)
      await expectUnchanged()
    })

    it('an empty update, or a field a plant does not have', async () => {
      expect((await api.update(created.id, {})).body.errors.formErrors).toEqual([
        'Send at least one field to change.',
      ])
      expect((await api.update(created.id, { id: UNKNOWN_ID })).status).toBe(400)
      await expectUnchanged()
    })
  })

  it('answers not found for a plant that does not exist', async () => {
    const response = await api.update(UNKNOWN_ID, { nickname: 'Ghost' })

    expect(response.status).toBe(404)
    expect(response.body).toEqual({ status: 'not-found' })
  })
})

describe('DELETE /api/plants/:id', () => {
  it('removes the plant', async () => {
    const created = await createFullPlant()

    const response = await api.remove(created.id)

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'deleted' })
    expect((await api.get(created.id)).status).toBe(404)
    expect(await plantRows()).toEqual([])
  })

  it('answers not found for a plant that does not exist', async () => {
    const response = await api.remove(UNKNOWN_ID)

    expect(response.status).toBe(404)
    expect(response.body).toEqual({ status: 'not-found' })
  })
})

describe("another collector's plant", () => {
  let fernPlant: { id: string }
  let before: unknown

  beforeEach(async () => {
    fernPlant = await createFullPlant('user_fern')
    before = (await api.get(fernPlant.id)).body
  })

  const answer = async (req: request.Test) => {
    const response = await req
    return { status: response.status, body: response.body }
  }
  // The same answer as for a plant that doesn't exist, so it never reveals that the plant exists.
  const notFound = { status: 404, body: { status: 'not-found' } }

  it('is not found when opened, exactly like a plant that does not exist', async () => {
    expect(await answer(api.get(UNKNOWN_ID, 'user_moss'))).toEqual(notFound)
    expect(await answer(api.get(fernPlant.id, 'user_moss'))).toEqual(notFound)
  })

  it('is not found when changed, and stays unchanged', async () => {
    expect(await answer(api.update(fernPlant.id, { nickname: 'Mine now' }, 'user_moss'))).toEqual(
      notFound,
    )
    // Even an invalid change answers not found, before the body is checked.
    expect(await answer(api.update(fernPlant.id, { nodeCount: 5000 }, 'user_moss'))).toEqual(
      notFound,
    )
    expect((await api.get(fernPlant.id)).body).toEqual(before)
  })

  it('is not found when deleted, and stays', async () => {
    expect(await answer(api.remove(fernPlant.id, 'user_moss'))).toEqual(notFound)
    expect((await api.get(fernPlant.id)).status).toBe(200)
  })

  it('is not in their list', async () => {
    expect((await api.list('user_moss')).body).toEqual({ plants: [] })
  })
})

describe('signed-out requests', () => {
  it('are refused on every route, changing nothing', async () => {
    const created = await createFullPlant()
    const before = (await api.get(created.id)).body
    const responses = [
      await api.list(null),
      await api.create({ speciesId: ids.monstera }, null),
      await api.get(created.id, null),
      await api.update(created.id, { nickname: 'Anyone' }, null),
      await api.remove(created.id, null),
    ]

    for (const response of responses) {
      expect(response.status).toBe(401)
      expect(response.body).toEqual({ status: 'signed-out' })
    }
    expect(await plantRows()).toHaveLength(1)
    expect((await api.get(created.id)).body).toEqual(before)
  })
})

describe('a collector without a username yet', () => {
  it('is refused on every route', async () => {
    const created = await createFullPlant()
    const responses = [
      await api.list('user_new'),
      await api.create({ speciesId: ids.monstera }, 'user_new'),
      await api.get(created.id, 'user_new'),
      await api.update(created.id, { nickname: 'Mine' }, 'user_new'),
      await api.remove(created.id, 'user_new'),
    ]

    for (const response of responses) {
      expect(response.status).toBe(409)
      expect(response.body).toEqual({ status: 'username-required' })
    }
  })
})

describe('the plants table', () => {
  it('refuses a cultivar that is not of the plant’s species, whatever the API checks', async () => {
    const [fern] = await db.select().from(profiles).where(eq(profiles.clerkUserId, 'user_fern'))

    await expect(
      db
        .insert(plants)
        .values({ profileId: fern!.id, speciesId: ids.monstera, cultivarId: ids.marbleQueen }),
    ).rejects.toMatchObject({
      cause: { code: '23503', constraint: 'plants_cultivar_of_species_fk' },
    })
  })

  it('refuses prices and node counts outside their limits', async () => {
    const [fern] = await db.select().from(profiles).where(eq(profiles.clerkUserId, 'user_fern'))
    const plant = { profileId: fern!.id, speciesId: ids.monstera }

    await expect(db.insert(plants).values({ ...plant, nodeCount: 1000 })).rejects.toMatchObject({
      cause: { code: '23514' },
    })
    await expect(
      db.insert(plants).values({ ...plant, pricePaidCents: 10_000_001 }),
    ).rejects.toMatchObject({ cause: { code: '23514' } })
  })
})
