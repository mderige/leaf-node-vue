import request from 'supertest'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../app.ts'
import {
  greenhouseSlots,
  greenhouses,
  plantPhotos,
  plants,
  profiles,
  species,
  type PlantRow,
} from '../../db/schema.ts'
import { seedSpecies } from '../../seed/seedSpecies.ts'
import { createTestDatabase } from '../../testing/database.ts'
import { SIGNED_IN_AS } from '../../testing/fakeClerk.ts'
import { TEST_SIGNING_SECRET } from '../../testing/webhooks.ts'
import type { WhenPlantLeavesGreenhouseStep } from '../../whenPlantLeavesGreenhouse.ts'

// Clerk's auth is faked: a request is signed in as whoever its SIGNED_IN_AS header names.
vi.mock('@clerk/express', () => import('../../testing/fakeClerk.ts'))

// The shared account-status check, with a list of suspended profiles the tests control. (Until
// Accounts Step 5 adds account status, the real check never finds anyone suspended.)
const suspended = vi.hoisted(() => new Set<string>())
vi.mock('../../accountStatus.ts', () => ({
  isSuspended: (profile: { id: string }) => suspended.has(profile.id),
}))

const { db, close } = await createTestDatabase()
const options = { db, authorizedParties: [], webhookSigningSecret: TEST_SIGNING_SECRET }
const app = createApp(options)

const profileIds = { fern: '', moss: '' }
let monsteraId = ''
const speciesIds = { upright: '', trailing: '' }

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
    {
      genus: 'Dracaena',
      speciesName: 'trifasciata',
      commonName: 'Snake plant',
      growthHabit: 'upright',
      care: {
        soilMoisturePct: [10, 40],
        airTemperatureF: [60, 85],
        humidityPct: [30, 60],
        dailyLightMol: [3, 15],
      },
      cultivars: [],
    },
    {
      genus: 'Epipremnum',
      speciesName: 'aureum',
      commonName: 'Pothos',
      growthHabit: 'trailing',
      care: {
        soilMoisturePct: [30, 60],
        airTemperatureF: [60, 85],
        humidityPct: [40, 70],
        dailyLightMol: [3, 12],
      },
      cultivars: [],
    },
  ])
  const seeded = await db.select().from(species)
  const idOf = (genus: string) => seeded.find((row) => row.genus === genus)!.id
  monsteraId = idOf('Monstera')
  speciesIds.upright = idOf('Dracaena')
  speciesIds.trailing = idOf('Epipremnum')
})

beforeEach(async () => {
  suspended.clear()
  await db.delete(greenhouses)
  await db.delete(plants)
  await db.delete(profiles)
  const rows = await db
    .insert(profiles)
    .values([
      { clerkUserId: 'user_fern', username: 'FernQueen', temperatureUnit: 'celsius' },
      { clerkUserId: 'user_moss', username: 'MossKing', temperatureUnit: 'fahrenheit' },
      { clerkUserId: 'user_new' },
    ])
    .returning()
  profileIds.fern = rows[0]!.id
  profileIds.moss = rows[1]!.id
})
afterAll(() => close())

function as(clerkUserId: string | null, req: request.Test) {
  return clerkUserId ? req.set(SIGNED_IN_AS, clerkUserId) : req
}
function get(who: string | null = 'user_fern', on = app) {
  return as(who, request(on).get('/api/greenhouse'))
}
function save(body: object, who: string | null = 'user_fern', on = app) {
  return as(who, request(on).put('/api/greenhouse/layout')).send(body)
}

/** Adds plants to a collector's collection, nicknamed as given. */
async function addPlants(owner: keyof typeof profileIds, ...nicknames: string[]) {
  return db
    .insert(plants)
    .values(
      nicknames.map((nickname) => ({
        profileId: profileIds[owner],
        speciesId: monsteraId,
        nickname,
      })),
    )
    .returning()
}

