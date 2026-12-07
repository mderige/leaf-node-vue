import { createHmac } from 'node:crypto'

/** A signing secret in the format the Clerk Dashboard shows (`whsec_` + base64). Tests only. */
export const TEST_SIGNING_SECRET = `whsec_${Buffer.from('leaf-node-test-secret').toString('base64')}`

interface SignOptions {
  secret?: string
  id?: string
  /** Unix seconds. Clerk rejects deliveries more than five minutes old. */
  timestamp?: number
}

/**
 * The `svix-*` headers Clerk sends with a webhook, signed the way Svix signs them: an HMAC-SHA256
 * of `id.timestamp.body`, keyed with the decoded secret.
 */
export function signWebhook(
  body: string,
  {
    secret = TEST_SIGNING_SECRET,
    id = 'msg_test',
    timestamp = Math.floor(Date.now() / 1000),
  }: SignOptions = {},
) {
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64')
  const signature = createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest('base64')
  return { 'svix-id': id, 'svix-timestamp': String(timestamp), 'svix-signature': `v1,${signature}` }
}
