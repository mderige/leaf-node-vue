import { describe, expect, it } from 'vitest'
import {
  GREENHOUSE_SHELF,
  GREENHOUSE_SLOT_COUNT,
  GREENHOUSE_SLOTS,
  greenhouseLayoutSaveSchema,
  greenhouseLayoutSchema,
  slotName,
  slotPlace,
  toGreenhousePlant,
} from '../greenhouse.ts'
import { modelKeyForSpecies } from '../greenhouseModels.ts'
import type { Plant } from '../plants.ts'

/** A plant id ending in the given number, such as plantId(3). */
const plantId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const entry = (slotNumber: number, n = slotNumber, rotationStep = 0) => ({
  slotNumber,
  plantId: plantId(n),
  rotationStep,
})

function messagesFor(value: unknown) {
  const result = greenhouseLayoutSchema.safeParse(value)
  return result.success ? [] : result.error.issues.map((issue) => issue.message)
}

describe('the slot map', () => {
  it('has 12 slots on one shelf: top tier 1–6 and bottom tier 7–12', () => {
    expect(GREENHOUSE_SLOT_COUNT).toBe(12)
    expect(GREENHOUSE_SHELF).toEqual([
      { tier: 'top', slotNumbers: [1, 2, 3, 4, 5, 6] },
      { tier: 'bottom', slotNumbers: [7, 8, 9, 10, 11, 12] },
    ])
  })

  it('lists every slot once, in number order, with its spot counted left to right', () => {
    expect(GREENHOUSE_SLOTS.map((slot) => slot.slotNumber)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ])
    expect(GREENHOUSE_SLOTS[0]).toEqual({ slotNumber: 1, tier: 'top', spot: 1 })
    expect(GREENHOUSE_SLOTS[5]).toEqual({ slotNumber: 6, tier: 'top', spot: 6 })
    expect(GREENHOUSE_SLOTS[6]).toEqual({ slotNumber: 7, tier: 'bottom', spot: 1 })
    expect(slotPlace(12)).toEqual({ slotNumber: 12, tier: 'bottom', spot: 6 })
    expect(slotPlace(13)).toBeUndefined()
  })

  it('names each slot by its tier and spot', () => {
    expect(slotName(1)).toBe('Top shelf, spot 1')
    expect(slotName(4)).toBe('Top shelf, spot 4')
    expect(slotName(7)).toBe('Bottom shelf, spot 1')
    expect(slotName(12)).toBe('Bottom shelf, spot 6')
  })
})

describe('greenhouseLayoutSchema', () => {
  it('accepts an empty layout, a full one, and every rotation step', () => {
    expect(greenhouseLayoutSchema.safeParse([]).success).toBe(true)
    const full = Array.from({ length: 12 }, (_, index) => entry(index + 1, index + 1, index % 8))
    expect(greenhouseLayoutSchema.safeParse(full).success).toBe(true)
  })

  it('refuses two plants in the same slot', () => {
    expect(messagesFor([entry(3, 1), entry(3, 2)])).toEqual([
      'Top shelf, spot 3 can hold only one plant.',
    ])
  })

  it('refuses the same plant in two slots', () => {
    expect(messagesFor([entry(1, 7), entry(2, 7)])).toEqual([
      'A plant can be in only one spot at a time.',
    ])
  })

  it('refuses slots outside 1–12', () => {
    expect(messagesFor([entry(0)])).toEqual(['Slot numbers run from 1 to 12.'])
    expect(messagesFor([entry(13)])).toEqual(['Slot numbers run from 1 to 12.'])
    expect(messagesFor([entry(2.5, 2)])).toEqual(['Slot numbers run from 1 to 12.'])
  })

  it('refuses rotation steps outside 0–7', () => {
    expect(messagesFor([entry(1, 1, 8)])).toEqual(['Rotation steps run from 0 to 7.'])
    expect(messagesFor([entry(1, 1, -1)])).toEqual(['Rotation steps run from 0 to 7.'])
  })

  it('refuses more than 12 entries', () => {
    const thirteen = Array.from({ length: 13 }, (_, index) => entry((index % 12) + 1, index + 1))
    expect(messagesFor(thirteen)).toContain('A greenhouse has only 12 shelf slots.')
  })

  it('refuses entries that are not a plant id, or carry other fields', () => {
    expect(messagesFor([{ slotNumber: 1, plantId: 'fern', rotationStep: 0 }])).toEqual([
      'Choose a plant from your collection.',
    ])
    expect(greenhouseLayoutSchema.safeParse([{ ...entry(1), owner: 'me' }]).success).toBe(false)
  })
})

describe('greenhouseLayoutSaveSchema', () => {
  it('needs the version the layout is based on', () => {
    expect(greenhouseLayoutSaveSchema.safeParse({ version: 4, slots: [entry(1)] }).success).toBe(
      true,
    )
    expect(greenhouseLayoutSaveSchema.safeParse({ slots: [] }).success).toBe(false)
    expect(greenhouseLayoutSaveSchema.safeParse({ version: -1, slots: [] }).success).toBe(false)
  })
})

describe('toGreenhousePlant', () => {
  it('names the plant by the app-wide rule and takes its cover photo', () => {
    const plant = {
      id: plantId(1),
      species: {
        id: plantId(90),
        genus: 'Monstera',
        speciesName: 'deliciosa',
        botanicalName: 'Monstera deliciosa',
        commonName: 'Monstera',
        growthHabit: 'climbing',
      },
      cultivar: { id: plantId(91), name: 'Thai Constellation' },
      nickname: null,
      growthStage: 'juvenile',
      coverPhoto: { id: plantId(92), url: '/api/photos/cover' },
    } as Plant

    expect(toGreenhousePlant(plant)).toEqual({
      id: plantId(1),
      displayName: "Monstera 'Thai Constellation'",
      species: plant.species,
      cultivar: plant.cultivar,
      growthStage: 'juvenile',
      coverPhotoUrl: '/api/photos/cover',
      modelKey: 'climbing',
    })
    expect(toGreenhousePlant({ ...plant, coverPhoto: null }).coverPhotoUrl).toBeNull()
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
