import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import {
  plantDisplayName,
  type Plant,
  type PlantListQuery,
  type PlantListResponse,
} from '@leaf-node/shared'
import { pinkPrincessSpecies, samplePlant } from '@/__tests__/plantFixtures'
import { PLANT_SEARCH_DELAY_MS } from '@/composables/usePlantList'
import GreenhousePlantPicker from '../GreenhousePlantPicker.vue'

// The collection's plant list, as the server answers it.
const fetchPlants = vi.hoisted(() =>
  vi.fn<(query: PlantListQuery, signal?: AbortSignal) => Promise<PlantListResponse>>(),
)
vi.mock('@/api/plants', () => ({ fetchPlants }))

const bigMon = samplePlant({ id: '00000000-0000-4000-8000-000000000001', nickname: 'Big Mon' })
const pinkPrincess = samplePlant({
  id: '00000000-0000-4000-8000-000000000002',
  species: pinkPrincessSpecies,
  cultivar: { id: '00000000-0000-4000-8000-0000000000c1', name: 'Pink Princess' },
})
const plainMonstera = samplePlant({ id: '00000000-0000-4000-8000-000000000003' })

async function openPicker(placedIn = new Map<string, number>()) {
  const Blank = { render: () => null }
  const router = createRouter({
    history: createMemoryHistory(),
    // '/' is where the router starts; without a route for it, Vue Router warns.
    routes: [
      { path: '/', component: Blank },
      { path: '/collection/new', name: 'plant-new', component: Blank },
    ],
  })
  const wrapper = mount(GreenhousePlantPicker, {
    props: { open: true, slotNumber: 5, placedIn },
    global: { plugins: [router] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

/** The plant options in the dialog, which is rendered in a portal on the page. */
function options() {
  return [...document.querySelectorAll<HTMLButtonElement>('[data-plant-id]')]
}
function optionFor(plant: Plant) {
  const option = document.querySelector<HTMLButtonElement>(`[data-plant-id="${plant.id}"]`)
  if (!option) throw new Error(`No option for ${plant.id}`)
  return option
}
/** Types in the search box, and waits for typing to count as paused. */
async function search(text: string) {
  const input = document.querySelector<HTMLInputElement>('input[type="search"]')!
  input.value = text
  input.dispatchEvent(new Event('input'))
  await vi.advanceTimersByTimeAsync(PLANT_SEARCH_DELAY_MS)
  await flushPromises()
}
function namesShown() {
  return options().map((option) => option.querySelector('.font-medium')?.textContent)
}
function buttonNamed(name: string) {
  const button = [...document.querySelectorAll('button')].find(
    (b) => b.textContent?.trim() === name,
  )
  if (!button) throw new Error(`No "${name}" button`)
  return button
}

/** The collection the fake server holds, newest first. */
let collection: Plant[] = []
const found = (plants: Plant[], hasMore = false): PlantListResponse => ({
  status: 'found',
  plants,
  hasMore,
})

beforeEach(() => {
  // Only timeouts are faked, for the search's pause; promises still settle by themselves.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  collection = [bigMon, pinkPrincess, plainMonstera]
  fetchPlants.mockReset()
  // A server that finds plants whose name has the search text in it.
  fetchPlants.mockImplementation(async ({ q }) =>
    found(
      q
        ? collection.filter((plant) => plantDisplayName(plant).toLowerCase().includes(q))
        : collection,
    ),
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
enableAutoUnmount(afterEach)

describe('GreenhousePlantPicker', () => {
  it('lists the collection, newest first, for the chosen spot', async () => {
    await openPicker()

    expect(document.body.textContent).toContain('Choose a plant for top shelf, spot 5')
    expect(namesShown()).toEqual([
      'Big Mon',
      "Blushing philodendron 'Pink Princess'",
      'Swiss cheese plant',
    ])
    expect(fetchPlants).toHaveBeenCalledOnce()
    expect(fetchPlants.mock.calls[0]![0]).toEqual({ q: undefined, after: undefined })
  })

  it('labels plants already on the shelf with their spot, saying choosing them moves them', async () => {
    await openPicker(
      new Map([
        [pinkPrincess.id, 4],
        [bigMon.id, 10],
      ]),
    )

    expect(optionFor(pinkPrincess).textContent).toContain('On top shelf, spot 4 – will move here')
    expect(optionFor(bigMon).textContent).toContain('On bottom shelf, spot 4 – will move here')
    expect(optionFor(plainMonstera).querySelector('[data-placed-note]')).toBeNull()
  })

  it('searches the collection once typing pauses', async () => {
    await openPicker()
    const input = document.querySelector<HTMLInputElement>('input[type="search"]')!
    input.value = 'pin'
    input.dispatchEvent(new Event('input'))
    await vi.advanceTimersByTimeAsync(PLANT_SEARCH_DELAY_MS - 50)
    expect(fetchPlants).toHaveBeenCalledOnce()

    await search('pink')
    expect(fetchPlants).toHaveBeenLastCalledWith({ q: 'pink', after: undefined }, expect.anything())
    expect(options()).toEqual([optionFor(pinkPrincess)])

    await search('orchid')
    expect(options()).toEqual([])
    expect(document.body.textContent).toContain('No plants match “orchid”.')
  })

  it('loads more plants, continuing from the last one shown', async () => {
    fetchPlants.mockResolvedValueOnce(found([bigMon, pinkPrincess], true))
    await openPicker()
    expect(namesShown()).toHaveLength(2)

    fetchPlants.mockResolvedValueOnce(found([plainMonstera]))
    buttonNamed('Load more').click()
    await flushPromises()

    expect(fetchPlants).toHaveBeenLastCalledWith(
      { q: undefined, after: pinkPrincess.id },
      expect.anything(),
    )
    expect(options()).toEqual([
      optionFor(bigMon),
      optionFor(pinkPrincess),
      optionFor(plainMonstera),
    ])
    expect(document.body.textContent).not.toContain('Load more')
  })

  it('starts afresh, without the last search, each time it opens', async () => {
    const wrapper = await openPicker()
    await search('pink')

    await wrapper.setProps({ open: false })
    await flushPromises()
    collection = [plainMonstera]
    await wrapper.setProps({ open: true })
    await flushPromises()

    expect(document.querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('')
    expect(fetchPlants).toHaveBeenLastCalledWith(
      { q: undefined, after: undefined },
      expect.anything(),
    )
    expect(options()).toEqual([optionFor(plainMonstera)])
  })

  it('emits the plant the collector chooses', async () => {
    const wrapper = await openPicker()

    optionFor(pinkPrincess).click()

    expect(wrapper.emitted('choose')).toEqual([[pinkPrincess]])
  })

  it('offers to try again when the plants can’t be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchPlants.mockRejectedValueOnce(new Error('offline'))
    await openPicker()

    expect(document.querySelector('[role="alert"]')?.textContent).toContain(
      'We couldn’t load your plants.',
    )

    buttonNamed('Try again').click()
    await flushPromises()

    expect(document.querySelector('[role="alert"]')).toBeNull()
    expect(namesShown()).toHaveLength(3)
  })

  it('invites a collector with no plants to add one', async () => {
    collection = []
    await openPicker()

    expect(document.body.textContent).toContain('Your collection has no plants yet.')
    const link = [...document.querySelectorAll('a')].find((a) =>
      a.textContent?.includes('Add a plant to your collection'),
    )
    expect(link?.getAttribute('href')).toBe('/collection/new')
  })
})
