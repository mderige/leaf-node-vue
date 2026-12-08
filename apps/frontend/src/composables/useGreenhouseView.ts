import { computed, ref } from 'vue'
import { reportProblem } from '@/lib/monitoring'
import {
  canCreateWebGLContext,
  chooseGreenhouseView,
  FALLBACK_NOTICE,
  readRememberedView,
  rememberView,
  type FallbackReason,
  type GreenhouseViewMode,
} from '@/lib/greenhouse3d/view'

/**
 * Which view of the greenhouse the page shows: the 3D view, or the List view of cards. Opens with
 * `chooseGreenhouseView`'s choice and remembers the collector's own choices. If 3D can't run
 * (no WebGL, or the 3D view fails to load, fails to start or loses its graphics), it switches to
 * the List view for the rest of the visit, says why, and reports it.
 */
export function useGreenhouseView({
  forceList,
  detectWebGL = canCreateWebGLContext,
}: {
  /** `?view=list` in the address. */
  forceList: boolean
  detectWebGL?: () => boolean
}) {
  let webglChecked: boolean | null = null
  const webglAvailable = () => (webglChecked ??= detectWebGL())

  const initial = chooseGreenhouseView({
    forceList,
    webglAvailable,
    remembered: readRememberedView(),
  })
  const view = ref<GreenhouseViewMode>(initial.view)
  const fallbackReason = ref<FallbackReason | null>(null)

  /** Switches to the List view because 3D can't run, for the rest of this visit. */
  function fallBack(reason: FallbackReason, error?: unknown) {
    if (fallbackReason.value) return
    fallbackReason.value = reason
    view.value = 'list'
    reportProblem('The greenhouse fell back to the List view', {
      error,
      tags: { feature: 'greenhouse-3d', reason },
    })
  }

  if (initial.fallback) fallBack(initial.fallback)

  /** Whether the 3D view can be chosen now. */
  const can3d = computed(() => fallbackReason.value === null)
  const notice = computed(() => (fallbackReason.value ? FALLBACK_NOTICE : null))

  /** The collector's own choice, remembered for their next visit. */
  function choose(next: GreenhouseViewMode) {
    if (next === '3d') {
      if (!can3d.value) return
      // A `?view=list` visit hasn't checked for WebGL yet.
      if (!webglAvailable()) return fallBack('no-webgl')
    }
    view.value = next
    rememberView(next)
  }

  /** Shows a view for now, without remembering it, as when Edit layout moves to the List view. */
  function show(next: GreenhouseViewMode) {
    if (next === '3d' && !can3d.value) return
    view.value = next
  }

  return { view, can3d, notice, choose, show, fallBack }
}
