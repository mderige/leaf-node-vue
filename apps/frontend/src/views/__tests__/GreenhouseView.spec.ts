import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import type {
  Greenhouse,
  GreenhouseLayoutSave,
  GreenhouseSaveResponse,
  PhotoListResponse,
  Plant,
  PlantListResponse,
} from '@leaf-node/shared'
import { samplePlant } from '@/__tests__/plantFixtures'
import {
  FALLBACK_NOTICE,
  readRememberedView,
  rememberView,
  type GreenhouseViewMode,
} from '@/lib/greenhouse3d/view'
import { toGreenhousePlant } from '@/stores/greenhouse'
import GreenhouseView from '../GreenhouseView.vue'

// The real greenhouse and collection stores, and the picker's plant list, with the API calls
// behind them faked.
const api = vi.hoisted(() => ({
  fetchGreenhouse: vi.fn<() => Promise<Greenhouse>>(),
  putGreenhouseLayout: vi.fn<(layout: GreenhouseLayoutSave) => Promise<GreenhouseSaveResponse>>(),
  fetchPlants: vi.fn<() => Promise<PlantListResponse>>(),
  fetchPhotos: vi.fn<() => Promise<PhotoListResponse>>(),
}))
vi.mock('@/api/greenhouse', () => ({
  fetchGreenhouse: api.fetchGreenhouse,
  putGreenhouseLayout: api.putGreenhouseLayout,
}))
vi.mock('@/api/plants', () => ({
  fetchPlants: api.fetchPlants,
  fetchPlant: vi.fn<() => Promise<never>>(),
  postPlant: vi.fn<() => Promise<never>>(),
  patchPlant: vi.fn<() => Promise<never>>(),
  deletePlant: vi.fn<() => Promise<never>>(),
}))
vi.mock('@/api/photos', () => ({
  fetchPhotos: api.fetchPhotos,
  confirmPhoto: vi.fn<() => Promise<never>>(),
  deletePhoto: vi.fn<() => Promise<never>>(),
  putPhotoOrder: vi.fn<() => Promise<never>>(),
}))
// Whether this device can draw WebGL, the 3D scene faked (jsdom can't draw it), and the problem
// reports it sends.
const device = vi.hoisted(() => ({ webgl: true, sceneFails: false }))
vi.mock('@/lib/greenhouse3d/view', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/greenhouse3d/view')>()),
  canCreateWebGLContext: () => device.webgl,
}))
vi.mock('@/components/greenhouse/scene/GreenhouseScene.vue', async () => {
  const { defineComponent, h, onMounted } = await import('vue')
  const FakeScene = defineComponent({
    name: 'FakeGreenhouseScene',
    props: {
      slots: { type: Array, required: true },
      editing: { type: Boolean, required: true },
      selectedSlotNumber: { type: Number, default: null },
      focusedSlotNumber: { type: Number, default: null },
      cameraKey: { type: Object, default: null },
    },
    emits: ['ready', 'select', 'add', 'clear', 'failed'],
    setup(_, { emit }) {
      onMounted(() => (device.sceneFails ? emit('failed', 'context-lost') : emit('ready')))
      return () => h('div', { 'data-testid': 'fake-scene' })
    },
  })
  return { __esModule: true, default: FakeScene }
})
const reportProblem = vi.hoisted(() => vi.fn<(message: string, details: unknown) => void>())
vi.mock('@/lib/monitoring', () => ({ reportProblem }))
vi.mock('@clerk/vue', () => ({
  useAuth: () => ({ userId: ref('user_1') }),
  getToken: async () => null,
}))

const fern = samplePlant({ id: '00000000-0000-4000-8000-000000000001', nickname: 'Fern' })
const pothos = samplePlant({ id: '00000000-0000-4000-8000-000000000002', nickname: 'Pothos' })

