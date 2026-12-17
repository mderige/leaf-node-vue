import { describe, expect, it } from 'vitest'
import {
  ACQUISITION_SOURCE_MAX_LENGTH,
  GROWTH_STAGES,
  isPlainDate,
  NICKNAME_MAX_LENGTH,
  NODE_COUNT_MAX,
  NOTES_MAX_LENGTH,
  PRICE_MAX_CENTS,
  plantCreateSchema,
  plantDisplayName,
  plantUpdateSchema,
  VARIEGATION_LEVELS,
  VARIEGATION_NOTE_MAX_LENGTH,
} from '../plants.ts'

const SPECIES_ID = '3f8a2c1e-5b4d-4e6f-8a7b-9c0d1e2f3a4b'
const CULTIVAR_ID = '7b6a5c4d-3e2f-4a1b-9c8d-7e6f5a4b3c2d'

function messagesFor(schema: typeof plantCreateSchema | typeof plantUpdateSchema, value: unknown) {
  const result = schema.safeParse(value)
  return result.success ? [] : result.error.issues.map((issue) => issue.message)
}
const createMessages = (fields: object) =>
  messagesFor(plantCreateSchema, { speciesId: SPECIES_ID, ...fields })

describe('the fixed lists', () => {
  it.each(GROWTH_STAGES)('accepts the growth stage %s', (growthStage) => {
    expect(createMessages({ growthStage })).toEqual([])
  })

  it.each(VARIEGATION_LEVELS)('accepts the variegation level %s', (variegation) => {
    expect(createMessages({ variegation })).toEqual([])
  })

  it('refuses values that are not on the lists', () => {
    expect(createMessages({ growthStage: 'seedling' })).toEqual([
      'Choose one of the growth stages.',
    ])
    expect(createMessages({ variegation: 'Heavy' })).toEqual([
      'Choose one of the variegation levels.',
    ])
  })
})

