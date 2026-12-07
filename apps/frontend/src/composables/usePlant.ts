import { computed, ref, watch, type Ref } from 'vue'
import { useCollectionStore } from '@/stores/collection'

export type PlantStatus = 'loading' | 'found' | 'not-found' | 'failed'

/**
 * One of the collector's plants, by id, through the collection store. A plant the store already
 * holds (just added or saved) shows straight away while it's fetched again. "not-found" covers
 * plants that don't exist and other collectors' plants alike.
 */
export function usePlant(plantId: Ref<string>) {
  const collection = useCollectionStore()
  const status = ref<PlantStatus>('loading')

  async function load() {
    const id = plantId.value
    status.value = collection.plant?.id === id ? 'found' : 'loading'
    try {
      const answer = await collection.loadPlant(id)
      if (plantId.value === id) status.value = answer.status
    } catch (error) {
      console.error(error)
      if (plantId.value === id && status.value !== 'found') status.value = 'failed'
    }
  }

  watch(plantId, load, { immediate: true })

  const plant = computed(() =>
    collection.plant && collection.plant.id === plantId.value ? collection.plant : null,
  )

  return { plant, status, reload: load }
}
