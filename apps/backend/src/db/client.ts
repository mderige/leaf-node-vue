import { drizzle } from 'drizzle-orm/node-postgres'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'

/** A Drizzle database on Postgres: node-postgres in the app, in-memory PGlite in the tests. */
export type Database = PgDatabase<PgQueryResultHKT>

export function connectDatabase(connectionString: string): Database {
  return drizzle(connectionString)
}
