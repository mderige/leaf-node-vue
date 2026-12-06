import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import HealthBadge from '../HealthBadge.vue'

describe('HealthBadge', () => {
  it.each([
    ['healthy', 'Healthy', 'bg-healthy'],
    ['at-risk', 'At risk', 'bg-at-risk'],
    ['attention', 'Needs attention', 'bg-attention'],
    ['offline', 'Offline', 'bg-offline'],
  ] as const)('renders %s with a label and dot', (status, label, dot) => {
    const wrapper = mount(HealthBadge, { props: { status } })
    expect(wrapper.text()).toBe(label)
    expect(wrapper.find(`.${dot}`).exists()).toBe(true)
  })
})