const place = (slotNumber: number, plant: { id: string }, rotationStep = 0) => ({
  slotNumber,
  plantId: plant.id,
  rotationStep,
})

/** Which plant (by nickname) is in which slot, from a greenhouse response. */
function layoutOf(greenhouse: {
  slots: { slotNumber: number; rotationStep: number; plant: { displayName: string } }[]
}) {
  return greenhouse.slots.map((slot) => [
    slot.slotNumber,
    slot.plant.displayName,
    slot.rotationStep,
  ])
}

async function slotRows() {
  return db.select().from(greenhouseSlots)
}

describe('GET /api/greenhouse', () => {
  it('creates an empty, private greenhouse on first use', async () => {
    const response = await get()

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ isPublic: false, version: 0, slots: [] })
    expect(await db.select().from(greenhouses)).toHaveLength(1)
  })

  it('creates only one greenhouse, even for two requests at the same time', async () => {
    const [first, second] = await Promise.all([get(), get()])

    expect(first.status).toBe(200)
    expect(second.status).toBe(200)
    expect(second.body).toEqual(first.body)
    const rows = await db.select().from(greenhouses)
    expect(rows).toHaveLength(1)
    expect(rows[0]!.profileId).toBe(profileIds.fern)

    await get()
    expect(await db.select().from(greenhouses)).toHaveLength(1)
  })

  it('shows each placed plant with its display name, details and cover photo', async () => {
    const [plant] = await addPlants('fern', 'Big Swiss')
    await db.update(plants).set({ growthStage: 'mature' }).where(eq(plants.id, plant!.id))
    const [cover] = await db
      .insert(plantPhotos)
      .values({
        plantId: plant!.id,
        storageKey: 'plant-photos/cover',
        position: 0,
        sizeBytes: 100,
        contentType: 'image/jpeg',
      })
      .returning()
    await save({ version: 0, slots: [place(5, plant!, 3)] })

    const response = await get()

    expect(response.body).toEqual({
      isPublic: false,
      version: 1,
      slots: [
        {
          slotNumber: 5,
          rotationStep: 3,
          plant: {
            id: plant!.id,
            displayName: 'Big Swiss',
            species: expect.objectContaining({ id: monsteraId, commonName: 'Monstera' }),
            cultivar: null,
            growthStage: 'mature',
            coverPhotoUrl: `/api/plants/${plant!.id}/photos/${cover!.id}/file`,
            modelKey: 'climbing',
          },
        },
      ],
    })
  })

  it("gives each placed plant the model for its species' growth habit", async () => {
    const [snake, pothos] = await addPlants('fern', 'Snake', 'Pothos')
    await db.update(plants).set({ speciesId: speciesIds.upright }).where(eq(plants.id, snake!.id))
    await db.update(plants).set({ speciesId: speciesIds.trailing }).where(eq(plants.id, pothos!.id))
    await save({ version: 0, slots: [place(1, snake!), place(7, pothos!)] })

    const response = await get()

    expect(
      response.body.slots.map((slot: { plant: { displayName: string; modelKey: string } }) => [
        slot.plant.displayName,
        slot.plant.modelKey,
      ]),
    ).toEqual([
      ['Snake', 'upright'],
      ['Pothos', 'trailing'],
    ])
    // A species with no growth habit gets the default sprout, but the database requires a habit,
    // so that's covered by modelKeyForSpecies's own tests in the shared package. Custom species
    // names pending review (Personal Collection Step 6) get the default too: test that here when
    // they exist.
  })

  it('needs a signed-in collector', async () => {
    expect((await get(null)).status).toBe(401)
    expect((await get('user_new')).body).toEqual({ status: 'username-required' })
    expect(await db.select().from(greenhouses)).toHaveLength(0)
  })
})

