import {
  profileUpdateResponseSchema,
  type ProfileUpdate,
  type ProfileUpdateResponse,
} from '@leaf-node/shared'
import { apiFetch } from './client'

/** Updates the signed-in collector's own profile: any of name, bio, avatar and temperature unit. */
export async function patchProfile(update: ProfileUpdate): Promise<ProfileUpdateResponse> {
  const response = await apiFetch('/me/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(update),
  })
  // 400 (invalid), 401 and 409 still carry a well-formed answer.
  if (!response.ok && ![400, 401, 409].includes(response.status)) {
    throw new Error(`PATCH /api/me/profile failed with status ${response.status}`)
  }
  return profileUpdateResponseSchema.parse(await response.json())
}
