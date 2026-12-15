import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter, type LocationQueryRaw, type Router } from 'vue-router'
import type { CollectionSummary, Plant, PlantListQuery, PlantListResponse } from '@leaf-node/shared'
import { pinkPrincessSpecies, samplePlant } from '@/__tests__/plantFixtures'
import { PLANT_SEARCH_DELAY_MS } from '@/composables/usePlantList'
import CollectionView from '../CollectionView.vue'

const api = vi.hoisted(() => ({
  fetchPlants: vi.fn<(query: PlantListQuery, signal?: AbortSignal) => Promise<PlantListResponse>>(),
  fetchCollectionSummary: vi.fn<() => Promise<CollectionSummary>>(),
}))
vi.mock('@/api/plants', () => api)

const bigMon = samplePlant({ id: '00000000-0000-4000-8000-000000000001', nickname: 'Big Mon' })
const pinkPrincess = samplePlant({
  id: '00000000-0000-4000-8000-000000000002',
  species: pinkPrincessSpecies,
  cultivar: { id: '00000000-0000-4000-8000-0000000000c1', name: 'Pink Princess' },
})
const plainMonstera = samplePlant({ id: '00000000-0000-4000-8000-000000000003' })

const found = (plants: Plant[], hasMore = false): PlantListResponse => ({
  status: 'found',
  plants,
  hasMore,
})

let router: Router

