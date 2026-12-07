import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import type { SpeciesSummary } from '@leaf-node/shared'
import { monstera, pinkPrincessSpecies } from '@/__tests__/plantFixtures'
import SpeciesPicker from '../SpeciesPicker.vue'

const { searchSpecies } = vi.hoisted(() => ({
  searchSpecies: vi.fn<(query: string, signal?: AbortSignal) => Promise<SpeciesSummary[]>>(),
}))
vi.mock('@/api/species', () => ({ searchSpecies }))

function mountPicker(modelValue: SpeciesSummary | null = null) {
  // Plays the parent's part in v-model: each choice becomes the new value.
  const wrapper = mount(SpeciesPicker, {
    props: {
      id: 'plant-species',
      modelValue,
      'onUpdate:modelValue': (value: SpeciesSummary | null) =>
        wrapper.setProps({ modelValue: value }),
    },
    attachTo: document.body,
  })
  return wrapper
}

/** The status announced to screen readers. */
const announced = (wrapper: ReturnType<typeof mountPicker>) => wrapper.get('[aria-live]').text()
const options = () => [...document.querySelectorAll('[data-slot="combobox-item"]')]

beforeEach(() => {
  vi.useFakeTimers()
  searchSpecies.mockReset()
  // jsdom doesn't lay anything out; the popup's positioning and scrolling need these.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  Element.prototype.scrollIntoView = vi.fn<() => void>()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})
// Registered last so it runs first: unmount, then clear the page.
enableAutoUnmount(afterEach)

describe('SpeciesPicker', () => {
  it('searches once typing pauses and lists the matches', async () => {
    searchSpecies.mockResolvedValue([monstera, pinkPrincessSpecies])
    const wrapper = mountPicker()

    await wrapper.get('input').setValue('monstra')
    expect(searchSpecies).not.toHaveBeenCalled()
    expect(announced(wrapper)).toBe('Searching…')

    await vi.advanceTimersByTimeAsync(250)
    await flushPromises()

    expect(searchSpecies).toHaveBeenCalledTimes(1)
    expect(searchSpecies).toHaveBeenCalledWith('monstra', expect.any(AbortSignal))
    expect(announced(wrapper)).toBe('2 species match. Use the arrow keys to choose.')
    expect(options().map((option) => option.textContent)).toEqual([
      expect.stringContaining('Swiss cheese plant'),
      expect.stringContaining('Blushing philodendron'),
    ])
    expect(options()[0]?.textContent).toContain('Monstera deliciosa')
  })

  it('chooses a species with the keyboard', async () => {
    searchSpecies.mockResolvedValue([monstera, pinkPrincessSpecies])
    const wrapper = mountPicker()
    const input = wrapper.get('input')

    await input.setValue('monstera')
    await vi.advanceTimersByTimeAsync(250)
    await flushPromises()

    await input.trigger('keydown', { key: 'ArrowDown' })
    await input.trigger('keydown', { key: 'ArrowDown' })
    await input.trigger('keydown', { key: 'Enter' })
    await flushPromises()

    expect(wrapper.emitted('update:modelValue')).toEqual([[pinkPrincessSpecies]])
    expect((input.element as HTMLInputElement).value).toBe(
      'Blushing philodendron (Philodendron erubescens)',
    )
  })

  it('chooses a species with a click', async () => {
    searchSpecies.mockResolvedValue([monstera, pinkPrincessSpecies])
    const wrapper = mountPicker()

    await wrapper.get('input').setValue('monstera')
    await vi.advanceTimersByTimeAsync(250)
    await flushPromises()
    ;(options()[0] as HTMLElement).click()
    await flushPromises()

    expect(wrapper.emitted('update:modelValue')).toEqual([[monstera]])
  })

  it('shows the chosen species without searching for it', async () => {
    const wrapper = mountPicker(monstera)
    await vi.advanceTimersByTimeAsync(250)

    expect((wrapper.get('input').element as HTMLInputElement).value).toBe(
      'Swiss cheese plant (Monstera deliciosa)',
    )
    expect(searchSpecies).not.toHaveBeenCalled()
    expect(announced(wrapper)).toBe('')
  })

  it('says when nothing matches', async () => {
    searchSpecies.mockResolvedValue([])
    const wrapper = mountPicker()

    await wrapper.get('input').setValue('zzzz')
    await vi.advanceTimersByTimeAsync(250)
    await flushPromises()

    expect(announced(wrapper)).toBe(
      'No species match. Check the spelling, or try the botanical name.',
    )
    expect(options()).toEqual([])
  })

  it('says when the search fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    searchSpecies.mockRejectedValue(new Error('offline'))
    const wrapper = mountPicker()

    await wrapper.get('input').setValue('monstera')
    await vi.advanceTimersByTimeAsync(250)
    await flushPromises()

    expect(announced(wrapper)).toBe('We couldn’t search the species list. Please try again.')
  })

  it('passes its label, error and hint links to the input', () => {
    const wrapper = mount(SpeciesPicker, {
      props: {
        id: 'plant-species',
        modelValue: null,
        invalid: true,
        describedby: 'plant-species-hint plant-species-error',
      },
    })
    const input = wrapper.get('input')

    expect(input.attributes('id')).toBe('plant-species')
    expect(input.attributes('role')).toBe('combobox')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(input.attributes('aria-describedby')).toBe('plant-species-hint plant-species-error')
  })
})
