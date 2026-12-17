import request from 'supertest'
import { and, eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { GROWTH_STAGES, plantDisplayName, type Plant, type PlantSort } from '@leaf-node/shared'
import { cultivars, species } from '../../db/schema.ts'
import { PLANT_PAGE_SIZE } from '../../plants.ts'
import { seedSpecies } from '../../seed/seedSpecies.ts'
import { createTestDatabase } from '../../testing/database.ts'
import {
  as,
  createTestApp,
  insertPlants,
  MONSTERA,
  resetCollectors,
  testSpecies,
} from '../../testing/fixtures.ts'

// Clerk's auth is faked: `as(clerkUserId, request)` signs a request in.
vi.mock('@clerk/express', () => import('../../testing/fakeClerk.ts'))

const { db, close } = await createTestDatabase()
const app = createTestApp(db)

const ids = { monstera: '', thai: '', pothos: '', marbleQueen: '', anthurium: '', philodendron: '' }

beforeAll(async () => {
  await seedSpecies(db, [
    { ...MONSTERA, cultivars: ['Thai Constellation'] },
    testSpecies({
      genus: 'Epipremnum',
      speciesName: 'aureum',
      commonName: 'Pothos',
      growthHabit: 'trailing',
      cultivars: ['Marble Queen'],
    }),
    testSpecies({
      genus: 'Anthurium',
      speciesName: 'warocqueanum',
      commonName: 'Queen Anthurium',
      growthHabit: 'upright',
    }),
    testSpecies({
      genus: 'Philodendron',
      speciesName: 'gloriosum',
      commonName: 'Gloriosum',
      growthHabit: 'upright',
    }),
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
  ids.thai = await cultivarIdOf(ids.monstera, 'Thai Constellation')
  ids.pothos = await idOf('Epipremnum aureum')
  ids.marbleQueen = await cultivarIdOf(ids.pothos, 'Marble Queen')
  ids.anthurium = await idOf('Anthurium warocqueanum')
  ids.philodendron = await idOf('Philodendron gloriosum')
})

let collectors: Awaited<ReturnType<typeof resetCollectors>>
beforeEach(async () => {
  collectors = await resetCollectors(db)
})
afterAll(() => close())

const list = (query: Record<string, string> = {}, who = 'user_fern') =>
  as(who, request(app).get('/api/plants').query(query))
const summary = (who = 'user_fern') => as(who, request(app).get('/api/plants/summary'))

const namesOf = (plants: Plant[]) => plants.map(plantDisplayName)
const idsOf = (plants: { id: string }[]) => plants.map((plant) => plant.id)

/** Every plant the list shows for the query, following "Load more" until there are no more. */
async function listAll(query: Record<string, string> = {}): Promise<Plant[]> {
  const shown: Plant[] = []
  for (;;) {
    const last = shown.at(-1)
    const response = await list(last ? { ...query, after: last.id } : query)
    expect(response.status).toBe(200)
    shown.push(...response.body.plants)
    if (!response.body.hasMore) return shown
    expect(response.body.plants).toHaveLength(PLANT_PAGE_SIZE)
  }
}

/**
 * 30 plants of four genera, with and without nicknames and cultivars, at every growth stage. Each
 * of the six kinds appears five times, so many plants share a name and a genus.
 */
function mixedCollection() {
  const kinds = [
    { speciesId: ids.monstera }, // Monstera
    { speciesId: ids.monstera, cultivarId: ids.thai }, // Monstera 'Thai Constellation'
    { speciesId: ids.pothos }, // Pothos
    { speciesId: ids.pothos, cultivarId: ids.marbleQueen }, // Pothos 'Marble Queen'
    { speciesId: ids.anthurium, nickname: 'Velvet' },
    { speciesId: ids.philodendron, nickname: 'big leaf' },
  ]
  return Array.from({ length: 30 }, (_, index) => ({
    ...kinds[index % kinds.length]!,
    growthStage: GROWTH_STAGES[index % GROWTH_STAGES.length]!,
  }))
}

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const byName = (a: Plant, b: Plant) =>
  compareText(plantDisplayName(a).toLowerCase(), plantDisplayName(b).toLowerCase()) ||
  compareText(a.id, b.id)
const byGenus = (a: Plant, b: Plant) =>
  compareText(a.species.genus.toLowerCase(), b.species.genus.toLowerCase()) || byName(a, b)

describe('GET /api/plants', () => {
  it('shows the newest plants first, 24 at a time', async () => {
    const added = await insertPlants(db, collectors.fern.id, mixedCollection())
    const newestFirst = idsOf(added).reverse()

    const first = await list()
    expect(first.status).toBe(200)
    expect(first.body).toMatchObject({ status: 'found', hasMore: true })
    expect(idsOf(first.body.plants)).toEqual(newestFirst.slice(0, PLANT_PAGE_SIZE))

    const next = await list({ after: newestFirst[PLANT_PAGE_SIZE - 1]! })
    expect(next.body).toMatchObject({ status: 'found', hasMore: false })
    expect(idsOf(next.body.plants)).toEqual(newestFirst.slice(PLANT_PAGE_SIZE))
  })

  it.each<[PlantSort, (a: Plant, b: Plant) => number]>([
    ['name', byName],
    ['genus', byGenus],
  ])('shows every plant once when sorted by %s, across pages', async (sort, order) => {
    await insertPlants(db, collectors.fern.id, mixedCollection())
    const plants = await listAll()

    const sorted = await listAll({ sort })

    expect(idsOf(sorted)).toEqual(idsOf(plants.toSorted(order)))
  })

  it('sorts by the name the app shows, ignoring letter case', async () => {
    await insertPlants(db, collectors.fern.id, [
      { speciesId: ids.monstera, nickname: 'zebra' },
      { speciesId: ids.monstera, cultivarId: ids.thai },
      { speciesId: ids.pothos },
      { speciesId: ids.anthurium, nickname: 'Albo' },
      { speciesId: ids.philodendron, nickname: 'big swiss' },
    ])

    expect(namesOf((await list({ sort: 'name' })).body.plants)).toEqual([
      'Albo',
      'big swiss',
      "Monstera 'Thai Constellation'",
      'Pothos',
      'zebra',
    ])
  })

  it('sorts by genus, then by name', async () => {
    await insertPlants(db, collectors.fern.id, [
      { speciesId: ids.monstera, nickname: 'Zorro' },
      { speciesId: ids.philodendron },
      { speciesId: ids.monstera, nickname: 'Albo' },
      { speciesId: ids.anthurium },
      { speciesId: ids.pothos },
    ])

    const plants: Plant[] = (await list({ sort: 'genus' })).body.plants
    expect(plants.map((plant) => [plant.species.genus, plantDisplayName(plant)])).toEqual([
      ['Anthurium', 'Queen Anthurium'],
      ['Epipremnum', 'Pothos'],
      ['Monstera', 'Albo'],
      ['Monstera', 'Zorro'],
      ['Philodendron', 'Gloriosum'],
    ])
  })

  it('continues from the last plant shown when a plant is added in the meantime', async () => {
    const added = await insertPlants(db, collectors.fern.id, mixedCollection())
    const first = (await list()).body.plants as Plant[]

    const newPlant = await as('user_fern', request(app).post('/api/plants')).send({
      speciesId: ids.monstera,
      nickname: 'Brand new',
    })
    expect(newPlant.status).toBe(201)
    const next = await list({ after: first.at(-1)!.id })

    // Neither repeats a plant nor skips one, and the new plant waits at the top of a fresh list.
    expect(idsOf(next.body.plants)).toEqual(idsOf(added).reverse().slice(PLANT_PAGE_SIZE))
    expect(idsOf((await list()).body.plants)[0]).toBe(newPlant.body.plant.id)
  })

  it('answers not found when the last plant shown has since been deleted', async () => {
    await insertPlants(db, collectors.fern.id, mixedCollection())
    const last = ((await list()).body.plants as Plant[]).at(-1)!
    await as('user_fern', request(app).delete(`/api/plants/${last.id}`)).expect(200)

    const response = await list({ after: last.id })

    expect(response.status).toBe(404)
    expect(response.body).toEqual({ status: 'not-found' })
  })

  it("answers not found when continuing from another collector's plant", async () => {
    const [mossPlant] = await insertPlants(db, collectors.moss.id, [{ speciesId: ids.monstera }])

    const response = await list({ after: mossPlant!.id })

    expect(response.status).toBe(404)
    expect(response.body).toEqual({ status: 'not-found' })
  })

  it('filters by genus and by growth stage, alone or together', async () => {
    await insertPlants(db, collectors.fern.id, mixedCollection())

    const monsteras = await listAll({ genus: 'Monstera' })
    expect(monsteras).toHaveLength(10)
    expect(monsteras.every((plant) => plant.species.genus === 'Monstera')).toBe(true)

    const juveniles = await listAll({ growthStage: 'juvenile' })
    expect(juveniles.length).toBeGreaterThan(0)
    expect(juveniles.every((plant) => plant.growthStage === 'juvenile')).toBe(true)

    const both = await listAll({ genus: 'Monstera', growthStage: 'juvenile' })
    expect(idsOf(both)).toEqual(
      idsOf(monsteras.filter((plant) => plant.growthStage === 'juvenile')),
    )
    expect(both.length).toBeGreaterThan(0)
  })

  it('searches nicknames, species, cultivars and common names, small typos included', async () => {
    await insertPlants(db, collectors.fern.id, [
      { speciesId: ids.monstera, cultivarId: ids.thai },
      { speciesId: ids.pothos, cultivarId: ids.marbleQueen },
      { speciesId: ids.anthurium, nickname: 'Velvet' },
      { speciesId: ids.philodendron },
    ])
    const search = async (q: string) => namesOf((await list({ q, sort: 'name' })).body.plants)

    expect(await search('monstra')).toEqual(["Monstera 'Thai Constellation'"])
    expect(await search('epipremnum')).toEqual(["Pothos 'Marble Queen'"])
    expect(await search('marble')).toEqual(["Pothos 'Marble Queen'"])
    expect(await search('velvet')).toEqual(['Velvet'])
    // "Queen" is in the Anthurium's common name and in the Pothos's cultivar.
    expect(await search('queen')).toEqual(["Pothos 'Marble Queen'", 'Velvet'])
    expect(await search('cactus')).toEqual([])
  })

  it('treats % and _ in a search as plain text', async () => {
    await insertPlants(db, collectors.fern.id, [{ speciesId: ids.monstera }])

    expect((await list({ q: '%' })).body.plants).toEqual([])
    expect((await list({ q: '_' })).body.plants).toEqual([])
  })

  it('searches within the filters, in the order asked for, across pages', async () => {
    await insertPlants(db, collectors.fern.id, [
      ...Array.from({ length: 30 }, (_, index) => ({
        speciesId: ids.monstera,
        nickname: `Swiss ${String(index).padStart(2, '0')}`,
        growthStage: 'mature' as const,
      })),
      { speciesId: ids.monstera, nickname: 'Swiss cutting', growthStage: 'cutting' },
      { speciesId: ids.pothos, nickname: 'Not a monstera at all', growthStage: 'mature' },
    ])

    const found = await listAll({ q: 'swiss', sort: 'name', growthStage: 'mature' })

    expect(namesOf(found)).toEqual(
      Array.from({ length: 30 }, (_, index) => `Swiss ${String(index).padStart(2, '0')}`),
    )
  })

  it("never shows another collector's plants, even when searching", async () => {
    await insertPlants(db, collectors.moss.id, [{ speciesId: ids.monstera, nickname: 'Mossy' }])
    const [own] = await insertPlants(db, collectors.fern.id, [{ speciesId: ids.monstera }])

    expect(idsOf((await list()).body.plants)).toEqual([own!.id])
    expect(idsOf((await list({ q: 'monstera' })).body.plants)).toEqual([own!.id])
    expect((await list({ q: 'mossy' })).body.plants).toEqual([])
  })

  it('shows nothing for a new collection', async () => {
    const response = await list()

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'found', plants: [], hasMore: false })
  })

  it('refuses a query it cannot use', async () => {
    const response = await list({ sort: 'oldest' })

    expect(response.status).toBe(400)
    expect(response.body.status).toBe('invalid')
    expect(response.body.errors.fieldErrors.sort).toHaveLength(1)
  })
})

describe('GET /api/plants/summary', () => {
  it("counts the collector's plants and lists their genera, A–Z, each once", async () => {
    await insertPlants(db, collectors.fern.id, [
      { speciesId: ids.pothos },
      { speciesId: ids.monstera },
      { speciesId: ids.monstera, cultivarId: ids.thai },
      { speciesId: ids.anthurium },
    ])
    await insertPlants(db, collectors.moss.id, [{ speciesId: ids.philodendron }])

    const response = await summary()

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      plantCount: 4,
      genera: ['Anthurium', 'Epipremnum', 'Monstera'],
    })
  })

  it('is empty for a new collection', async () => {
    expect((await summary()).body).toEqual({ plantCount: 0, genera: [] })
  })
})
