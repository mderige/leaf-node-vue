import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import type { MeResponse, Profile } from '@leaf-node/shared'

// The profile store as the router sees it: what's already known, and loading it.
const store = vi.hoisted(() => ({
  me: null as MeResponse | null,
  load: vi.fn<() => Promise<MeResponse>>(),
}))
vi.mock('@/stores/profile', () => ({ useProfileStore: () => store }))

const { default: router } = await import('@/router')

const profile: Profile = {
  id: '7d0c3f5e-2b1a-4c8e-9f6d-3a2b1c0d9e8f',
  username: null,
  temperatureUnit: null,
  name: null,
  bio: null,
  avatarId: null,
  createdAt: '2026-12-06T12:00:00.000Z',
  updatedAt: '2026-12-06T12:00:00.000Z',
}
const withoutUsername: MeResponse = { status: 'ready', profile }

beforeEach(async () => {
  store.me = null
  store.load.mockReset()
  store.load.mockResolvedValue({ status: 'signed-out' })
  await router.replace('/terms')
  await flushPromises()
})

describe('the route guard on public pages', () => {
  it('sends a collector without a username to choose one when they land on Discover after signing in', async () => {
    // Nothing is known yet when the page opens; the profile arrives afterwards.
    store.load.mockResolvedValue(withoutUsername)

    await router.push('/discover')

    // The choose-username page is loaded lazily, so the redirect takes a moment to finish.
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('choose-username'))
    expect(router.currentRoute.value.query.redirect_url).toBe('/discover')
  })

  it('redirects straight away when the profile is already known', async () => {
    store.me = withoutUsername
    store.load.mockResolvedValue(withoutUsername)

    await router.push('/discover')

    expect(router.currentRoute.value.name).toBe('choose-username')
  })

  it('leaves visitors who are not signed in on the public page', async () => {
    await router.push('/discover')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('discover')
  })

  it('leaves a collector with a username on the public page', async () => {
    store.load.mockResolvedValue({
      status: 'ready',
      profile: { ...profile, username: 'FernQueen' },
    })

    await router.push('/discover')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('discover')
  })
})
