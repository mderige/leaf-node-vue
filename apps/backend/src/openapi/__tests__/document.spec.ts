import { readFileSync } from 'node:fs'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { createTestDatabase } from '../../testing/database.ts'
import { createTestApp } from '../../testing/fixtures.ts'
import { createOpenApiDocument, serializeOpenApiDocument } from '../document.ts'

vi.mock('@clerk/express', () => import('../../testing/fakeClerk.ts'))

const { db, close } = await createTestDatabase()
afterAll(() => close())

/** Routes the document leaves out on purpose: only Clerk calls the webhook. */
const UNDOCUMENTED = ['GET /api/health', 'POST /api/webhooks/clerk']

interface Layer {
  rawPath?: unknown
  route?: { path: string; methods: Record<string, boolean> }
  handle: { stack?: Layer[] }
}

/** Every route the app answers, as "METHOD /path" with OpenAPI's `{param}` placeholders. */
function registeredRoutes(): string[] {
  const app = createTestApp(db) as unknown as { router: { stack: Layer[] } }
  const walk = (stack: Layer[], prefix: string): string[] =>
    stack.flatMap((layer) => {
      if (layer.route) {
        const path = `${prefix}${layer.route.path}`.replace(/:(\w+)/g, '{$1}')
        return Object.keys(layer.route.methods).map((method) => `${method.toUpperCase()} ${path}`)
      }
      if (layer.handle.stack) {
        const mount =
          typeof layer.rawPath === 'string' && layer.rawPath !== '/' ? layer.rawPath : ''
        return walk(layer.handle.stack, `${prefix}${mount}`)
      }
      return []
    })
  return walk(app.router.stack, '')
}

function documentedOperations(): string[] {
  const { paths = {} } = createOpenApiDocument()
  return Object.entries(paths).flatMap(([path, item]) =>
    Object.keys(item ?? {}).map((method) => `${method.toUpperCase()} ${path}`),
  )
}

describe('the OpenAPI document', () => {
  it('matches the committed openapi.json', () => {
    const committed = readFileSync(new URL('../../../openapi.json', import.meta.url), 'utf8')
    expect(
      committed === serializeOpenApiDocument(),
      'openapi.json is out of date: run `npm run api:document`',
    ).toBe(true)
  })

  it('describes every route the API answers, and nothing else', () => {
    const routes = registeredRoutes()
    expect(routes).toEqual(expect.arrayContaining(UNDOCUMENTED))
    const documented = routes.filter((route) => !UNDOCUMENTED.includes(route))
    expect(documentedOperations().sort()).toEqual(documented.sort())
  })

  it('names each operation once', () => {
    const { paths = {} } = createOpenApiDocument()
    const ids = Object.values(paths).flatMap((item) =>
      Object.values(item ?? {}).map(
        (operation) => (operation as { operationId?: string }).operationId,
      ),
    )
    expect(ids).not.toContain(undefined)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('leaves answers open to new fields, and keeps requests closed', () => {
    const { components = {} } = createOpenApiDocument()
    const schemas = components.schemas ?? {}
    expect(schemas.Plant).not.toHaveProperty('additionalProperties')
    expect(schemas.PlantCreate).toHaveProperty('additionalProperties', false)
  })
})
