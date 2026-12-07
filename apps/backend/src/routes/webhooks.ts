import express, { Router } from 'express'
import { verifyWebhook } from '@clerk/express/webhooks'
import { z } from 'zod'
import type { Database } from '../db/client.ts'
import { createProfile } from '../profiles.ts'

const userCreatedDataSchema = z.object({ id: z.string().min(1) })

/**
 * `POST /api/webhooks/clerk`: events from Clerk's webhooks (sent through Svix). Only
 * `user.created` does anything: it creates the collector's profile.
 */
export function clerkWebhookRouter({ db, signingSecret }: { db: Database; signingSecret: string }) {
  const router = Router()

  // The signature covers the exact bytes Clerk sent, so this route reads the raw body: parsing and
  // re-serializing the JSON first could change it.
  router.post('/clerk', express.raw({ type: 'application/json' }), async (req, res) => {
    let event
    try {
      event = await verifyWebhook(req, { signingSecret })
    } catch {
      res.status(400).json({ error: 'Invalid webhook signature' })
      return
    }

    if (event.type === 'user.created') {
      const data = userCreatedDataSchema.safeParse(event.data)
      if (!data.success) {
        res.status(400).json({ error: 'Invalid user.created payload' })
        return
      }
      if (await createProfile(db, data.data.id)) {
        console.info(`Created profile for Clerk user ${data.data.id}`)
      }
    }

    // Other event types are acknowledged and ignored, so Clerk doesn't retry them.
    res.json({ received: true })
  })

  return router
}
