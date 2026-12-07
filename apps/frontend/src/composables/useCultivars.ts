import { computed, shallowRef, watch, type Ref } from 'vue'
import type { Cultivar } from '@leaf-node/shared'
import { fetchCultivars } from '@/api/species'

export type CultivarsStatus = 'no-species' | 'loading' | 'loaded' | 'failed'

/**
 * The cultivars of the chosen species, loaded whenever the species changes. Only the answer for
 * the species chosen now is ever shown.
 */
export function useCultivars(speciesId: Ref<string | null>) {
  const answer = shallowRef<{ speciesId: string; cultivars: Cultivar[] | 'failed' } | null>(null)
  let inFlight: AbortController | null = null

  watch(
    speciesId,
    async (id) => {
      inFlight?.abort()
      inFlight = null
      if (!id) return

      const controller = new AbortController()
      inFlight = controller
      try {
        const cultivars = await fetchCultivars(id, controller.signal)
        if (!controller.signal.aborted) answer.value = { speciesId: id, cultivars }
      } catch (error) {
        if (controller.signal.aborted) return
        console.error(error)
        answer.value = { speciesId: id, cultivars: 'failed' }
      }
    },
    { immediate: true },
  )

  const status = computed((): CultivarsStatus => {
    if (!speciesId.value) return 'no-species'
    if (answer.value?.speciesId !== speciesId.value) return 'loading'
    return answer.value.cultivars === 'failed' ? 'failed' : 'loaded'
  })

  const cultivars = computed((): Cultivar[] => {
    const loaded = answer.value?.cultivars
    return status.value === 'loaded' && Array.isArray(loaded) ? loaded : []
  })

  return { cultivars, status }
}
