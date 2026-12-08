import {
  greenhouseSaveResponseSchema,
  greenhouseSchema,
  type Greenhouse,
  type GreenhouseLayoutSave,
  type GreenhouseSaveResponse,
} from '@leaf-node/shared'
import { apiFetch, check, jsonBody } from './client'

/** The signed-in collector's own greenhouse, created on first use. */
export async function fetchGreenhouse(): Promise<Greenhouse> {
  const response = await apiFetch('/greenhouse')
  check(response, 'GET /api/greenhouse')
  return greenhouseSchema.parse(await response.json())
}

/** Saves the whole layout, based on the version it was loaded at. */
export async function putGreenhouseLayout(
  layout: GreenhouseLayoutSave,
): Promise<GreenhouseSaveResponse> {
  const response = await apiFetch('/greenhouse/layout', jsonBody('PUT', layout))
  check(response, 'PUT /api/greenhouse/layout', [400, 403, 409])
  return greenhouseSaveResponseSchema.parse(await response.json())
}
