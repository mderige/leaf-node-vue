import { computed, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { useAuth } from '@clerk/vue'
import { until } from '@vueuse/core'
import {
  displayName as displayNameOf,
  type ChooseUsernameRequest,
  type ChooseUsernameResponse,
  type MeResponse,
  type ProfileUpdate,
  type ProfileUpdateResponse,
} from '@leaf-node/shared'
import { fetchMe } from '@/api/me'
import { patchProfile } from '@/api/profile'
import { postUsername } from '@/api/username'

/** If Clerk hasn't loaded by then (blocked, or offline), treat the visitor as signed out. */
const CLERK_LOAD_TIMEOUT_MS = 10_000

/** The signed-in collector's profile, loaded from the backend's "who am I" endpoint. */
export const useProfileStore = defineStore('profile', () => {
  const { isLoaded, userId } = useAuth()

  // The latest answer from the backend, and the Clerk user it was fetched for.
  const latest = shallowRef<{ userId: string; me: MeResponse } | null>(null)

  /** The answer for whoever is signed in now; null until it has been fetched. */
  const me = computed(() =>
    latest.value && latest.value.userId === userId.value ? latest.value.me : null,
  )
  const profile = computed(() => (me.value?.status === 'ready' ? me.value.profile : null))
  /** Null while signed out, before the profile exists, and until the collector chooses one. */
  const username = computed(() => profile.value?.username ?? null)
  const temperatureUnit = computed(() => profile.value?.temperatureUnit ?? null)
  const name = computed(() => profile.value?.name ?? null)
  const bio = computed(() => profile.value?.bio ?? null)
  /** The chosen preset avatar; null shows the default avatar. */
  const avatarId = computed(() => profile.value?.avatarId ?? null)
  /** The name to show for the collector: their name, or their username until they set one. */
  const displayName = computed(() => (profile.value ? displayNameOf(profile.value) : null))

  async function whenClerkLoaded() {
    await until(isLoaded).toBe(true, { timeout: CLERK_LOAD_TIMEOUT_MS })
  }

  /** Asks the backend again. Answers "signed-out" without a request when nobody is signed in. */
  async function refresh(): Promise<MeResponse> {
    await whenClerkLoaded()
    const currentUserId = userId.value
    if (!currentUserId) return { status: 'signed-out' }
    const answer = await fetchMe()
    if (answer.status === 'signed-out') {
      // Clerk has a session that the backend rejected. Sending the collector to sign in would
      // bounce them straight back, because Clerk's sign-in redirects anyone already signed in.
      throw new Error(
        'The backend rejected the Clerk session. Check that FRONTEND_ORIGIN in apps/backend/.env matches the origin of this page.',
      )
    }
    latest.value = { userId: currentUserId, me: answer }
    return answer
  }

  /** Like `refresh`, but once the profile exists it is reused rather than fetched again. */
  async function load(): Promise<MeResponse> {
    await whenClerkLoaded()
    if (me.value?.status === 'ready') return me.value
    return refresh()
  }

  /**
   * Saves the collector's username and temperature unit, and keeps the profile the server returns,
   * so the route guard lets them into the app straight away.
   */
  async function chooseUsername(choice: ChooseUsernameRequest): Promise<ChooseUsernameResponse> {
    const currentUserId = userId.value
    const answer = await postUsername(choice)
    if (answer.status === 'saved' && currentUserId) {
      latest.value = { userId: currentUserId, me: { status: 'ready', profile: answer.profile } }
    } else if (answer.status === 'already-set') {
      // Chosen in another tab or request: fetch the username that was saved.
      await refresh()
    }
    return answer
  }

  /**
   * Saves changes to the collector's own profile, and keeps the profile the server returns, so
   * everything showing it (such as the account menu) updates straight away.
   */
  async function updateProfile(update: ProfileUpdate): Promise<ProfileUpdateResponse> {
    const currentUserId = userId.value
    const answer = await patchProfile(update)
    if (answer.status === 'saved' && currentUserId) {
      latest.value = { userId: currentUserId, me: { status: 'ready', profile: answer.profile } }
    }
    return answer
  }

  return {
    me,
    profile,
    username,
    temperatureUnit,
    name,
    bio,
    avatarId,
    displayName,
    refresh,
    load,
    chooseUsername,
    updateProfile,
  }
})
