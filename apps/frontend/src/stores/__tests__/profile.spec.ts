import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import type { MeResponse } from '@leaf-node/shared'
import { useProfileStore } from '../profile'

const { fetchMe } = vi.hoisted(() => ({ fetchMe: vi.fn<() => Promise<MeResponse>>() }))
vi.mock('@/api/me', () => ({ fetchMe }))

// Clerk's auth state, as useAuth() exposes it.
const isLoaded = ref(true)
const userId = ref<string | null | undefined>('user_1')
vi.mock('@clerk/vue', () => ({ useAuth: () => ({ isLoaded, userId }) }))

const pending: MeResponse = { status: 'profile-pending' }
const ready: MeResponse = {
  status: 'ready',
  profile: {
    id: '7d0c3f5e-2b1a-4c8e-9f6d-3a2b1c0d9e8f',
    createdAt: '2026-12-06T12:00:00.000Z',
    updatedAt: '2026-12-06T12:00:00.000Z',
  },
}

beforeEach(() => {
  setActivePinia(createPinia())
  fetchMe.mockReset()
  isLoaded.value = true
  userId.value = 'user_1'
})
afterEach(() => {
  vi.useRealTimers()
})

describe('useProfileStore', () => {
  it('answers signed-out without asking the backend when nobody is signed in', async () => {
    userId.value = null

    await expect(useProfileStore().refresh()).resolves.toEqual({ status: 'signed-out' })
    expect(fetchMe).not.toHaveBeenCalled()
  })

  it('asks again while the profile is pending, then reuses it once it exists', async () => {
    fetchMe.mockResolvedValueOnce(pending).mockResolvedValue(ready)
    const store = useProfileStore()

    await expect(store.load()).resolves.toEqual(pending)
    await expect(store.load()).resolves.toEqual(ready)
    await expect(store.load()).resolves.toEqual(ready)

    expect(fetchMe).toHaveBeenCalledTimes(2)
    expect(store.profile).toEqual(ready.profile)
  })

  it('forgets the profile when a different collector signs in', async () => {
    fetchMe.mockResolvedValue(ready)
    const store = useProfileStore()
    await store.load()

    userId.value = 'user_2'

    expect(store.me).toBeNull()
    expect(store.profile).toBeNull()
  })

  it('fails rather than answering signed-out when the backend rejects the Clerk session', async () => {
    fetchMe.mockResolvedValue({ status: 'signed-out' })

    await expect(useProfileStore().refresh()).rejects.toThrow('FRONTEND_ORIGIN')
  })

  it('waits for Clerk to load before deciding', async () => {
    isLoaded.value = false
    userId.value = undefined
    fetchMe.mockResolvedValue(ready)

    const answer = useProfileStore().refresh()
    userId.value = 'user_1'
    isLoaded.value = true

    await expect(answer).resolves.toEqual(ready)
  })

  it('treats the visitor as signed out if Clerk never loads', async () => {
    vi.useFakeTimers()
    isLoaded.value = false
    userId.value = undefined

    const answer = useProfileStore().refresh()
    await vi.advanceTimersByTimeAsync(10_000)

    await expect(answer).resolves.toEqual({ status: 'signed-out' })
    expect(fetchMe).not.toHaveBeenCalled()
  })
})
