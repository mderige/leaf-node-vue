import express, { type ErrorRequestHandler } from 'express'
import { clerkMiddleware } from '@clerk/express'
import type { Database } from './db/client.ts'
import type { PhotoStorage } from './photoStorage/photoStorage.ts'
import { PostgresPhotoStorage } from './photoStorage/postgres.ts'
import { greenhouseRouter } from './routes/greenhouse.ts'
import { meRouter } from './routes/me.ts'
import { postgresPhotoFilesRouter } from './routes/photoFiles.ts'
import { photosRouter } from './routes/photos.ts'
import { plantsRouter } from './routes/plants.ts'
import { profileRouter } from './routes/profile.ts'
import { speciesRouter } from './routes/species.ts'
import { usernameRouter } from './routes/username.ts'
import { clerkWebhookRouter } from './routes/webhooks.ts'
import {
  WHEN_PLANT_LEAVES_GREENHOUSE,
  type WhenPlantLeavesGreenhouseStep,
} from './whenPlantLeavesGreenhouse.ts'

export interface AppOptions {
  db: Database
  /** Origins whose Clerk session tokens are accepted: the frontend. */
  authorizedParties: string[]
  /** The Signing Secret of the webhook endpoint in the Clerk Dashboard. */
  webhookSigningSecret: string
  /** Where photo files live: PostgreSQL in v1 (the default), S3 after v1. */
  photoStorage?: PhotoStorage
  /** The "when a plant leaves the greenhouse" steps. Tests pass simulated ones. */
  whenPlantLeavesGreenhouse?: readonly WhenPlantLeavesGreenhouseStep[]
}

const handleErrors: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error)
  // express.json() rejects a body that isn't valid JSON with a 400 of its own.
  if (error instanceof SyntaxError && 'status' in error && error.status === 400) {
    res.status(400).json({ error: 'The request body isn’t valid JSON' })
    return
  }
  console.error(error)
  res.status(500).json({ error: 'Internal server error' })
}

export function createApp({
  db,
  authorizedParties,
  webhookSigningSecret,
  photoStorage = new PostgresPhotoStorage(db),
  whenPlantLeavesGreenhouse = WHEN_PLANT_LEAVES_GREENHOUSE,
}: AppOptions) {
  const app = express()
  app.disable('x-powered-by')

  // Works out on every request whether a collector is signed in, and who. It doesn't block
  // anything by itself: each route reads the result with getAuth(req).
  app.use(clerkMiddleware({ authorizedParties }))

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true })
  })
  app.use('/api/webhooks', clerkWebhookRouter({ db, signingSecret: webhookSigningSecret }))
  app.use('/api', meRouter({ db }))
  app.use('/api', usernameRouter({ db }))
  app.use('/api', profileRouter({ db }))
  app.use('/api', speciesRouter({ db }))
  app.use('/api', plantsRouter({ db, storage: photoStorage }))
  app.use('/api', photosRouter({ db, storage: photoStorage }))
  app.use(
    '/api',
    greenhouseRouter({
      db,
      storage: photoStorage,
      whenPlantLeaves: whenPlantLeavesGreenhouse,
    }),
  )
  // v1 sends and serves photo files through our own API. With S3 the browser talks to S3 instead.
  if (photoStorage instanceof PostgresPhotoStorage) {
    app.use('/api', postgresPhotoFilesRouter({ db, storage: photoStorage }))
  }

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' })
  })
  app.use(handleErrors)

  return app
}
