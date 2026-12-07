/**
 * `npm run db:seed`: loads the starter species list (`starterSpecies.ts`) into the database named
 * by DATABASE_URL in apps/backend/.env. Run the migrations first (`npm run db:migrate`). Safe to
 * run again after editing the list: it adds and updates, and never duplicates or deletes.
 */
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { z } from 'zod'
import { databaseUrlSchema } from '../env.ts'
import { seedSpecies } from './seedSpecies.ts'
import { STARTER_SPECIES } from './starterSpecies.ts'

const databaseUrl = databaseUrlSchema.safeParse(process.env.DATABASE_URL)
if (!databaseUrl.success) {
  console.error('Set DATABASE_URL in apps/backend/.env (see .env.example) to seed the database.')
  process.exit(1)
}

const pool = new pg.Pool({ connectionString: databaseUrl.data })
try {
  const result = await seedSpecies(drizzle({ client: pool }), STARTER_SPECIES)
  console.info(
    `Species list seeded: ${result.speciesAdded} added, ${result.speciesUpdated} updated, ` +
      `${result.speciesUnchanged} unchanged; ${result.cultivarsAdded} cultivars added.`,
  )
} catch (error) {
  if (error instanceof z.ZodError) {
    console.error(`The species list has problems; nothing was loaded:\n${z.prettifyError(error)}`)
  } else {
    console.error(error)
  }
  process.exitCode = 1
} finally {
  await pool.end()
}
