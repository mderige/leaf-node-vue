import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { MeResponse } from '@leaf-node/shared'
import SettingUpView from '../SettingUpView.vue'

const { refresh, signOut } = vi.hoisted(() => ({
  refresh: vi.fn<() => Promise<MeResponse>>(),
  signOut: vi.fn<() => void>(),
}))
vi.mock('@/stores/profile', () => ({ useProfileStore: () => ({ refresh }) }))
vi.mock('@/composables/useSignOut', () => ({ useSignOut: () => signOut }))

const pending: MeResponse = { status: 'profile-pending' }
const ready: MeResponse = {
  status: 'ready',
  profile: {
    id: '7d0c3f5e-2b1a-4c8e-9f6d-3a2b1c0d9e8f',
    username: 'FernQueen',
    temperatureUnit: 'celsius',
    name: null,
    bio: null,
    avatarId: null,
    createdAt: '2026-12-06T12:00:00.000Z',
    updatedAt: '2026-12-06T12:00:00.000Z',
  },
}

const Blank = { render: () => null }

async function openSettingUp(redirectUrl = '/collection') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/setting-up', name: 'setting-up', component: SettingUpView },
      { path: '/sign-in', name: 'sign-in', component: Blank },
      { path: '/discover', name: 'discover', component: Blank },
      { path: '/collection', name: 'collection', component: Blank },
    ],
  })
  await router.push({ name: 'setting-up', query: { redirect_url: redirectUrl } })
  const wrapper = mount(SettingUpView, { global: { plugins: [router] } })
  await flushPromises()
  return { router, wrapper }
}

beforeEach(() => {
  vi.useFakeTimers()
  refresh.mockReset()
  signOut.mockReset()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('SettingUpView', () => {
  it('waits while the profile is pending, then continues to the requested page', async () => {
    refresh.mockResolvedValueOnce(pending).mockResolvedValueOnce(pending).mockResolvedValue(ready)
    const { router, wrapper } = await openSettingUp('/collection')

    expect(wrapper.text()).toContain('Setting up your account')
    expect(router.currentRoute.value.name).toBe('setting-up')

    await vi.advanceTimersByTimeAsync(3000)
    expect(router.currentRoute.value.name).toBe('setting-up')

    await vi.advanceTimersByTimeAsync(3000)
    expect(router.currentRoute.value.fullPath).toBe('/collection')
    expect(refresh).toHaveBeenCalledTimes(3)
  })

  it('stops checking once it has moved on', async () => {
    refresh.mockResolvedValue(ready)
    await openSettingUp()

    await vi.advanceTimersByTimeAsync(30_000)

    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('sends a visitor who is no longer signed in to sign-in', async () => {
    refresh.mockResolvedValue({ status: 'signed-out' })
    const { router } = await openSettingUp()

    expect(router.currentRoute.value.name).toBe('sign-in')
  })

  it('says when the API is unreachable and keeps trying', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const offline = new Error('offline')
    refresh.mockRejectedValueOnce(offline).mockResolvedValue(ready)
    const { router, wrapper } = await openSettingUp()

    expect(wrapper.text()).toContain('We can’t reach Leaf Node right now')
    expect(consoleError).toHaveBeenCalledWith(offline)

    await vi.advanceTimersByTimeAsync(3000)
    expect(router.currentRoute.value.fullPath).toBe('/collection')
  })

  it('offers a way to sign out when it takes longer than usual', async () => {
    refresh.mockResolvedValue(pending)
    const { wrapper } = await openSettingUp()
    expect(wrapper.find('button').exists()).toBe(false)

    await vi.advanceTimersByTimeAsync(30_000)
    expect(wrapper.text()).toContain('This is taking longer than usual')

    await wrapper.get('button').trigger('click')
    expect(signOut).toHaveBeenCalled()
  })
})
