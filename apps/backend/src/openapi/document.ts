import { createDocument } from 'zod-openapi'
import { careLogPaths } from '../routes/careLog.ts'
import { greenhousePaths } from '../routes/greenhouse.ts'
import { mePaths } from '../routes/me.ts'
import { photoFilesPaths } from '../routes/photoFiles.ts'
import { photosPaths } from '../routes/photos.ts'
import { plantsPaths } from '../routes/plants.ts'
import { profilePaths } from '../routes/profile.ts'
import { speciesPaths } from '../routes/species.ts'
import { usernamePaths } from '../routes/username.ts'

/**
 * The API's OpenAPI document: the contract between the API and its clients. Each router file
 * describes its own operations, beside its handlers, with the schemas they parse and send.
 * `npm run api:document` writes it to `openapi.json`. Clerk's webhook (only Clerk calls it) and
 * `/api/health` are left out.
 */
export function createOpenApiDocument() {
  return createDocument(
    {
      openapi: '3.1.0',
      info: {
        title: 'Leaf Node API',
        version: '0.0.0',
        description:
          'Every operation needs the signed-in collector’s Clerk session token. Answers can gain fields: clients ignore the ones they don’t know. Requests with a field the API doesn’t know are refused.',
      },
      security: [{ clerkSession: [] }],
      components: {
        securitySchemes: { clerkSession: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      },
      paths: {
        ...mePaths,
        ...usernamePaths,
        ...profilePaths,
        ...speciesPaths,
        ...plantsPaths,
        ...photosPaths,
        ...photoFilesPaths,
        ...careLogPaths,
        ...greenhousePaths,
      },
    },
    {
      // Zod closes every answer to extra fields (`additionalProperties: false`). The document
      // leaves answers open, so a field added later doesn't break clients that check answers
      // against it. Requests stay closed: the API refuses fields it doesn't know.
      override: ({ jsonSchema, io }) => {
        if (io === 'output' && jsonSchema.additionalProperties === false) {
          delete jsonSchema.additionalProperties
        }
      },
    },
  )
}

/** The document as `openapi.json` holds it. */
export function serializeOpenApiDocument() {
  return `${JSON.stringify(createOpenApiDocument(), null, 2)}\n`
}
