import { describe, expect, it } from 'vitest'
import { formatCount, formatPlainDate, formatUsdCents } from '../format'

describe('formatUsdCents', () => {
  it.each([
    [0, '$0'],
    [12000, '$120'],
    [12950, '$129.50'],
    [5, '$0.05'],
    [10_000_000, '$100,000'],
  ])('shows %i cents as %s', (cents, text) => {
    expect(formatUsdCents(cents)).toBe(text)
  })
})

describe('formatPlainDate', () => {
  it('shows the same calendar day whatever the time zone', () => {
    expect(formatPlainDate('2025-03-14')).toBe('March 14, 2025')
    expect(formatPlainDate('2024-12-31')).toBe('December 31, 2024')
    expect(formatPlainDate('2025-01-01')).toBe('January 1, 2025')
  })
})

describe('formatCount', () => {
  it('uses the singular only for one', () => {
    expect(formatCount(1, 'plant', 'plants')).toBe('1 plant')
    expect(formatCount(0, 'genus', 'genera')).toBe('0 genera')
    expect(formatCount(12, 'genus', 'genera')).toBe('12 genera')
  })

  it('groups the digits of large counts', () => {
    expect(formatCount(1204, 'plant', 'plants')).toBe('1,204 plants')
  })
})
