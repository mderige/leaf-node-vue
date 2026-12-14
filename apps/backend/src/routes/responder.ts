import type { Response } from 'express'
import type { z } from 'zod'

/**
 * Makes the function a route sends one kind of answer with. It checks each answer against the
 * answer's shared schema first, so the API never sends a shape the frontend doesn't expect.
 */
export function responder<Schema extends z.ZodType>(schema: Schema) {
  return (res: Response, status: number, body: z.infer<Schema>) => {
    res.status(status).json(schema.parse(body))
  }
}
