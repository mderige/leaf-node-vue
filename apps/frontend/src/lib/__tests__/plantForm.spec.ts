import { describe, expect, it } from 'vitest'
import { pinkPrincessSpecies, samplePlant } from '@/__tests__/plantFixtures'
import {
  blankPlantForm,
  centsToDollarInput,
  parseDollars,
  plantChanges,
  plantFormSchema,
  plantFormValues,
  type PlantFormOutput,
  type PlantFormValues,
} from '../plantForm'

const SPECIES_ID = '3f8a2c1e-5b4d-4e6f-8a7b-9c0d1e2f3a4b'

const plant = samplePlant({
  cultivar: { id: '00000000-0000-4000-8000-0000000000c1', name: 'Thai Constellation' },
  nickname: 'Big Mon',
  nodeCount: 0,
  acquiredOn: '2025-03-14',
  pricePaidCents: 12950,
  estimatedValueCents: 20000,
  notes: 'Repotted.\nNew leaf!',
})

/** What the edit form submits when the collector changes nothing. */
function unchanged(): PlantFormOutput {
  return plantFormSchema.parse(plantFormValues(plant))
}

describe('plantFormValues', () => {
  it('shows a saved plant as the form’s text, prices in dollars', () => {
    expect(plantFormValues(plant)).toEqual({
      ...blankPlantForm(),
      speciesId: plant.species.id,
      cultivarId: '00000000-0000-4000-8000-0000000000c1',
      nickname: 'Big Mon',
      nodeCount: '0',
      acquiredOn: '2025-03-14',
      pricePaid: '129.50',
      estimatedValue: '200.00',
      notes: 'Repotted.\nNew leaf!',
    })
  })
})

describe('plantChanges', () => {
  it('is empty when nothing changed', () => {
    expect(plantChanges(plant, unchanged())).toEqual({})
  })

  it('has only the fields that changed', () => {
    expect(
      plantChanges(plant, { ...unchanged(), nickname: 'Monty', pricePaidCents: 13000 }),
    ).toEqual({ nickname: 'Monty', pricePaidCents: 13000 })
  })

  it('clears a field with null', () => {
    expect(plantChanges(plant, { ...unchanged(), cultivarId: null, notes: null })).toEqual({
      cultivarId: null,
      notes: null,
    })
  })

  it('sends a new species with its cultivar', () => {
    expect(
      plantChanges(plant, { ...unchanged(), speciesId: pinkPrincessSpecies.id, cultivarId: null }),
    ).toEqual({ speciesId: pinkPrincessSpecies.id, cultivarId: null })
  })
})

describe('plantFormSchema', () => {
  const blank: PlantFormValues = {
    speciesId: SPECIES_ID,
    cultivarId: null,
    nickname: '',
    growthStage: '',
    nodeCount: '',
    variegation: '',
    variegationNote: '',
    acquiredOn: '',
    acquisitionSource: '',
    pricePaid: '',
    estimatedValue: '',
    notes: '',
  }

  function formErrors(values: Partial<PlantFormValues>) {
    const result = plantFormSchema.safeParse({ ...blank, ...values })
    return result.success
      ? {}
      : Object.fromEntries(
          result.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
        )
  }

  it('turns a blank form with a species into a request with every other field empty', () => {
    expect(plantFormSchema.parse(blank)).toEqual({
      speciesId: SPECIES_ID,
      cultivarId: null,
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

  it('converts the node count and dollar prices', () => {
    expect(
      plantFormSchema.parse({
        ...blank,
        growthStage: 'mature',
        variegation: 'light',
        nodeCount: ' 12 ',
        pricePaid: '$129.50',
        estimatedValue: '1,200',
        acquiredOn: '2025-03-14',
      }),
    ).toMatchObject({
      growthStage: 'mature',
      variegation: 'light',
      nodeCount: 12,
      pricePaidCents: 12950,
      estimatedValueCents: 120000,
      acquiredOn: '2025-03-14',
    })
  })

  it('gives the same messages as the API', () => {
    expect(
      formErrors({
        speciesId: null,
        nickname: 'n'.repeat(51),
        nodeCount: '1000',
        pricePaid: '100000.01',
        acquiredOn: '2025-02-30',
      }),
    ).toEqual({
      speciesId: 'Choose a species from the list.',
      nickname: 'Nicknames can have at most 50 characters.',
      nodeCount: 'Node count must be between 0 and 999.',
      pricePaid: 'Prices can be at most $100,000.',
      acquiredOn: 'Enter a date as YYYY-MM-DD, such as 2025-03-14.',
    })
  })

  it('explains input that is not a number or a dollar amount', () => {
    expect(formErrors({ nodeCount: 'seven', estimatedValue: '12.345' })).toEqual({
      nodeCount: 'Node count must be a whole number.',
      estimatedValue: 'Enter an amount in dollars, such as 129.50.',
    })
    expect(formErrors({ nodeCount: '-1', pricePaid: '-5' })).toEqual({
      nodeCount: 'Node count must be between 0 and 999.',
      pricePaid: 'Prices can’t be negative.',
    })
  })
})

describe('dollars and cents', () => {
  it.each([
    ['129.50', 12950],
    ['129.5', 12950],
    ['$129.50', 12950],
    ['45', 4500],
    ['0.07', 7],
    ['1,200.00', 120000],
    ['100,000', 10_000_000],
    [' 3 ', 300],
    ['-5', -500],
  ])('reads %j as %i cents', (text, cents) => {
    expect(parseDollars(text)).toBe(cents)
  })

  it.each(['', 'abc', '12.345', '1,20', '1.2.3', '$', '12,00.50'])('refuses %j', (text) => {
    expect(parseDollars(text)).toBeNull()
  })

  it.each([
    [12950, '129.50'],
    [7, '0.07'],
    [0, '0.00'],
    [10_000_000, '100000.00'],
  ])('writes %i cents as %j, which reads back the same', (cents, text) => {
    expect(centsToDollarInput(cents)).toBe(text)
    expect(parseDollars(text)).toBe(cents)
  })
})
