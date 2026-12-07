import { z } from 'zod'
import {
  cultivarSchema,
  speciesSummarySchema,
  type Cultivar,
  type SpeciesSummary,
} from './species.ts'
import { coverPhotoSchema } from './photos.ts'
import { optionalLine, optionalParagraphs, validationErrorsSchema } from './text.ts'

// ---------------------------------------------------------------------------------------------
// Fixed lists. The database's `growth_stage` and `variegation_level` enums use these ids.
// ---------------------------------------------------------------------------------------------

export const GROWTH_STAGES = ['cutting', 'rooted-cutting', 'juvenile', 'mature'] as const
export const growthStageSchema = z.enum(GROWTH_STAGES, {
  error: 'Choose one of the growth stages.',
})
export type GrowthStage = z.infer<typeof growthStageSchema>

export const GROWTH_STAGE_LABELS: Record<GrowthStage, string> = {
  cutting: 'Cutting',
  'rooted-cutting': 'Rooted cutting',
  juvenile: 'Juvenile',
  mature: 'Mature',
}

export const VARIEGATION_LEVELS = ['none', 'light', 'medium', 'heavy', 'unstable'] as const
export const variegationLevelSchema = z.enum(VARIEGATION_LEVELS, {
  error: 'Choose one of the variegation levels.',
})
export type VariegationLevel = z.infer<typeof variegationLevelSchema>

export const VARIEGATION_LABELS: Record<VariegationLevel, string> = {
  none: 'None',
  light: 'Light',
  medium: 'Medium',
  heavy: 'Heavy',
  unstable: 'Unstable',
}

// ---------------------------------------------------------------------------------------------
// Limits and the rule for each field
// ---------------------------------------------------------------------------------------------

export const NICKNAME_MAX_LENGTH = 50
export const VARIEGATION_NOTE_MAX_LENGTH = 200
export const ACQUISITION_SOURCE_MAX_LENGTH = 100
export const NOTES_MAX_LENGTH = 2000
export const NODE_COUNT_MAX = 999
/** $100,000. Prices are whole cents everywhere, so no rounding ever creeps in. */
export const PRICE_MAX_CENTS = 10_000_000

export const speciesIdSchema = z.uuid({ error: 'Choose a species from the list.' })
export const cultivarIdSchema = z.uuid({ error: 'Choose a cultivar from the list.' }).nullable()

export const nicknameSchema = optionalLine(NICKNAME_MAX_LENGTH, {
  tooLong: `Nicknames can have at most ${NICKNAME_MAX_LENGTH} characters.`,
  notOneLine: 'Nicknames must be a single line of text.',
})

export const variegationNoteSchema = optionalLine(VARIEGATION_NOTE_MAX_LENGTH, {
  tooLong: `Variegation notes can have at most ${VARIEGATION_NOTE_MAX_LENGTH} characters.`,
  notOneLine: 'Variegation notes must be a single line of text.',
})

export const acquisitionSourceSchema = optionalLine(ACQUISITION_SOURCE_MAX_LENGTH, {
  tooLong: `Sources can have at most ${ACQUISITION_SOURCE_MAX_LENGTH} characters.`,
  notOneLine: 'Sources must be a single line of text.',
})

export const notesSchema = optionalParagraphs(NOTES_MAX_LENGTH, {
  tooLong: `Notes can have at most ${NOTES_MAX_LENGTH.toLocaleString('en-US')} characters.`,
  notPlain: 'Notes must be plain text.',
})

const NODE_COUNT_RANGE = `Node count must be between 0 and ${NODE_COUNT_MAX}.`
export const nodeCountSchema = z
  .number({ error: 'Node count must be a number.' })
  .int({ error: 'Node count must be a whole number.' })
  .min(0, { error: NODE_COUNT_RANGE })
  .max(NODE_COUNT_MAX, { error: NODE_COUNT_RANGE })
  .nullable()

export const priceCentsSchema = z
  .number({ error: 'Prices must be a number of cents.' })
  .int({ error: 'Prices must be in whole cents.' })
  .min(0, { error: 'Prices can’t be negative.' })
  .max(PRICE_MAX_CENTS, { error: 'Prices can be at most $100,000.' })
  .nullable()

const PLAIN_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

/**
 * Whether a string is a plain calendar date, `YYYY-MM-DD`, that exists: no time of day and no
 * time zone, so it reads the same for collectors everywhere.
 */
export function isPlainDate(value: string): boolean {
  const match = PLAIN_DATE.exec(value)
  if (!match) return false
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  )
}

const PLAIN_DATE_ERROR = 'Enter a date as YYYY-MM-DD, such as 2025-03-14.'
export const plainDateSchema = z
  .string({ error: PLAIN_DATE_ERROR })
  .refine(isPlainDate, { error: PLAIN_DATE_ERROR })

export const acquiredOnSchema = plainDateSchema.nullable()

// ---------------------------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------------------------

