import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

/**
 * One row per collector, linked to their Clerk user. Rows are created only by Clerk's
 * `user.created` webhook. Username, name, bio, avatar, preferences, status and role are added by
 * later migrations.
 */
export const profiles = pgTable('profiles', {
  id: uuid('id').primaryKey().defaultRandom(),
  clerkUserId: text('clerk_user_id').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
})

export type ProfileRow = typeof profiles.$inferSelect
