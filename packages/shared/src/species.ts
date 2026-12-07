import { z } from 'zod'

/**
 * How a species grows, which later picks its model in the greenhouse. The database's
 * `growth_habit` enum uses these ids.
 */
export const GROWTH_HABITS = ['upright', 'trailing', 'climbing', 'rosette', 'clumping'] as const
export const growthHabitSchema = z.enum(GROWTH_HABITS)
export type GrowthHabit = z.infer<typeof growthHabitSchema>

export const GROWTH_HABIT_LABELS: Record<GrowthHabit, string> = {
  upright: 'Upright',
  trailing: 'Trailing',
  climbing: 'Climbing',
  rosette: 'Rosette',
  clumping: 'Clumping',
}

/** The most species a search returns. */
export const SPECIES_SEARCH_LIMIT = 10
/** Longer search text is refused: no species name comes close. */
export const SPECIES_SEARCH_MAX_LENGTH = 100

/**
 * A species on the shared list, as searches and plants show it. `botanicalName` is the genus and
 * species name together, such as "Monstera deliciosa".
 */
export const speciesSummarySchema = z.object({
  id: z.uuid(),
  genus: z.string(),
  speciesName: z.string(),
  botanicalName: z.string(),
  commonName: z.string(),
  growthHabit: growthHabitSchema,
})

export type SpeciesSummary = z.infer<typeof speciesSummarySchema>

/** A cultivar of a species on the shared list. The name is stored without quotes. */
export const cultivarSchema = z.object({
  id: z.uuid(),
  name: z.string(),
})

export type Cultivar = z.infer<typeof cultivarSchema>

/** The answer from `GET /api/species?q=…`: the best matches first, at most SPECIES_SEARCH_LIMIT. */
export const speciesSearchResponseSchema = z.object({
  species: z.array(speciesSummarySchema),
})

export type SpeciesSearchResponse = z.infer<typeof speciesSearchResponseSchema>

/** The answer from `GET /api/species/:id/cultivars`, in alphabetical order. */
export const cultivarListResponseSchema = z.object({
  cultivars: z.array(cultivarSchema),
})

export type CultivarListResponse = z.infer<typeof cultivarListResponseSchema>
