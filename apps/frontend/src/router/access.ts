import type {
  LocationQueryValue,
  RouteLocationRaw,
  RouteMeta,
  RouteRecordNameGeneric,
} from 'vue-router'
import type { MeResponse } from '@leaf-node/shared'

/** The parts of a route location that access decisions look at. */
interface Destination {
  name?: RouteRecordNameGeneric | null
  fullPath: string
  meta: RouteMeta
}

/**
 * Decides whether a visitor may open a route, or where to send them instead. Routes are private
 * unless their meta says `public: true`. `me` is the backend's "who am I" answer for the visitor.
 */
export function decideAccess(to: Destination, me: MeResponse): true | RouteLocationRaw {
  if (to.meta.public) return true
  // Clerk's sign-in comes back to `redirect_url` once the collector has signed in.
  if (me.status === 'signed-out') return { name: 'sign-in', query: { redirect_url: to.fullPath } }
  if (me.status === 'profile-pending' && to.name !== 'setting-up') {
    return { name: 'setting-up', query: { redirect_url: to.fullPath } }
  }
  return true
}

/**
 * Where to continue to from a `redirect_url` query value. Only addresses on this site are
 * followed, so a crafted link can't send someone elsewhere; anything else goes to Discover.
 */
export function continueTo(
  redirectUrl: LocationQueryValue | LocationQueryValue[] | undefined,
): RouteLocationRaw {
  const value = Array.isArray(redirectUrl) ? redirectUrl[0] : redirectUrl
  if (value) {
    try {
      const url = new URL(value, window.location.origin)
      if (url.origin === window.location.origin) return url.pathname + url.search + url.hash
    } catch {
      // Not a valid URL: fall back to Discover.
    }
  }
  return { name: 'discover' }
}
