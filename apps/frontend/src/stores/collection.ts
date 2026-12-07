import { computed, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { useAuth } from '@clerk/vue'
import type {
  Plant,
  PlantCreate,
  PlantDeleteResponse,
  PlantResponse,
  PlantSaveResponse,
  PlantUpdate,
} from '@leaf-node/shared'
import { deletePlant, fetchPlant, fetchPlants, patchPlant, postPlant } from '@/api/plants'

/**
 * The signed-in collector's plants: the list for My Collection, and the plant being viewed. Both
 * are kept with the Clerk user they were fetched for, so nobody ever sees the previous
 * collector's plants after a change of account.
 */
export const useCollectionStore = defineStore('collection', () => {
  const { userId } = useAuth()

  const list = shallowRef<{ userId: string; plants: Plant[] } | null>(null)
  const viewed = shallowRef<{ userId: string; plant: Plant } | null>(null)

  /** The collector's plants, newest first; null until loaded. */
  const plants = computed(() =>
    list.value && list.value.userId === userId.value ? list.value.plants : null,
  )
  /** The plant last opened, added or saved; null until there is one. */
  const plant = computed(() =>
    viewed.value && viewed.value.userId === userId.value ? viewed.value.plant : null,
  )

  /** Keeps a plant the server returned, in the list (if loaded) and as the plant being viewed. */
  function keep(saved: Plant) {
    const owner = userId.value
    if (!owner) return
    viewed.value = { userId: owner, plant: saved }
    if (plants.value) {
      const others = plants.value.filter((other) => other.id !== saved.id)
      const isNew = others.length === plants.value.length
      list.value = {
        userId: owner,
        plants: isNew
          ? [saved, ...others]
          : plants.value.map((other) => (other.id === saved.id ? saved : other)),
      }
    }
  }

  function forget(plantId: string) {
    const owner = userId.value
    if (!owner) return
    if (plants.value) {
      list.value = { userId: owner, plants: plants.value.filter((other) => other.id !== plantId) }
    }
    if (plant.value?.id === plantId) viewed.value = null
  }

  async function loadPlants(): Promise<Plant[]> {
    const owner = userId.value
    const loaded = await fetchPlants()
    if (owner) list.value = { userId: owner, plants: loaded }
    return loaded
  }

  async function loadPlant(plantId: string): Promise<PlantResponse> {
    const answer = await fetchPlant(plantId)
    if (answer.status === 'found') keep(answer.plant)
    else forget(plantId)
    return answer
  }

  async function addPlant(newPlant: PlantCreate): Promise<PlantSaveResponse> {
    const answer = await postPlant(newPlant)
    if (answer.status === 'saved') keep(answer.plant)
    return answer
  }

  async function updatePlant(plantId: string, changes: PlantUpdate): Promise<PlantSaveResponse> {
    const answer = await patchPlant(plantId, changes)
    if (answer.status === 'saved') keep(answer.plant)
    else if (answer.status === 'not-found') forget(plantId)
    return answer
  }

  async function removePlant(plantId: string): Promise<PlantDeleteResponse> {
    const answer = await deletePlant(plantId)
    // Either way, the plant is no longer the collector's.
    forget(plantId)
    return answer
  }

  return { plants, plant, loadPlants, loadPlant, addPlant, updatePlant, removePlant }
})
