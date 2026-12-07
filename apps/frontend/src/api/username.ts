import {
  chooseUsernameResponseSchema,
  usernameAvailabilitySchema,
  type ChooseUsernameRequest,
  type ChooseUsernameResponse,
  type UsernameAvailability,
} from '@leaf-node/shared'
import { apiFetch } from './client'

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
  if (!response.ok && response.status !== 401 && response.status !== 409) {
    throw new Error(`GET /api/me/username-availability failed with status ${response.status}`)
  }
  return usernameAvailabilitySchema.parse(await response.json())
}

/** Sets the signed-in collector's username and temperature unit. Works once per account. */
export async function postUsername(choice: ChooseUsernameRequest): Promise<ChooseUsernameResponse> {
  const response = await apiFetch('/me/username', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(choice),
  })
  // 400 (invalid format), 401 and 409 still carry a well-formed answer.
  if (!response.ok && ![400, 401, 409].includes(response.status)) {
    throw new Error(`POST /api/me/username failed with status ${response.status}`)
  }
  return chooseUsernameResponseSchema.parse(await response.json())
}