describe('plantCreateSchema', () => {
  it('needs only a species', () => {
    expect(plantCreateSchema.parse({ speciesId: SPECIES_ID })).toEqual({ speciesId: SPECIES_ID })
  })

  it.each([{}, { speciesId: null }, { speciesId: '' }, { speciesId: 'monstera' }])(
    'requires a species from the list, refusing %o',
    (body) => {
      expect(messagesFor(plantCreateSchema, { nickname: 'Velvet', ...body })).toEqual([
        'Choose a species from the list.',
      ])
    },
  )

  it('accepts every field, trimming text', () => {
    const plant = {
      speciesId: SPECIES_ID,
      cultivarId: CULTIVAR_ID,
      nickname: '  Velvet  ',
      growthStage: 'juvenile',
      nodeCount: 7,
      variegation: 'heavy',
      variegationNote: ' Half-moon on the third leaf ',
      acquiredOn: '2025-03-14',
      acquisitionSource: ' Leaf Node trade ',
      pricePaidCents: 12950,
      estimatedValueCents: 20000,
      notes: '\nRepotted into bark mix.\nLoves the east window.\n',
    }

    expect(plantCreateSchema.parse(plant)).toEqual({
      ...plant,
      nickname: 'Velvet',
      variegationNote: 'Half-moon on the third leaf',
      acquisitionSource: 'Leaf Node trade',
      notes: 'Repotted into bark mix.\nLoves the east window.',
    })
  })

  it('saves empty text as null', () => {
    expect(
      plantCreateSchema.parse({
        speciesId: SPECIES_ID,
        nickname: '   ',
        notes: '',
        cultivarId: null,
      }),
    ).toEqual({ speciesId: SPECIES_ID, nickname: null, notes: null, cultivarId: null })
  })

  describe('text limits, after trimming', () => {
    it.each([
      ['nickname', NICKNAME_MAX_LENGTH, 'Nicknames can have at most 50 characters.'],
      [
        'variegationNote',
        VARIEGATION_NOTE_MAX_LENGTH,
        'Variegation notes can have at most 200 characters.',
      ],
      [
        'acquisitionSource',
        ACQUISITION_SOURCE_MAX_LENGTH,
        'Sources can have at most 100 characters.',
      ],
      ['notes', NOTES_MAX_LENGTH, 'Notes can have at most 2,000 characters.'],
    ])('%s: up to %i characters', (field, max, tooLong) => {
      expect(createMessages({ [field]: `  ${'a'.repeat(max)}  ` })).toEqual([])
      expect(createMessages({ [field]: 'a'.repeat(max + 1) })).toEqual([tooLong])
    })
  })

  it('takes plain text only: one line, except notes', () => {
    expect(createMessages({ nickname: 'Velvet\nQueen' })).toEqual([
      'Nicknames must be a single line of text.',
    ])
    expect(createMessages({ variegationNote: 'Half\tmoon' })).toEqual([
      'Variegation notes must be a single line of text.',
    ])
    expect(createMessages({ acquisitionSource: 'Leaf\nNode' })).toEqual([
      'Sources must be a single line of text.',
    ])
    expect(createMessages({ notes: 'Line one\nLine two' })).toEqual([])
    expect(createMessages({ notes: 'Bell\u0007' })).toEqual(['Notes must be plain text.'])
  })

  describe('node count', () => {
    it.each([0, 1, NODE_COUNT_MAX, null])('accepts %j', (nodeCount) => {
      expect(createMessages({ nodeCount })).toEqual([])
    })

    it.each([-1, 1000])('refuses %i, outside 0–999', (nodeCount) => {
      expect(createMessages({ nodeCount })).toEqual(['Node count must be between 0 and 999.'])
    })

    it('refuses a number that is not whole, or text', () => {
      expect(createMessages({ nodeCount: 2.5 })).toEqual(['Node count must be a whole number.'])
      expect(createMessages({ nodeCount: '7' })).toEqual(['Node count must be a number.'])
    })
  })

  describe('prices, in whole cents', () => {
    it.each([0, 12950, PRICE_MAX_CENTS, null])('accepts %j', (cents) => {
      expect(createMessages({ pricePaidCents: cents, estimatedValueCents: cents })).toEqual([])
    })

    it('has a ceiling of $100,000', () => {
      expect(PRICE_MAX_CENTS).toBe(100_000 * 100)
      expect(createMessages({ pricePaidCents: PRICE_MAX_CENTS + 1 })).toEqual([
        'Prices can be at most $100,000.',
      ])
    })

    it('refuses negative prices, fractions of a cent and dollar strings', () => {
      expect(createMessages({ estimatedValueCents: -1 })).toEqual(['Prices can’t be negative.'])
      expect(createMessages({ pricePaidCents: 129.5 })).toEqual(['Prices must be in whole cents.'])
      expect(createMessages({ pricePaidCents: '129.50' })).toEqual([
        'Prices must be a number of cents.',
      ])
    })
  })

  describe('acquisition date, a plain date', () => {
    it.each(['2025-03-14', '2024-02-29', '1999-12-31'])('accepts %s', (acquiredOn) => {
      expect(createMessages({ acquiredOn })).toEqual([])
    })

    it.each([
      '2025-3-14',
      '14/03/2025',
      '2025-03-14T00:00:00Z',
      '2025-03-14 ',
      '2025-02-30',
      '2023-02-29',
      '2025-13-01',
      '',
    ])('refuses %j', (acquiredOn) => {
      expect(createMessages({ acquiredOn })).toEqual([
        'Enter a date as YYYY-MM-DD, such as 2025-03-14.',
      ])
    })
  })

  it('refuses fields a plant does not have, such as an owner', () => {
    expect(createMessages({ profileId: SPECIES_ID, isPublic: true })).toEqual([
      'Unknown fields: profileId, isPublic.',
    ])
  })
})

describe('plantUpdateSchema', () => {
  it('accepts any single field', () => {
    expect(plantUpdateSchema.parse({ nickname: 'Velvet' })).toEqual({ nickname: 'Velvet' })
    expect(plantUpdateSchema.parse({ speciesId: SPECIES_ID })).toEqual({ speciesId: SPECIES_ID })
  })

  it('clears an optional field with null', () => {
    expect(plantUpdateSchema.parse({ cultivarId: null, pricePaidCents: null })).toEqual({
      cultivarId: null,
      pricePaidCents: null,
    })
  })

  it('never clears the species', () => {
    expect(messagesFor(plantUpdateSchema, { speciesId: null })).toEqual([
      'Choose a species from the list.',
    ])
  })

  it('refuses an empty update', () => {
    expect(messagesFor(plantUpdateSchema, {})).toEqual(['Send at least one field to change.'])
  })

  it('applies the same limits as a new plant', () => {
    expect(messagesFor(plantUpdateSchema, { nodeCount: 1000 })).toEqual([
      'Node count must be between 0 and 999.',
    ])
  })
})

describe('isPlainDate', () => {
  it('accepts real dates only', () => {
    expect(isPlainDate('2024-02-29')).toBe(true)
    expect(isPlainDate('2023-02-29')).toBe(false)
    expect(isPlainDate('2025-04-31')).toBe(false)
  })
})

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
