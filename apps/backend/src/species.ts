import { asc, desc, eq, sql } from 'drizzle-orm'
import type { Cultivar, SpeciesSummary } from '@leaf-node/shared'
import type { Database } from './db/client.ts'
import { cultivars, species } from './db/schema.ts'
import { escapeLike, fuzzyMatch, withFuzzySearch } from './fuzzySearch.ts'

/** The most species a search returns. */
export const SPECIES_SEARCH_LIMIT = 10

/**
 * The columns of a species that searches and plants show. The growth habit isn't one: the API
 * sends each plant's model key instead (`modelKeyForSpecies`).
 */
export const speciesSummaryColumns = {
  id: species.id,
  genus: species.genus,
  speciesName: species.speciesName,
  botanicalName: species.botanicalName,
  commonName: species.commonName,
}

/**
 * The species that best match what the collector typed, by common or botanical name, typos
 * included (see `fuzzyMatch`). Names that start with the text come first, then the closest
 * matches.
 */
export async function searchSpecies(
  db: Database,
  text: string,
  limit = SPECIES_SEARCH_LIMIT,
): Promise<SpeciesSummary[]> {
  const query = text.trim()
  if (query === '') return []
  const startsWith = `${escapeLike(query)}%`

  return withFuzzySearch(db, (tx) =>
    tx
      .select(speciesSummaryColumns)
      .from(species)
      .where(fuzzyMatch(query, [species.commonName, species.botanicalName]))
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
      .limit(limit),
  )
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
