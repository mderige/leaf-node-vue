import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import type { Profile, ProfileUpdate, ProfileUpdateResponse } from '@leaf-node/shared'
import SettingsView from '../SettingsView.vue'

const savedProfile: Profile = {
  id: '7d0c3f5e-2b1a-4c8e-9f6d-3a2b1c0d9e8f',
  username: 'FernQueen',
  temperatureUnit: 'celsius',
  name: 'Mara Lindqvist',
  bio: 'Aroids, mostly.',
  avatarId: 'fern-frond',
  createdAt: '2026-12-06T12:00:00.000Z',
  updatedAt: '2026-12-06T12:00:00.000Z',
}

// The profile store as the page uses it: the saved profile's fields, and saving changes.
const store = await vi.hoisted(async () => {
  const { reactive } = await import('vue')
  return reactive({
    username: '' as string | null,
    name: null as string | null,
    bio: null as string | null,
    avatarId: null as Profile['avatarId'],
    temperatureUnit: null as Profile['temperatureUnit'],
    updateProfile: (() => {}) as unknown as (
      update: ProfileUpdate,
    ) => Promise<ProfileUpdateResponse>,
  })
})
vi.mock('@/stores/profile', () => ({ useProfileStore: () => store }))

const updateProfile = vi.fn<(update: ProfileUpdate) => Promise<ProfileUpdateResponse>>()

function showSaved(profile: Profile) {
  Object.assign(store, {
    username: profile.username,
    name: profile.name,
    bio: profile.bio,
    avatarId: profile.avatarId,
    temperatureUnit: profile.temperatureUnit,
  })
}

function openSettings() {
  return mount(SettingsView, { attachTo: document.body })
}

beforeEach(() => {
  showSaved(savedProfile)
  updateProfile.mockReset()
  store.updateProfile = updateProfile
})
afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('SettingsView', () => {
  it('fills the form from the saved profile', () => {
    const wrapper = openSettings()

    expect((wrapper.get('#name').element as HTMLInputElement).value).toBe('Mara Lindqvist')
    expect((wrapper.get('#bio').element as HTMLTextAreaElement).value).toBe('Aroids, mostly.')
    expect(wrapper.get('[aria-label="Fern frond"]').attributes('aria-checked')).toBe('true')
    expect(wrapper.get('#unit-celsius').attributes('aria-checked')).toBe('true')
  })

  it('shows the username as read-only text that says it can’t be changed', () => {
    const wrapper = openSettings()

    expect(wrapper.get('#username').text()).toBe('@FernQueen')
    expect(wrapper.get('#username').element.tagName).toBe('DD')
    expect(wrapper.text()).toContain('Usernames can’t be changed.')
    // No field anywhere holds the username.
    const fields = wrapper.findAll('input, textarea')
    expect(fields.some((field) => (field.element as HTMLInputElement).value === 'FernQueen')).toBe(
      false,
    )
  })

  it('counts the characters that will be saved', async () => {
    const wrapper = openSettings()

    expect(wrapper.get('#name-count').text()).toBe('14/50')
    await wrapper.get('#name').setValue('  Mara  ')
    expect(wrapper.get('#name-count').text()).toBe('4/50')
    await wrapper.get('#bio').setValue('Hoyas')
    expect(wrapper.get('#bio-count').text()).toBe('5/160')
  })

  it('says when the name is too long, and doesn’t save it', async () => {
    const wrapper = openSettings()

    await wrapper.get('#name').setValue('n'.repeat(51))
    expect(wrapper.get('#name-error').text()).toBe('Names can have at most 50 characters.')
    expect(wrapper.get('#name').attributes('aria-invalid')).toBe('true')
    expect(wrapper.get('#name').attributes('aria-describedby')).toContain('name-error')

    await wrapper.get('form').trigger('submit')

    expect(updateProfile).not.toHaveBeenCalled()
    expect(wrapper.get('[role="alert"]').text()).toContain('Please fix the highlighted fields')
    expect(document.activeElement).toBe(wrapper.get('#name').element)
  })

  it('says when the bio is too long', async () => {
    const wrapper = openSettings()

    await wrapper.get('#bio').setValue('b'.repeat(161))

    expect(wrapper.get('#bio-error').text()).toBe('Bios can have at most 160 characters.')
    expect(wrapper.get('#bio').attributes('aria-invalid')).toBe('true')
  })

  it('picks an avatar from the grid', async () => {
    const wrapper = openSettings()

    await wrapper.get('[aria-label="Orchid flower"]').trigger('click')

    expect(wrapper.get('[aria-label="Orchid flower"]').attributes('aria-checked')).toBe('true')
    expect(wrapper.text()).toContain('Orchid flower')
  })

  it('saves only what changed, then says so', async () => {
    updateProfile.mockImplementation(async (update) => {
      const profile = { ...savedProfile, ...update } as Profile
      showSaved(profile)
      return { status: 'saved', profile }
    })
    const wrapper = openSettings()

    await wrapper.get('#name').setValue('  Mara  ')
    await wrapper.get('[aria-label="Orchid flower"]').trigger('click')
    await wrapper.get('#unit-fahrenheit').trigger('click')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(updateProfile).toHaveBeenCalledWith({
      name: 'Mara',
      avatarId: 'orchid-bloom',
      temperatureUnit: 'fahrenheit',
    })
    expect(wrapper.get('[role="status"]').text()).toBe('Your profile is saved.')
    expect((wrapper.get('#name').element as HTMLInputElement).value).toBe('Mara')
  })

  it('clears the name and bio when they are emptied', async () => {
    updateProfile.mockResolvedValue({
      status: 'saved',
      profile: { ...savedProfile, name: null, bio: null },
    })
    const wrapper = openSettings()

    await wrapper.get('#name').setValue('   ')
    await wrapper.get('#bio').setValue('')
    await wrapper.get('form').trigger('submit')

    expect(updateProfile).toHaveBeenCalledWith({ name: null, bio: null })
  })

  it('keeps the changes and says so when saving fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    updateProfile.mockRejectedValue(new Error('offline'))
    const wrapper = openSettings()

    await wrapper.get('#bio').setValue('Ferns now')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('We couldn’t save your changes')
    expect((wrapper.get('#bio').element as HTMLTextAreaElement).value).toBe('Ferns now')
  })

  it('shows the server’s reason next to the field', async () => {
    updateProfile.mockResolvedValue({
      status: 'invalid',
      errors: { formErrors: [], fieldErrors: { bio: ['Bios must be plain text.'] } },
    })
    const wrapper = openSettings()

    await wrapper.get('#bio').setValue('Ferns')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('#bio-error').text()).toBe('Bios must be plain text.')
    expect((wrapper.get('#bio').element as HTMLTextAreaElement).value).toBe('Ferns')
  })

  it('says there is nothing to save when nothing changed', async () => {
    const wrapper = openSettings()

    await wrapper.get('form').trigger('submit')

    expect(updateProfile).not.toHaveBeenCalled()
    expect(wrapper.get('[role="status"]').text()).toBe('There are no changes to save.')
  })

  it('shows the default avatar until one is chosen', () => {
    showSaved({ ...savedProfile, avatarId: null, name: null })
    const wrapper = openSettings()

    expect(wrapper.findAll('[aria-labelledby="avatar-label"] [aria-checked="true"]')).toHaveLength(
      0,
    )
    expect(wrapper.text()).toContain('Default sprout')
  })

  it('leaves the privacy and danger zone sections in place', () => {
    const wrapper = openSettings()

    expect(wrapper.find('#privacy').text()).toContain('Public profile')
    expect(wrapper.find('#danger').text()).toContain('Delete account')
  })
})
