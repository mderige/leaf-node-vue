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

/** Fails unless the status is OK or one of those that still carry a well-formed answer. */
export function check(response: Response, request: string, answered: number[] = []) {
  if (!response.ok && !answered.includes(response.status)) {
    throw new Error(`${request} failed with status ${response.status}`)
  }
}

export function jsonBody(method: string, body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
}
