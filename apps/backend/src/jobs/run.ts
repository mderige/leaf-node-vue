/**
 * `npm run jobs:run -- <job name>`: runs a background job once, now, against the database named
 * by DATABASE_URL in apps/backend/.env, without waiting for its schedule. For example:
 *
 *   npm run jobs:run -- clean-up-photo-uploads
 *
 * It runs the job directly in this process, so the API doesn't need to be running.
 */
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { databaseUrlSchema } from '../env.ts'
import { PostgresPhotoStorage } from '../photoStorage/postgres.ts'
import { JOBS } from './index.ts'

const names = JOBS.map((job) => job.name).join(', ')
const job = JOBS.find((candidate) => candidate.name === process.argv[2])
if (!job) {
  console.error(`Name a job to run: ${names}.`)
  process.exit(1)
}

const databaseUrl = databaseUrlSchema.safeParse(process.env.DATABASE_URL)
if (!databaseUrl.success) {
  console.error('Set DATABASE_URL in apps/backend/.env (see .env.example) to run a job.')
  process.exit(1)
}

const pool = new pg.Pool({ connectionString: databaseUrl.data })
try {
  const db = drizzle({ client: pool })
  const result = await job.run({ db, photoStorage: new PostgresPhotoStorage(db) })
  console.info(`Job ${job.name} finished:`, result)
} catch (error) {
  console.error(error)
  process.exitCode = 1
} finally {
  await pool.end()
}
