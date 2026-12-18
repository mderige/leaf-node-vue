import { describe, expect, it } from 'vitest'
import { isPlainDate, plainDateSchema } from '../plainDate'

describe('isPlainDate', () => {
  it('accepts real dates only', () => {
    expect(isPlainDate('2024-02-29')).toBe(true)
    expect(isPlainDate('2023-02-29')).toBe(false)
    expect(isPlainDate('2025-04-31')).toBe(false)
  })

  it.each(['2025-3-14', '14/03/2025', '2025-03-14T10:00:00Z', ''])('refuses %j', (value) => {
    expect(isPlainDate(value)).toBe(false)
  })
})

describe('plainDateSchema', () => {
  it('explains the format it wants', () => {
    expect(plainDateSchema.parse('2025-03-14')).toBe('2025-03-14')
    expect(plainDateSchema.safeParse('March 14').error?.issues[0]?.message).toBe(
      'Enter a date as YYYY-MM-DD, such as 2025-03-14.',
    )
  })
})
