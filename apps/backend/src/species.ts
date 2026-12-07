import { asc, desc, eq, ilike, or, sql } from 'drizzle-orm'
import { SPECIES_SEARCH_LIMIT, type Cultivar, type SpeciesSummary } from '@leaf-node/shared'
import type { Database } from './db/client.ts'
import { cultivars, species } from './db/schema.ts'

/** The columns of a species that searches and plants show. */
export const speciesSummaryColumns = {
  id: species.id,
  genus: species.genus,
  speciesName: species.speciesName,
  botanicalName: species.botanicalName,
  commonName: species.commonName,
  growthHabit: species.growthHabit,
}

/**
 * How close (0–1) the typed text must be to part of a name to count as a match. pg_trgm's default
 * of 0.6 misses a dropped letter in a short name, such as "calthea" (0.55) or "pepromia" (0.58);
 * the closest matches still come first. Trigrams can't catch every typo: letters swapped in the
 * middle of a short word, such as "pohtos", score too low to match at any useful threshold.
 */
const WORD_SIMILARITY_THRESHOLD = 0.4

/** Escapes the characters LIKE treats specially, so typed text only ever matches itself. */
function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, '\\$&')
}

/**
 * The species that best match what the collector typed, by common or botanical name. Matching is
 * fuzzy (pg_trgm's word similarity), so a small typo such as "monstra" still finds Monstera, and a
 * plain substring match catches short partial words. Names that start with the text come first,
 * then the closest matches.
 */
export async function searchSpecies(
  db: Database,
  text: string,
  limit = SPECIES_SEARCH_LIMIT,
): Promise<SpeciesSummary[]> {
  const query = text.trim()
  if (query === '') return []
  const contains = `%${escapeLike(query)}%`
  const startsWith = `${escapeLike(query)}%`

  return db.transaction(async (tx) => {
    // Like `set local`: the setting lasts until this transaction ends, so other queries keep the
    // default.
    await tx.execute(
      sql`select set_config('pg_trgm.word_similarity_threshold', ${String(WORD_SIMILARITY_THRESHOLD)}, true)`,
    )
    return tx
      .select(speciesSummaryColumns)
      .from(species)
      .where(
        or(
          // `<%` is "similar to a word in", which the trigram indexes on both names speed up.
          sql`${query} <% ${species.commonName}`,
          sql`${query} <% ${species.botanicalName}`,
          ilike(species.commonName, contains),
          ilike(species.botanicalName, contains),
        ),
      )
      .orderBy(
        desc(
          sql`(${species.commonName} ilike ${startsWith} or ${species.botanicalName} ilike ${startsWith})`,
        ),
        desc(
          sql`greatest(word_similarity(${query}, ${species.commonName}), word_similarity(${query}, ${species.botanicalName}))`,
        ),
        asc(species.commonName),
        asc(species.botanicalName),
      )
      .limit(limit)
  })
}

export async function findSpecies(
  db: Database,
  speciesId: string,
): Promise<SpeciesSummary | undefined> {
  const [found] = await db
    .select(speciesSummaryColumns)
    .from(species)
    .where(eq(species.id, speciesId))
    .limit(1)
  return found
}

/** A species' cultivars, in alphabetical order. */
export async function listCultivars(db: Database, speciesId: string): Promise<Cultivar[]> {
  return db
    .select({ id: cultivars.id, name: cultivars.name })
    .from(cultivars)
    .where(eq(cultivars.speciesId, speciesId))
    .orderBy(asc(cultivars.nameLower))
}