/** Fern on the top shelf, spot 1, turned 2 steps. */
const withFern: Greenhouse = {
  isPublic: false,
  version: 3,
  slots: [{ slotNumber: 1, rotationStep: 2, plant: toGreenhousePlant(fern) }],
}
const empty: Greenhouse = { isPublic: false, version: 0, slots: [] }

/**
 * Opens the page on a greenhouse. Unless `remembered` says otherwise it opens in the List view, as
 * if the collector had chosen it last time.
 */
async function openGreenhouse(
  greenhouse: Greenhouse,
  {
    remembered = 'list',
    query = {},
  }: { remembered?: GreenhouseViewMode | null; query?: Record<string, string> } = {},
) {
  if (remembered) rememberView(remembered)
  api.fetchGreenhouse.mockResolvedValue(greenhouse)
  const Blank = { render: () => null }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/greenhouse', name: 'greenhouse', component: GreenhouseView },
      { path: '/collection', name: 'collection', component: Blank },
      { path: '/collection/new', name: 'plant-new', component: Blank },
      { path: '/collection/:id', name: 'plant', component: Blank },
    ],
  })
  await router.push({ name: 'greenhouse', query })
  const App = { template: '<RouterView />' }
  const wrapper = mount(App, {
    global: { plugins: [router, createPinia()] },
    attachTo: document.body,
  })
  await flushPromises()
  return { wrapper, router }
}
type Page = Awaited<ReturnType<typeof openGreenhouse>>['wrapper']

function buttonNamed(wrapper: Page, name: string) {
  const button = wrapper
    .findAll('button')
    .find((candidate) => (candidate.attributes('aria-label') ?? candidate.text()) === name)
  if (!button) throw new Error(`No button named “${name}”`)
  return button
}
function hasButton(wrapper: Page, name: string) {
  return wrapper
    .findAll('button')
    .some((candidate) => (candidate.attributes('aria-label') ?? candidate.text()) === name)
}
/** The plant in each occupied slot, by slot number. */
function placedPlants(wrapper: Page) {
  return wrapper
    .findAll('[data-slot-number]')
    .filter((slot) => slot.find('.line-clamp-2').exists())
    .map((slot) => [Number(slot.attributes('data-slot-number')), slot.get('.line-clamp-2').text()])
}
function scene(wrapper: Page) {
  return wrapper.findComponent({ name: 'FakeGreenhouseScene' })
}
function plantPanel() {
  return document.querySelector<HTMLElement>('[data-slot="sheet-content"]')
}
/** A button in the plant panel, which is rendered in a portal on the page. */
function panelButton(name: string) {
  return [...(plantPanel()?.querySelectorAll('button') ?? [])].find(
    (button) => button.textContent?.trim() === name,
  )
}
/** The rotation step of each plant the 3D scene is showing, by slot number. */
function sceneRotations(wrapper: Page) {
  const slots = scene(wrapper).props('slots') as Greenhouse['slots']
  return slots.map((slot) => [slot.slotNumber, slot.rotationStep])
}
async function pressKey(target: Element, key: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  await flushPromises()
}

/** Chooses a plant in the picker, which is rendered in a portal on the page. */
async function chooseInPicker(plant: Plant) {
  await flushPromises()
  const option = document.querySelector<HTMLButtonElement>(`[data-plant-id="${plant.id}"]`)
  if (!option) throw new Error(`The picker has no option for ${plant.nickname}`)
  option.click()
  await flushPromises()
}

beforeEach(() => {
  for (const mock of Object.values(api)) mock.mockReset()
  api.fetchPlants.mockResolvedValue({ status: 'found', plants: [fern, pothos], hasMore: false })
  api.fetchPhotos.mockResolvedValue({ photos: [], limit: 10 })
  reportProblem.mockReset()
  device.webgl = true
  device.sceneFails = false
  localStorage.clear()
})
afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
enableAutoUnmount(afterEach)

