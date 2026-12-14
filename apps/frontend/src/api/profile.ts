import {
  profileUpdateResponseSchema,
  type ProfileUpdate,
  type ProfileUpdateResponse,
} from '@leaf-node/shared'
import { apiFetch, check, jsonBody } from './client'

/** Updates the signed-in collector's own profile: any of name, bio, avatar and temperature unit. */
export async function patchProfile(update: ProfileUpdate): Promise<ProfileUpdateResponse> {
  const response = await apiFetch('/me/profile', jsonBody('PATCH', update))
  check(response, 'PATCH /api/me/profile', [400, 401, 409])
  return profileUpdateResponseSchema.parse(await response.json())
}
