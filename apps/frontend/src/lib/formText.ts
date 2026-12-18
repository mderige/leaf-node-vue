import { z } from 'zod'

// Control characters, such as tabs and line breaks.
const CONTROL_CHARACTER = /\p{Cc}/u
const CONTROL_CHARACTER_EXCEPT_LINE_BREAK = /[^\P{Cc}\n]/u

/**
 * An optional text field: trimmed, at most `max` characters, and null when it's empty, so clearing
 * the field clears the value. The API has the same rules and has the final say.
 */
export function optionalText(max: number, tooLong: string) {
  return z
    .string()
    .trim()
    .max(max, { error: tooLong })
    .transform((value) => (value === '' ? null : value))
    .nullable()
}

/** An optional single line of text, such as a name: no line breaks or other control characters. */
export function optionalLine(max: number, messages: { tooLong: string; notOneLine: string }) {
  return optionalText(max, messages.tooLong).refine(
    (value) => value === null || !CONTROL_CHARACTER.test(value),
    { error: messages.notOneLine },
  )
}

/** Optional plain text that may run over several lines, such as a bio or notes. */
export function optionalParagraphs(max: number, messages: { tooLong: string; notPlain: string }) {
  return optionalText(max, messages.tooLong).refine(
    (value) => value === null || !CONTROL_CHARACTER_EXCEPT_LINE_BREAK.test(value),
    { error: messages.notPlain },
  )
}
