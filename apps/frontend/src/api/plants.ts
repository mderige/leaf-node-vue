import {
  collectionSummarySchema,
  plantDeleteResponseSchema,
  plantListResponseSchema,
  plantResponseSchema,
  plantSaveResponseSchema,
  type CollectionSummary,
  type PlantCreate,
  type PlantDeleteResponse,
  type PlantListQuery,
  type PlantListResponse,
  type PlantResponse,
  type PlantSaveResponse,
  type PlantUpdate,
} from '@leaf-node/shared'
import { apiFetch, check, jsonBody } from './client'

export function plantPath(plantId: string) {
  return `/plants/${encodeURIComponent(plantId)}`
}

/**
 * A page of the signed-in collector's plants, searched, filtered and sorted as the query asks
 * (see `plantListQuerySchema`). "not-found" if the `after` plant is no longer in the collection.
 */
export async function fetchPlants(
  query: PlantListQuery,
  signal?: AbortSignal,
): Promise<PlantListResponse> {
  const params = new URLSearchParams()
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined) params.set(name, value)
  }
  const response = await apiFetch(`/plants?${params}`, { signal })
  check(response, 'GET /api/plants', [404])
  return plantListResponseSchema.parse(await response.json())
}

/** Statistics for the signed-in collector's whole collection. */
export async function fetchCollectionSummary(): Promise<CollectionSummary> {
  const response = await apiFetch('/plants/summary')
  check(response, 'GET /api/plants/summary')
  return collectionSummarySchema.parse(await response.json())
}

/** One of the collector's plants; "not-found" for any other plant, theirs or nobody's. */
export async function fetchPlant(plantId: string): Promise<PlantResponse> {
  const response = await apiFetch(plantPath(plantId))
  check(response, 'GET /api/plants/:id', [404])
  return plantResponseSchema.parse(await response.json())
}

export async function postPlant(plant: PlantCreate): Promise<PlantSaveResponse> {
  const response = await apiFetch('/plants', jsonBody('POST', plant))
  check(response, 'POST /api/plants', [400])
  return plantSaveResponseSchema.parse(await response.json())
}

/** Changes only the fields given. */
export async function patchPlant(
  plantId: string,
  changes: PlantUpdate,
): Promise<PlantSaveResponse> {
  const response = await apiFetch(plantPath(plantId), jsonBody('PATCH', changes))
  check(response, 'PATCH /api/plants/:id', [400, 404])
  return plantSaveResponseSchema.parse(await response.json())
}

export async function deletePlant(plantId: string): Promise<PlantDeleteResponse> {
  const response = await apiFetch(plantPath(plantId), { method: 'DELETE' })
  check(response, 'DELETE /api/plants/:id', [404])
  return plantDeleteResponseSchema.parse(await response.json())
}
