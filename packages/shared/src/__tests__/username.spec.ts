import { describe, expect, it } from 'vitest'
import {
  chooseUsernameRequestSchema,
  findUsernameProblem,
  isReservedUsername,
  RESERVED_USERNAMES,
  usernameKey,
  usernameSchema,
} from '../username.ts'

describe('usernameSchema', () => {
  it.each(['abc', 'FernQueen', 'fern_queen', 'fern-queen', 'Monstera42', '___', 'a'.repeat(30)])(
    'accepts %s',
    (username) => {
      expect(usernameSchema.safeParse(username).success).toBe(true)
      expect(findUsernameProblem(username)).toBeNull()
    },
  )

  it.each(['', 'a', 'ab'])('says "%s" is too short', (username) => {
    expect(usernameSchema.safeParse(username).success).toBe(false)
    expect(findUsernameProblem(username)).toBe('too-short')
  })

  it.each([31, 100])('says a name of %i characters is too long', (length) => {
    const username = 'a'.repeat(length)
    expect(usernameSchema.safeParse(username).success).toBe(false)
    expect(findUsernameProblem(username)).toBe('too-long')
  })

  it.each([
    'fern queen',
    ' fern',
    'fern.queen',
    'fern@queen',
    'fern/queen',
    'fernqueen!',
    'fernqüeen',
    'ферн',
    'fern🌿',
  ])('rejects the characters in "%s"', (username) => {
    expect(usernameSchema.safeParse(username).success).toBe(false)
    expect(findUsernameProblem(username)).toBe('invalid-characters')
  })

  it('reports characters that aren’t allowed before the length', () => {
    expect(findUsernameProblem('a!')).toBe('invalid-characters')
    expect(findUsernameProblem(`${'a'.repeat(30)}!`)).toBe('invalid-characters')
  })
})

describe('usernameKey', () => {
  it('ignores letter case', () => {
    expect(usernameKey('FernQueen')).toBe(usernameKey('fernqueen'))
  })
})

describe('isReservedUsername', () => {
  it.each(['admin', 'Admin', 'ADMIN', 'discover', 'Collection', 'GREENHOUSE', 'Settings'])(
    'reserves %s',
    (username) => {
      expect(isReservedUsername(username)).toBe(true)
    },
  )

  it.each(['sign-in', 'Sign-Up', 'choose-username', 'Setting-Up'])(
    'reserves the auth page %s',
    (username) => {
      expect(isReservedUsername(username)).toBe(true)
    },
  )

  it.each([
    'api',
    'me',
    'www',
    'help',
    'support',
    'about',
    'leafnode',
    'leaf-node',
    'administrator',
    'moderator',
    'staff',
    'root',
    'system',
    'deleted',
    'anonymous',
    'null',
    'undefined',
  ])('reserves %s', (username) => {
    expect(isReservedUsername(username)).toBe(true)
    expect(isReservedUsername(username.toUpperCase())).toBe(true)
  })

  it.each(['FernQueen', 'administrator2', 'discovery', 'my-collection'])(
    "doesn't reserve %s",
    (username) => {
      expect(isReservedUsername(username)).toBe(false)
    },
  )

  it('stores every reserved name in lowercase', () => {
    for (const name of RESERVED_USERNAMES) expect(name).toBe(name.toLowerCase())
  })
})

describe('chooseUsernameRequestSchema', () => {
  it('accepts a username and a temperature unit', () => {
    const request = { username: 'FernQueen', temperatureUnit: 'celsius' }
    expect(chooseUsernameRequestSchema.parse(request)).toEqual(request)
  })

  it.each([
    { username: 'FernQueen' },
    { username: 'FernQueen', temperatureUnit: 'kelvin' },
    { temperatureUnit: 'celsius' },
    { username: 42, temperatureUnit: 'celsius' },
  ])('refuses %o', (request) => {
    expect(chooseUsernameRequestSchema.safeParse(request).success).toBe(false)
  })
})
