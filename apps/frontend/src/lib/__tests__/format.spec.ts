import { describe, expect, it } from 'vitest'
import { formatPlainDate, formatUsdCents } from '../format'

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
