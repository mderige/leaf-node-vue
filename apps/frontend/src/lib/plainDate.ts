import { z } from 'zod'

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

/** A form field holding a plain date. */
export const plainDateSchema = z
  .string({ error: PLAIN_DATE_ERROR })
  .refine(isPlainDate, { error: PLAIN_DATE_ERROR })
