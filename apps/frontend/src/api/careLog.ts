import {
  careLogDeleteResponseSchema,
  careLogResponseSchema,
  careLogSaveResponseSchema,
  type CareLogDeleteResponse,
  type CareLogEntry,
  type CareLogEntryInput,
  type CareLogSaveResponse,
} from '@leaf-node/shared'
import { apiFetch, check, jsonBody } from './client'
import { plantPath } from './plants'

const careLogPath = (plantId: string) => `${plantPath(plantId)}/care-log`
const entryPath = (plantId: string, entryId: string) =>
  `${careLogPath(plantId)}/${encodeURIComponent(entryId)}`

/** A plant's care log, newest first. */
export async function fetchCareLog(plantId: string): Promise<CareLogEntry[]> {
  const response = await apiFetch(careLogPath(plantId))
  check(response, 'GET /api/plants/:id/care-log')
  return careLogResponseSchema.parse(await response.json()).entries
}

export async function postCareLogEntry(
  plantId: string,
  entry: CareLogEntryInput,
): Promise<CareLogSaveResponse> {
  const response = await apiFetch(careLogPath(plantId), jsonBody('POST', entry))
  check(response, 'POST /api/plants/:id/care-log', [400, 404])
  return careLogSaveResponseSchema.parse(await response.json())
}

/** Replaces an entry's type, date and note. */
export async function putCareLogEntry(
  plantId: string,
  entryId: string,
  entry: CareLogEntryInput,
): Promise<CareLogSaveResponse> {
  const response = await apiFetch(entryPath(plantId, entryId), jsonBody('PUT', entry))
  check(response, 'PUT /api/plants/:id/care-log/:entryId', [400, 404])
  return careLogSaveResponseSchema.parse(await response.json())
}

export async function deleteCareLogEntry(
  plantId: string,
  entryId: string,
): Promise<CareLogDeleteResponse> {
  const response = await apiFetch(entryPath(plantId, entryId), { method: 'DELETE' })
  check(response, 'DELETE /api/plants/:id/care-log/:entryId', [404])
  return careLogDeleteResponseSchema.parse(await response.json())
}
