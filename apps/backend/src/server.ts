import { createApp } from './app.ts'
import { connectDatabase } from './db/client.ts'
import { loadEnv } from './env.ts'

const env = loadEnv()

const app = createApp({
  db: connectDatabase(env.DATABASE_URL),
  authorizedParties: [env.FRONTEND_ORIGIN],
  webhookSigningSecret: env.CLERK_WEBHOOK_SIGNING_SECRET,
})

app.listen(env.PORT, (error) => {
  if (error) throw error
  console.info(`Leaf Node API listening on http://localhost:${env.PORT}`)
})
