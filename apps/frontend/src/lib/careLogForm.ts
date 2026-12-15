import type { CareLogEntry, CareLogFormValues } from '@leaf-node/shared'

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
