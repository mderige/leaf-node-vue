import { describe, expect, it } from 'vitest'
import {
  CARE_NOTE_MAX_LENGTH,
  CARE_TYPE_LABELS,
  CARE_TYPES,
  careLogEntryInputSchema,
} from '../careLog.ts'

const WATERING = { type: 'watering', occurredOn: '2025-03-14' }

function messagesFor(value: unknown) {
  const result = careLogEntryInputSchema.safeParse(value)
  return result.success ? [] : result.error.issues.map((issue) => issue.message)
}

describe('the care types', () => {
  it('has the six types, with labels', () => {
    expect(CARE_TYPES.map((type) => CARE_TYPE_LABELS[type])).toEqual([
      'Watering',
      'Feeding',
      'Repotting',
      'Pruning',
      'Pest treatment',
      'Other',
    ])
  })
})

describe('a care-log entry', () => {
  it('accepts a type and a date, with no note', () => {
    expect(careLogEntryInputSchema.parse(WATERING)).toEqual({ ...WATERING, note: null })
  })

  it('trims the note, and saves an empty one as none', () => {
    expect(careLogEntryInputSchema.parse({ ...WATERING, note: '  Soaked well  ' }).note).toBe(
      'Soaked well',
    )
    expect(careLogEntryInputSchema.parse({ ...WATERING, note: '   ' }).note).toBeNull()
    expect(careLogEntryInputSchema.parse({ ...WATERING, note: null }).note).toBeNull()
  })

  it('keeps line breaks in the note', () => {
    expect(careLogEntryInputSchema.parse({ ...WATERING, note: 'Top\nand bottom' }).note).toBe(
      'Top\nand bottom',
    )
  })

  it.each([
    [{ ...WATERING, type: 'misting' }, 'Choose a type of care.'],
    [{ ...WATERING, type: '' }, 'Choose a type of care.'],
    [{ occurredOn: '2025-03-14' }, 'Choose a type of care.'],
    [{ ...WATERING, occurredOn: '' }, 'Choose a date.'],
    [{ type: 'watering' }, 'Choose a date.'],
    [{ ...WATERING, occurredOn: '2025-02-30' }, 'Enter a date as YYYY-MM-DD, such as 2025-03-14.'],
    [
      { ...WATERING, occurredOn: '2025-03-14T10:00:00Z' },
      'Enter a date as YYYY-MM-DD, such as 2025-03-14.',
    ],
    [
      { ...WATERING, note: 'x'.repeat(CARE_NOTE_MAX_LENGTH + 1) },
      'Notes can have at most 500 characters.',
    ],
    [{ ...WATERING, note: 'Tab\there' }, 'Notes must be plain text.'],
    [{ ...WATERING, plantId: 'abc' }, 'Unknown field: plantId.'],
  ])('refuses %j', (entry, message) => {
    expect(messagesFor(entry)).toEqual([message])
  })

  it('accepts a note of exactly the longest length', () => {
    expect(messagesFor({ ...WATERING, note: 'x'.repeat(CARE_NOTE_MAX_LENGTH) })).toEqual([])
  })

  it('accepts a date in the future', () => {
    expect(messagesFor({ ...WATERING, occurredOn: '2999-12-31' })).toEqual([])
  })

  it('needs a note for Other, on the note field', () => {
    for (const note of [undefined, null, '', '  ']) {
      const result = careLogEntryInputSchema.safeParse({ ...WATERING, type: 'other', note })
      expect(result.success).toBe(false)
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['note'], message: 'Add a note to say what you did.' }),
      ])
    }
    expect(messagesFor({ ...WATERING, type: 'other', note: 'Wiped the leaves' })).toEqual([])
  })
})
