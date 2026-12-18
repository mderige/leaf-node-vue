import { sql, type SQL } from 'drizzle-orm'
import {
  boolean,
  check,
  customType,
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import {
  CARE_TYPES,
  GREENHOUSE_SLOT_COUNT,
  GROWTH_STAGES,
  NODE_COUNT_MAX,
  PHOTO_CONTENT_TYPES,
  PHOTO_LIMIT_PER_PLANT,
  PHOTO_MAX_BYTES,
  PRICE_MAX_CENTS,
  ROTATION_STEP_COUNT,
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
     * Which preset avatar the collector chose (an id from the shared AVATAR_IDS), or null for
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

/**
 * How a species grows, which picks its model in the greenhouse (`modelKeyForSpecies`). It stays
 * on the server: the API sends each plant's model key, not its species' habit.
 */
export const GROWTH_HABITS = ['upright', 'trailing', 'climbing', 'rosette', 'clumping'] as const
export type GrowthHabit = (typeof GROWTH_HABITS)[number]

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

export const photoContentType = pgEnum('photo_content_type', PHOTO_CONTENT_TYPES)

/**
 * Binary data. node-postgres returns a Buffer and PGlite a Uint8Array; both come back as a Buffer
 * over the same memory.
 */
const bytea = customType<{ data: Buffer; driverData: Uint8Array }>({
  dataType: () => 'bytea',
  fromDriver: (value) => Buffer.from(value.buffer, value.byteOffset, value.byteLength),
})

/**
 * A plant's photos, in the collector's order: position 0 is the cover, and positions run 0, 1, 2…
 * without gaps. A photo points at its file by storage key, never by web address, so the files can
 * move to another store (S3 after v1) without changing these rows. Deleting the plant deletes
 * these rows; its files are deleted through the photo storage in the same operation.
 */
export const plantPhotos = pgTable(
  'plant_photos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    plantId: uuid('plant_id')
      .notNull()
      .references(() => plants.id, { onDelete: 'cascade' }),
    storageKey: text('storage_key').notNull().unique(),
    position: smallint('position').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    contentType: photoContentType('content_type').notNull(),
    ...timestamps,
  },
  (table) => [
    index('plant_photos_plant_position_idx').on(table.plantId, table.position),
    check(
      'plant_photos_position_range',
      sql`${table.position} between 0 and ${sql.raw(String(PHOTO_LIMIT_PER_PLANT - 1))}`,
    ),
    check(
      'plant_photos_size_range',
      sql`${table.sizeBytes} between 1 and ${sql.raw(String(PHOTO_MAX_BYTES))}`,
    ),
  ],
)

export type PlantPhotoRow = typeof plantPhotos.$inferSelect

export const careType = pgEnum('care_type', CARE_TYPES)

/**
 * Each plant's care log, private to its owner: what care the plant had (watering, feeding…) and on
 * which day, a plain date with no time of day. Deleting the plant deletes its entries.
 */
export const careLogEntries = pgTable(
  'care_log_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    plantId: uuid('plant_id')
      .notNull()
      .references(() => plants.id, { onDelete: 'cascade' }),
    type: careType('type').notNull(),
    occurredOn: date('occurred_on', { mode: 'string' }).notNull(),
    note: text('note'),
    ...timestamps,
  },
  (table) => [
    index('care_log_entries_plant_id_idx').on(table.plantId),
    // The API checks this first; the database backs it up.
    check(
      'care_log_entries_other_has_note',
      sql`${table.type} <> 'other' or ${table.note} is not null`,
    ),
  ],
)

export type CareLogEntryRow = typeof careLogEntries.$inferSelect

/**
 * Upload addresses: one row per address handed to the browser, tied to one collector and one plant.
 * An address takes one file (`uploaded_at` is set when it does) until `expires_at`, 15 minutes
 * after it was issued. Confirming the upload attaches it to the plant and deletes this row, so
 * every row here is an upload not (yet) attached. The daily cleanup job deletes rows, and their
 * files, more than 24 hours old.
 */
export const photoUploads = pgTable(
  'photo_uploads',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    plantId: uuid('plant_id')
      .notNull()
      .references(() => plants.id, { onDelete: 'cascade' }),
    storageKey: text('storage_key').notNull().unique(),
    contentType: photoContentType('content_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    uploadedAt: timestamp('uploaded_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('photo_uploads_plant_id_idx').on(table.plantId),
    index('photo_uploads_created_at_idx').on(table.createdAt),
  ],
)

export type PhotoUploadRow = typeof photoUploads.$inferSelect

/**
 * The photo files themselves, for v1's PostgreSQL photo storage (`src/photoStorage/postgres.ts`)
 * and nothing else: no other table points here, so the table can be dropped once the files live
 * in S3.
 */
export const photoFiles = pgTable('photo_files', {
  storageKey: text('storage_key').primaryKey(),
  contentType: photoContentType('content_type').notNull(),
  bytes: bytea('bytes').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

/**
 * Each collector's greenhouse: exactly one per profile, created the first time the collector opens
 * or changes it (so the sign-up webhook doesn't need to). `layout_version` goes up by one with
 * every saved layout, so a save from an out-of-date tab can be refused. `is_public` is used from
 * the public greenhouse step on.
 */
export const greenhouses = pgTable(
  'greenhouses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    profileId: uuid('profile_id')
      .notNull()
      .unique()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    isPublic: boolean('is_public').notNull().default(false),
    layoutVersion: integer('layout_version').notNull().default(0),
    ...timestamps,
  },
  (table) => [check('greenhouses_layout_version_min', sql`${table.layoutVersion} >= 0`)],
)

export type GreenhouseRow = typeof greenhouses.$inferSelect

/**
 * The occupied shelf slots of each greenhouse: which plant is in which slot (1–12) and which way
 * it faces (rotation steps 0–7, 45° apart). Empty slots have no row. A slot holds one plant and a
 * plant is in at most one slot. Deleting the plant empties its slot; deleting the greenhouse
 * deletes its slots.
 */
export const greenhouseSlots = pgTable(
  'greenhouse_slots',
  {
    greenhouseId: uuid('greenhouse_id')
      .notNull()
      .references(() => greenhouses.id, { onDelete: 'cascade' }),
    slotNumber: smallint('slot_number').notNull(),
    plantId: uuid('plant_id')
      .notNull()
      .unique()
      .references(() => plants.id, { onDelete: 'cascade' }),
    rotationStep: smallint('rotation_step').notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.greenhouseId, table.slotNumber] }),
    // The API checks these first, with the shared layout schema; the database backs them up.
    check(
      'greenhouse_slots_slot_number_range',
      sql`${table.slotNumber} between 1 and ${sql.raw(String(GREENHOUSE_SLOT_COUNT))}`,
    ),
    check(
      'greenhouse_slots_rotation_step_range',
      sql`${table.rotationStep} between 0 and ${sql.raw(String(ROTATION_STEP_COUNT - 1))}`,
    ),
  ],
)

export type GreenhouseSlotRow = typeof greenhouseSlots.$inferSelect
