import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { careLogEntries, plants, species } from '../../db/schema.ts'
import { seedSpecies } from '../../seed/seedSpecies.ts'
import { createTestDatabase } from '../../testing/database.ts'
import { as, createTestApp, MONSTERA, resetCollectors } from '../../testing/fixtures.ts'

// Clerk's auth is faked: `as(clerkUserId, request)` signs a request in.
vi.mock('@clerk/express', () => import('../../testing/fakeClerk.ts'))

const { db, close } = await createTestDatabase()
const app = createTestApp(db)

const UNKNOWN_ID = '0b0e1f2a-3c4d-4e5f-8a9b-0c1d2e3f4a5b'

let speciesId = ''
let fernPlant = ''
let fernOtherPlant = ''

beforeAll(async () => {
  await seedSpecies(db, [MONSTERA])
  speciesId = (await db.select().from(species))[0]!.id
})

beforeEach(async () => {
  const { fern } = await resetCollectors(db)
  const added = await db
    .insert(plants)
    .values([
      { profileId: fern.id, speciesId, nickname: 'Constance' },
      { profileId: fern.id, speciesId, nickname: 'Second' },
    ])
    .returning()
  ;[fernPlant, fernOtherPlant] = added.map((plant) => plant.id) as [string, string]
})

afterAll(() => close())

const careLog = (plantId: string) => `/api/plants/${plantId}/care-log`

const api = {
  list: (plantId: string, who: string | null = 'user_fern') =>
    as(who, request(app).get(careLog(plantId))),
  add: (plantId: string, body: object, who: string | null = 'user_fern') =>
    as(who, request(app).post(careLog(plantId))).send(body),
  replace: (plantId: string, entryId: string, body: object, who: string | null = 'user_fern') =>
    as(who, request(app).put(`${careLog(plantId)}/${entryId}`)).send(body),
  remove: (plantId: string, entryId: string, who: string | null = 'user_fern') =>
    as(who, request(app).delete(`${careLog(plantId)}/${entryId}`)),
}

const WATERING = { type: 'watering', occurredOn: '2025-03-14', note: 'Soaked well' }

const entryIds = async () => (await db.select().from(careLogEntries)).map((row) => row.id)

/** Adds an entry through the API, to Fern's plant unless another is given, and returns its id. */
async function addEntry(entry: object = WATERING, plantId = fernPlant): Promise<string> {
  const before = new Set(await entryIds())
  const response = await api.add(plantId, entry)
  expect(response.status).toBe(201)
  const added = (await entryIds()).find((id) => !before.has(id))
  if (!added) throw new Error('No entry was added')
  return added
}

describe('POST /api/plants/:plantId/care-log', () => {
  it('adds an entry and answers with the care log', async () => {
    const response = await api.add(fernPlant, WATERING)

    expect(response.status).toBe(201)
    expect(response.body).toEqual({
      status: 'saved',
      entries: [{ id: expect.any(String), ...WATERING }],
    })
  })

  it('saves an entry without a note, and trims the note', async () => {
    const response = await api.add(fernPlant, { type: 'feeding', occurredOn: '2025-03-15' })
    expect(response.body.entries[0]).toMatchObject({ type: 'feeding', note: null })

    const trimmed = await api.add(fernPlant, { ...WATERING, note: '  Bottom watered  ' })
    expect(trimmed.body.entries).toContainEqual(expect.objectContaining({ note: 'Bottom watered' }))
  })

  it('refuses invalid input, saving nothing', async () => {
    const response = await api.add(fernPlant, { type: 'other', occurredOn: '2025-03-14' })

    expect(response.status).toBe(400)
    expect(response.body).toEqual({
      status: 'invalid',
      errors: { formErrors: [], fieldErrors: { note: ['Add a note to say what you did.'] } },
    })
    expect(await db.select().from(careLogEntries)).toEqual([])
  })
})

describe('GET /api/plants/:plantId/care-log', () => {
  it('lists the entries newest first, and the one added last first within a day', async () => {
    await addEntry({ type: 'watering', occurredOn: '2025-03-14' })
    await addEntry({ type: 'repotting', occurredOn: '2025-04-02' })
    await addEntry({ type: 'feeding', occurredOn: '2025-03-14' })
    await addEntry({ type: 'pruning', occurredOn: '2024-12-31' })

    const response = await api.list(fernPlant)

    expect(response.status).toBe(200)
    expect(
      response.body.entries.map((entry: { occurredOn: string; type: string }) => [
        entry.occurredOn,
        entry.type,
      ]),
    ).toEqual([
      ['2025-04-02', 'repotting'],
      ['2025-03-14', 'feeding'],
      ['2025-03-14', 'watering'],
      ['2024-12-31', 'pruning'],
    ])
  })

  it("lists only that plant's entries", async () => {
    await addEntry(WATERING, fernOtherPlant)

    expect((await api.list(fernPlant)).body).toEqual({ entries: [] })
  })
})

