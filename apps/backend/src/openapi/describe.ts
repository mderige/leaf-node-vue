import { STATUS_CODES } from 'node:http'
import { z } from 'zod'
import type { ZodOpenApiResponsesObject } from 'zod-openapi'
import type { Answer } from '../routes/responder.ts'

// Pieces each router file uses to describe its operations for the API's OpenAPI document
// (`document.ts`).

/**
 * An operation's answers, from the senders it answers with: the route's own (`responder`) and its
 * guard's (`requireProfile` and the like). Each HTTP code lists only the answers sent with it.
 */
export function documentAnswers(
  ...senders: { readonly answers: readonly Answer[] }[]
): ZodOpenApiResponsesObject {
  const byCode = new Map<number, z.ZodType[]>()
  for (const { code, schema } of senders.flatMap((sender) => sender.answers)) {
    const schemas = byCode.get(code) ?? []
    if (!schemas.includes(schema)) schemas.push(schema)
    byCode.set(code, schemas)
  }
  return Object.fromEntries(
    [...byCode]
      .sort(([a], [b]) => a - b)
      .map(([code, schemas]) => [
        code,
        {
          description: STATUS_CODES[code] ?? String(code),
          content: { 'application/json': { schema: oneOf(schemas) } },
        },
      ]),
  )
}

function oneOf(schemas: z.ZodType[]): z.ZodType {
  const [first, ...rest] = schemas
  if (!first) throw new Error('An HTTP code needs at least one answer.')
  if (rest.length === 0) return first
  const keyedByStatus = schemas.every(
    (schema) => schema instanceof z.ZodObject && 'status' in schema.shape,
  )
  return keyedByStatus
    ? z.discriminatedUnion('status', schemas as [z.ZodObject, ...z.ZodObject[]])
    : z.union(schemas as [z.ZodType, ...z.ZodType[]])
}

/** A JSON request body, parsed with `schema`. */
export function jsonBody(schema: z.ZodType) {
  return { required: true, content: { 'application/json': { schema } } }
}

/** The `:plantId` in the path of every route about one plant. */
export const plantPath = z.object({ plantId: z.uuid() })
