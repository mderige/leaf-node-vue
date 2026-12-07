import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'

const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url))

/**
 * A fresh in-memory Postgres (PGlite) with the app's real migrations applied, so tests run the
 * same SQL as production without a database server. It bundles the extensions the migrations
 * enable, such as pg_trgm for the species search.
 */
export async function createTestDatabase() {
  const client = new PGlite({ extensions: { pg_trgm } })
  const db = drizzle({ client })
  await migrate(db, { migrationsFolder })
  return { db, client, close: () => client.close() }
}
