import { describe, expect, it } from 'vitest'
import { optionalLine, optionalParagraphs, optionalText } from '../formText'

const messageOf = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.success ? null : result.error?.issues[0]?.message

describe('optionalText', () => {
  const rule = optionalText(5, 'Too long.')

  it('trims, and clears an empty value to null', () => {
    expect(rule.parse('  fern  ')).toBe('fern')
    expect(rule.parse('   ')).toBeNull()
    expect(rule.parse(null)).toBeNull()
  })

  it('counts the length after trimming', () => {
    expect(rule.parse(' ferns ')).toBe('ferns')
    expect(messageOf(rule.safeParse('ferny'.repeat(2)))).toBe('Too long.')
  })
})

describe('optionalLine', () => {
  const rule = optionalLine(50, { tooLong: 'Too long.', notOneLine: 'One line only.' })

  it('takes a single line of text', () => {
    expect(rule.parse('Fern Queen')).toBe('Fern Queen')
  })

  it.each(['Fern\nQueen', 'Fern\tQueen', 'Bell\u0007'])('refuses %j', (value) => {
    expect(messageOf(rule.safeParse(value))).toBe('One line only.')
  })
})

describe('optionalParagraphs', () => {
  const rule = optionalParagraphs(50, { tooLong: 'Too long.', notPlain: 'Plain text only.' })

  it('keeps line breaks', () => {
    expect(rule.parse('Watered.\nFed.')).toBe('Watered.\nFed.')
  })

  it.each(['Tab\there', 'Bell\u0007'])('refuses other control characters in %j', (value) => {
    expect(messageOf(rule.safeParse(value))).toBe('Plain text only.')
  })
})
