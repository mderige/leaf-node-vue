import { writeFileSync } from 'node:fs'
import { serializeOpenApiDocument } from './document.ts'

// `npm run api:document`: writes the API's OpenAPI document to `apps/backend/openapi.json`.
const path = new URL('../../openapi.json', import.meta.url)
writeFileSync(path, serializeOpenApiDocument())
console.log(`Wrote ${path.pathname}`)
