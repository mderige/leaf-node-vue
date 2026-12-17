import { describe, expect, it } from 'vitest'
import { modelKeyForSpecies, plantDisplayName } from '../plants.ts'

describe('plantDisplayName', () => {
  const species = { commonName: 'Monstera' }

  it('uses the nickname when there is one', () => {
    expect(
      plantDisplayName({
        nickname: 'Big Swiss',
        species,
        cultivar: { name: 'Thai Constellation' },
      }),
    ).toBe('Big Swiss')
  })

  it('otherwise uses the common name and the cultivar in single quotes', () => {
    expect(
      plantDisplayName({ nickname: null, species, cultivar: { name: 'Thai Constellation' } }),
    ).toBe("Monstera 'Thai Constellation'")
  })

  it('uses the common name alone without a cultivar', () => {
    expect(plantDisplayName({ nickname: null, species, cultivar: null })).toBe('Monstera')
  })
})

describe('modelKeyForSpecies', () => {
  it.each([
    ['upright', 'upright'],
    ['trailing', 'trailing'],
    ['climbing', 'climbing'],
    ['rosette', 'rosette'],
    ['clumping', 'clumping'],
  ] as const)('gives the %s habit the %s model', (growthHabit, modelKey) => {
    expect(modelKeyForSpecies({ growthHabit })).toBe(modelKey)
  })

  it('gives a species with no growth habit the default sprout', () => {
    expect(modelKeyForSpecies({ growthHabit: null })).toBe('default')
  })

  // Custom species names don't exist yet (Personal Collection Step 6). When they do, add a test
  // that a species whose custom name is pending review gets the default sprout, whatever its habit.
})
