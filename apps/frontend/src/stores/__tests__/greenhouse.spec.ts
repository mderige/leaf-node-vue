import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import type {
  Greenhouse,
  GreenhouseLayoutSave,
  GreenhousePlant,
  GreenhouseSaveResponse,
} from '@leaf-node/shared'
import { monstera } from '@/__tests__/plantFixtures'
import { useGreenhouseStore } from '../greenhouse'

const { fetchGreenhouse, putGreenhouseLayout } = vi.hoisted(() => ({
  fetchGreenhouse: vi.fn<() => Promise<Greenhouse>>(),
  putGreenhouseLayout: vi.fn<(layout: GreenhouseLayoutSave) => Promise<GreenhouseSaveResponse>>(),
}))
vi.mock('@/api/greenhouse', () => ({ fetchGreenhouse, putGreenhouseLayout }))

// Clerk's auth state, as useAuth() exposes it.
const userId = ref<string | null | undefined>('user_1')
vi.mock('@clerk/vue', () => ({ useAuth: () => ({ userId }) }))

function greenhousePlant(n: number, displayName: string): GreenhousePlant {
  return {
    id: `00000000-0000-4000-8000-00000000000${n}`,
    displayName,
    species: monstera,
    cultivar: null,
    growthStage: null,
    coverPhotoUrl: null,
    modelKey: 'climbing',
  }
}
const fern = greenhousePlant(1, 'Fern')
const pothos = greenhousePlant(2, 'Pothos')
const hoya = greenhousePlant(3, 'Hoya')

/** Fern on the top shelf, spot 1, turned 3 steps; Pothos on the bottom shelf, spot 2, facing the room. */
const savedGreenhouse: Greenhouse = {
  isPublic: false,
  version: 4,
  slots: [
    { slotNumber: 1, rotationStep: 3, plant: fern },
    { slotNumber: 8, rotationStep: 0, plant: pothos },
  ],
}

/** Which plant is in which slot, and its rotation, in slot order. */
function layoutOf(store: ReturnType<typeof useGreenhouseStore>) {
  return [...store.slots]
    .sort((a, b) => a.slotNumber - b.slotNumber)
    .map((slot) => [slot.slotNumber, slot.plant.displayName, slot.rotationStep])
}

async function loadedStore(greenhouse = savedGreenhouse) {
  fetchGreenhouse.mockResolvedValue(greenhouse)
  const store = useGreenhouseStore()
  await store.load()
  return store
}

beforeEach(() => {
  setActivePinia(createPinia())
  userId.value = 'user_1'
  fetchGreenhouse.mockReset()
  putGreenhouseLayout.mockReset()
})

