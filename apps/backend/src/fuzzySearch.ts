import { ilike, or, sql, type AnyColumn, type SQL } from 'drizzle-orm'
import type { Database } from './db/client.ts'

/**
 * How close (0–1) the typed text must be to part of a name to count as a match. pg_trgm's default
 * of 0.6 misses a dropped letter in a short name, such as "calthea" (0.55) or "pepromia" (0.58).
 * Trigrams can't catch every typo: letters swapped in the middle of a short word, such as
 * "pohtos", score too low to match at any useful threshold.
 */
const WORD_SIMILARITY_THRESHOLD = 0.4

/** Escapes the characters LIKE treats specially, so typed text only ever matches itself. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, '\\$&')
}

/**
 * Runs a search in a transaction that sets the threshold `fuzzyMatch` uses. Like `set local`,
 * the setting lasts until the transaction ends, so other queries keep the default.
 */
export function withFuzzySearch<T>(db: Database, search: (tx: Database) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('pg_trgm.word_similarity_threshold', ${String(WORD_SIMILARITY_THRESHOLD)}, true)`,
    )
    return search(tx)
  })
}

/**
 * Whether what the collector typed matches any of these names. Matching is fuzzy (pg_trgm's word
 * similarity), so a small typo such as "monstra" still finds Monstera, and a plain substring match
 * catches short partial words. A name that is null matches nothing. Use it inside
 * `withFuzzySearch`.
 */
export function fuzzyMatch(text: string, names: AnyColumn[]): SQL {
  const contains = `%${escapeLike(text)}%`
  return (
    or(
      // `<%` is "similar to a word in"; trigram indexes on a name speed it up.
      ...names.map((name) => sql`${text} <% ${name}`),
      ...names.map((name) => ilike(name, contains)),
    ) ?? sql`false`
  )
}
