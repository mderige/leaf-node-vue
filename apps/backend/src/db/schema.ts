import { sql, type SQL } from 'drizzle-orm'
import { pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { TEMPERATURE_UNITS } from '@leaf-node/shared'

export const temperatureUnit = pgEnum('temperature_unit', TEMPERATURE_UNITS)

/**
 * One row per collector, linked to their Clerk user. Rows are created only by Clerk's
 * `user.created` webhook, without a username: the collector chooses it, with their temperature
 * unit, on the "Choose your username" screen. Name, bio, avatar, the other preferences, status and
 * role are added by later migrations.
 */
export const profiles = pgTable(
  'profiles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clerkUserId: text('clerk_user_id').notNull().unique(),
    /** As the collector typed it, for display. Null until chosen; never changes after that. */
    username: text('username'),
    /** The username lowercased, which the unique index below compares. Postgres keeps it in step. */
    usernameLower: text('username_lower').generatedAlwaysAs(
      (): SQL => sql`lower(${profiles.username})`,
    ),
    /** Null until chosen, together with the username. */
    temperatureUnit: temperatureUnit('temperature_unit'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [uniqueIndex('profiles_username_lower_unique').on(table.usernameLower)],
)

export type ProfileRow = typeof profiles.$inferSelect

/**
 * Usernames of deleted accounts, lowercased, which nobody can choose again. Nothing else about the
 * collector is kept. Account deletion (a later step) adds the rows.
 */
export const retiredUsernames = pgTable('retired_usernames', {
  usernameLower: text('username_lower').primaryKey(),
})
