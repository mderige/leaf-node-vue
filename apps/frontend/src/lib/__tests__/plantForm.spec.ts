import { describe, expect, it } from 'vitest'
import { plantFormSchema, type PlantFormOutput } from '@leaf-node/shared'
import { pinkPrincessSpecies, samplePlant } from '@/__tests__/plantFixtures'
import { blankPlantForm, plantChanges, plantFormValues } from '../plantForm'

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
