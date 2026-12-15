import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import type { PlantDeleteResponse, PlantResponse, PlantSaveResponse } from '@leaf-node/shared'
import { samplePlant } from '@/__tests__/plantFixtures'
import { useCollectionStore } from '../collection'

const { fetchPlant, postPlant, patchPlant, deletePlant } = vi.hoisted(() => ({
  fetchPlant: vi.fn<() => Promise<PlantResponse>>(),
  postPlant: vi.fn<() => Promise<PlantSaveResponse>>(),
  patchPlant: vi.fn<() => Promise<PlantSaveResponse>>(),
  deletePlant: vi.fn<() => Promise<PlantDeleteResponse>>(),
}))
vi.mock('@/api/plants', () => ({ fetchPlant, postPlant, patchPlant, deletePlant }))

// Clerk's auth state, as useAuth() exposes it.
const userId = ref<string | null | undefined>('user_1')
vi.mock('@clerk/vue', () => ({ useAuth: () => ({ userId }) }))

const first = samplePlant({ id: '00000000-0000-4000-8000-000000000001', nickname: 'First' })
const second = samplePlant({ id: '00000000-0000-4000-8000-000000000002', nickname: 'Second' })

beforeEach(() => {
  setActivePinia(createPinia())
  userId.value = 'user_1'
  for (const mock of [fetchPlant, postPlant, patchPlant, deletePlant]) mock.mockReset()
})

describe('collection store', () => {
  it('keeps the plant being viewed only for the collector it was loaded for', async () => {
    fetchPlant.mockResolvedValue({ status: 'found', plant: first })
    const collection = useCollectionStore()

    expect(collection.plant).toBeNull()
    await collection.loadPlant(first.id)
    expect(collection.plant).toEqual(first)

    userId.value = 'user_2'
    expect(collection.plant).toBeNull()
  })

  it('opens a plant once it is added', async () => {
    postPlant.mockResolvedValue({ status: 'saved', plant: second })
    const collection = useCollectionStore()

    await collection.addPlant({ speciesId: second.species.id })

    expect(collection.plant).toEqual(second)
  })

  it('keeps a saved plant as the plant being viewed', async () => {
    const renamed = { ...first, nickname: 'Renamed' }
    fetchPlant.mockResolvedValue({ status: 'found', plant: first })
    patchPlant.mockResolvedValue({ status: 'saved', plant: renamed })
    const collection = useCollectionStore()
    await collection.loadPlant(first.id)

    await collection.updatePlant(first.id, { nickname: 'Renamed' })

    expect(collection.plant).toEqual(renamed)
  })

  it('forgets a removed plant, or one that is no longer found', async () => {
    fetchPlant.mockResolvedValue({ status: 'found', plant: first })
    deletePlant.mockResolvedValue({ status: 'deleted' })
    const collection = useCollectionStore()
    await collection.loadPlant(first.id)

    await collection.removePlant(first.id)
    expect(collection.plant).toBeNull()

    await collection.loadPlant(first.id)
    fetchPlant.mockResolvedValue({ status: 'not-found' })
    await collection.loadPlant(first.id)
    expect(collection.plant).toBeNull()
  })
})
