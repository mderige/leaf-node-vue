import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'
import { createClerkClient } from '@clerk/backend'
import { clerkSetup } from '@clerk/testing/playwright'
import { API_ORIGIN, E2E_COLLECTOR } from './support/collector.ts'

/**
 * Runs once before the end-to-end tests, after the dev servers have started:
 * 1. Fetches a Clerk testing token, so Clerk lets the tests sign in without bot checks.
 * 2. Makes sure the e2e collector exists in the Clerk development instance.
 * 3. Makes sure the collector has a Leaf Node profile. Profiles are only ever created by Clerk's
 *    `user.created` webhook, so this sends that event to the local API's webhook route, signed
 *    with the same signing secret the API checks, just as Clerk would.
 *
 * It reads the Clerk keys from the gitignored env files: `apps/backend/.env` for the secret key and
 * webhook signing secret, and `apps/frontend/.env.local` for the publishable key.
 */
export default async function globalSetup() {
  const backendEnv = readEnvFile('../backend/.env')
  const frontendEnv = readEnvFile('.env.local')
  const secretKey = required(backendEnv, 'CLERK_SECRET_KEY', 'apps/backend/.env')
  const signingSecret = required(backendEnv, 'CLERK_WEBHOOK_SIGNING_SECRET', 'apps/backend/.env')
  const publishableKey = required(
    frontendEnv,
    'VITE_CLERK_PUBLISHABLE_KEY',
    'apps/frontend/.env.local',
  )

  // The tests' workers start after this, with these variables: clerk.signIn() needs the secret key.
  process.env.CLERK_SECRET_KEY = secretKey
  await clerkSetup({ publishableKey, secretKey, dotenv: false })

  const clerkUserId = await findOrCreateCollector(secretKey)
  await sendUserCreated(clerkUserId, signingSecret)
}

async function findOrCreateCollector(secretKey: string): Promise<string> {
  const clerk = createClerkClient({ secretKey })
  const { data } = await clerk.users.getUserList({ emailAddress: [E2E_COLLECTOR.email] })
  const existing = data[0]
  if (existing) return existing.id

  const created = await clerk.users.createUser({
    emailAddress: [E2E_COLLECTOR.email],
    username: E2E_COLLECTOR.clerkUsername,
    skipPasswordRequirement: true,
  })
  return created.id
}

/** Sends `user.created` to the local API. A collector who already has a profile keeps it. */
async function sendUserCreated(clerkUserId: string, signingSecret: string) {
  const body = JSON.stringify({ object: 'event', type: 'user.created', data: { id: clerkUserId } })
  const id = `msg_e2e_${Date.now()}`
  const timestamp = String(Math.floor(Date.now() / 1000))
  const key = Buffer.from(signingSecret.replace(/^whsec_/, ''), 'base64')
  const signature = createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest('base64')

  const response = await fetch(`${API_ORIGIN}/api/webhooks/clerk`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'svix-id': id,
      'svix-timestamp': timestamp,
      'svix-signature': `v1,${signature}`,
    },
    body,
  })
  if (!response.ok) {
    throw new Error(`The API refused the e2e collector's user.created event: ${response.status}`)
  }
}

function readEnvFile(relativePath: string): Record<string, string | undefined> {
  return parseEnv(readFileSync(resolve(import.meta.dirname, '..', relativePath), 'utf8'))
}

function required(env: Record<string, string | undefined>, name: string, file: string): string {
  const value = env[name]
  if (!value) throw new Error(`Set ${name} in ${file} to run the end-to-end tests.`)
  return value
}
