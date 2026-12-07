import { asc, eq } from 'drizzle-orm'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { cultivars, plants, profiles, species } from '../../db/schema.ts'
import { createTestDatabase } from '../../testing/database.ts'
import { seedSpecies } from '../seedSpecies.ts'
import type { SpeciesEntry } from '../speciesEntry.ts'
import { STARTER_SPECIES } from '../starterSpecies.ts'

const { db, close } = await createTestDatabase()

beforeEach(async () => {
  await db.delete(plants)
  await db.delete(profiles)
  await db.delete(species)
})
afterAll(() => close())

const care = {
  soilMoisturePct: [40, 70],
  airTemperatureF: [65, 85],
  humidityPct: [50, 80],
  dailyLightMol: [6, 15],
} satisfies SpeciesEntry['care']

const monstera: SpeciesEntry = {
  genus: 'Monstera',
  speciesName: 'deliciosa',
  commonName: 'Monstera',
  growthHabit: 'climbing',
  care,
  cultivars: ['Thai Constellation', 'Aurea'],
}
const pothos: SpeciesEntry = {
  genus: 'Epipremnum',
  speciesName: 'aureum',
  commonName: 'Pothos',
  growthHabit: 'trailing',
  care,
}

const count = async () => ({
  species: (await db.select().from(species)).length,
  cultivars: (await db.select().from(cultivars)).length,
})

describe('seedSpecies', () => {
  it('loads the whole starter list, with temperatures in °F', async () => {
    const result = await seedSpecies(db, STARTER_SPECIES)

    expect(result.speciesAdded).toBe(STARTER_SPECIES.length)
    const [row] = await db
      .select()
      .from(species)
      .where(eq(species.botanicalName, 'Monstera deliciosa'))
    expect(row).toMatchObject({
      commonName: 'Monstera',
      growthHabit: 'climbing',
      airTemperatureMinF: 65,
      airTemperatureMaxF: 85,
    })
    const thai = await db.select().from(cultivars).where(eq(cultivars.speciesId, row!.id))
    expect(thai.map((cultivar) => cultivar.name)).toContain('Thai Constellation')
  })

  it('creates no duplicates when run again', async () => {
    await seedSpecies(db, STARTER_SPECIES)
    const first = await count()

    const again = await seedSpecies(db, STARTER_SPECIES)

    expect(await count()).toEqual(first)
    expect(again).toEqual({
      speciesAdded: 0,
      speciesUpdated: 0,
      speciesUnchanged: STARTER_SPECIES.length,
      cultivarsAdded: 0,
    })
  })

  it('updates a changed species and adds new cultivars, keeping the same rows', async () => {
    await seedSpecies(db, [monstera])
    const [before] = await db.select().from(species)

    const result = await seedSpecies(db, [
      {
        ...monstera,
        commonName: 'Swiss cheese plant',
        care: { ...care, airTemperatureF: [60, 80] },
      },
      pothos,
    ])

    expect(result).toEqual({
      speciesAdded: 1,
      speciesUpdated: 1,
      speciesUnchanged: 0,
      cultivarsAdded: 0,
    })
    const [after] = await db.select().from(species).where(eq(species.id, before!.id))
    expect(after).toMatchObject({
      commonName: 'Swiss cheese plant',
      airTemperatureMinF: 60,
      airTemperatureMaxF: 80,
    })

    await seedSpecies(db, [
      { ...monstera, cultivars: ['Thai Constellation', 'Aurea', 'Albo Variegata'] },
    ])
    const names = await db.select().from(cultivars).orderBy(asc(cultivars.name))
    expect(names.map((cultivar) => cultivar.name)).toEqual([
      'Albo Variegata',
      'Aurea',
      'Thai Constellation',
    ])
  })

  it('treats names that differ only in letter case as the same', async () => {
    await seedSpecies(db, [monstera])
    // Written by hand, as a later admin screen might, in other letter case.
    const [row] = await db.select().from(species)
    await db.insert(cultivars).values({ speciesId: row!.id, name: 'ALBO VARIEGATA' })

    await seedSpecies(db, [{ ...monstera, cultivars: ['Thai Constellation', 'Albo Variegata'] }])

    expect(await count()).toEqual({ species: 1, cultivars: 3 })
  })

  it('never deletes a species that is no longer in the list', async () => {
    await seedSpecies(db, [monstera, pothos])

    await seedSpecies(db, [pothos])

    expect((await count()).species).toBe(2)
  })

  it('loads nothing when any entry is invalid', async () => {
    const bad = { ...pothos, care: { ...care, airTemperatureF: [18, 29] } }

    await expect(seedSpecies(db, [monstera, bad])).rejects.toThrow(/airTemperatureF/)

    expect(await count()).toEqual({ species: 0, cultivars: 0 })
  })
})

describe('the species table', () => {
  it('refuses the same species twice, ignoring letter case', async () => {
    await seedSpecies(db, [monstera])
    const [row] = await db.select().from(species)
    const { id: _id, botanicalName: _b, botanicalNameLower: _l, ...copy } = row!

    await expect(db.insert(species).values({ ...copy, genus: 'MONSTERA' })).rejects.toMatchObject({
      cause: { code: '23505', constraint: 'species_botanical_name_lower_unique' },
    })
  })
})
