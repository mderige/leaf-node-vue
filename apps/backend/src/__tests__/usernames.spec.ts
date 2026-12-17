import { describe, expect, it } from 'vitest'
import { isReservedUsername, RESERVED_USERNAMES, usernameKey } from '../usernames.ts'

describe('usernameKey', () => {
  it('ignores letter case', () => {
    expect(usernameKey('FernQueen')).toBe(usernameKey('fernqueen'))
  })
})

describe('isReservedUsername', () => {
  it.each([
    'api',
    'me',
    'www',
    'help',
    'support',
    'about',
    'leafnode',
    'leaf-node',
    'admin',
    'administrator',
    'moderator',
    'staff',
    'root',
    'system',
    'deleted',
    'anonymous',
    'null',
    'undefined',
  ])('reserves %s, in any letter case', (username) => {
    expect(isReservedUsername(username)).toBe(true)
    expect(isReservedUsername(username.toUpperCase())).toBe(true)
  })

  it.each(['FernQueen', 'administrator2', 'discover', 'greenhouse', 'sign-in'])(
    "doesn't reserve %s",
    (username) => {
      expect(isReservedUsername(username)).toBe(false)
    },
  )

  it('stores every reserved name in lowercase', () => {
    for (const name of RESERVED_USERNAMES) expect(name).toBe(name.toLowerCase())
  })
})
