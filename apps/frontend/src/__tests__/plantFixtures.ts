import type {
  GreenhousePlant,
  GreenhouseSlot,
  ModelKey,
  Plant,
  SpeciesSummary,
} from '@leaf-node/shared'

/** Sample species and plants for tests, shaped as the API returns them. */

export const monstera: SpeciesSummary = {
  id: '6f1c1d5e-0d8f-4f55-9b0a-6b1f3c1e2a01',
  genus: 'Monstera',
  speciesName: 'deliciosa',
  botanicalName: 'Monstera deliciosa',
  commonName: 'Swiss cheese plant',
}

export const pinkPrincessSpecies: SpeciesSummary = {
  id: '6f1c1d5e-0d8f-4f55-9b0a-6b1f3c1e2a02',
  genus: 'Philodendron',
  speciesName: 'erubescens',
  botanicalName: 'Philodendron erubescens',
  commonName: 'Blushing philodendron',
}

/**
 * A plant with only its species recorded; pass any other fields to fill them in. Its name follows
 * from them as the API works it out, and its model is 'climbing', the one the API gives both sample
 * species, unless given.
 */
export function samplePlant(fields: Partial<Plant> = {}): Plant {
  const { species = monstera, cultivar = null, nickname = null } = fields
  return {
    id: '0b6c2f0e-5a4b-4d43-8a8e-0a8f6a1b2c01',
    displayName:
      nickname ?? (cultivar ? `${species.commonName} '${cultivar.name}'` : species.commonName),
    species,
    cultivar,
    nickname,
    growthStage: null,
    nodeCount: null,
    variegation: null,
    variegationNote: null,
    acquiredOn: null,
    acquisitionSource: null,
    pricePaidCents: null,
    estimatedValueCents: null,
    notes: null,
    coverPhoto: null,
    modelKey: 'climbing',
    createdAt: '2026-03-14T10:00:00.000Z',
    updatedAt: '2026-03-14T10:00:00.000Z',
    ...fields,
  }
}

/** A placed plant using the given model, in slot `n`, with an id ending in `n`. */
export function sampleGreenhouseSlot(
  n: number,
  modelKey: ModelKey,
  fields: Partial<GreenhousePlant> = {},
): GreenhouseSlot {
  return {
    slotNumber: n,
    rotationStep: 0,
    plant: {
      id: `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`,
      displayName: `Plant ${n}`,
      species: monstera,
      cultivar: null,
      growthStage: null,
      coverPhotoUrl: null,
      modelKey,
      ...fields,
    },
  }
}
