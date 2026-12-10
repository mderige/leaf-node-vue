import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Plant } from '@leaf-node/shared'
import { pinkPrincessSpecies, samplePlant } from '@/__tests__/plantFixtures'
import GreenhousePlantPicker from '../GreenhousePlantPicker.vue'

// The collection store as the picker uses it: the loaded plants, and loading them.
const store = await vi.hoisted(async () => {
  const { reactive } = await import('vue')
  return reactive({
    plants: null as Plant[] | null,
    loadPlants: (async () => []) as () => Promise<Plant[]>,
  })
})
vi.mock('@/stores/collection', () => ({ useCollectionStore: () => store }))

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
async function search(text: string) {
  const input = document.querySelector<HTMLInputElement>('input[type="search"]')!
  input.value = text
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

beforeEach(() => {
  store.plants = null
  store.loadPlants = vi.fn<() => Promise<Plant[]>>(async () => {
    store.plants = [bigMon, pinkPrincess, plainMonstera]
    return store.plants
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
enableAutoUnmount(afterEach)

describe('GreenhousePlantPicker', () => {
  it('lists the whole collection for the chosen spot', async () => {
    await openPicker()

    expect(document.body.textContent).toContain('Choose a plant for top shelf, spot 5')
    expect(options().map((option) => option.querySelector('.font-medium')?.textContent)).toEqual([
      'Big Mon',
      "Blushing philodendron 'Pink Princess'",
      'Swiss cheese plant',
    ])
    expect(store.loadPlants).toHaveBeenCalledOnce()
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

  it('searches by name, species and cultivar, ignoring letter case', async () => {
    await openPicker()

    await search('big')
    expect(options()).toEqual([optionFor(bigMon)])
    await search('philodendron')
    expect(options()).toEqual([optionFor(pinkPrincess)])
    await search('PINK prin')
    expect(options()).toEqual([optionFor(pinkPrincess)])
    await search('deliciosa')
    expect(options()).toEqual([optionFor(bigMon), optionFor(plainMonstera)])

    await search('orchid')
    expect(options()).toEqual([])
    expect(document.body.textContent).toContain('No plants match “orchid”.')
  })

  it('emits the plant the collector chooses', async () => {
    const wrapper = await openPicker()

    optionFor(pinkPrincess).click()

    expect(wrapper.emitted('choose')).toEqual([[pinkPrincess]])
  })

  it('invites a collector with no plants to add one', async () => {
    store.loadPlants = vi.fn<() => Promise<Plant[]>>(async () => {
      store.plants = []
      return []
    })
    await openPicker()

    expect(document.body.textContent).toContain('Your collection has no plants yet.')
    const link = [...document.querySelectorAll('a')].find((a) =>
      a.textContent?.includes('Add a plant to your collection'),
    )
    expect(link?.getAttribute('href')).toBe('/collection/new')
  })
})
