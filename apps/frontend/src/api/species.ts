import {
  cultivarListResponseSchema,
  speciesSearchResponseSchema,
  type Cultivar,
  type SpeciesSummary,
} from '@leaf-node/shared'
import { apiFetch } from './client'

/** The species on the shared list that best match what the collector typed, typos included. */
export async function searchSpecies(
  query: string,
  signal?: AbortSignal,
): Promise<SpeciesSummary[]> {
  const response = await apiFetch(`/species?${new URLSearchParams({ q: query })}`, { signal })
  if (!response.ok) throw new Error(`GET /api/species failed with status ${response.status}`)
  return speciesSearchResponseSchema.parse(await response.json()).species
}

/** A species' cultivars, in alphabetical order. */
export async function fetchCultivars(speciesId: string, signal?: AbortSignal): Promise<Cultivar[]> {
  const response = await apiFetch(`/species/${encodeURIComponent(speciesId)}/cultivars`, { signal })
  if (!response.ok) {
    throw new Error(`GET /api/species/:id/cultivars failed with status ${response.status}`)
  }
  return cultivarListResponseSchema.parse(await response.json()).cultivars
}
