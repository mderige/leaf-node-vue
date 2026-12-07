import { expect, type Page } from '@playwright/test'
import { clerk } from '@clerk/testing/playwright'

/**
 * The collector the end-to-end tests sign in as: a user of the Clerk development instance, with a
 * profile in the local database. `global.setup.ts` makes sure both exist.
 *
 * The `+clerk_test` address is one of Clerk's test addresses: it never receives email.
 */
export const E2E_COLLECTOR = {
  email: 'leaf-node-e2e+clerk_test@example.com',
  /** The username in Clerk, which sign-up requires. */
  clerkUsername: 'leaf_node_e2e',
  /** The username of the Leaf Node profile. */
  username: 'leaf-node-e2e',
}

/** Where the API runs in development; the Vite dev server proxies `/api` to it. */
export const API_ORIGIN = 'http://localhost:3000'

/** Signs in as the e2e collector, ready to use private pages. */
export async function signInAsCollector(page: Page) {
  // Clerk must have loaded, on a page that doesn't need signing in, before signing in.
  await page.goto('/discover')
  await clerk.signIn({ page, emailAddress: E2E_COLLECTOR.email })
  await ensureUsername(page)
}

/** Calls our API from the page, with the signed-in collector's session token. */
export async function callApi<T>(
  page: Page,
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; json: T }> {
  return page.evaluate(
    async ({ method, path, body }) => {
      const token = await window.Clerk.session?.getToken()
      const init: RequestInit = { method, headers: { Authorization: `Bearer ${token}` } }
      if (body !== undefined) {
        init.headers = { ...init.headers, 'Content-Type': 'application/json' }
        init.body = JSON.stringify(body)
      }
      const response = await fetch(`/api${path}`, init)
      return { status: response.status, json: await response.json() }
    },
    { method, path, body },
  )
}

/** A stored photo file, as the API serves it to the plant's owner. */
export async function fetchPhotoFile(page: Page, url: string) {
  const file = await page.evaluate(async (url) => {
    const token = await window.Clerk.session?.getToken()
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    return {
      status: response.status,
      contentType: response.headers.get('content-type'),
      cacheControl: response.headers.get('cache-control'),
      bytes: [...new Uint8Array(await response.arrayBuffer())],
    }
  }, url)
  return { ...file, bytes: Uint8Array.from(file.bytes) }
}

/** The collector chooses their username once; private pages need one. */
async function ensureUsername(page: Page) {
  type Me = { status: string; profile?: { username: string | null } }
  const me = await callApi<Me>(page, 'GET', '/me')
  expect(me.json.status, 'The e2e collector has no profile: did global setup run?').toBe('ready')
  if (me.json.profile?.username) return

  await callApi(page, 'POST', '/me/username', {
    username: E2E_COLLECTOR.username,
    temperatureUnit: 'celsius',
  })
  // Another browser's tests may have chosen it at the same moment: either way, it's set now.
  const after = await callApi<Me>(page, 'GET', '/me')
  expect(after.json.profile?.username).toBe(E2E_COLLECTOR.username)
}

/** Adds a plant to the e2e collector's collection, and returns its id. */
export async function createPlant(page: Page, nickname: string): Promise<string> {
  const found = await callApi<{ species: { id: string }[] }>(page, 'GET', '/species?q=Monstera')
  const speciesId = found.json.species[0]?.id
  expect(speciesId, 'No species found: has the species list been migrated?').toBeTruthy()

  type Saved = { status: string; plant: { id: string } }
  const created = await callApi<Saved>(page, 'POST', '/plants', { speciesId, nickname })
  expect(created.status).toBe(201)
  return created.json.plant.id
}

/** Deletes one of the e2e collector's plants, with its photos. */
export async function deletePlant(page: Page, plantId: string) {
  const deleted = await callApi(page, 'DELETE', `/plants/${plantId}`)
  expect(deleted.status).toBe(200)
}
