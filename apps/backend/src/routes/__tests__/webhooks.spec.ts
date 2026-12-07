import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../app.ts'
import { profiles } from '../../db/schema.ts'
import { createTestDatabase } from '../../testing/database.ts'
import { signWebhook, TEST_SIGNING_SECRET } from '../../testing/webhooks.ts'

vi.mock('@clerk/express', () => import('../../testing/fakeClerk.ts'))

const { db, close } = await createTestDatabase()
const app = createApp({ db, authorizedParties: [], webhookSigningSecret: TEST_SIGNING_SECRET })

beforeEach(async () => {
  await db.delete(profiles)
})
afterAll(() => close())

function clerkEvent(type: string, userId: string) {
  return JSON.stringify({ type, object: 'event', data: { id: userId, object: 'user' } })
}

function postWebhook(body: string, headers: Record<string, string>) {
  return request(app)
    .post('/api/webhooks/clerk')
    .set('Content-Type', 'application/json')
    .set(headers)
    .send(body)
}

describe('POST /api/webhooks/clerk', () => {
  it('creates a profile for a verified user.created event', async () => {
    const body = clerkEvent('user.created', 'user_fern')

    const response = await postWebhook(body, signWebhook(body))

    expect(response.status).toBe(200)
    expect(await db.select().from(profiles)).toEqual([
      expect.objectContaining({ clerkUserId: 'user_fern' }),
    ])
  })

  it('does nothing the second time it receives the same event', async () => {
    const body = clerkEvent('user.created', 'user_fern')
    const headers = signWebhook(body)

    expect((await postWebhook(body, headers)).status).toBe(200)
    expect((await postWebhook(body, headers)).status).toBe(200)

    expect(await db.select().from(profiles)).toHaveLength(1)
  })

  it('rejects an event signed with a different secret and creates nothing', async () => {
    const body = clerkEvent('user.created', 'user_fern')
    const otherSecret = `whsec_${Buffer.from('not-the-endpoint-secret').toString('base64')}`

    const response = await postWebhook(body, signWebhook(body, { secret: otherSecret }))

    expect(response.status).toBe(400)
    expect(await db.select().from(profiles)).toHaveLength(0)
  })

  it('rejects an event whose body was changed after signing and creates nothing', async () => {
    const headers = signWebhook(clerkEvent('user.created', 'user_fern'))

    const response = await postWebhook(clerkEvent('user.created', 'user_intruder'), headers)

    expect(response.status).toBe(400)
    expect(await db.select().from(profiles)).toHaveLength(0)
  })

  it('rejects an unsigned request and creates nothing', async () => {
    const response = await postWebhook(clerkEvent('user.created', 'user_fern'), {})

    expect(response.status).toBe(400)
    expect(await db.select().from(profiles)).toHaveLength(0)
  })

  it('acknowledges other event types without creating anything', async () => {
    const body = clerkEvent('user.updated', 'user_fern')

    const response = await postWebhook(body, signWebhook(body))

    expect(response.status).toBe(200)
    expect(await db.select().from(profiles)).toHaveLength(0)
  })
})
