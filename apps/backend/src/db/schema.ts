import { sql, type SQL } from 'drizzle-orm'
import {
  check,
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import {
  GROWTH_HABITS,
  GROWTH_STAGES,
  NODE_COUNT_MAX,
  PRICE_MAX_CENTS,
  TEMPERATURE_UNITS,
  VARIEGATION_LEVELS,
  type AvatarId,
} from '@leaf-node/shared'

export const temperatureUnit = pgEnum('temperature_unit', TEMPERATURE_UNITS)

/**
 * One row per collector, linked to their Clerk user. Rows are created only by Clerk's
 * `user.created` webhook, without a username: the collector chooses it, with their temperature
 * unit, on the "Choose your username" screen; name, bio and avatar are set later in settings.
 * Status and role are added by later migrations.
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
    /** Optional; when it's null the app shows the username instead. */
    name: text('name'),
    /** Optional plain text. */
    bio: text('bio'),
    /**
     * Which preset avatar the collector chose (an id from the shared AVATAR_PRESETS), or null for
     * the default. Checked by the API rather than the database, so adding a preset needs no
     * migration.
     */
    avatarId: text('avatar_id').$type<AvatarId>(),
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

export const growthHabit = pgEnum('growth_habit', GROWTH_HABITS)
export const growthStage = pgEnum('growth_stage', GROWTH_STAGES)
export const variegationLevel = pgEnum('variegation_level', VARIEGATION_LEVELS)

/** When a row was created and last changed. */
const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
}

/**
 * The shared species list. The starter list is loaded by the seed script (`npm run db:seed`) from
 * `src/seed/starterSpecies.ts`. Custom names, with their review status, are added by a later step.
 *
 * Suggested care ranges are stored in one unit each: soil moisture and humidity in %, air
 * temperature in °F (the app's storage unit for every temperature, converted only for display),
 * and light as the day's total in mol/m²/day.
 */
export const species = pgTable(
  'species',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Such as "Monstera". */
    genus: text('genus').notNull(),
    /** The species name within the genus (the specific epithet), such as "deliciosa". */
    speciesName: text('species_name').notNull(),
    /** Genus and species name together, such as "Monstera deliciosa". Postgres keeps it in step. */
    botanicalName: text('botanical_name')
      .notNull()
      .generatedAlwaysAs((): SQL => sql`${species.genus} || ' ' || ${species.speciesName}`),
    /** The botanical name lowercased, which the unique index below compares. */
    botanicalNameLower: text('botanical_name_lower')
      .notNull()
      .generatedAlwaysAs((): SQL => sql`lower(${species.genus} || ' ' || ${species.speciesName})`),
    commonName: text('common_name').notNull(),
    growthHabit: growthHabit('growth_habit').notNull(),
    soilMoistureMinPct: smallint('soil_moisture_min_pct').notNull(),
    soilMoistureMaxPct: smallint('soil_moisture_max_pct').notNull(),
    airTemperatureMinF: smallint('air_temperature_min_f').notNull(),
    airTemperatureMaxF: smallint('air_temperature_max_f').notNull(),
    humidityMinPct: smallint('humidity_min_pct').notNull(),
    humidityMaxPct: smallint('humidity_max_pct').notNull(),
    dailyLightMinMol: doublePrecision('daily_light_min_mol').notNull(),
    dailyLightMaxMol: doublePrecision('daily_light_max_mol').notNull(),
    ...timestamps,
  },
  (table) => [
    // The same species can't be listed twice, ignoring letter case.
    uniqueIndex('species_botanical_name_lower_unique').on(table.botanicalNameLower),
    // Fuzzy search as the collector types (pg_trgm, enabled by migration 0003).
    index('species_common_name_trgm').using('gin', table.commonName.op('gin_trgm_ops')),
    index('species_botanical_name_trgm').using('gin', table.botanicalName.op('gin_trgm_ops')),
  ],
)

export type SpeciesRow = typeof species.$inferSelect

/** Cultivars of a species on the shared list. Names are stored without quotes. */
export const cultivars = pgTable(
  'cultivars',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    speciesId: uuid('species_id')
      .notNull()
      .references(() => species.id, { onDelete: 'cascade' }),
    /** Such as "Thai Constellation". */
    name: text('name').notNull(),
    /** The name lowercased, which the unique index below compares. */
    nameLower: text('name_lower')
      .notNull()
      .generatedAlwaysAs((): SQL => sql`lower(${cultivars.name})`),
    ...timestamps,
  },
  (table) => [
    // A species can't list the same cultivar twice, ignoring letter case.
    uniqueIndex('cultivars_species_name_lower_unique').on(table.speciesId, table.nameLower),
    // Lets a plant's cultivar be checked against its species (see plants below).
    unique('cultivars_id_species_unique').on(table.id, table.speciesId),
  ],
)

export type CultivarRow = typeof cultivars.$inferSelect

/**
 * Each collector's plants: one row per specimen, owned by a profile. Prices are whole US cents and
 * the acquisition date a plain date. Deleting the profile deletes its plants; a species or
 * cultivar can't be removed while plants use it.
 */
export const plants = pgTable(
  'plants',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    speciesId: uuid('species_id')
      .notNull()
      .references(() => species.id),
    cultivarId: uuid('cultivar_id'),
    nickname: text('nickname'),
    growthStage: growthStage('growth_stage'),
    nodeCount: integer('node_count'),
    variegation: variegationLevel('variegation'),
    variegationNote: text('variegation_note'),
    acquiredOn: date('acquired_on', { mode: 'string' }),
    acquisitionSource: text('acquisition_source'),
    pricePaidCents: integer('price_paid_cents'),
    estimatedValueCents: integer('estimated_value_cents'),
    notes: text('notes'),
    ...timestamps,
  },
  (table) => [
    index('plants_profile_id_idx').on(table.profileId),
    // The cultivar, when set, must be one of the plant's species.
    foreignKey({
      name: 'plants_cultivar_of_species_fk',
      columns: [table.cultivarId, table.speciesId],
      foreignColumns: [cultivars.id, cultivars.speciesId],
    }),
    // The API checks these limits first; the database backs them up.
    check(
      'plants_node_count_range',
      sql`${table.nodeCount} between 0 and ${sql.raw(String(NODE_COUNT_MAX))}`,
    ),
    check(
      'plants_price_paid_range',
      sql`${table.pricePaidCents} between 0 and ${sql.raw(String(PRICE_MAX_CENTS))}`,
    ),
    check(
      'plants_estimated_value_range',
      sql`${table.estimatedValueCents} between 0 and ${sql.raw(String(PRICE_MAX_CENTS))}`,
    ),
  ],
)

export type PlantRow = typeof plants.$inferSelect