/** Every field a plant has, in the order forms and records show them. */
export const PLANT_FIELDS = [
  'speciesId',
  'cultivarId',
  'nickname',
  'growthStage',
  'nodeCount',
  'variegation',
  'variegationNote',
  'acquiredOn',
  'acquisitionSource',
  'pricePaidCents',
  'estimatedValueCents',
  'notes',
] as const

export type PlantField = (typeof PLANT_FIELDS)[number]

/** Every field but the species is optional; null or an empty text clears it. */
const optionalPlantFields = {
  cultivarId: cultivarIdSchema.optional(),
  nickname: nicknameSchema.optional(),
  growthStage: growthStageSchema.nullable().optional(),
  nodeCount: nodeCountSchema.optional(),
  variegation: variegationLevelSchema.nullable().optional(),
  variegationNote: variegationNoteSchema.optional(),
  acquiredOn: acquiredOnSchema.optional(),
  acquisitionSource: acquisitionSourceSchema.optional(),
  pricePaidCents: priceCentsSchema.optional(),
  estimatedValueCents: priceCentsSchema.optional(),
  notes: notesSchema.optional(),
}

/** Refuses fields a plant doesn't have, naming them, such as an owner or an id. */
const plantObjectOptions = {
  error: (issue: z.core.$ZodRawIssue) => {
    if (issue.code !== 'unrecognized_keys') return undefined
    const keys = issue.keys as string[]
    return `Unknown field${keys.length > 1 ? 's' : ''}: ${keys.join(', ')}.`
  },
}

/**
 * The body of `POST /api/plants`. The species is required; the plant's owner is always whoever is
 * signed in, so the body can't name one.
 */
export const plantCreateSchema = z.strictObject(
  { speciesId: speciesIdSchema, ...optionalPlantFields },
  plantObjectOptions,
)

/** What the collector sends to add a plant. */
export type PlantCreate = z.input<typeof plantCreateSchema>
/** A new plant once validated: trimmed, with cleared text as null. */
export type PlantCreateValues = z.output<typeof plantCreateSchema>

/** The body of `PATCH /api/plants/:id`: any of the plant's fields, and at least one. */
export const plantUpdateSchema = z
  .strictObject(
    { speciesId: speciesIdSchema.optional(), ...optionalPlantFields },
    plantObjectOptions,
  )
  .refine((update) => Object.keys(update).length > 0, {
    error: 'Send at least one field to change.',
    // Only worth saying when nothing else is wrong.
    when: (payload) => payload.issues.length === 0,
  })

export type PlantUpdate = z.input<typeof plantUpdateSchema>
export type PlantChanges = z.output<typeof plantUpdateSchema>

// ---------------------------------------------------------------------------------------------
// The plant form: what the collector types, checked by the same rules as the API
// ---------------------------------------------------------------------------------------------

const DOLLARS = /^(-?)\$?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/

/**
 * Whole cents from a dollar amount as a collector types it, such as "129.50", "$1,200" or "45";
 * null if it isn't a dollar amount. Worked out on the digits, so no floating-point rounding.
 */
export function parseDollars(text: string): number | null {
  const match = DOLLARS.exec(text.trim())
  if (!match) return null
  const [, sign, whole = '', fraction = ''] = match
  const cents = Number(whole.replace(/,/g, '')) * 100 + Number(fraction.padEnd(2, '0'))
  return sign ? -cents : cents
}

