import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'

const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url))

/**
 * A fresh in-memory Postgres (PGlite) with the app's real migrations applied, so tests run the
 * same SQL as production without a database server.
 */
export async function createTestDatabase() {
  const client = new PGlite()
  const db = drizzle({ client })
  await migrate(db, { migrationsFolder })
  return { db, close: () => client.close() }
}
