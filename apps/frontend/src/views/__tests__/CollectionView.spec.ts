import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Plant } from '@leaf-node/shared'
import { pinkPrincessSpecies, samplePlant } from '@/__tests__/plantFixtures'
import CollectionView from '../CollectionView.vue'

// The collection store as the page uses it: the loaded plants, and loading them.
const store = await vi.hoisted(async () => {
  const { reactive } = await import('vue')
  return reactive({
    plants: null as Plant[] | null,
    loadPlants: (() => {}) as unknown as () => Promise<Plant[]>,
  })
})
vi.mock('@/stores/collection', () => ({ useCollectionStore: () => store }))

const loadPlants = vi.fn<() => Promise<Plant[]>>()
/** What the next load returns. */
let loaded: Plant[] = []

async function openCollection() {
  const Blank = { render: () => null }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/collection', name: 'collection', component: CollectionView },
      { path: '/collection/new', name: 'plant-new', component: Blank },
      { path: '/collection/:id', name: 'plant', component: Blank },
    ],
  })
  await router.push({ name: 'collection' })
  const wrapper = mount(CollectionView, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  store.plants = null
  loadPlants.mockReset()
  loadPlants.mockImplementation(async () => {
    store.plants = loaded
    return loaded
  })
  store.loadPlants = loadPlants
})
afterEach(() => vi.restoreAllMocks())
enableAutoUnmount(afterEach)

describe('CollectionView', () => {
  it('names each plant by its nickname, or else its species and cultivar', async () => {
    loaded = [
      samplePlant({ id: '00000000-0000-4000-8000-000000000001', nickname: 'Big Mon' }),
      samplePlant({
        id: '00000000-0000-4000-8000-000000000002',
        species: pinkPrincessSpecies,
        cultivar: { id: '00000000-0000-4000-8000-0000000000c1', name: 'Pink Princess' },
      }),
      samplePlant({ id: '00000000-0000-4000-8000-000000000003' }),
    ]
    const wrapper = await openCollection()

    const items = wrapper.findAll('li a')
    expect(items.map((item) => item.find('.font-medium').text())).toEqual([
      'Big Mon',
      "Blushing philodendron 'Pink Princess'",
      'Swiss cheese plant',
    ])
    expect(items.map((item) => item.find('.italic').text())).toEqual([
      'Monstera deliciosa',
      'Philodendron erubescens',
      'Monstera deliciosa',
    ])
  })

  it('links each plant to its record', async () => {
    loaded = [samplePlant({ id: '00000000-0000-4000-8000-000000000001' })]
    const wrapper = await openCollection()

    expect(wrapper.get('li a').attributes('href')).toBe(
      '/collection/00000000-0000-4000-8000-000000000001',
    )
  })

  it('invites the collector to add a first plant', async () => {
    loaded = []
    const wrapper = await openCollection()

    expect(wrapper.text()).toContain('No plants yet')
    const addLinks = wrapper.findAll('a').filter((link) => link.text() === 'Add plant')
    expect(addLinks.length).toBeGreaterThan(0)
    expect(addLinks.every((link) => link.attributes('href') === '/collection/new')).toBe(true)
  })

  it('offers to try again when the plants can’t be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    loadPlants.mockRejectedValueOnce(new Error('offline'))
    loaded = [samplePlant({ nickname: 'Big Mon' })]
    const wrapper = await openCollection()

    expect(wrapper.get('[role="alert"]').text()).toContain('We couldn’t load your plants.')

    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.get('li a').text()).toContain('Big Mon')
  })
})
