import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import type {
  ChooseUsernameResponse,
  MeResponse,
  Profile,
  ProfileUpdateResponse,
} from '@leaf-node/shared'
import { useProfileStore } from '../profile'

const { fetchMe, postUsername, patchProfile } = vi.hoisted(() => ({
  fetchMe: vi.fn<() => Promise<MeResponse>>(),
  postUsername: vi.fn<() => Promise<ChooseUsernameResponse>>(),
  patchProfile: vi.fn<() => Promise<ProfileUpdateResponse>>(),
}))
vi.mock('@/api/me', () => ({ fetchMe }))
vi.mock('@/api/username', () => ({ postUsername }))
vi.mock('@/api/profile', () => ({ patchProfile }))

// Clerk's auth state, as useAuth() exposes it.
const isLoaded = ref(true)
const userId = ref<string | null | undefined>('user_1')
vi.mock('@clerk/vue', () => ({ useAuth: () => ({ isLoaded, userId }) }))

const pending: MeResponse = { status: 'profile-pending' }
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
const ready: MeResponse = { status: 'ready', profile }

const withoutUsername: MeResponse = {
  status: 'ready',
  profile: { ...profile, username: null, temperatureUnit: null },
}

beforeEach(() => {
  setActivePinia(createPinia())
  fetchMe.mockReset()
  postUsername.mockReset()
  patchProfile.mockReset()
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
    expect(store.profile).toEqual(profile)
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

  it('holds the username and temperature unit', async () => {
    fetchMe.mockResolvedValue(ready)
    const store = useProfileStore()
    await store.load()

    expect(store.username).toBe('FernQueen')
    expect(store.temperatureUnit).toBe('celsius')
  })

  it('keeps the saved profile after choosing a username, without asking again', async () => {
    fetchMe.mockResolvedValue(withoutUsername)
    postUsername.mockResolvedValue({ status: 'saved', profile })
    const store = useProfileStore()
    await store.load()
    expect(store.username).toBeNull()

    await store.chooseUsername({ username: 'FernQueen', temperatureUnit: 'celsius' })

    expect(store.username).toBe('FernQueen')
    await expect(store.load()).resolves.toEqual(ready)
    expect(fetchMe).toHaveBeenCalledTimes(1)
  })

  it('fetches the profile again when the username was already set elsewhere', async () => {
    fetchMe.mockResolvedValueOnce(withoutUsername).mockResolvedValue(ready)
    postUsername.mockResolvedValue({ status: 'already-set' })
    const store = useProfileStore()
    await store.load()

    await store.chooseUsername({ username: 'MossKing', temperatureUnit: 'celsius' })

    expect(store.username).toBe('FernQueen')
  })

  it('keeps the profile unchanged when the username is unavailable', async () => {
    fetchMe.mockResolvedValue(withoutUsername)
    postUsername.mockResolvedValue({ status: 'unavailable' })
    const store = useProfileStore()
    await store.load()

    await expect(
      store.chooseUsername({ username: 'FernQueen', temperatureUnit: 'celsius' }),
    ).resolves.toEqual({ status: 'unavailable' })
    expect(store.username).toBeNull()
  })

  it('shows the name, or the username until there is one', async () => {
    fetchMe.mockResolvedValue(ready)
    const store = useProfileStore()
    await store.load()
    expect(store.displayName).toBe('FernQueen')

    patchProfile.mockResolvedValue({ status: 'saved', profile: { ...profile, name: 'Mara' } })
    await store.updateProfile({ name: 'Mara' })
    expect(store.displayName).toBe('Mara')
  })

  it('keeps the saved profile after an update, so the account menu updates straight away', async () => {
    fetchMe.mockResolvedValue(ready)
    const updated: Profile = { ...profile, name: 'Mara', bio: 'Hoyas', avatarId: 'orchid-bloom' }
    patchProfile.mockResolvedValue({ status: 'saved', profile: updated })
    const store = useProfileStore()
    await store.load()

    await store.updateProfile({ name: 'Mara', bio: 'Hoyas', avatarId: 'orchid-bloom' })

    expect(store.profile).toEqual(updated)
    expect(store.avatarId).toBe('orchid-bloom')
    expect(store.bio).toBe('Hoyas')
    expect(fetchMe).toHaveBeenCalledTimes(1)
  })

  it('keeps the profile unchanged when an update is refused', async () => {
    fetchMe.mockResolvedValue(ready)
    patchProfile.mockResolvedValue({
      status: 'invalid',
      errors: { formErrors: [], fieldErrors: { name: ['Names can have at most 50 characters.'] } },
    })
    const store = useProfileStore()
    await store.load()

    await store.updateProfile({ name: 'n'.repeat(51) })

    expect(store.profile).toEqual(profile)
  })
})
