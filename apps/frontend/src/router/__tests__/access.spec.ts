import { describe, expect, it } from 'vitest'
import type { MeResponse } from '@leaf-node/shared'
import router from '@/router'
import { continueTo, decideAccess } from '../access'

const signedOut: MeResponse = { status: 'signed-out' }
const withoutProfile: MeResponse = { status: 'profile-pending' }
const withProfile: MeResponse = {
  status: 'ready',
  profile: {
    id: '7d0c3f5e-2b1a-4c8e-9f6d-3a2b1c0d9e8f',
    createdAt: '2026-12-06T12:00:00.000Z',
    updatedAt: '2026-12-06T12:00:00.000Z',
  },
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

  it('keeps the query string of the requested page', () => {
    expect(decideAccess(route('/collection?sort=newest'), signedOut)).toEqual({
      name: 'sign-in',
      query: { redirect_url: '/collection?sort=newest' },
    })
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
