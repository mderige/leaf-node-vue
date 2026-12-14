import { meResponseSchema, type MeResponse } from '@leaf-node/shared'
import { apiFetch, check } from './client'

/** Asks the backend who the signed-in collector is (the "who am I" endpoint). */
export async function fetchMe(): Promise<MeResponse> {
  const response = await apiFetch('/me')
  // A 401 still carries a well-formed "signed-out" answer.
  check(response, 'GET /api/me', [401])
  return meResponseSchema.parse(await response.json())
}