describe('greenhouse store', () => {
  it('keeps the greenhouse only for the collector it was loaded for', async () => {
    const store = await loadedStore()
    expect(store.greenhouse).toEqual(savedGreenhouse)
    expect(store.version).toBe(4)

    userId.value = 'user_2'
    expect(store.greenhouse).toBeNull()
    expect(store.slots).toEqual([])
  })

  it('edits a draft copy, leaving the saved layout alone', async () => {
    const store = await loadedStore()
    store.startEditing()

    expect(store.isEditing).toBe(true)
    expect(store.hasUnsavedChanges).toBe(false)
    store.remove(1)

    expect(layoutOf(store)).toEqual([[8, 'Pothos', 0]])
    expect(store.greenhouse?.slots).toHaveLength(2)
    expect(store.hasUnsavedChanges).toBe(true)
  })

  it('changes nothing while Edit layout is off', async () => {
    const store = await loadedStore()

    expect(store.place(2, hoya)).toBe(false)
    store.remove(1)

    expect(layoutOf(store)).toEqual([
      [1, 'Fern', 3],
      [8, 'Pothos', 0],
    ])
  })

  it('places a new plant in an empty slot, facing the front', async () => {
    const store = await loadedStore()
    store.startEditing()

    expect(store.place(5, hoya)).toBe(true)

    expect(layoutOf(store)).toEqual([
      [1, 'Fern', 3],
      [5, 'Hoya', 0],
      [8, 'Pothos', 0],
    ])
    expect(store.slotOfPlant.get(hoya.id)).toBe(5)
  })

  it('moves a plant already on a shelf, keeping its rotation', async () => {
    const store = await loadedStore()
    store.startEditing()

    expect(store.place(12, fern)).toBe(true)

    expect(layoutOf(store)).toEqual([
      [8, 'Pothos', 0],
      [12, 'Fern', 3],
    ])
  })

  it('refuses to place a plant in a slot that holds another one', async () => {
    const store = await loadedStore()
    store.startEditing()

    expect(store.place(8, hoya)).toBe(false)
    expect(store.move(1, 8)).toBe(false)

    expect(store.hasUnsavedChanges).toBe(false)
  })

  it('turns a plant one step at a time, wrapping round after 7', async () => {
    const store = await loadedStore()
    store.startEditing()

    expect(store.rotate(8, 'right')).toBe(7)
    expect(store.rotate(8, 'left')).toBe(0)
    expect(store.rotate(8, 'left')).toBe(1)
    expect(store.rotate(1, 'left')).toBe(4)

    expect(layoutOf(store)).toEqual([
      [1, 'Fern', 4],
      [8, 'Pothos', 1],
    ])
    expect(store.hasUnsavedChanges).toBe(true)
    expect(store.greenhouse?.slots.map((slot) => slot.rotationStep)).toEqual([3, 0])
  })

  it('brings a plant back to where it started after 8 turns the same way', async () => {
    const store = await loadedStore()
    store.startEditing()

    const steps = Array.from({ length: 8 }, () => store.rotate(1, 'right'))

    expect(steps).toEqual([2, 1, 0, 7, 6, 5, 4, 3])
    expect(store.hasUnsavedChanges).toBe(false)
  })

  it('turns nothing in an empty slot or while Edit layout is off', async () => {
    const store = await loadedStore()

    expect(store.rotate(1, 'left')).toBeNull()
    store.startEditing()
    expect(store.rotate(2, 'left')).toBeNull()

    expect(layoutOf(store)).toEqual([
      [1, 'Fern', 3],
      [8, 'Pothos', 0],
    ])
  })

  it('cancelling restores the saved layout', async () => {
    const store = await loadedStore()
    store.startEditing()
    store.place(5, hoya)
    store.place(2, pothos)
    store.remove(1)

    store.cancelEditing()

    expect(store.isEditing).toBe(false)
    expect(store.hasUnsavedChanges).toBe(false)
    expect(layoutOf(store)).toEqual([
      [1, 'Fern', 3],
      [8, 'Pothos', 0],
    ])
  })

  it('counts a draft changed back to the saved layout as having no unsaved changes', async () => {
    const store = await loadedStore()
    store.startEditing()

    store.place(3, fern)
    expect(store.hasUnsavedChanges).toBe(true)
    store.place(1, fern)
    expect(store.hasUnsavedChanges).toBe(false)
  })

  it('saves the whole draft based on the saved version, then shows the saved layout', async () => {
    const store = await loadedStore()
    const afterSave: Greenhouse = {
      ...savedGreenhouse,
      version: 5,
      slots: [{ slotNumber: 2, rotationStep: 3, plant: fern }],
    }
    putGreenhouseLayout.mockResolvedValue({ status: 'saved', greenhouse: afterSave })
    store.startEditing()
    store.place(2, fern)
    store.remove(8)

    expect(await store.save()).toBe('saved')

    expect(putGreenhouseLayout).toHaveBeenCalledWith({
      version: 4,
      slots: [{ slotNumber: 2, plantId: fern.id, rotationStep: 3 }],
    })
    expect(store.isEditing).toBe(false)
    expect(store.greenhouse).toEqual(afterSave)
  })

  it('ends Edit layout without a request when nothing changed', async () => {
    const store = await loadedStore()
    store.startEditing()

    expect(await store.save()).toBe('saved')

    expect(putGreenhouseLayout).not.toHaveBeenCalled()
    expect(store.isEditing).toBe(false)
  })

  it('shows the latest layout when the greenhouse was changed somewhere else', async () => {
    const store = await loadedStore()
    const latest: Greenhouse = { ...savedGreenhouse, version: 6, slots: [] }
    putGreenhouseLayout.mockResolvedValue({ status: 'version-conflict', greenhouse: latest })
    store.startEditing()
    store.place(5, hoya)

    expect(await store.save()).toBe('version-conflict')

    expect(store.isEditing).toBe(false)
    expect(store.greenhouse).toEqual(latest)
  })

  it('keeps the draft when the layout is refused or saving fails', async () => {
    const store = await loadedStore()
    store.startEditing()
    store.place(5, hoya)

    putGreenhouseLayout.mockResolvedValueOnce({
      status: 'invalid',
      errors: { formErrors: ['Two plants share slot 5'], fieldErrors: {} },
    })
    expect(await store.save()).toBe('invalid')
    putGreenhouseLayout.mockRejectedValueOnce(new Error('offline'))
    await expect(store.save()).rejects.toThrow('offline')

    expect(store.isEditing).toBe(true)
    expect(store.isSaving).toBe(false)
    expect(store.slotOfPlant.get(hoya.id)).toBe(5)
  })
})
