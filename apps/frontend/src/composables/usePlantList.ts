import { onScopeDispose, ref, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import type { Plant, PlantListQuery, PlantListResponse } from '@leaf-node/shared'
import { fetchPlants } from '@/api/plants'

/** How long typing has to pause before the plants are searched. */
export const PLANT_SEARCH_DELAY_MS = 300

/**
 * The signed-in collector's plants for a search, sort and filters, a page at a time. The first
 * page loads whenever the query changes; `loadMore()` adds the next. A null query loads nothing,
 * for a list that isn't showing, such as a closed dialog.
 *
 * Only the answer to the latest request is kept, so a slow answer to an earlier query never
 * replaces a newer one. The plants already shown stay until the new answer arrives.
 */
export function usePlantList(query: MaybeRefOrGetter<Omit<PlantListQuery, 'after'> | null>) {
  /** The plants shown, for the latest query answered; null until the first answer. */
  const plants = shallowRef<Plant[] | null>(null)
  /** Whether "Load more" would find more plants. */
  const hasMore = ref(false)
  /** The first page for the current query: on its way, here, or not loaded. */
  const status = ref<'loading' | 'loaded' | 'failed'>('loading')
  /** The page after the plants shown: not asked for, on its way, or not loaded. */
  const moreStatus = ref<'idle' | 'loading' | 'failed'>('idle')

  let inFlight: AbortController | null = null
  onScopeDispose(() => inFlight?.abort())

  /** Asks for a page, cancelling any earlier request; null if a newer request cancels this one. */
  async function request(after?: string): Promise<PlantListResponse | null> {
    inFlight?.abort()
    const current = toValue(query)
    if (!current) return null
    const controller = new AbortController()
    inFlight = controller
    try {
      const answer = await fetchPlants({ ...current, after }, controller.signal)
      return controller.signal.aborted ? null : answer
    } catch (error) {
      if (controller.signal.aborted) return null
      throw error
    }
  }

  /** Loads the first page again, replacing the plants shown. */
  async function reload() {
    status.value = 'loading'
    moreStatus.value = 'idle'
    try {
      const answer = await request()
      if (!answer) return
      if (answer.status !== 'found') throw new Error(`The plant list answered "${answer.status}"`)
      plants.value = answer.plants
      hasMore.value = answer.hasMore
      status.value = 'loaded'
    } catch (error) {
      console.error(error)
      status.value = 'failed'
    }
  }

  /** Adds the next page, continuing from the last plant shown. */
  async function loadMore() {
    const shown = plants.value
    const last = shown?.[shown.length - 1]
    if (!shown || !last || !hasMore.value) return
    moreStatus.value = 'loading'
    try {
      const answer = await request(last.id)
      if (!answer) return
      // The last plant shown was deleted meanwhile, so the list can't continue from it.
      if (answer.status === 'not-found') return await reload()
      if (answer.status !== 'found') throw new Error(`The plant list answered "${answer.status}"`)
      plants.value = [...shown, ...answer.plants]
      hasMore.value = answer.hasMore
      moreStatus.value = 'idle'
    } catch (error) {
      console.error(error)
      moreStatus.value = 'failed'
    }
  }

  // Compared as text, so a new query object asking for the same plants doesn't reload them.
  watch(
    () => JSON.stringify(toValue(query)),
    () => {
      if (toValue(query)) void reload()
      else inFlight?.abort()
    },
    { immediate: true },
  )

  return { plants, hasMore, status, moreStatus, reload, loadMore }
}
