import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { botanicalNameKey, speciesEntrySchema, speciesListSchema } from '../speciesEntry.ts'
import { STARTER_SPECIES } from '../starterSpecies.ts'

const entries = speciesListSchema.parse(STARTER_SPECIES)
const label = (entry: { genus: string; speciesName: string }) =>
  `${entry.genus} ${entry.speciesName}`

describe('the starter species list', () => {
  it('passes the schema, every entry of it', () => {
    const result = speciesListSchema.safeParse(STARTER_SPECIES)

    expect(result.success ? '' : z.prettifyError(result.error)).toBe('')
  })

  it('starts with about 150 species', () => {
    expect(entries.length).toBeGreaterThanOrEqual(140)
    expect(entries.length).toBeLessThanOrEqual(300)
  })

  it('lists no species twice, ignoring letter case', () => {
    const names = entries.map(botanicalNameKey)

    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([])
  })

  it('lists each cultivar once, under a species in the file', () => {
    const listed = new Set(entries.map(botanicalNameKey))
    const problems = entries
      .filter((entry) => {
        const names = entry.cultivars.map((name) => name.toLowerCase())
        return !listed.has(botanicalNameKey(entry)) || new Set(names).size !== names.length
      })
      .map(label)

    expect(problems).toEqual([])
  })

  it('has plausible air temperatures in °F, between 32 and 110', () => {
    const implausible = entries
      .filter(({ care }) => {
        const [min, max] = care.airTemperatureF
        // Ranges that look like °C (such as 18–29) would pass the 32–110 bounds alone, so they
        // must also sit where houseplants grow in °F.
        return min < 32 || max > 110 || min < 45 || max < 65
      })
      .map(label)

    expect(implausible).toEqual([])
  })

  it('has percentages and daily light in range, with each minimum below its maximum', () => {
    const outOfRange = entries
      .filter(({ care }) => {
        const percentages = [care.soilMoisturePct, care.humidityPct]
        const [lightMin, lightMax] = care.dailyLightMol
        return (
          percentages.some(([min, max]) => min < 0 || max > 100 || min >= max) ||
          lightMin >= lightMax ||
          lightMax > 65
        )
      })
      .map(label)

    expect(outOfRange).toEqual([])
  })

  it('includes the plants the display-name rule is described with', () => {
    const monstera = entries.find((entry) => botanicalNameKey(entry) === 'monstera deliciosa')

    expect(monstera).toMatchObject({ commonName: 'Monstera' })
    expect(monstera?.cultivars).toContain('Thai Constellation')
  })
})

describe('speciesEntrySchema', () => {
  const valid = {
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
    cultivars: ['Thai Constellation'],
  }

  it('accepts a valid entry', () => {
    expect(speciesEntrySchema.safeParse(valid).success).toBe(true)
  })

  it.each([
    ['a temperature in °C below freezing in °F', { airTemperatureF: [18, 29] }],
    ['a temperature too hot for any plant', { airTemperatureF: [70, 120] }],
    ['a minimum above its maximum', { humidityPct: [80, 50] }],
    ['a percentage over 100', { soilMoisturePct: [40, 120] }],
    ['a fractional percentage', { humidityPct: [50.5, 80] }],
  ])('refuses %s', (_, care) => {
    expect(
      speciesEntrySchema.safeParse({ ...valid, care: { ...valid.care, ...care } }).success,
    ).toBe(false)
  })

  it.each([
    { genus: 'monstera' },
    { speciesName: 'Deliciosa' },
    { growthHabit: 'shrubby' },
    { commonName: ' Monstera' },
    { cultivars: ["'Thai Constellation'"] },
    { cultivars: ['Aurea', 'aurea'] },
    { family: 'Araceae' },
  ])('refuses %o', (change) => {
    expect(speciesEntrySchema.safeParse({ ...valid, ...change }).success).toBe(false)
  })

  it('refuses a list that names the same species twice', () => {
    const result = speciesListSchema.safeParse([valid, { ...valid, genus: 'Monstera' }])

    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe('Monstera deliciosa is listed more than once.')
  })
})
