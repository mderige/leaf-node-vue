import { describe, expect, it } from 'vitest'
import {
  PLANT_SEARCH_MAX_LENGTH,
  PLANT_SORT_LABELS,
  PLANT_SORTS,
  plantListQuerySchema,
} from '../plantList.ts'

const PLANT_ID = '3f8a2c1e-5b4d-4e6f-8a7b-9c0d1e2f3a4b'

function messagesFor(value: unknown) {
  const result = plantListQuerySchema.safeParse(value)
  return result.success ? [] : result.error.issues.map((issue) => issue.message)
}

describe('the sort orders', () => {
  it('each have a label', () => {
    expect(Object.keys(PLANT_SORT_LABELS)).toEqual([...PLANT_SORTS])
  })
})

describe('plantListQuerySchema', () => {
  it('sorts newest first when nothing is asked for', () => {
    expect(plantListQuerySchema.parse({})).toEqual({ sort: 'newest' })
  })

  it('accepts every option together', () => {
    expect(
      plantListQuerySchema.parse({
        q: '  monstera ',
        sort: 'genus',
        genus: 'Monstera',
        growthStage: 'juvenile',
        after: PLANT_ID,
      }),
    ).toEqual({
      q: 'monstera',
      sort: 'genus',
      genus: 'Monstera',
      growthStage: 'juvenile',
      after: PLANT_ID,
    })
  })

  it('accepts each sort order', () => {
    for (const sort of PLANT_SORTS) {
      expect(plantListQuerySchema.parse({ sort }).sort).toBe(sort)
    }
  })

  it('keeps empty search text, which searches nothing', () => {
    expect(plantListQuerySchema.parse({ q: '   ' }).q).toBe('')
  })

  it('refuses search text that is too long', () => {
    expect(messagesFor({ q: 'a'.repeat(PLANT_SEARCH_MAX_LENGTH) })).toEqual([])
    expect(messagesFor({ q: 'a'.repeat(PLANT_SEARCH_MAX_LENGTH + 1) })).toEqual([
      `Search for at most ${PLANT_SEARCH_MAX_LENGTH} characters.`,
    ])
  })

  it('refuses an unknown sort order or growth stage', () => {
    expect(messagesFor({ sort: 'oldest' })).toHaveLength(1)
    expect(messagesFor({ growthStage: 'seedling' })).toHaveLength(1)
  })

  it('refuses an empty genus', () => {
    expect(messagesFor({ genus: ' ' })).toHaveLength(1)
  })

  it('refuses an `after` that is not a plant id', () => {
    expect(messagesFor({ after: 'last' })).toHaveLength(1)
  })

  it('refuses an option given twice', () => {
    expect(messagesFor({ genus: ['Monstera', 'Philodendron'] })).toHaveLength(1)
  })

  it('refuses unknown options, naming them', () => {
    expect(messagesFor({ page: '2', limit: '100' })).toEqual(['Unknown fields: page, limit.'])
  })
})
