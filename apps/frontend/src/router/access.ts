import type {
  LocationQuery,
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
  query: LocationQuery
  meta: RouteMeta
}

/**
 * Decides whether a visitor may open a route, or where to send them instead. Routes are private
 * unless their meta says `public: true`. `me` is the backend's "who am I" answer for the visitor.
 *
 * A private route needs a signed-in collector with a profile and a username. Each step that's
 * missing has its own screen, which continues to the requested page (`redirect_url`) when done.
 * Public pages are open to visitors, but a signed-in collector chooses a username before using
 * them too, apart from the pages marked `beforeUsername` (sign-in, sign-up and the legal pages).
 */
export function decideAccess(to: Destination, me: MeResponse): true | RouteLocationRaw {
  if (to.meta.public) {
    const needsUsername = me.status === 'ready' && me.profile.username === null
    return needsUsername && !to.meta.beforeUsername
      ? { name: 'choose-username', query: { redirect_url: to.fullPath } }
      : true
  }
  // Clerk's sign-in comes back to `redirect_url` once the collector has signed in.
  if (me.status === 'signed-out') return { name: 'sign-in', query: { redirect_url: to.fullPath } }
  if (me.status === 'profile-pending') {
    return to.name === 'setting-up'
      ? true
      : { name: 'setting-up', query: { redirect_url: to.fullPath } }
  }

  const hasUsername = me.profile.username !== null
  // The username can't change, so the screen for choosing it is only for collectors without one.
  if (to.name === 'choose-username') return hasUsername ? continueTo(to.query.redirect_url) : true
  // The setting-up screen can still be open as the profile arrives; it moves on by itself.
  if (!hasUsername && to.name !== 'setting-up') {
    return { name: 'choose-username', query: { redirect_url: to.fullPath } }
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
