import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import type { Cultivar } from '@leaf-node/shared'
import CultivarPicker from '../CultivarPicker.vue'

const { fetchCultivars } = vi.hoisted(() => ({
  fetchCultivars: vi.fn<(speciesId: string, signal?: AbortSignal) => Promise<Cultivar[]>>(),
}))
vi.mock('@/api/species', () => ({ fetchCultivars }))

const MONSTERA = 'species-monstera'
const PHILODENDRON = 'species-philodendron'
const CULTIVARS: Record<string, Cultivar[]> = {
  [MONSTERA]: [
    { id: 'cultivar-albo', name: 'Albo Variegata' },
    { id: 'cultivar-thai', name: 'Thai Constellation' },
  ],
  [PHILODENDRON]: [{ id: 'cultivar-pink', name: 'Pink Princess' }],
}

function mountPicker(speciesId: string | null, modelValue: string | null = null) {
  // Plays the parent's part in v-model: each choice becomes the new value.
  const wrapper = mount(CultivarPicker, {
    props: {
      id: 'plant-cultivar',
      speciesId,
      modelValue,
      'onUpdate:modelValue': (value: string | null) => wrapper.setProps({ modelValue: value }),
    },
  })
  return wrapper
}

const optionNames = (wrapper: ReturnType<typeof mountPicker>) =>
  wrapper.findAll('option').map((option) => option.text())
const status = (wrapper: ReturnType<typeof mountPicker>) =>
  wrapper.get('#plant-cultivar-status').text()

beforeEach(() => {
  fetchCultivars.mockReset()
  fetchCultivars.mockImplementation(async (speciesId) => CULTIVARS[speciesId] ?? [])
})
enableAutoUnmount(afterEach)

describe('CultivarPicker', () => {
  it('waits for a species before listing anything', () => {
    const wrapper = mountPicker(null)

    expect(fetchCultivars).not.toHaveBeenCalled()
    expect(wrapper.get('select').attributes()).toHaveProperty('disabled')
    expect(optionNames(wrapper)).toEqual(['No cultivar'])
    expect(status(wrapper)).toBe('Choose a species first.')
  })

  it('lists the chosen species’ cultivars', async () => {
    const wrapper = mountPicker(MONSTERA)
    expect(status(wrapper)).toBe('Loading cultivars…')

    await flushPromises()

    expect(fetchCultivars).toHaveBeenCalledWith(MONSTERA, expect.any(AbortSignal))
    expect(wrapper.get('select').attributes()).not.toHaveProperty('disabled')
    expect(optionNames(wrapper)).toEqual(['No cultivar', 'Albo Variegata', 'Thai Constellation'])
    expect(status(wrapper)).toBe('')
  })

  it('follows the species when it changes', async () => {
    const wrapper = mountPicker(MONSTERA)
    await flushPromises()

    await wrapper.setProps({ speciesId: PHILODENDRON })
    expect(optionNames(wrapper)).toEqual(['No cultivar'])
    await flushPromises()

    expect(optionNames(wrapper)).toEqual(['No cultivar', 'Pink Princess'])

    await wrapper.setProps({ speciesId: null })
    expect(optionNames(wrapper)).toEqual(['No cultivar'])
    expect(status(wrapper)).toBe('Choose a species first.')
  })

  it('keeps only the answer for the species chosen now', async () => {
    let answerMonstera: (cultivars: Cultivar[]) => void = () => {}
    fetchCultivars.mockImplementationOnce(
      () => new Promise((resolve) => (answerMonstera = resolve)),
    )
    const wrapper = mountPicker(MONSTERA)

    await wrapper.setProps({ speciesId: PHILODENDRON })
    await flushPromises()
    answerMonstera(CULTIVARS[MONSTERA] ?? [])
    await flushPromises()

    expect(optionNames(wrapper)).toEqual(['No cultivar', 'Pink Princess'])
  })

  it('says when a species has no cultivars', async () => {
    const wrapper = mountPicker('species-without-cultivars')
    await flushPromises()

    expect(wrapper.get('select').attributes()).toHaveProperty('disabled')
    expect(status(wrapper)).toBe('No cultivars are listed for this species.')
  })

  it('chooses a cultivar, or none', async () => {
    const wrapper = mountPicker(MONSTERA)
    await flushPromises()

    await wrapper.get('select').setValue('cultivar-thai')
    await wrapper.get('select').setValue('')

    expect(wrapper.emitted('update:modelValue')).toEqual([['cultivar-thai'], [null]])
  })

  it('shows the cultivar already chosen', async () => {
    const wrapper = mountPicker(MONSTERA, 'cultivar-albo')
    await flushPromises()

    expect((wrapper.get('select').element as HTMLSelectElement).value).toBe('cultivar-albo')
  })

  it('says when the cultivars can’t be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchCultivars.mockRejectedValue(new Error('offline'))
    const wrapper = mountPicker(MONSTERA)
    await flushPromises()

    expect(status(wrapper)).toBe(
      'We couldn’t load the cultivars. Choose the species again to retry.',
    )
    vi.restoreAllMocks()
  })
})
