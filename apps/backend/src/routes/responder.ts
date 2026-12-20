import type { Response } from 'express'
import type { z } from 'zod'

/** One answer a route can send: its HTTP code and the schema of its body. */
export interface Answer {
  code: number
  schema: z.ZodType
}

/**
 * Sends one route's answers, each with its HTTP code. `answers` lists them, so the route's
 * operation in the API's OpenAPI document (`documentAnswers`) shows exactly what it sends.
 */
export interface Sender<Body> {
  (res: Response, body: Body): void
  readonly answers: readonly Answer[]
}

/** An answer schema keyed by `status`, such as `saved | invalid | not-found`. */
type StatusAnswers = z.ZodDiscriminatedUnion<
  readonly z.ZodObject<{ status: z.ZodLiteral<string> }>[]
>
type StatusOf<Schema extends StatusAnswers> = z.output<Schema>['status']

/**
 * Makes the function a route sends its answers with:
 * - for answers keyed by `status`, a table from each status the route can send to its HTTP code,
 *   such as `{ saved: 201, invalid: 400 }`. Sending a status that isn't in the table is a type
 *   error.
 * - for an answer of one shape, its HTTP code.
 *
 * It checks each answer against its schema first, so the API never sends a shape the frontend
 * doesn't expect.
 */
export function responder<
  Schema extends StatusAnswers,
  const Codes extends { [Status in StatusOf<Schema>]?: number },
>(
  schema: Schema,
  codes: Codes & { [Key in Exclude<keyof Codes, StatusOf<Schema>>]: never },
): Sender<Extract<z.output<Schema>, { status: keyof Codes }>>
export function responder<Schema extends z.ZodType>(
  schema: Schema,
  code: number,
): Sender<z.output<Schema>>
export function responder(
  schema: z.ZodType,
  codes: number | Record<string, number>,
): Sender<{ status?: string }> {
  const answers =
    typeof codes === 'number'
      ? [{ code: codes, schema }]
      : Object.entries(codes).map(([status, code]) => ({
          code,
          schema: answerWithStatus(schema as StatusAnswers, status),
        }))
  const send = (res: Response, body: { status?: string }) => {
    const code = typeof codes === 'number' ? codes : codes[body.status ?? '']
    if (code === undefined) throw new Error(`No HTTP code for the "${body.status}" answer.`)
    res.status(code).json(schema.parse(body))
  }
  return Object.assign(send, { answers })
}

function answerWithStatus(schema: StatusAnswers, status: string) {
  const answer = schema.options.find((option) => option.shape.status.value === status)
  if (!answer) throw new Error(`The answer schema has no "${status}" status.`)
  return answer
}
