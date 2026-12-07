import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { watchDebounced } from '@vueuse/core'
import { SPECIES_SEARCH_MAX_LENGTH, type SpeciesSummary } from '@leaf-node/shared'
import { searchSpecies } from '@/api/species'

/** How long typing has to pause before the species list is searched. */
export const SPECIES_SEARCH_DELAY_MS = 250

export type SpeciesSearchStatus =
  /** Nothing typed. */
  | 'empty'
  /** Waiting for typing to pause, or for the server's answer. */
  | 'searching'
  | 'done'
  /** The server couldn't be asked. */
  | 'failed'

/**
 * Searches the shared species list as the collector types, once typing pauses. Only the answer
 * for the latest text is kept, so a slow answer to earlier text never replaces a newer one.
 */
export function useSpeciesSearch(term: Ref<string>) {
  const settled = ref(term.value.trim())
  watchDebounced(term, (value) => (settled.value = value.trim()), {
    debounce: SPECIES_SEARCH_DELAY_MS,
  })

  // The latest answer, and the text it's for.
  const answer = shallowRef<{ query: string; species: SpeciesSummary[] | 'failed' } | null>(null)
  let inFlight: AbortController | null = null

  watch(settled, async (query) => {
    inFlight?.abort()
    inFlight = null
    if (query === '') return

    const controller = new AbortController()
    inFlight = controller
    try {
      const species = await searchSpecies(
        query.slice(0, SPECIES_SEARCH_MAX_LENGTH),
        controller.signal,
      )
      if (!controller.signal.aborted) answer.value = { query, species }
    } catch (error) {
      if (controller.signal.aborted) return
      console.error(error)
      answer.value = { query, species: 'failed' }
    }
  })

  const status = computed((): SpeciesSearchStatus => {
    const query = term.value.trim()
    if (query === '') return 'empty'
    if (query !== settled.value || answer.value?.query !== query) return 'searching'
    return answer.value.species === 'failed' ? 'failed' : 'done'
  })

  /** The matches for what's typed now; empty while searching. */
  const results = computed((): SpeciesSummary[] => {
    const species = answer.value?.species
    return status.value === 'done' && Array.isArray(species) ? species : []
  })

  return { results, status }
}
