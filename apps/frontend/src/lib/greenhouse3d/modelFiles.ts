import type { GreenhouseSlot, ModelKey } from '@leaf-node/shared'
import climbingUrl from '@/assets/models/climbing.glb?url'
import clumpingUrl from '@/assets/models/clumping.glb?url'
import defaultUrl from '@/assets/models/default.glb?url'
import rosetteUrl from '@/assets/models/rosette.glb?url'
import trailingUrl from '@/assets/models/trailing.glb?url'
import uprightUrl from '@/assets/models/upright.glb?url'

/**
 * Where each plant model's file is served. Imported through Vite, so the production build gives
 * each file a content-hashed name (such as `trailing-3f9a1c2b.glb`), which browsers and the CDN
 * can cache for good. No Three.js here, so pages outside the 3D view can use it to prefetch.
 */
export const MODEL_URLS: Readonly<Record<ModelKey, string>> = {
  upright: uprightUrl,
  trailing: trailingUrl,
  climbing: climbingUrl,
  rosette: rosetteUrl,
  clumping: clumpingUrl,
  default: defaultUrl,
}

/** The models a layout uses, each once, in slot order. */
export function modelKeysInLayout(slots: readonly GreenhouseSlot[]): ModelKey[] {
  return [...new Set(slots.map((slot) => slot.plant.modelKey))]
}
