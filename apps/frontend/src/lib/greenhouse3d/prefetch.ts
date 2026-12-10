import type { GreenhouseSlot } from '@leaf-node/shared'
import { MODEL_URLS, modelKeysInLayout } from './modelFiles'

/**
 * Prefetching for the 3D view: when the pointer rests on the Greenhouse link, or the keyboard
 * focuses it, the browser can fetch the 3D bundle and the layout's plant models while it's idle,
 * so the view opens faster. No Three.js here: this runs on every page.
 */

/**
 * Whether a hover or focus should prefetch: not on a touch-only device, where there's no hover to
 * give us notice (a tap goes straight to the page), and not for a touch that the browser reports
 * as a pointer entering.
 */
export function shouldPrefetch(
  event: Event,
  hasHover = typeof matchMedia === 'function' && matchMedia('(any-hover: hover)').matches,
): boolean {
  if (!hasHover) return false
  return !('pointerType' in event && event.pointerType === 'touch')
}

const prefetched = new Set<string>()

/**
 * Asks the browser to fetch the layout's plant models when it's idle (`<link rel="prefetch">`),
 * each file once per visit. The 3D view then finds them in the browser's cache.
 */
export function prefetchModelFiles(slots: readonly GreenhouseSlot[]) {
  for (const key of modelKeysInLayout(slots)) {
    const url = MODEL_URLS[key]
    if (prefetched.has(url)) continue
    prefetched.add(url)
    const link = document.createElement('link')
    link.rel = 'prefetch'
    link.href = url
    document.head.append(link)
  }
}

/** Forgets which files were prefetched; for tests. */
export function resetPrefetchedModelFiles() {
  prefetched.clear()
}
