import { createApp } from './app.ts'
import { connectDatabase } from './db/client.ts'
import { loadEnv } from './env.ts'
import { JOBS } from './jobs/index.ts'
import { startJobQueue } from './jobs/queue.ts'
import { PostgresPhotoStorage } from './photoStorage/postgres.ts'

const env = loadEnv()
const db = connectDatabase(env.DATABASE_URL)
// v1 keeps photo files in PostgreSQL. The S3 version replaces this line after v1.
const photoStorage = new PostgresPhotoStorage(db)

const app = createApp({
  db,
  authorizedParties: [env.FRONTEND_ORIGIN],
  webhookSigningSecret: env.CLERK_WEBHOOK_SIGNING_SECRET,
  photoStorage,
})

// Background jobs run in the API's process, on the same host.
const jobQueue = await startJobQueue({ connectionString: env.DATABASE_URL }, JOBS, {
  db,
  photoStorage,
})

const server = app.listen(env.PORT, (error) => {
  if (error) throw error
  console.info(`Leaf Node API listening on http://localhost:${env.PORT}`)
})

// Lets jobs in progress finish before the process exits.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.close()
    void jobQueue.stop({ graceful: true }).finally(() => process.exit(0))
  })
}