describe('PUT /api/greenhouse/layout', () => {
  it('saves the layout, raises the version and returns the new layout', async () => {
    const [fern, pothos] = await addPlants('fern', 'Fern', 'Pothos')

    const response = await save({ version: 0, slots: [place(7, pothos!, 2), place(1, fern!)] })

    expect(response.status).toBe(200)
    expect(response.body.status).toBe('saved')
    expect(response.body.greenhouse.version).toBe(1)
    expect(layoutOf(response.body.greenhouse)).toEqual([
      [1, 'Fern', 0],
      [7, 'Pothos', 2],
    ])
    // The same after a refresh, or on another device.
    expect((await get()).body).toEqual(response.body.greenhouse)
  })

  it('replaces the whole layout: moving, removing and emptying', async () => {
    const [fern, pothos] = await addPlants('fern', 'Fern', 'Pothos')
    await save({ version: 0, slots: [place(1, fern!, 5), place(2, pothos!)] })

    const moved = await save({ version: 1, slots: [place(12, fern!, 5)] })
    expect(layoutOf(moved.body.greenhouse)).toEqual([[12, 'Fern', 5]])

    const emptied = await save({ version: 2, slots: [] })
    expect(emptied.body.greenhouse).toEqual({ isPublic: false, version: 3, slots: [] })
    expect(await slotRows()).toEqual([])
  })

  it('creates the greenhouse if the first thing the collector does is save', async () => {
    const [fern] = await addPlants('fern', 'Fern')
    const response = await save({ version: 0, slots: [place(3, fern!)] })

    expect(response.status).toBe(200)
    expect(await db.select().from(greenhouses)).toHaveLength(1)
  })

  describe('refuses an invalid layout with 400, saving nothing', () => {
    const cases: [string, (ids: string[]) => object, string][] = [
      [
        'a repeated slot',
        ([a, b]) => ({ slots: [place(1, { id: a! }), place(1, { id: b! })] }),
        'Top shelf, spot 1 can hold only one plant.',
      ],
      [
        'a repeated plant',
        ([a]) => ({ slots: [place(1, { id: a! }), place(2, { id: a! })] }),
        'A plant can be in only one spot at a time.',
      ],
      ['slot 0', ([a]) => ({ slots: [place(0, { id: a! })] }), 'Slot numbers run from 1 to 12.'],
      ['slot 13', ([a]) => ({ slots: [place(13, { id: a! })] }), 'Slot numbers run from 1 to 12.'],
      [
        'rotation step 8',
        ([a]) => ({ slots: [place(1, { id: a! }, 8)] }),
        'Rotation steps run from 0 to 7.',
      ],
      [
        'more than 12 entries',
        (ids) => ({ slots: ids.map((id, index) => place((index % 12) + 1, { id })) }),
        'A greenhouse has only 12 shelf slots.',
      ],
    ]

    it.each(cases)('%s', async (_name, layout, message) => {
      const nicknames = Array.from({ length: 13 }, (_, index) => `Plant ${index + 1}`)
      const added = await addPlants('fern', ...nicknames)
      await save({ version: 0, slots: [place(6, added[0]!)] })

      const response = await save({ version: 1, ...layout(added.map((plant) => plant.id)) })

      expect(response.status).toBe(400)
      expect(response.body.status).toBe('invalid')
      expect(response.body.errors.fieldErrors.slots).toContain(message)
      const greenhouse = (await get()).body
      expect(greenhouse.version).toBe(1)
      expect(layoutOf(greenhouse)).toEqual([[6, 'Plant 1', 0]])
    })

    it('a body without a version, or that is not JSON', async () => {
      expect((await save({ slots: [] })).status).toBe(400)
      const notJson = await as('user_fern', request(app).put('/api/greenhouse/layout'))
        .set('Content-Type', 'application/json')
        .send('{"version": 0, "slots": [')
      expect(notJson.status).toBe(400)
      expect(await slotRows()).toEqual([])
    })
  })

  it('refuses a save based on an old version with 409 and the current layout', async () => {
    const [fern, pothos] = await addPlants('fern', 'Fern', 'Pothos')
    await save({ version: 0, slots: [place(1, fern!)] })
    // Another tab, still on version 0, tries to save.
    const response = await save({ version: 0, slots: [place(2, pothos!)] })

    expect(response.status).toBe(409)
    expect(response.body.status).toBe('version-conflict')
    expect(response.body.greenhouse.version).toBe(1)
    expect(layoutOf(response.body.greenhouse)).toEqual([[1, 'Fern', 0]])
    expect(layoutOf((await get()).body)).toEqual([[1, 'Fern', 0]])
  })

  it('refuses a version ahead of the saved one too', async () => {
    const [fern] = await addPlants('fern', 'Fern')
    const response = await save({ version: 5, slots: [place(1, fern!)] })

    expect(response.status).toBe(409)
    expect(await slotRows()).toEqual([])
  })

  it("quietly leaves out another collector's plant and saves the rest", async () => {
    const [mine] = await addPlants('fern', 'Mine')
    const [theirs] = await addPlants('moss', 'Theirs')

    const response = await save({ version: 0, slots: [place(1, mine!), place(2, theirs!)] })

    expect(response.status).toBe(200)
    expect(layoutOf(response.body.greenhouse)).toEqual([[1, 'Mine', 0]])
    expect(JSON.stringify(response.body)).not.toContain(theirs!.id)
    expect((await slotRows()).map((row) => row.plantId)).toEqual([mine!.id])
  })

  it('quietly leaves out a plant deleted while the layout was being edited', async () => {
    const [kept, deleted] = await addPlants('fern', 'Kept', 'Deleted')
    await db.delete(plants).where(eq(plants.id, deleted!.id))

    const response = await save({ version: 0, slots: [place(1, kept!), place(2, deleted!)] })

    expect(response.status).toBe(200)
    expect(layoutOf(response.body.greenhouse)).toEqual([[1, 'Kept', 0]])
  })

  it('quietly leaves out a plant id that never existed', async () => {
    const response = await save({
      version: 0,
      slots: [place(1, { id: '0b0e1f2a-3c4d-4e5f-8a9b-0c1d2e3f4a5b' })],
    })

    expect(response.status).toBe(200)
    expect(response.body.greenhouse).toEqual({ isPublic: false, version: 1, slots: [] })
  })

  it('needs a signed-in collector with a username', async () => {
    expect((await save({ version: 0, slots: [] }, null)).status).toBe(401)
    expect((await save({ version: 0, slots: [] }, 'user_new')).status).toBe(409)
    expect(await db.select().from(greenhouses)).toHaveLength(0)
  })

  it('refuses suspended collectors, who can still view their greenhouse', async () => {
    const [fern, pothos] = await addPlants('fern', 'Fern', 'Pothos')
    await save({ version: 0, slots: [place(1, fern!)] })
    suspended.add(profileIds.fern)

    const response = await save({ version: 1, slots: [place(2, pothos!)] })

    expect(response.status).toBe(403)
    expect(response.body).toEqual({ status: 'suspended' })
    const viewed = await get()
    expect(viewed.status).toBe(200)
    expect(layoutOf(viewed.body)).toEqual([[1, 'Fern', 0]])
  })
})

