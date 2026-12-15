import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Photo, Plant, PlantDeleteResponse, PlantResponse } from '@leaf-node/shared'
import { samplePlant } from '@/__tests__/plantFixtures'
import PlantRecordView from '../PlantRecordView.vue'

// The collection store as the page uses it: the plant being viewed, loading and removing it, and
// its photos, which load with no photos so the photo section shows its empty state.
const store = await vi.hoisted(async () => {
  const { reactive } = await import('vue')
  return reactive({
    plant: null as Plant | null,
    photos: null as { plantId: string; photos: Photo[] } | null,
    loadPlant: (() => {}) as unknown as (plantId: string) => Promise<PlantResponse>,
    removePlant: (() => {}) as unknown as (plantId: string) => Promise<PlantDeleteResponse>,
    loadPhotos: async (): Promise<Photo[]> => [],
  })
})
vi.mock('@/stores/collection', () => ({ useCollectionStore: () => store }))

// The care log loads empty; CareLog.spec tests it.
vi.mock('@/api/careLog', () => ({ fetchCareLog: async () => [] }))

const loadPlant = vi.fn<(plantId: string) => Promise<PlantResponse>>()
const removePlant = vi.fn<(plantId: string) => Promise<PlantDeleteResponse>>()

const fullPlant = samplePlant({
  cultivar: { id: '00000000-0000-4000-8000-0000000000c1', name: 'Thai Constellation' },
  nickname: null,
  growthStage: 'rooted-cutting',
  nodeCount: 3,
  variegation: 'medium',
  variegationNote: 'Half moon on leaf 2',
  acquiredOn: '2025-03-14',
  acquisitionSource: 'Leaf & Root Nursery',
  pricePaidCents: 12950,
  estimatedValueCents: 20000,
  notes: 'Repotted in May.\nNew leaf unfurling.',
})

/** Opens the record page for the plant the server answers with. */
async function openRecord(answer: PlantResponse) {
  loadPlant.mockImplementation(async () => {
    store.plant = answer.status === 'found' ? answer.plant : null
    return answer
  })
  const Blank = { render: () => null }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/collection', name: 'collection', component: Blank },
      { path: '/collection/:id', name: 'plant', component: PlantRecordView },
      { path: '/collection/:id/edit', name: 'plant-edit', component: Blank },
    ],
  })
  await router.push({ name: 'plant', params: { id: fullPlant.id } })
  const wrapper = mount(PlantRecordView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { router, wrapper }
}

type RecordWrapper = Awaited<ReturnType<typeof openRecord>>['wrapper']

/** Each detail's label and value, as the page lists them. */
function details(wrapper: RecordWrapper): Record<string, string> {
  return Object.fromEntries(
    wrapper.findAll('dl > div').map((detail) => [detail.get('dt').text(), detail.get('dd').text()]),
  )
}

const buttonNamed = (name: string) =>
  [...document.querySelectorAll('button')].find((button) => button.textContent?.trim() === name)

beforeEach(() => {
  store.plant = null
  loadPlant.mockReset()
  removePlant.mockReset()
  store.loadPlant = loadPlant
  store.removePlant = removePlant
})
afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
// Registered last so it runs first: unmount, then clear the page.
enableAutoUnmount(afterEach)

describe('PlantRecordView', () => {
  it('shows every field of the plant', async () => {
    const { wrapper } = await openRecord({ status: 'found', plant: fullPlant })

    expect(wrapper.get('h1').text()).toBe("Swiss cheese plant 'Thai Constellation'")
    expect(details(wrapper)).toEqual({
      'Common name': 'Swiss cheese plant',
      'Botanical name': 'Monstera deliciosa',
      Cultivar: "'Thai Constellation'",
      Nickname: 'Not recorded',
      'Growth stage': 'Rooted cutting',
      'Node count': '3',
      Variegation: 'Medium',
      'Variegation note': 'Half moon on leaf 2',
      'Acquired on': 'March 14, 2025',
      Source: 'Leaf & Root Nursery',
      'Price paid': '$129.50',
      'Estimated value': '$200',
    })
    expect(wrapper.text()).toContain('Repotted in May.\nNew leaf unfurling.')
    expect(wrapper.text()).toContain('Prices are visible only to you.')
  })

  it('shows a node count of 0, and says what isn’t recorded', async () => {
    const { wrapper } = await openRecord({ status: 'found', plant: samplePlant({ nodeCount: 0 }) })

    expect(details(wrapper)['Node count']).toBe('0')
    expect(details(wrapper)['Price paid']).toBe('Not recorded')
    expect(wrapper.text()).toContain('No notes yet.')
  })

  it('links to the edit form', async () => {
    const { wrapper } = await openRecord({ status: 'found', plant: fullPlant })

    const edit = wrapper.findAll('a').find((link) => link.text() === 'Edit')
    expect(edit?.attributes('href')).toBe(`/collection/${fullPlant.id}/edit`)
  })

  it('asks before removing the plant', async () => {
    removePlant.mockResolvedValue({ status: 'deleted' })
    const { router } = await openRecord({ status: 'found', plant: fullPlant })

    buttonNamed('Remove')?.click()
    await flushPromises()

    expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain(
      "Remove Swiss cheese plant 'Thai Constellation'?",
    )
    expect(removePlant).not.toHaveBeenCalled()

    buttonNamed('Remove plant')?.click()
    await flushPromises()

    expect(removePlant).toHaveBeenCalledWith(fullPlant.id)
    expect(router.currentRoute.value.name).toBe('collection')
  })

  it('keeps the plant if the collector changes their mind', async () => {
    const { router } = await openRecord({ status: 'found', plant: fullPlant })

    buttonNamed('Remove')?.click()
    await flushPromises()
    buttonNamed('Keep plant')?.click()
    await flushPromises()

    expect(removePlant).not.toHaveBeenCalled()
    expect(document.querySelector('[role="alertdialog"]')).toBeNull()
    expect(router.currentRoute.value.name).toBe('plant')
  })

  it('says when removing fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    removePlant.mockRejectedValue(new Error('offline'))
    const { router } = await openRecord({ status: 'found', plant: fullPlant })

    buttonNamed('Remove')?.click()
    await flushPromises()
    buttonNamed('Remove plant')?.click()
    await flushPromises()

    expect(document.querySelector('[role="alertdialog"] [role="alert"]')?.textContent).toContain(
      'We couldn’t remove the plant. Please try again.',
    )
    expect(router.currentRoute.value.name).toBe('plant')
  })

  it('says when the plant isn’t in the collection', async () => {
    const { wrapper } = await openRecord({ status: 'not-found' })

    expect(wrapper.text()).toContain('Plant not found')
    expect(wrapper.find('dl').exists()).toBe(false)
  })
})
