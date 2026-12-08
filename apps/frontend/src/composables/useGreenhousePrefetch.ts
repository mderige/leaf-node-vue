import { useAuth } from '@clerk/vue'
import { prefetchModelFiles, shouldPrefetch } from '@/lib/greenhouse3d/prefetch'
import { reportProblem } from '@/lib/monitoring'
import { useGreenhouseStore } from '@/stores/greenhouse'

/**
 * Prefetches the 3D view when the collector shows they may open it, by hovering over or focusing
 * the Greenhouse link: the 3D bundle, and the plant models their layout uses (from the greenhouse
 * already loaded, or after loading it). It runs once, in the background: navigation never waits
 * for it, and on a touch-only device it does nothing.
 */
export function useGreenhousePrefetch() {
  const { isSignedIn } = useAuth()
  const store = useGreenhouseStore()
  let started = false

  async function run() {
    const scene = import('@/components/greenhouse/scene/GreenhouseScene.vue')
    const greenhouse = store.greenhouse ?? (isSignedIn.value ? await store.load() : null)
    if (greenhouse) prefetchModelFiles(greenhouse.slots)
    await scene
  }

  function prefetch(event: Event) {
    if (started || !shouldPrefetch(event)) return
    started = true
    run().catch((error: unknown) => {
      // Only a head start: the page loads everything itself if this fails, so try again later.
      started = false
      reportProblem('Prefetching the 3D greenhouse failed', {
        error,
        tags: { feature: 'greenhouse-3d', reason: 'prefetch-failed' },
      })
    })
  }

  return { prefetch }
}