describe('PUT /api/plants/:plantId/care-log/:entryId', () => {
  it("replaces the entry's type, date and note", async () => {
    const entryId = await addEntry()
    const changed = { type: 'pest-treatment', occurredOn: '2025-03-20', note: 'Neem oil' }

    const response = await api.replace(fernPlant, entryId, changed)

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'saved', entries: [{ id: entryId, ...changed }] })
  })

  it('clears the note when the change leaves it out', async () => {
    const entryId = await addEntry()

    const response = await api.replace(fernPlant, entryId, {
      type: 'watering',
      occurredOn: '2025-03-14',
    })

    expect(response.body.entries).toEqual([{ id: entryId, ...WATERING, note: null }])
  })

  it('answers not found for an entry that is not one of the plant’s, changing nothing', async () => {
    const otherPlantsEntry = await addEntry(WATERING, fernOtherPlant)
    const notFound = { status: 'not-found' }

    for (const entryId of [UNKNOWN_ID, 'not-an-id', otherPlantsEntry]) {
      const response = await api.replace(fernPlant, entryId, { ...WATERING, note: 'Changed' })
      expect(response.status).toBe(404)
      expect(response.body).toEqual(notFound)
    }
    expect((await api.list(fernOtherPlant)).body.entries).toEqual([
      { id: otherPlantsEntry, ...WATERING },
    ])
  })
})

describe('DELETE /api/plants/:plantId/care-log/:entryId', () => {
  it('deletes the entry and answers with the care log left', async () => {
    const kept = await addEntry({ type: 'feeding', occurredOn: '2025-03-01' })
    const deleted = await addEntry()

    const response = await api.remove(fernPlant, deleted)

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      status: 'deleted',
      entries: [{ id: kept, type: 'feeding', occurredOn: '2025-03-01', note: null }],
    })
  })

  it('answers not found for an entry that is not one of the plant’s, deleting nothing', async () => {
    const otherPlantsEntry = await addEntry(WATERING, fernOtherPlant)

    for (const entryId of [UNKNOWN_ID, 'not-an-id', otherPlantsEntry]) {
      const response = await api.remove(fernPlant, entryId)
      expect(response.status).toBe(404)
      expect(response.body).toEqual({ status: 'not-found' })
    }
    expect(await db.select().from(careLogEntries)).toHaveLength(1)
  })
})

describe('deleting a plant', () => {
  it('deletes its care log with it, and leaves other plants’ entries', async () => {
    await addEntry()
    await addEntry({ type: 'feeding', occurredOn: '2025-03-15' })
    await addEntry(WATERING, fernOtherPlant)

    const response = await as('user_fern', request(app).delete(`/api/plants/${fernPlant}`))

    expect(response.status).toBe(200)
    const left = await db.select().from(careLogEntries)
    expect(left.map((row) => row.plantId)).toEqual([fernOtherPlant])
  })
})

describe('the care log is private to the plant’s owner', () => {
  let entryId: string
  let before: unknown

  beforeEach(async () => {
    entryId = await addEntry()
    before = (await api.list(fernPlant)).body
  })

  const answers = async (who: string | null) => [
    await api.list(fernPlant, who),
    await api.add(fernPlant, WATERING, who),
    // Even an invalid entry is refused before the body is checked.
    await api.add(fernPlant, { type: 'other' }, who),
    await api.replace(fernPlant, entryId, { ...WATERING, note: 'Changed' }, who),
    await api.remove(fernPlant, entryId, who),
  ]

  it("is not found for another collector, exactly like a plant that doesn't exist", async () => {
    for (const response of await answers('user_moss')) {
      expect(response.status).toBe(404)
      expect(response.body).toEqual({ status: 'not-found' })
    }
    expect((await api.list(fernPlant)).body).toEqual(before)
  })

  it('refuses signed-out requests', async () => {
    for (const response of await answers(null)) {
      expect(response.status).toBe(401)
      expect(response.body).toEqual({ status: 'signed-out' })
    }
    expect((await api.list(fernPlant)).body).toEqual(before)
  })
})

describe('the care_log_entries table', () => {
  it('refuses an Other entry without a note, whatever the API checks', async () => {
    await expect(
      db
        .insert(careLogEntries)
        .values({ plantId: fernPlant, type: 'other', occurredOn: '2025-03-14' }),
    ).rejects.toMatchObject({
      cause: { code: '23514', constraint: 'care_log_entries_other_has_note' },
    })
  })
})
