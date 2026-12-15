const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const usdWithCents = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
})

/** A price stored in whole cents, in dollars: 12950 as "$129.50", 12000 as "$120". */
export function formatUsdCents(cents: number): string {
  return cents % 100 === 0 ? usd.format(cents / 100) : usdWithCents.format(cents / 100)
}

const plainDateFormat = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'long',
  timeZone: 'UTC',
})

/**
 * A plain `YYYY-MM-DD` date for reading, such as "March 14, 2025". It has no time zone, so it's
 * formatted as the same day everywhere.
 */
export function formatPlainDate(date: string): string {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  return plainDateFormat.format(new Date(Date.UTC(year, month - 1, day)))
}

const wholeNumber = new Intl.NumberFormat('en-US')

/** A count with its noun, singular or plural to match: "1 plant", "0 genera", "1,204 plants". */
export function formatCount(count: number, one: string, many: string): string {
  return `${wholeNumber.format(count)} ${count === 1 ? one : many}`
}
