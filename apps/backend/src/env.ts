import { z } from 'zod'

/** A PostgreSQL connection string, such as `postgres://user:password@localhost:5432/db`. */
export const databaseUrlSchema = z.url({ protocol: /^postgres(ql)?$/ })

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: databaseUrlSchema,
  // clerkMiddleware() reads both Clerk keys from the environment itself; they're checked here so a
  // missing key stops the server at startup instead of failing on the first request.
  CLERK_PUBLISHABLE_KEY: z.string().startsWith('pk_'),
  CLERK_SECRET_KEY: z.string().startsWith('sk_'),
  CLERK_WEBHOOK_SIGNING_SECRET: z.string().startsWith('whsec_'),
  // The frontend's origin. Session tokens issued anywhere else are rejected.
  FRONTEND_ORIGIN: z.url().default('http://localhost:5173'),
})

export type Env = z.infer<typeof envSchema>

/** Reads and validates the backend's environment variables (see `.env.example`). */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source)
  if (!result.success) {
    throw new Error(
      `Invalid environment variables (see apps/backend/.env.example):\n${z.prettifyError(result.error)}`,
    )
  }
  return result.data
}
