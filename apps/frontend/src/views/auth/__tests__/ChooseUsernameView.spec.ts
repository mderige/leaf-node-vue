import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import type {
  ChooseUsernameRequest,
  ChooseUsernameResponse,
  UsernameAvailability,
} from '@leaf-node/shared'
import ChooseUsernameView from '../ChooseUsernameView.vue'

const { fetchUsernameAvailability, chooseUsername, signOut } = vi.hoisted(() => ({
  fetchUsernameAvailability: vi.fn<(username: string) => Promise<UsernameAvailability>>(),
  chooseUsername: vi.fn<(choice: ChooseUsernameRequest) => Promise<ChooseUsernameResponse>>(),
  signOut: vi.fn<() => void>(),
}))
vi.mock('@/api/username', () => ({ fetchUsernameAvailability }))
vi.mock('@/stores/profile', () => ({ useProfileStore: () => ({ chooseUsername }) }))
vi.mock('@/composables/useSignOut', () => ({ useSignOut: () => signOut }))

const Blank = { render: () => null }

async function openChooseUsername(languages = ['en-GB']) {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/choose-username', name: 'choose-username', component: ChooseUsernameView },
      { path: '/discover', name: 'discover', component: Blank },
      { path: '/collection', name: 'collection', component: Blank },
    ],
  })
  await router.push({ name: 'choose-username', query: { redirect_url: '/collection' } })
  const wrapper = mount(ChooseUsernameView, {
    global: { plugins: [router] },
    attachTo: document.body,
  })
  return { router, wrapper }
}

const statusText = (wrapper: ReturnType<typeof mount>) => wrapper.get('#username-status').text()

beforeEach(() => {
  vi.useFakeTimers()
  fetchUsernameAvailability.mockReset()
  chooseUsername.mockReset()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('ChooseUsernameView', () => {
  it('checks availability once typing pauses', async () => {
    fetchUsernameAvailability.mockResolvedValue({ status: 'available' })
    const { wrapper } = await openChooseUsername()

    await wrapper.get('#username').setValue('Fern')
    await wrapper.get('#username').setValue('FernQueen')
    expect(statusText(wrapper)).toBe('')

    await vi.advanceTimersByTimeAsync(400)

    expect(fetchUsernameAvailability).toHaveBeenCalledTimes(1)
    expect(fetchUsernameAvailability).toHaveBeenCalledWith('FernQueen', expect.any(AbortSignal))
    expect(statusText(wrapper)).toBe('FernQueen is available.')
    expect(wrapper.get('#username').attributes('aria-invalid')).toBe('false')
  })

  it.each([
    ['fq', 'Usernames need at least 3 characters.'],
    ['a'.repeat(31), 'Usernames can have at most 30 characters.'],
    ['fern queen', 'Use only letters, numbers, underscores (_) and hyphens (-).'],
  ])('explains what is wrong with %s without asking the server', async (username, message) => {
    const { wrapper } = await openChooseUsername()

    await wrapper.get('#username').setValue(username)
    await vi.advanceTimersByTimeAsync(400)

    expect(statusText(wrapper)).toBe(message)
    expect(wrapper.get('#username').attributes('aria-invalid')).toBe('true')
    expect(fetchUsernameAvailability).not.toHaveBeenCalled()
  })

  it('says when a name is not available', async () => {
    fetchUsernameAvailability.mockResolvedValue({ status: 'unavailable' })
    const { wrapper } = await openChooseUsername()

    await wrapper.get('#username').setValue('admin')
    await vi.advanceTimersByTimeAsync(400)

    expect(statusText(wrapper)).toBe('That username isn’t available. Please choose another.')
  })

  it.each([
    [['en-US'], 'fahrenheit'],
    [['en-GB'], 'celsius'],
  ])('preselects the temperature unit for %j', async (languages, unit) => {
    const { wrapper } = await openChooseUsername(languages)

    expect(wrapper.get(`#unit-${unit}`).attributes('aria-checked')).toBe('true')
  })

  it('saves the username and chosen unit, then continues to the requested page', async () => {
    fetchUsernameAvailability.mockResolvedValue({ status: 'available' })
    chooseUsername.mockResolvedValue({
      status: 'saved',
      profile: {
        id: '7d0c3f5e-2b1a-4c8e-9f6d-3a2b1c0d9e8f',
        username: 'FernQueen',
        temperatureUnit: 'fahrenheit',
        name: null,
        bio: null,
        avatarId: null,
        createdAt: '2026-12-06T12:00:00.000Z',
        updatedAt: '2026-12-06T12:00:00.000Z',
      },
    })
    const { router, wrapper } = await openChooseUsername(['en-GB'])

    await wrapper.get('#username').setValue('FernQueen')
    await wrapper.get('#unit-fahrenheit').trigger('click')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(chooseUsername).toHaveBeenCalledWith({
      username: 'FernQueen',
      temperatureUnit: 'fahrenheit',
    })
    expect(router.currentRoute.value.fullPath).toBe('/collection')
  })

  it('says the name is not available if it was taken before saving, and lets them pick another', async () => {
    fetchUsernameAvailability.mockResolvedValue({ status: 'available' })
    chooseUsername.mockResolvedValue({ status: 'unavailable' })
    const { router, wrapper } = await openChooseUsername()

    await wrapper.get('#username').setValue('FernQueen')
    await vi.advanceTimersByTimeAsync(400)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('choose-username')
    expect(statusText(wrapper)).toBe('That username isn’t available. Please choose another.')
    expect(document.activeElement).toBe(wrapper.get('#username').element)

    await wrapper.get('#username').setValue('FernQueen2')
    await vi.advanceTimersByTimeAsync(400)
    expect(statusText(wrapper)).toBe('FernQueen2 is available.')
  })

  it("doesn't send a name whose format is wrong", async () => {
    const { wrapper } = await openChooseUsername()

    await wrapper.get('#username').setValue('fq')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(chooseUsername).not.toHaveBeenCalled()
    expect(statusText(wrapper)).toBe('Usernames need at least 3 characters.')
  })

  it('says so when saving fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchUsernameAvailability.mockResolvedValue({ status: 'available' })
    chooseUsername.mockRejectedValue(new Error('offline'))
    const { wrapper } = await openChooseUsername()

    await wrapper.get('#username').setValue('FernQueen')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('Something went wrong while saving')
  })

  it('warns that the username is permanent', async () => {
    const { wrapper } = await openChooseUsername()

    expect(wrapper.get('#username-permanent').text()).toContain('can’t be changed later')
    expect(wrapper.get('button[type="submit"]').attributes('aria-describedby')).toBe(
      'username-permanent',
    )
  })
})
