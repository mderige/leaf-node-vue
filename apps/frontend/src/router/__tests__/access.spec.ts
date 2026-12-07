import { describe, expect, it } from 'vitest'
import { RESERVED_USERNAMES, type MeResponse, type Profile } from '@leaf-node/shared'
import router from '@/router'
import { continueTo, decideAccess } from '../access'

const signedOut: MeResponse = { status: 'signed-out' }
const withoutProfile: MeResponse = { status: 'profile-pending' }
const profile: Profile = {
  id: '7d0c3f5e-2b1a-4c8e-9f6d-3a2b1c0d9e8f',
  username: 'FernQueen',
  temperatureUnit: 'celsius',
  name: null,
  bio: null,
  avatarId: null,
  createdAt: '2026-12-06T12:00:00.000Z',
  updatedAt: '2026-12-06T12:00:00.000Z',
}
const withProfile: MeResponse = { status: 'ready', profile }
const withoutUsername: MeResponse = {
  status: 'ready',
  profile: { ...profile, username: null, temperatureUnit: null },
}

const publicPaths = [
  '/discover',
  '/listings/l-101',
  '/collectors/fernwood',
  '/collectors/fernwood/greenhouse',
  '/terms',
  '/privacy',
  '/sign-in',
  '/sign-up',
]
const privatePaths = [
  '/collection',
  '/collection/p-1',
  '/greenhouse',
  '/inbox',
  '/wishlist',
  '/following',
  '/settings',
  '/admin/reports',
]

// Real routes from the app's router, so the tests also check which routes are public.
const route = (path: string) => router.resolve(path)

describe('decideAccess', () => {
  it.each(publicPaths)('lets a signed-out visitor open the public route %s', (path) => {
    expect(decideAccess(route(path), signedOut)).toBe(true)
  })

  it.each(privatePaths)(
    'sends a signed-out visitor from %s to sign-in, to return afterwards',
    (path) => {
      expect(decideAccess(route(path), signedOut)).toEqual({
        name: 'sign-in',
        query: { redirect_url: path },
      })
    },
  )

  it.each(privatePaths)(
    'sends a collector without a profile from %s to the setting-up screen',
    (path) => {
      expect(decideAccess(route(path), withoutProfile)).toEqual({
        name: 'setting-up',
        query: { redirect_url: path },
      })
    },
  )

  it('lets a collector without a profile wait on the setting-up screen', () => {
    expect(decideAccess(route('/setting-up'), withoutProfile)).toBe(true)
  })

  it('keeps signed-out visitors off the setting-up screen', () => {
    expect(decideAccess(route('/setting-up'), signedOut)).toEqual({
      name: 'sign-in',
      query: { redirect_url: '/setting-up' },
    })
  })

  it.each(privatePaths)('lets a collector with a profile open %s', (path) => {
    expect(decideAccess(route(path), withProfile)).toBe(true)
  })

  it.each(privatePaths)('sends a collector without a username from %s to choose one', (path) => {
    expect(decideAccess(route(path), withoutUsername)).toEqual({
      name: 'choose-username',
      query: { redirect_url: path },
    })
  })

  it('lets a collector without a username choose one', () => {
    expect(decideAccess(route('/choose-username'), withoutUsername)).toBe(true)
  })

  it('lets the setting-up screen move on by itself once the profile exists', () => {
    expect(decideAccess(route('/setting-up?redirect_url=/inbox'), withoutUsername)).toBe(true)
  })

  it.each([
    '/discover',
    '/listings/l-101',
    '/collectors/fernwood',
    '/collectors/fernwood/greenhouse',
  ])('sends a collector without a username from the public page %s to choose one', (path) => {
    expect(decideAccess(route(path), withoutUsername)).toEqual({
      name: 'choose-username',
      query: { redirect_url: path },
    })
  })

  it.each(['/terms', '/privacy', '/sign-in', '/sign-up'])(
    'lets a collector without a username open %s',
    (path) => {
      expect(decideAccess(route(path), withoutUsername)).toBe(true)
    },
  )

  it.each(publicPaths)('lets a collector with a username open the public page %s', (path) => {
    expect(decideAccess(route(path), withProfile)).toBe(true)
  })

  it('sends a collector who has a username away from the choose-username screen', () => {
    expect(decideAccess(route('/choose-username'), withProfile)).toEqual({ name: 'discover' })
    expect(decideAccess(route('/choose-username?redirect_url=/inbox'), withProfile)).toBe('/inbox')
  })

  it.each([
    [signedOut, { name: 'sign-in', query: { redirect_url: '/choose-username' } }],
    [withoutProfile, { name: 'setting-up', query: { redirect_url: '/choose-username' } }],
  ])('keeps visitors without a profile off the choose-username screen', (me, to) => {
    expect(decideAccess(route('/choose-username'), me)).toEqual(to)
  })

  it('keeps the query string of the requested page', () => {
    expect(decideAccess(route('/collection?sort=newest'), signedOut)).toEqual({
      name: 'sign-in',
      query: { redirect_url: '/collection?sort=newest' },
    })
  })
})

describe('reserved usernames', () => {
  // The first segment of every path in the router, such as "collectors" in
  // /collectors/:username/greenhouse. Parameters and the catch-all aren't names.
  const topLevelNames = new Set(
    router
      .getRoutes()
      .map((record) => record.path.split('/')[1] ?? '')
      .filter((segment) => segment !== '' && !segment.startsWith(':')),
  )

  it('finds the router’s top-level paths', () => {
    expect(topLevelNames).toContain('discover')
    expect(topLevelNames).toContain('choose-username')
  })

  it.each([...topLevelNames])('reserves the top-level path /%s', (name) => {
    expect(RESERVED_USERNAMES).toContain(name)
  })

  it('reserves admin', () => {
    expect(RESERVED_USERNAMES).toContain('admin')
  })
})

describe('continueTo', () => {
  it('continues to a path on this site', () => {
    expect(continueTo('/collection?sort=newest')).toBe('/collection?sort=newest')
  })

  it('accepts a full URL on this site, as Clerk sends it', () => {
    expect(continueTo(`${window.location.origin}/wishlist`)).toBe('/wishlist')
  })

  it.each(['https://evil.example/collection', '//evil.example/collection', 'javascript:alert(1)'])(
    'goes to Discover instead of leaving the site for %s',
    (redirectUrl) => {
      expect(continueTo(redirectUrl)).toEqual({ name: 'discover' })
    },
  )

  it('goes to Discover when there is nowhere to return to', () => {
    expect(continueTo(undefined)).toEqual({ name: 'discover' })
  })
})