/** A price in whole cents as a dollar amount for a form field, such as 12950 as "129.50". */
export function centsToDollarInput(cents: number): string {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`
}

/** Text with spaces trimmed, or null when it's empty. */
const blankAsNull = z
  .string()
  .trim()
  .transform((value) => (value === '' ? null : value))

const nodeCountInput = z
  .string()
  .trim()
  .transform((text, context) => {
    if (text === '') return null
    if (!/^-?\d+$/.test(text)) {
      context.issues.push({
        code: 'custom',
        message: 'Node count must be a whole number.',
        input: text,
      })
      return z.NEVER
    }
    return Number(text)
  })
  .pipe(nodeCountSchema)

const dollarsInput = z
  .string()
  .trim()
  .transform((text, context) => {
    if (text === '') return null
    const cents = parseDollars(text)
    if (cents === null) {
      context.issues.push({
        code: 'custom',
        message: 'Enter an amount in dollars, such as 129.50.',
        input: text,
      })
      return z.NEVER
    }
    return cents
  })
  .pipe(priceCentsSchema)

/**
 * The values of the add and edit plant forms. Inputs hold text, so the form starts with empty
 * strings; the pickers hold an id, or null when nothing is chosen. Prices are typed in dollars.
 */
export interface PlantFormValues {
  speciesId: string | null
  cultivarId: string | null
  nickname: string
  growthStage: GrowthStage | ''
  nodeCount: string
  variegation: VariegationLevel | ''
  variegationNote: string
  acquiredOn: string
  acquisitionSource: string
  pricePaid: string
  estimatedValue: string
  notes: string
}

/**
 * Checks the plant form with the same field rules as the API, so the browser shows the same
 * messages the server would, and turns its values into the body of a create request: empty fields
 * as null, the node count as a number and prices as whole cents.
 */
export const plantFormSchema = z
  .object({
    speciesId: speciesIdSchema,
    cultivarId: cultivarIdSchema,
    nickname: nicknameSchema,
    growthStage: blankAsNull.pipe(growthStageSchema.nullable()),
    nodeCount: nodeCountInput,
    variegation: blankAsNull.pipe(variegationLevelSchema.nullable()),
    variegationNote: variegationNoteSchema,
    acquiredOn: blankAsNull.pipe(acquiredOnSchema),
    acquisitionSource: acquisitionSourceSchema,
    pricePaid: dollarsInput,
    estimatedValue: dollarsInput,
    notes: notesSchema,
  })
  .transform(({ pricePaid, estimatedValue, ...fields }): Required<PlantCreateValues> => ({
    ...fields,
    pricePaidCents: pricePaid,
    estimatedValueCents: estimatedValue,
  }))

/** The form's values once checked: the body of a create request, with every field present. */
export type PlantFormOutput = z.output<typeof plantFormSchema>

/** The form field that shows the API's error for each plant field. */
export const PLANT_FORM_FIELD_FOR: Record<PlantField, keyof PlantFormValues> = {
  speciesId: 'speciesId',
  cultivarId: 'cultivarId',
  nickname: 'nickname',
  growthStage: 'growthStage',
  nodeCount: 'nodeCount',
  variegation: 'variegation',
  variegationNote: 'variegationNote',
  acquiredOn: 'acquiredOn',
  acquisitionSource: 'acquisitionSource',
  pricePaidCents: 'pricePaid',
  estimatedValueCents: 'estimatedValue',
  notes: 'notes',
}

// ---------------------------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------------------------

/**
 * A plant as the API returns it to its owner: every field, prices and notes included. Prices are
 * whole cents and `acquiredOn` a plain `YYYY-MM-DD` date. Public views (a later step) get a
 * separate, smaller shape, so private fields can't leak through them.
 */
export const plantSchema = z.object({
  id: z.uuid(),
  species: speciesSummarySchema,
  cultivar: cultivarSchema.nullable(),
  nickname: z.string().nullable(),
  growthStage: growthStageSchema.nullable(),
  nodeCount: z.number().int().nullable(),
  variegation: variegationLevelSchema.nullable(),
  variegationNote: z.string().nullable(),
  acquiredOn: plainDateSchema.nullable(),
  acquisitionSource: z.string().nullable(),
  pricePaidCents: z.number().int().nullable(),
  estimatedValueCents: z.number().int().nullable(),
  notes: z.string().nullable(),
  /** The first of the plant's photos, shown wherever the plant appears in a list. */
  coverPhoto: coverPhotoSchema.nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})

export type Plant = z.infer<typeof plantSchema>

const notFound = z.object({ status: z.literal('not-found') })

/** The answer from `GET /api/plants`: the signed-in collector's plants, newest first. */
export const plantListResponseSchema = z.object({ plants: z.array(plantSchema) })
export type PlantListResponse = z.infer<typeof plantListResponseSchema>

/**
 * The answer from `GET /api/plants/:id`. `not-found` (HTTP 404) also answers for another
 * collector's plant, so the API never reveals that it exists.
 */
export const plantResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('found'), plant: plantSchema }),
  notFound,
])
export type PlantResponse = z.infer<typeof plantResponseSchema>

/**
 * The answer from `POST /api/plants` and `PATCH /api/plants/:id`:
 * - `saved`: returns the plant as saved (HTTP 201 for a new plant, 200 for changes).
 * - `invalid`: nothing was saved (HTTP 400); the errors explain each field that's wrong.
 * - `not-found`: no such plant of the collector's (HTTP 404, updates only).
 */
export const plantSaveResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('saved'), plant: plantSchema }),
  z.object({ status: z.literal('invalid'), errors: validationErrorsSchema }),
  notFound,
])
export type PlantSaveResponse = z.infer<typeof plantSaveResponseSchema>

/** The answer from `DELETE /api/plants/:id`. */
export const plantDeleteResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('deleted') }),
  notFound,
])
export type PlantDeleteResponse = z.infer<typeof plantDeleteResponseSchema>

// ---------------------------------------------------------------------------------------------
// Display
// ---------------------------------------------------------------------------------------------

/**
 * The name shown for a plant everywhere in the app: its nickname if it has one, otherwise the
 * species' common name, plus the cultivar in single quotes if set, such as
 * "Monstera 'Thai Constellation'".
 */
export function plantDisplayName(plant: {
  nickname: string | null
  species: Pick<SpeciesSummary, 'commonName'>
  cultivar: Pick<Cultivar, 'name'> | null
}): string {
  if (plant.nickname) return plant.nickname
  const { commonName } = plant.species
  return plant.cultivar ? `${commonName} '${plant.cultivar.name}'` : commonName
}
