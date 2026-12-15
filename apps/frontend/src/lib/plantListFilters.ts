import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import {
  growthStageSchema,
  PLANT_SEARCH_MAX_LENGTH,
  plantSortSchema,
  type GrowthStage,
  type PlantListQuery,
  type PlantSort,
} from '@leaf-node/shared'

/**
 * What the collection page shows: its search text, sort order and filters. Empty text means no
 * search, or no filter.
 */
export type PlantListFilters = {
  q: string
  sort: PlantSort
  genus: string
  growthStage: GrowthStage | ''
}

export const NO_FILTERS: Readonly<PlantListFilters> = {
  q: '',
  sort: 'newest',
  genus: '',
  growthStage: '',
}

function textIn(query: LocationQuery, name: string): string {
  const value = query[name]
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * The filters in the collection page's address. Values the list can't use, such as an unknown
 * sort order, are left out, so an old or mistyped address still opens the collection.
 */
export function filtersFromQuery(query: LocationQuery): PlantListFilters {
  const sort = plantSortSchema.safeParse(query.sort)
  const growthStage = growthStageSchema.safeParse(query.growthStage)
  return {
    q: textIn(query, 'q').slice(0, PLANT_SEARCH_MAX_LENGTH),
    sort: sort.success ? sort.data : NO_FILTERS.sort,
    genus: textIn(query, 'genus'),
    growthStage: growthStage.success ? growthStage.data : NO_FILTERS.growthStage,
  }
}

/** The page address query for these filters. Defaults are left out, to keep the address short. */
export function queryFromFilters(filters: PlantListFilters): LocationQueryRaw {
  const query: Record<string, string> = {}
  for (const name of ['q', 'sort', 'genus', 'growthStage'] as const) {
    if (filters[name] !== NO_FILTERS[name]) query[name] = filters[name]
  }
  return query
}

/** Whether the filters leave plants out, rather than only putting them in order. */
export function isFiltered(filters: PlantListFilters): boolean {
  return filters.q !== '' || filters.genus !== '' || filters.growthStage !== ''
}

/** The query that asks the API for the first page of plants these filters show. */
export function listQueryFor(filters: PlantListFilters): PlantListQuery {
  return {
    sort: filters.sort,
    q: filters.q || undefined,
    genus: filters.genus || undefined,
    growthStage: filters.growthStage || undefined,
  }
}
