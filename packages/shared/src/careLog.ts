import { z } from 'zod'
import { plainDateSchema } from './plants.ts'
import { invalidSchema, notFoundSchema } from './outcomes.ts'
import { optionalParagraphs, refuseUnknownFields } from './text.ts'

// ---------------------------------------------------------------------------------------------
// The fixed list of care types. The database's `care_type` enum uses these ids.
// ---------------------------------------------------------------------------------------------

export const CARE_TYPES = [
  'watering',
  'feeding',
  'repotting',
  'pruning',
  'pest-treatment',
  'other',
] as const
export const careTypeSchema = z
  .enum(CARE_TYPES, { error: 'Choose a type of care.' })
  .meta({ id: 'CareType' })
export type CareType = z.infer<typeof careTypeSchema>

// ---------------------------------------------------------------------------------------------
// The rule for each field
// ---------------------------------------------------------------------------------------------

export const CARE_NOTE_MAX_LENGTH = 500

export const careNoteSchema = optionalParagraphs(CARE_NOTE_MAX_LENGTH, {
  tooLong: `Notes can have at most ${CARE_NOTE_MAX_LENGTH} characters.`,
  notPlain: 'Notes must be plain text.',
})

/**
 * The day the care happened: a plain date, required. Any date is allowed, future ones included,
 * because the server can't know what day it is where the collector lives.
 */
export const occurredOnSchema = z
  .string({ error: 'Choose a date.' })
  .min(1, { error: 'Choose a date.' })
  .pipe(plainDateSchema)
  .meta({ format: 'date' })

// ---------------------------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------------------------

/**
 * One care-log entry, whole: the body of `POST /api/plants/:plantId/care-log`, and of
 * `PUT /api/plants/:plantId/care-log/:entryId`, which replaces the entry. The note is optional
 * (null, an empty text or left out), except for Other, which must say what was done.
 */
export const careLogEntryInputSchema = z
  .strictObject(
    {
      type: careTypeSchema,
      occurredOn: occurredOnSchema,
      note: careNoteSchema
        .default(null)
        .meta({ description: 'Required when the type is `other`, to say what was done.' }),
    },
    refuseUnknownFields,
  )
  .refine((entry) => entry.type !== 'other' || entry.note !== null, {
    error: 'Add a note to say what you did.',
    path: ['note'],
  })
  .meta({ id: 'CareLogEntryInput' })

/** What the collector sends to add or change an entry. */
export type CareLogEntryInput = z.input<typeof careLogEntryInputSchema>
/** An entry once validated: the note trimmed, or null when there is none. */
export type CareLogEntryValues = z.output<typeof careLogEntryInputSchema>

// ---------------------------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------------------------

export const careLogEntrySchema = z
  .object({
    id: z.uuid(),
    type: careTypeSchema,
    occurredOn: plainDateSchema,
    note: z.string().nullable(),
  })
  .meta({ id: 'CareLogEntry' })

export type CareLogEntry = z.infer<typeof careLogEntrySchema>

/** A plant's whole care log, newest date first, and newest added first within a day. */
const entries = z.array(careLogEntrySchema)

/** The answer from `GET /api/plants/:plantId/care-log`. */
export const careLogResponseSchema = z.object({ entries })

/**
 * The answer from adding or changing an entry:
 * - `saved`: the plant's care log with the entry saved (HTTP 201 for a new entry, 200 for changes).
 * - `invalid`: nothing was saved (HTTP 400); the errors explain each field that's wrong.
 * - `not-found`: no such entry on this plant of the collector's (HTTP 404).
 */
export const careLogSaveResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('saved'), entries }),
  invalidSchema,
  notFoundSchema,
])
export type CareLogSaveResponse = z.infer<typeof careLogSaveResponseSchema>

/** The answer from `DELETE /api/plants/:plantId/care-log/:entryId`, with the care log left. */
export const careLogDeleteResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('deleted'), entries }),
  notFoundSchema,
])
export type CareLogDeleteResponse = z.infer<typeof careLogDeleteResponseSchema>
