import { PgBoss, type ConstructorOptions } from 'pg-boss'
import type { Database } from '../db/client.ts'
import type { PhotoStorage } from '../photoStorage/photoStorage.ts'

/** What a background job can use: the same database and photo storage as the API. */
export interface JobContext {
  db: Database
  photoStorage: PhotoStorage
}

/** A background job. Add new ones to `JOBS` in `jobs/index.ts`. */
export interface Job {
  /** The job's queue name: lowercase letters, numbers and hyphens. */
  name: string
  /** When it runs by itself: a cron expression, in UTC. Leave out for jobs only run on demand. */
  schedule?: string
  run(context: JobContext): Promise<unknown>
}

/**
 * Starts the job queue: pg-boss, which keeps its jobs in our PostgreSQL database (in its own
 * `pgboss` schema, which it creates and migrates itself) and runs them in this process, next to
 * the API. Each job gets a worker, and scheduled jobs are (re)scheduled. However many API
 * processes are running, each scheduled job runs once per occurrence.
 *
 * Every background job in the app uses this one queue: photo cleanup now, and Accounts' cleanup
 * work later.
 */
export async function startJobQueue(
  options: ConstructorOptions,
  jobs: readonly Job[],
  context: JobContext,
  { pollingIntervalSeconds = 2 }: { pollingIntervalSeconds?: number } = {},
): Promise<PgBoss> {
  const queue = new PgBoss({ application_name: 'leaf-node-jobs', ...options })
  queue.on('error', (error) => console.error('Job queue error:', error))
  await queue.start()

  for (const job of jobs) {
    await queue.createQueue(job.name)
    await queue.work(job.name, { pollingIntervalSeconds }, async () => {
      const result = await job.run(context)
      console.info(`Job ${job.name} finished:`, result)
      return result
    })
    if (job.schedule) await queue.schedule(job.name, job.schedule, null, { tz: 'UTC' })
  }
  return queue
}
