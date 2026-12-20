import { z } from 'zod'

// Control characters, such as tabs and line breaks.
const CONTROL_CHARACTER = /\p{Cc}/u
const CONTROL_CHARACTER_EXCEPT_LINE_BREAK = /[^\P{Cc}\n]/u

// How the API's OpenAPI document explains what `optionalText` does, which JSON Schema can't express.
const CLEARED = 'Trimmed, and an empty text clears the field, as null does.'

/**
 * An optional piece of plain text: trimmed, at most `max` characters, and saved as null when it's
 * empty, so clearing the field clears the value. Lengths are counted as JavaScript strings count
 * them, the same way the forms count them.
 */
export function optionalText(max: number, tooLong: string) {
  return z
    .string()
    .trim()
    .max(max, { error: tooLong })
    .transform((value) => (value === '' ? null : value))
    .nullable()
}

/** Optional plain text on a single line, such as a name: no line breaks or other control characters. */
export function optionalLine(max: number, messages: { tooLong: string; notOneLine: string }) {
  return optionalText(max, messages.tooLong)
    .refine((value) => value === null || !CONTROL_CHARACTER.test(value), {
      error: messages.notOneLine,
    })
    .meta({ description: `Plain text on one line, with no control characters. ${CLEARED}` })
}

/** Optional plain text that may run over several lines, such as a bio or notes. */
export function optionalParagraphs(max: number, messages: { tooLong: string; notPlain: string }) {
  return optionalText(max, messages.tooLong)
    .refine((value) => value === null || !CONTROL_CHARACTER_EXCEPT_LINE_BREAK.test(value), {
      error: messages.notPlain,
    })
    .meta({
      description: `Plain text that may run over several lines, with no control characters but line breaks. ${CLEARED}`,
    })
}

/**
 * Options for `z.strictObject` that refuse fields a request can't have, naming them, such as an
 * owner or an id.
 */
export const refuseUnknownFields = {
  error: (issue: z.core.$ZodRawIssue) => {
    if (issue.code !== 'unrecognized_keys') return undefined
    const keys = issue.keys as string[]
    return `Unknown field${keys.length > 1 ? 's' : ''}: ${keys.join(', ')}.`
  },
}
