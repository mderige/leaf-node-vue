import { getToken } from '@clerk/vue'

/**
 * Calls the Leaf Node API with the signed-in collector's Clerk session token, if there is one.
 * Requests go to `/api` on the app's own origin; in development Vite proxies them to the backend.
 */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getToken()
  const headers = new Headers(init.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  return fetch(`/api${path}`, { ...init, headers })
}