describe('deleting a placed plant', () => {
  it('empties its slot and leaves the rest of the layout', async () => {
    const [fern, pothos] = await addPlants('fern', 'Fern', 'Pothos')
    await save({ version: 0, slots: [place(1, fern!), place(2, pothos!)] })

    const deleted = await as('user_fern', request(app).delete(`/api/plants/${fern!.id}`))

    expect(deleted.status).toBe(200)
    expect((await slotRows()).map((row) => row.plantId)).toEqual([pothos!.id])
    expect(layoutOf((await get()).body)).toEqual([[2, 'Pothos', 0]])
  })
})

describe('the "when a plant leaves the greenhouse" steps', () => {
  /** An app whose leave steps are these, with every call recorded. */
  function appWithSteps(...steps: WhenPlantLeavesGreenhouseStep[]) {
    return createApp({ ...options, whenPlantLeavesGreenhouse: steps })
  }

  it('run, in order, only for the plants a save takes off the shelves', async () => {
    const [stays, moves, leaves, arrives] = await addPlants(
      'fern',
      'Stays',
      'Moves',
      'Leaves',
      'Arrives',
    )
    const calls: string[] = []
    const withSteps = appWithSteps(
      async ({ plant }) => void calls.push(`first: ${plant.nickname}`),
      async ({ plant }) => void calls.push(`second: ${plant.nickname}`),
    )
    await save(
      { version: 0, slots: [place(1, stays!), place(2, moves!), place(3, leaves!)] },
      'user_fern',
      withSteps,
    )
    expect(calls).toEqual([])

    await save(
      { version: 1, slots: [place(1, stays!), place(9, moves!), place(4, arrives!)] },
      'user_fern',
      withSteps,
    )

    expect(calls).toEqual(['first: Leaves', 'second: Leaves'])
  })

  it('get the transaction and the plant, and save their work with the layout', async () => {
    const [leaves] = await addPlants('fern', 'Leaves')
    let seen: PlantRow | null = null
    const withSteps = appWithSteps(async ({ tx, plant }) => {
      seen = plant
      await tx.update(plants).set({ notes: 'Left the greenhouse' }).where(eq(plants.id, plant.id))
    })
    await save({ version: 0, slots: [place(1, leaves!)] }, 'user_fern', withSteps)

    const response = await save({ version: 1, slots: [] }, 'user_fern', withSteps)

    expect(response.status).toBe(200)
    expect(seen).toMatchObject({ id: leaves!.id, profileId: profileIds.fern })
    const [row] = await db.select().from(plants).where(eq(plants.id, leaves!.id))
    expect(row!.notes).toBe('Left the greenhouse')
  })

  it('roll the whole save back when a step throws', async () => {
    const [fern, pothos] = await addPlants('fern', 'Fern', 'Pothos')
    const withSteps = appWithSteps(
      async ({ tx, plant }) => {
        await tx.update(plants).set({ notes: 'Should not stay' }).where(eq(plants.id, plant.id))
      },
      async () => {
        throw new Error('The sensor could not be disconnected')
      },
    )
    await save({ version: 0, slots: [place(1, fern!)] }, 'user_fern', withSteps)
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const response = await save({ version: 1, slots: [place(2, pothos!)] }, 'user_fern', withSteps)

    expect(response.status).toBe(500)
    const greenhouse = (await get()).body
    expect(greenhouse.version).toBe(1)
    expect(layoutOf(greenhouse)).toEqual([[1, 'Fern', 0]])
    const [row] = await db.select().from(plants).where(eq(plants.id, fern!.id))
    expect(row!.notes).toBeNull()
  })

  it("don't run for plants that left the collection some other way", async () => {
    const [sold, kept] = await addPlants('fern', 'Sold', 'Kept')
    const calls: string[] = []
    const withSteps = appWithSteps(async ({ plant }) => void calls.push(plant.nickname ?? ''))
    await save({ version: 0, slots: [place(1, sold!), place(2, kept!)] }, 'user_fern', withSteps)
    // The plant now belongs to someone else, as after a sale, before the sale transfer (a later
    // step) empties its slot. Its slot is no longer shown to the seller.
    await db.update(plants).set({ profileId: profileIds.moss }).where(eq(plants.id, sold!.id))
    expect(layoutOf((await get()).body)).toEqual([[2, 'Kept', 0]])

    // Saved from a tab that still has it, and from one that doesn't.
    await save({ version: 1, slots: [place(1, sold!), place(2, kept!)] }, 'user_fern', withSteps)
    await save({ version: 2, slots: [place(2, kept!)] }, 'user_fern', withSteps)

    expect(calls).toEqual([])
    expect((await slotRows()).map((row) => row.plantId)).toEqual([kept!.id])
  })
})
