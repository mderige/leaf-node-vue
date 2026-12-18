import { describe, expect, it } from 'vitest'
import { findUsernameProblem } from '../usernameFormat'

describe('findUsernameProblem', () => {
  it.each(['abc', 'FernQueen', 'fern_queen', 'fern-queen', 'Monstera42', 'a'.repeat(30)])(
    'accepts %s',
    (username) => {
      expect(findUsernameProblem(username)).toBeNull()
    },
  )

  it.each(['', 'a', 'ab'])('says "%s" is too short', (username) => {
    expect(findUsernameProblem(username)).toBe('too-short')
  })

  it('says a name of 31 characters is too long', () => {
    expect(findUsernameProblem('a'.repeat(31))).toBe('too-long')
  })

  it.each(['fern queen', 'fern.queen', 'fernqüeen', 'fern🌿'])(
    'rejects the characters in "%s"',
    (username) => {
      expect(findUsernameProblem(username)).toBe('invalid-characters')
    },
  )

  it('reports characters that aren’t allowed before the length', () => {
    expect(findUsernameProblem('a!')).toBe('invalid-characters')
    expect(findUsernameProblem(`${'a'.repeat(30)}!`)).toBe('invalid-characters')
  })
})
