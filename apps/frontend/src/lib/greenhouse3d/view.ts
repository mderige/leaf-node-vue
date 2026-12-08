/**
 * Choosing between the 3D view and the List view of the greenhouse, and remembering the choice.
 * Plain functions, so they can be tested without a browser that shows 3D.
 */

export type GreenhouseViewMode = '3d' | 'list'

/** Why the 3D view isn't being used, when the page had to switch to the List view by itself. */
export type FallbackReason = 'no-webgl' | 'bundle-failed' | 'start-failed' | 'context-lost'

export const FALLBACK_NOTICE = '3D isn’t available on this device, so we’re showing the List view.'

/**
 * Whether the browser can create a WebGL context, which the 3D view needs. The test context is
 * released straight away, as browsers allow only a few at a time.
 */
export function canCreateWebGLContext(
  createCanvas: () => HTMLCanvasElement = () => document.createElement('canvas'),
): boolean {
  try {
    const canvas = createCanvas()
    const context = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    if (!context) return false
    context.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

/**
 * Which view to open with, in this order:
 * 1. `?view=list` in the address forces the List view;
 * 2. without WebGL, the List view;
 * 3. otherwise the view this viewer chose last, or 3D if they haven't chosen.
 */
export function chooseGreenhouseView({
  forceList,
  webglAvailable,
  remembered,
}: {
  forceList: boolean
  webglAvailable: () => boolean
  remembered: GreenhouseViewMode | null
}): { view: GreenhouseViewMode; fallback: FallbackReason | null } {
  if (forceList) return { view: 'list', fallback: null }
  if (!webglAvailable()) return { view: 'list', fallback: 'no-webgl' }
  return { view: remembered ?? '3d', fallback: null }
}

const STORAGE_KEY = 'leaf-node:greenhouse-view'

type StorageGetter = () => Pick<Storage, 'getItem' | 'setItem'>
const browserStorage: StorageGetter = () => window.localStorage

/**
 * The view this viewer chose last, or null. Storage can be turned off or full, so any failure
 * just means nothing is remembered.
 */
export function readRememberedView(
  storage: StorageGetter = browserStorage,
): GreenhouseViewMode | null {
  try {
    const value = storage().getItem(STORAGE_KEY)
    return value === '3d' || value === 'list' ? value : null
  } catch {
    return null
  }
}

export function rememberView(view: GreenhouseViewMode, storage: StorageGetter = browserStorage) {
  try {
    storage().setItem(STORAGE_KEY, view)
  } catch {
    // Not remembered this time; the page works the same.
  }
}
