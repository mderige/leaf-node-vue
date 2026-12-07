import { meResponseSchema, type MeResponse } from '@leaf-node/shared'
import { apiFetch } from './client'

/** Asks the backend who the signed-in collector is (the "who am I" endpoint). */
export async function fetchMe(): Promise<MeResponse> {
  const response = await apiFetch('/me')
  // A 401 still carries a well-formed "signed-out" answer.
  if (!response.ok && response.status !== 401) {
    throw new Error(`GET /api/me failed with status ${response.status}`)
  }
  return meResponseSchema.parse(await response.json())
}
