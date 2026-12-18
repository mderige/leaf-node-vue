import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import type { AvatarId } from '@leaf-node/shared'
import { AVATAR_PRESETS } from '@/lib/avatars'
import AvatarPicker from '../AvatarPicker.vue'

function mountPicker(modelValue: AvatarId | null) {
  // Plays the parent's part in v-model: each choice becomes the new value.
  const wrapper = mount(AvatarPicker, {
    props: {
      modelValue,
      labelledby: 'avatar-label',
      'onUpdate:modelValue': (value: AvatarId | null) => wrapper.setProps({ modelValue: value }),
    },
    attachTo: document.body,
  })
  return wrapper
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('AvatarPicker', () => {
  it('shows the 12 presets as a labelled radio group', () => {
    const wrapper = mountPicker(null)

    expect(wrapper.get('[role="radiogroup"]').attributes('aria-labelledby')).toBe('avatar-label')
    const options = wrapper.findAll('[role="radio"]')
    expect(options.map((option) => option.attributes('aria-label'))).toEqual(
      AVATAR_PRESETS.map((preset) => preset.label),
    )
  })

  it('marks the current preset, and none when there is none', () => {
    expect(mountPicker(null).findAll('[aria-checked="true"]')).toHaveLength(0)

    const checked = mountPicker('fern-frond').findAll('[aria-checked="true"]')
    expect(checked).toHaveLength(1)
    expect(checked[0]?.attributes('aria-label')).toBe('Fern frond')
  })

  it('selects the preset that is clicked', async () => {
    const wrapper = mountPicker('fern-frond')

    await wrapper.get('[aria-label="Orchid flower"]').trigger('click')

    expect(wrapper.emitted('update:modelValue')).toEqual([['orchid-bloom']])
    expect(wrapper.get('[aria-label="Orchid flower"]').attributes('aria-checked')).toBe('true')
    expect(wrapper.get('[aria-label="Fern frond"]').attributes('aria-checked')).toBe('false')
  })

  it('selects the next preset with the arrow keys', async () => {
    const wrapper = mountPicker('fern-frond')
    // The group listens for arrow keys once it has mounted.
    await flushPromises()
    const fern = wrapper.get('[aria-label="Fern frond"]')
    ;(fern.element as HTMLElement).focus()

    await fern.trigger('keydown', { key: 'ArrowRight' })

    // The group moves focus a moment later.
    await vi.waitFor(() =>
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Seedling with two leaves'),
    )
    await vi.waitFor(() => expect(wrapper.emitted('update:modelValue')).toEqual([['seedling']]))
  })

  it('lets Tab reach only the selected preset, so the grid is one stop', () => {
    const tabbable = mountPicker('seedling')
      .findAll('[role="radio"]')
      .filter((option) => option.attributes('tabindex') === '0')

    expect(tabbable.map((option) => option.attributes('aria-label'))).toEqual([
      'Seedling with two leaves',
    ])
  })
})