describe('GreenhouseView', () => {
  it('shows the saved layout on the shelves', async () => {
    const { wrapper } = await openGreenhouse(withFern)

    expect(placedPlants(wrapper)).toEqual([[1, 'Fern']])
    expect(hasButton(wrapper, 'Edit layout')).toBe(true)
    expect(hasButton(wrapper, 'Done')).toBe(false)
  })

  it('prompts for a first plant when the greenhouse is empty, which turns on Edit layout', async () => {
    const { wrapper } = await openGreenhouse(empty)

    expect(wrapper.get('[data-testid="greenhouse-empty"]').text()).toContain(
      'Your greenhouse is empty',
    )
    await buttonNamed(wrapper, 'Add your first plant').trigger('click')

    expect(wrapper.find('[data-testid="greenhouse-empty"]').exists()).toBe(false)
    expect(hasButton(wrapper, 'Done')).toBe(true)
    expect(hasButton(wrapper, 'Cancel')).toBe(true)
    expect(hasButton(wrapper, 'Top shelf, spot 1, empty. Add a plant')).toBe(true)
  })

  it('Cancel throws the changes away and puts the saved layout back', async () => {
    const { wrapper } = await openGreenhouse(withFern)
    await buttonNamed(wrapper, 'Edit layout').trigger('click')

    await buttonNamed(wrapper, 'Remove Fern from top shelf, spot 1').trigger('click')
    await buttonNamed(wrapper, 'Top shelf, spot 5, empty. Add a plant').trigger('click')
    await chooseInPicker(pothos)
    expect(placedPlants(wrapper)).toEqual([[5, 'Pothos']])

    await buttonNamed(wrapper, 'Cancel').trigger('click')

    expect(placedPlants(wrapper)).toEqual([[1, 'Fern']])
    expect(hasButton(wrapper, 'Edit layout')).toBe(true)
    expect(api.putGreenhouseLayout).not.toHaveBeenCalled()
  })

  it('moves a plant already on a shelf when it is chosen for another, and Done saves it', async () => {
    const { wrapper } = await openGreenhouse(withFern)
    const saved: Greenhouse = {
      ...withFern,
      version: 4,
      slots: [{ ...withFern.slots[0]!, slotNumber: 9 }],
    }
    api.putGreenhouseLayout.mockResolvedValue({ status: 'saved', greenhouse: saved })
    await buttonNamed(wrapper, 'Edit layout').trigger('click')

    await buttonNamed(wrapper, 'Bottom shelf, spot 3, empty. Add a plant').trigger('click')
    await flushPromises()
    expect(document.querySelector(`[data-plant-id="${fern.id}"]`)?.textContent).toContain(
      'On top shelf, spot 1 – will move here',
    )
    await chooseInPicker(fern)
    await buttonNamed(wrapper, 'Done').trigger('click')
    await flushPromises()

    expect(api.putGreenhouseLayout).toHaveBeenCalledWith({
      version: 3,
      slots: [{ slotNumber: 9, plantId: fern.id, rotationStep: 2 }],
    })
    expect(placedPlants(wrapper)).toEqual([[9, 'Fern']])
    expect(hasButton(wrapper, 'Edit layout')).toBe(true)
  })

  it('explains and shows the latest layout when the greenhouse was changed somewhere else', async () => {
    const { wrapper } = await openGreenhouse(withFern)
    const latest: Greenhouse = {
      ...withFern,
      version: 7,
      slots: [{ slotNumber: 12, rotationStep: 0, plant: toGreenhousePlant(pothos) }],
    }
    api.putGreenhouseLayout.mockResolvedValue({ status: 'version-conflict', greenhouse: latest })
    await buttonNamed(wrapper, 'Edit layout').trigger('click')
    await buttonNamed(wrapper, 'Remove Fern from top shelf, spot 1').trigger('click')

    await buttonNamed(wrapper, 'Done').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="greenhouse-notice"]').text()).toBe(
      'Your greenhouse was changed somewhere else. We’ve loaded the latest layout.',
    )
    expect(placedPlants(wrapper)).toEqual([[12, 'Pothos']])
    expect(hasButton(wrapper, 'Edit layout')).toBe(true)
  })

  it('asks before leaving with unsaved changes', async () => {
    const { wrapper, router } = await openGreenhouse(withFern)
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await buttonNamed(wrapper, 'Edit layout').trigger('click')
    await buttonNamed(wrapper, 'Remove Fern from top shelf, spot 1').trigger('click')

    await router.push({ name: 'collection' })
    expect(confirm).toHaveBeenCalledOnce()
    expect(router.currentRoute.value.name).toBe('greenhouse')

    confirm.mockReturnValue(true)
    await router.push({ name: 'collection' })
    expect(router.currentRoute.value.name).toBe('collection')
  })

  it('leaves without asking when nothing has changed', async () => {
    const { wrapper, router } = await openGreenhouse(withFern)
    const confirm = vi.spyOn(window, 'confirm')
    await buttonNamed(wrapper, 'Edit layout').trigger('click')

    await router.push({ name: 'collection' })

    expect(confirm).not.toHaveBeenCalled()
    expect(router.currentRoute.value.name).toBe('collection')
  })

  it("opens a placed plant's panel with its details and a link to its record", async () => {
    const { wrapper } = await openGreenhouse(withFern)

    await buttonNamed(wrapper, 'Top shelf, spot 1, Fern').trigger('click')
    await flushPromises()

    const panel = plantPanel()
    expect(panel?.querySelector('h2')?.textContent).toBe('Fern')
    expect(panel?.textContent).toContain('No live data')
    expect(panel?.querySelector('a')?.getAttribute('href')).toBe(`/collection/${fern.id}`)
    expect(api.fetchPhotos).toHaveBeenCalledWith(fern.id)
  })

  it("names the plant's place in the panel by shelf and spot", async () => {
    const withTwo: Greenhouse = {
      ...withFern,
      slots: [
        ...withFern.slots,
        { slotNumber: 10, rotationStep: 0, plant: toGreenhousePlant(pothos) },
      ],
    }
    const { wrapper } = await openGreenhouse(withTwo)
    const slotName = () =>
      plantPanel()?.querySelector('[data-testid="panel-slot-name"]')?.textContent?.trim()

    await buttonNamed(wrapper, 'Top shelf, spot 1, Fern').trigger('click')
    await flushPromises()
    expect(slotName()).toBe('Top shelf, spot 1')

    await buttonNamed(wrapper, 'Bottom shelf, spot 4, Pothos').trigger('click')
    await flushPromises()
    expect(plantPanel()?.querySelector('h2')?.textContent).toBe('Pothos')
    expect(slotName()).toBe('Bottom shelf, spot 4')
  })

  describe('3D view', () => {
    it('opens in 3D when the device can draw it, with the loading note gone once ready', async () => {
      const { wrapper } = await openGreenhouse(withFern, { remembered: null })

      expect(wrapper.get('[data-testid="greenhouse-3d-region"]').attributes('aria-label')).toBe(
        '3D greenhouse. Use arrow keys to look around, plus and minus to move closer or back, Tab to move between plants.',
      )
      expect(scene(wrapper).exists()).toBe(true)
      expect(wrapper.text()).not.toContain('Loading the 3D greenhouse')
      expect(placedPlants(wrapper)).toEqual([]) // No List view
      expect(buttonNamed(wrapper, '3D').attributes('aria-pressed')).toBe('true')
    })

    it('switches between 3D and List and remembers the choice', async () => {
      const first = await openGreenhouse(withFern, { remembered: null })

      await buttonNamed(first.wrapper, 'List').trigger('click')
      await flushPromises()
      expect(scene(first.wrapper).exists()).toBe(false)
      expect(placedPlants(first.wrapper)).toEqual([[1, 'Fern']])
      expect(readRememberedView()).toBe('list')
      first.wrapper.unmount()

      const second = await openGreenhouse(withFern, { remembered: null })
      expect(scene(second.wrapper).exists()).toBe(false)
      expect(buttonNamed(second.wrapper, 'List').attributes('aria-pressed')).toBe('true')

      await buttonNamed(second.wrapper, '3D').trigger('click')
      await flushPromises()
      expect(scene(second.wrapper).exists()).toBe(true)
      expect(readRememberedView()).toBe('3d')
    })

    it('opens in the List view when the address asks for it', async () => {
      const { wrapper } = await openGreenhouse(withFern, {
        remembered: '3d',
        query: { view: 'list' },
      })

      expect(scene(wrapper).exists()).toBe(false)
      expect(placedPlants(wrapper)).toEqual([[1, 'Fern']])
      expect(wrapper.find('[data-testid="greenhouse-view-notice"]').exists()).toBe(false)
    })

    it('shows the List view and says why when the device has no WebGL', async () => {
      device.webgl = false
      const { wrapper } = await openGreenhouse(withFern, { remembered: '3d' })

      expect(scene(wrapper).exists()).toBe(false)
      expect(placedPlants(wrapper)).toEqual([[1, 'Fern']])
      expect(wrapper.get('[data-testid="greenhouse-view-notice"]').text()).toBe(FALLBACK_NOTICE)
      expect(buttonNamed(wrapper, '3D').attributes('aria-disabled')).toBe('true')
      expect(reportProblem).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ tags: expect.objectContaining({ reason: 'no-webgl' }) }),
      )

      await buttonNamed(wrapper, '3D').trigger('click')
      await flushPromises()
      expect(scene(wrapper).exists()).toBe(false)
    })

    it('falls back to the List view and says why when the scene fails', async () => {
      device.sceneFails = true
      const { wrapper } = await openGreenhouse(withFern, { remembered: null })

      expect(scene(wrapper).exists()).toBe(false)
      expect(placedPlants(wrapper)).toEqual([[1, 'Fern']])
      expect(wrapper.get('[data-testid="greenhouse-view-notice"]').text()).toBe(FALLBACK_NOTICE)
      expect(reportProblem).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ tags: expect.objectContaining({ reason: 'context-lost' }) }),
      )
      // A fallback isn't the collector's choice, so it isn't remembered.
      expect(readRememberedView()).toBeNull()
    })

    it("opens a plant's panel from its hidden button, and Escape closes it", async () => {
      const { wrapper } = await openGreenhouse(withFern, { remembered: null })
      const plantButton = wrapper.get('ul[aria-label="Plants on the shelves"] button')
      expect(plantButton.text()).toBe('Top shelf, spot 1, Fern')

      await plantButton.trigger('focus')
      expect(scene(wrapper).props('focusedSlotNumber')).toBe(1)

      await plantButton.trigger('click')
      await flushPromises()
      expect(plantPanel()?.querySelector('h2')?.textContent).toBe('Fern')
      expect(plantButton.attributes('aria-pressed')).toBe('true')
      expect(scene(wrapper).props('selectedSlotNumber')).toBe(1)

      await wrapper
        .get('[data-testid="greenhouse-3d-region"]')
        .trigger('keydown', { key: 'Escape' })
      await flushPromises()
      expect(plantPanel()).toBeNull()
      expect(scene(wrapper).props('selectedSlotNumber')).toBeNull()
    })

    it('names the hidden plant buttons by shelf and spot, in slot order', async () => {
      const withTwo: Greenhouse = {
        ...withFern,
        slots: [
          { slotNumber: 10, rotationStep: 0, plant: toGreenhousePlant(pothos) },
          ...withFern.slots,
        ],
      }
      const { wrapper } = await openGreenhouse(withTwo, { remembered: null })

      expect(
        wrapper
          .findAll('ul[aria-label="Plants on the shelves"] button')
          .map((button) => button.text()),
      ).toEqual(['Top shelf, spot 1, Fern', 'Bottom shelf, spot 4, Pothos'])
    })

    it('stays in 3D for Edit layout, listing every shelf spot', async () => {
      const { wrapper } = await openGreenhouse(withFern, { remembered: null })

      await buttonNamed(wrapper, 'Edit layout').trigger('click')
      await flushPromises()
      expect(scene(wrapper).exists()).toBe(true)
      expect(scene(wrapper).props('editing')).toBe(true)
      expect(
        wrapper.get('[data-testid="greenhouse-3d-region"]').attributes('aria-label'),
      ).toContain('With a plant selected, the left and right arrows turn it.')
      const spots = wrapper.findAll('ul[aria-label="Shelf spots"] button')
      expect(spots).toHaveLength(12)
      expect(spots[0]?.text()).toBe('Top shelf, spot 1, Fern')
      expect(spots[1]?.text()).toBe('Top shelf, spot 2, empty. Add a plant')
      expect(hasButton(wrapper, 'Done')).toBe(true)

      await buttonNamed(wrapper, 'Cancel').trigger('click')
      await flushPromises()
      expect(scene(wrapper).exists()).toBe(true)
      expect(scene(wrapper).props('editing')).toBe(false)
      expect(readRememberedView()).toBeNull()
    })

    it('places and moves plants from an empty spot’s button or “+” marker, and Done saves', async () => {
      const { wrapper } = await openGreenhouse(withFern, { remembered: null })
      api.putGreenhouseLayout.mockResolvedValue({ status: 'saved', greenhouse: withFern })
      await buttonNamed(wrapper, 'Edit layout').trigger('click')

      await buttonNamed(wrapper, 'Top shelf, spot 3, empty. Add a plant').trigger('click')
      await chooseInPicker(pothos)
      // The scene's "+" marker on bottom shelf, spot 2 (slot 8).
      scene(wrapper).vm.$emit('add', 8)
      await chooseInPicker(fern)

      expect(sceneRotations(wrapper)).toEqual([
        [8, 2],
        [3, 0],
      ])
      await buttonNamed(wrapper, 'Done').trigger('click')
      await flushPromises()
      expect(api.putGreenhouseLayout).toHaveBeenCalledWith({
        version: 3,
        slots: [
          { slotNumber: 8, plantId: fern.id, rotationStep: 2 },
          { slotNumber: 3, plantId: pothos.id, rotationStep: 0 },
        ],
      })
    })

    it('turns the selected plant with the panel’s buttons and the arrow keys, and Done saves it', async () => {
      const { wrapper } = await openGreenhouse(withFern, { remembered: null })
      api.putGreenhouseLayout.mockResolvedValue({ status: 'saved', greenhouse: withFern })
      await buttonNamed(wrapper, 'Edit layout').trigger('click')
      await buttonNamed(wrapper, 'Top shelf, spot 1, Fern').trigger('click')
      await flushPromises()
      const region = wrapper.get('[data-testid="greenhouse-3d-region"]').element

      panelButton('Turn left')?.click()
      await flushPromises()
      expect(sceneRotations(wrapper)).toEqual([[1, 3]])
      expect(wrapper.get('[role="status"][aria-live="polite"]').text()).toBe('Turned Fern left.')

      await pressKey(region, 'ArrowRight')
      await pressKey(region, 'ArrowRight')
      expect(sceneRotations(wrapper)).toEqual([[1, 1]])
      await pressKey(plantPanel()!, 'ArrowRight')
      expect(sceneRotations(wrapper)).toEqual([[1, 0]])
      // The arrows turned the plant, not the camera; Up and Down still tilt the camera.
      expect(scene(wrapper).props('cameraKey')).toBeNull()
      await pressKey(region, 'ArrowUp')
      expect(scene(wrapper).props('cameraKey')).toMatchObject({ key: 'ArrowUp' })

      await buttonNamed(wrapper, 'Done').trigger('click')
      await flushPromises()
      expect(api.putGreenhouseLayout).toHaveBeenCalledWith({
        version: 3,
        slots: [{ slotNumber: 1, plantId: fern.id, rotationStep: 0 }],
      })
      expect(plantPanel()).toBeNull()
    })

    it('turns the camera with the arrow keys when no plant is being arranged', async () => {
      const { wrapper } = await openGreenhouse(withFern, { remembered: null })
      const region = wrapper.get('[data-testid="greenhouse-3d-region"]').element

      // Outside Edit layout, with a plant's panel open: no edit controls, and the camera turns.
      await buttonNamed(wrapper, 'Top shelf, spot 1, Fern').trigger('click')
      await flushPromises()
      expect(panelButton('Turn left')).toBeUndefined()
      expect(panelButton('Remove from shelf')).toBeUndefined()
      await pressKey(region, 'ArrowLeft')
      expect(scene(wrapper).props('cameraKey')).toMatchObject({ key: 'ArrowLeft', seq: 1 })

      // In Edit layout, with no panel open.
      await buttonNamed(wrapper, 'Edit layout').trigger('click')
      await flushPromises()
      await pressKey(region, 'ArrowRight')
      expect(scene(wrapper).props('cameraKey')).toMatchObject({ key: 'ArrowRight', seq: 2 })
      expect(sceneRotations(wrapper)).toEqual([[1, 2]])
    })

    it('removes a plant from its panel, leaving its spot empty', async () => {
      const { wrapper } = await openGreenhouse(withFern, { remembered: null })
      await buttonNamed(wrapper, 'Edit layout').trigger('click')
      await buttonNamed(wrapper, 'Top shelf, spot 1, Fern').trigger('click')
      await flushPromises()

      panelButton('Remove from shelf')?.click()
      await flushPromises()

      expect(plantPanel()).toBeNull()
      expect(scene(wrapper).props('slots')).toEqual([])
      expect(document.activeElement?.textContent).toBe('Top shelf, spot 1, empty. Add a plant')
      expect(wrapper.get('[role="status"][aria-live="polite"]').text()).toBe(
        'Removed Fern from top shelf, spot 1.',
      )
    })

    it('shows changes made in 3D in the List view, which edits the same draft', async () => {
      const { wrapper } = await openGreenhouse(withFern, { remembered: null })
      await buttonNamed(wrapper, 'Edit layout').trigger('click')
      scene(wrapper).vm.$emit('add', 7)
      await chooseInPicker(pothos)
      await buttonNamed(wrapper, 'Top shelf, spot 1, Fern').trigger('click')
      await flushPromises()
      expect(plantPanel()).not.toBeNull()

      await buttonNamed(wrapper, 'List').trigger('click')
      await flushPromises()

      expect(placedPlants(wrapper)).toEqual([
        [1, 'Fern'],
        [7, 'Pothos'],
      ])
      expect(hasButton(wrapper, 'Done')).toBe(true)
      // The List view can't turn plants, so the panel with its turn buttons closes.
      expect(plantPanel()).toBeNull()

      await buttonNamed(wrapper, 'Remove Pothos from bottom shelf, spot 1').trigger('click')
      await buttonNamed(wrapper, '3D').trigger('click')
      await flushPromises()
      expect(sceneRotations(wrapper)).toEqual([[1, 2]])
    })

    it('shows the empty shelves with the prompt over them', async () => {
      const { wrapper } = await openGreenhouse(empty, { remembered: null })

      expect(scene(wrapper).exists()).toBe(true)
      expect(wrapper.get('[data-testid="greenhouse-empty"]').text()).toContain(
        'Your greenhouse is empty',
      )
    })
  })
})
