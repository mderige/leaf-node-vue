import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import type {
  Plant,
  PlantDeleteResponse,
  PlantResponse,
  PlantSaveResponse,
} from '@leaf-node/shared'
import { samplePlant } from '@/__tests__/plantFixtures'
import { useCollectionStore } from '../collection'

const { fetchPlants, fetchPlant, postPlant, patchPlant, deletePlant } = vi.hoisted(() => ({
  fetchPlants: vi.fn<() => Promise<Plant[]>>(),
  fetchPlant: vi.fn<() => Promise<PlantResponse>>(),
  postPlant: vi.fn<() => Promise<PlantSaveResponse>>(),
  patchPlant: vi.fn<() => Promise<PlantSaveResponse>>(),
  deletePlant: vi.fn<() => Promise<PlantDeleteResponse>>(),
}))
vi.mock('@/api/plants', () => ({ fetchPlants, fetchPlant, postPlant, patchPlant, deletePlant }))

// Clerk's auth state, as useAuth() exposes it.
const userId = ref<string | null | undefined>('user_1')
vi.mock('@clerk/vue', () => ({ useAuth: () => ({ userId }) }))

const first = samplePlant({ id: '00000000-0000-4000-8000-000000000001', nickname: 'First' })
const second = samplePlant({ id: '00000000-0000-4000-8000-000000000002', nickname: 'Second' })

beforeEach(() => {
  setActivePinia(createPinia())
  userId.value = 'user_1'
  for (const mock of [fetchPlants, fetchPlant, postPlant, patchPlant, deletePlant]) mock.mockReset()
})

describe('collection store', () => {
  it('keeps the plants only for the collector they were loaded for', async () => {
    fetchPlants.mockResolvedValue([first, second])
    const collection = useCollectionStore()

    expect(collection.plants).toBeNull()
    await collection.loadPlants()
    expect(collection.plants).toEqual([first, second])

    userId.value = 'user_2'
    expect(collection.plants).toBeNull()
  })

  it('adds a new plant to the top of the list and opens it', async () => {
    fetchPlants.mockResolvedValue([first])
    postPlant.mockResolvedValue({ status: 'saved', plant: second })
    const collection = useCollectionStore()
    await collection.loadPlants()

    await collection.addPlant({ speciesId: second.species.id })

    expect(collection.plants).toEqual([second, first])
    expect(collection.plant).toEqual(second)
  })

  it('replaces a saved plant in place', async () => {
    const renamed = { ...first, nickname: 'Renamed' }
    fetchPlants.mockResolvedValue([second, first])
    patchPlant.mockResolvedValue({ status: 'saved', plant: renamed })
    const collection = useCollectionStore()
    await collection.loadPlants()

    await collection.updatePlant(first.id, { nickname: 'Renamed' })

    expect(collection.plants).toEqual([second, renamed])
    expect(collection.plant).toEqual(renamed)
  })

  it('forgets a removed plant, or one that is no longer found', async () => {
    fetchPlants.mockResolvedValue([first, second])
    fetchPlant.mockResolvedValue({ status: 'found', plant: first })
    deletePlant.mockResolvedValue({ status: 'deleted' })
    const collection = useCollectionStore()
    await collection.loadPlants()
    await collection.loadPlant(first.id)

    await collection.removePlant(first.id)
    expect(collection.plants).toEqual([second])
    expect(collection.plant).toBeNull()

    fetchPlant.mockResolvedValue({ status: 'not-found' })
    await collection.loadPlant(second.id)
    expect(collection.plants).toEqual([])
  })
})