async function openCollection(query: LocationQueryRaw = {}) {
  const Blank = { render: () => null }
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/collection', name: 'collection', component: CollectionView },
      { path: '/collection/new', name: 'plant-new', component: Blank },
      { path: '/collection/:id', name: 'plant', component: Blank },
    ],
  })
  await router.push({ name: 'collection', query })
  const wrapper = mount(CollectionView, {
    global: { plugins: [router] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

/** What the last request for plants asked for. */
function lastAsked() {
  return api.fetchPlants.mock.lastCall?.[0]
}
function namesShown(wrapper: VueWrapper) {
  return wrapper.findAll('li a').map((item) => item.find('.font-medium').text())
}
function buttonNamed(wrapper: VueWrapper, name: string) {
  const button = wrapper.findAll('button').find((b) => b.text() === name)
  if (!button) throw new Error(`No "${name}" button`)
  return button
}
/** Chooses an option in the select with this label. */
async function choose(wrapper: VueWrapper, label: string, value: string) {
  const id = wrapper
    .findAll('label')
    .find((l) => l.text() === label)
    ?.attributes('for')
  await wrapper.get(`select#${id}`).setValue(value)
  await flushPromises()
}

beforeEach(() => {
  // Only timeouts are faked, for the search's pause; promises still settle by themselves.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  api.fetchPlants.mockReset()
  api.fetchPlants.mockResolvedValue(found([bigMon, pinkPrincess, plainMonstera]))
  api.fetchCollectionSummary.mockReset()
  api.fetchCollectionSummary.mockResolvedValue({
    plantCount: 3,
    genera: ['Monstera', 'Philodendron'],
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})
enableAutoUnmount(afterEach)

describe('CollectionView', () => {
  it('names each plant by its nickname, or else its species and cultivar', async () => {
    const wrapper = await openCollection()

    expect(namesShown(wrapper)).toEqual([
      'Big Mon',
      "Blushing philodendron 'Pink Princess'",
      'Swiss cheese plant',
    ])
    expect(wrapper.findAll('li a').map((item) => item.find('.italic').text())).toEqual([
      'Monstera deliciosa',
      'Philodendron erubescens',
      'Monstera deliciosa',
    ])
  })

  it('links each plant to its record', async () => {
    const wrapper = await openCollection()

    expect(wrapper.get('li a').attributes('href')).toBe(`/collection/${bigMon.id}`)
  })

  it('shows the newest plants first when nothing else is asked for', async () => {
    await openCollection()

    expect(api.fetchPlants).toHaveBeenCalledOnce()
    expect(lastAsked()).toEqual({
      sort: 'newest',
      q: undefined,
      genus: undefined,
      growthStage: undefined,
      after: undefined,
    })
  })

  it('counts the plants and the genera of the whole collection', async () => {
    const wrapper = await openCollection()
    expect(wrapper.text()).toContain('3 plants · 2 genera')

    api.fetchCollectionSummary.mockResolvedValue({ plantCount: 1, genera: ['Monstera'] })
    api.fetchPlants.mockResolvedValue(found([bigMon]))
    expect((await openCollection()).text()).toContain('1 plant · 1 genus')
  })

  it('still lists the plants if their statistics can’t be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    api.fetchCollectionSummary.mockRejectedValue(new Error('offline'))
    const wrapper = await openCollection()

    expect(namesShown(wrapper)).toHaveLength(3)
    expect(wrapper.text()).not.toContain('3 plants')
  })

  it('searches once typing pauses, keeping the search in the address', async () => {
    const wrapper = await openCollection()
    api.fetchPlants.mockResolvedValue(found([pinkPrincess]))

    await wrapper.get('input[type="search"]').setValue('  pink ')
    await vi.advanceTimersByTimeAsync(PLANT_SEARCH_DELAY_MS - 50)
    expect(api.fetchPlants).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(50)
    await flushPromises()

    expect(router.currentRoute.value.query).toEqual({ q: 'pink' })
    expect(lastAsked()).toMatchObject({ q: 'pink' })
    expect(namesShown(wrapper)).toEqual(["Blushing philodendron 'Pink Princess'"])
  })

  it('sorts and filters, keeping the choices in the address', async () => {
    const wrapper = await openCollection()
    const genusOptions = wrapper.findAll('#collection-genus option').map((option) => option.text())
    expect(genusOptions).toEqual(['All genera', 'Monstera', 'Philodendron'])

    await choose(wrapper, 'Sort by', 'name')
    await choose(wrapper, 'Genus', 'Monstera')
    await choose(wrapper, 'Growth stage', 'juvenile')

    expect(router.currentRoute.value.query).toEqual({
      sort: 'name',
      genus: 'Monstera',
      growthStage: 'juvenile',
    })
    expect(lastAsked()).toMatchObject({ sort: 'name', genus: 'Monstera', growthStage: 'juvenile' })
  })

  it('opens with the search, sort and filters in the address', async () => {
    const wrapper = await openCollection({
      q: 'pink',
      sort: 'genus',
      genus: 'Philodendron',
      growthStage: 'mature',
    })

    expect(lastAsked()).toMatchObject({
      q: 'pink',
      sort: 'genus',
      genus: 'Philodendron',
      growthStage: 'mature',
    })
    expect((wrapper.get('input[type="search"]').element as HTMLInputElement).value).toBe('pink')
    expect((wrapper.get('#collection-sort').element as HTMLSelectElement).value).toBe('genus')
    expect((wrapper.get('#collection-genus').element as HTMLSelectElement).value).toBe(
      'Philodendron',
    )
    expect((wrapper.get('#collection-growth-stage').element as HTMLSelectElement).value).toBe(
      'mature',
    )
  })

  it('ignores an unknown sort order in the address', async () => {
    await openCollection({ sort: 'oldest' })

    expect(lastAsked()).toMatchObject({ sort: 'newest' })
  })

  it('says when no plants match, and clears the search and filters but keeps the order', async () => {
    api.fetchPlants.mockResolvedValue(found([]))
    const wrapper = await openCollection({ q: 'orchid', genus: 'Monstera', sort: 'name' })

    expect(wrapper.text()).toContain('No plants match')
    expect(wrapper.text()).not.toContain('No plants yet')

    api.fetchPlants.mockResolvedValue(found([bigMon]))
    await buttonNamed(wrapper, 'Clear filters').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.query).toEqual({ sort: 'name' })
    expect((wrapper.get('input[type="search"]').element as HTMLInputElement).value).toBe('')
    expect(namesShown(wrapper)).toEqual(['Big Mon'])
  })

  it('loads more plants, continuing from the last one shown, and moves focus to them', async () => {
    api.fetchPlants.mockResolvedValueOnce(found([bigMon, pinkPrincess], true))
    const wrapper = await openCollection({ sort: 'name' })

    api.fetchPlants.mockResolvedValueOnce(found([plainMonstera]))
    await buttonNamed(wrapper, 'Load more').trigger('click')
    await flushPromises()

    expect(lastAsked()).toMatchObject({ sort: 'name', after: pinkPrincess.id })
    expect(namesShown(wrapper)).toEqual([
      'Big Mon',
      "Blushing philodendron 'Pink Princess'",
      'Swiss cheese plant',
    ])
    expect(document.activeElement).toBe(wrapper.findAll('li a')[2]!.element)
    expect(wrapper.text()).not.toContain('Load more')
  })

  it('starts again from the top if the last plant shown has been deleted meanwhile', async () => {
    api.fetchPlants.mockResolvedValueOnce(found([bigMon, pinkPrincess], true))
    const wrapper = await openCollection()

    api.fetchPlants.mockResolvedValueOnce({ status: 'not-found' })
    api.fetchPlants.mockResolvedValueOnce(found([bigMon, plainMonstera]))
    await buttonNamed(wrapper, 'Load more').trigger('click')
    await flushPromises()

    expect(lastAsked()).toMatchObject({ after: undefined })
    expect(namesShown(wrapper)).toEqual(['Big Mon', 'Swiss cheese plant'])
  })

  it('says when more plants can’t be loaded, keeping those shown', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    api.fetchPlants.mockResolvedValueOnce(found([bigMon], true))
    const wrapper = await openCollection()

    api.fetchPlants.mockRejectedValueOnce(new Error('offline'))
    await buttonNamed(wrapper, 'Load more').trigger('click')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toBe('We couldn’t load more plants. Try again.')
    expect(namesShown(wrapper)).toEqual(['Big Mon'])
    expect(buttonNamed(wrapper, 'Load more').exists()).toBe(true)
  })

  it('invites the collector to add a first plant', async () => {
    api.fetchPlants.mockResolvedValue(found([]))
    api.fetchCollectionSummary.mockResolvedValue({ plantCount: 0, genera: [] })
    const wrapper = await openCollection()

    expect(wrapper.text()).toContain('No plants yet')
    expect(wrapper.find('input[type="search"]').exists()).toBe(false)
    const addLinks = wrapper.findAll('a').filter((link) => link.text() === 'Add plant')
    expect(addLinks.length).toBeGreaterThan(0)
    expect(addLinks.every((link) => link.attributes('href') === '/collection/new')).toBe(true)
  })

  it('offers to try again when the plants can’t be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    api.fetchPlants.mockRejectedValueOnce(new Error('offline'))
    const wrapper = await openCollection()

    expect(wrapper.get('[role="alert"]').text()).toContain('We couldn’t load your plants.')

    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(namesShown(wrapper)).toHaveLength(3)
  })
})
