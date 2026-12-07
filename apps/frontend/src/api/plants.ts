import {
  plantDeleteResponseSchema,
  plantListResponseSchema,
  plantResponseSchema,
  plantSaveResponseSchema,
  type Plant,
  type PlantCreate,
  type PlantDeleteResponse,
  type PlantResponse,
  type PlantSaveResponse,
  type PlantUpdate,
} from '@leaf-node/shared'
import { apiFetch } from './client'

function plantPath(plantId: string) {
  return `/plants/${encodeURIComponent(plantId)}`
}

/** Fails unless the status is OK or one of those that still carry a well-formed answer. */
function check(response: Response, request: string, answered: number[] = []) {
  if (!response.ok && !answered.includes(response.status)) {
    throw new Error(`${request} failed with status ${response.status}`)
  }
}

function jsonBody(method: string, body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
}

/** The signed-in collector's plants, newest first. */
export async function fetchPlants(): Promise<Plant[]> {
  const response = await apiFetch('/plants')
  check(response, 'GET /api/plants')
  return plantListResponseSchema.parse(await response.json()).plants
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
