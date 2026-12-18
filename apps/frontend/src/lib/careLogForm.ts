import { z } from 'zod'
import {
  CARE_NOTE_MAX_LENGTH,
  CARE_TYPES,
  type CareLogEntry,
  type CareType,
} from '@leaf-node/shared'
import { optionalParagraphs } from './formText'
import { plainDateSchema } from './plainDate'

/** The values of the add and edit entry form. Inputs hold text, so "no type" is an empty string. */
export interface CareLogFormValues {
  type: CareType | ''
  occurredOn: string
  note: string
}

/**
 * Checks the entry form against the API's limits, with the same messages the API sends, before
 * it's saved. Rules that depend on more than one field, such as Other needing a note, are the
 * API's alone: the form shows its answer.
 */
export const careLogFormSchema = z.object({
  type: z.enum(CARE_TYPES, { error: 'Choose a type of care.' }),
  occurredOn: z.string().min(1, { error: 'Choose a date.' }).pipe(plainDateSchema),
  note: optionalParagraphs(CARE_NOTE_MAX_LENGTH, {
    tooLong: `Notes can have at most ${CARE_NOTE_MAX_LENGTH} characters.`,
    notPlain: 'Notes must be plain text.',
  }),
})

/** An entry once checked, ready to send: the note trimmed, or null when there is none. */
export type CareLogFormOutput = z.output<typeof careLogFormSchema>

/** A day on the collector's own calendar, as a plain `YYYY-MM-DD` date. */
export function plainDateOf(day: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
}

/** The add entry form: no type chosen yet, and today's date where the collector is. */
export function blankCareLogForm(now = new Date()): CareLogFormValues {
  return { type: '', occurredOn: plainDateOf(now), note: '' }
}

/** The edit form for a saved entry. */
export function careLogFormValues(entry: CareLogEntry): CareLogFormValues {
  return { type: entry.type, occurredOn: entry.occurredOn, note: entry.note ?? '' }
}
