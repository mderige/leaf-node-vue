import {
  chooseUsernameResponseSchema,
  usernameAvailabilitySchema,
  type ChooseUsernameRequest,
  type ChooseUsernameResponse,
  type UsernameAvailability,
} from '@leaf-node/shared'
import { apiFetch, check, jsonBody } from './client'

/** Asks whether the signed-in collector could choose a username. */
export async function fetchUsernameAvailability(
  username: string,
  signal?: AbortSignal,
): Promise<UsernameAvailability> {
  const response = await apiFetch(
    `/me/username-availability?${new URLSearchParams({ username })}`,
    { signal },
  )
  // Refusals (signed out, profile pending) still carry a well-formed answer.
  check(response, 'GET /api/me/username-availability', [401, 409])
  return usernameAvailabilitySchema.parse(await response.json())
}

/** Sets the signed-in collector's username and temperature unit. Works once per account. */
export async function postUsername(choice: ChooseUsernameRequest): Promise<ChooseUsernameResponse> {
  const response = await apiFetch('/me/username', jsonBody('POST', choice))
  check(response, 'POST /api/me/username', [400, 401, 409])
  return chooseUsernameResponseSchema.parse(await response.json())
}
