import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { watchDebounced } from '@vueuse/core'
import type { UsernameProblem } from '@leaf-node/shared'
import { fetchUsernameAvailability } from '@/api/username'
import { findUsernameProblem } from '@/lib/usernameFormat'

/** How long typing has to pause before the username is checked. */
export const USERNAME_CHECK_DELAY_MS = 400

export type UsernameStatus =
  /** Nothing typed yet. */
  | { kind: 'empty' }
  /** Still typing: nothing to say until they pause. */
  | { kind: 'typing' }
  | { kind: 'invalid'; reason: UsernameProblem }
  | { kind: 'checking' }
  | { kind: 'available' }
  | { kind: 'unavailable' }
  /** The server couldn't be asked. Saving checks again anyway. */
  | { kind: 'unknown' }

type ServerAnswer = 'available' | 'unavailable' | 'unknown'

/**
 * Checks a username as it's typed: its format right away (with the shared schema), then, once
 * typing pauses, whether it's available. Only the answer for the current text is ever shown.
 */
export function useUsernameAvailability(username: Ref<string>) {
  // The text as of the last pause in typing.
  const settled = ref(username.value)
  watchDebounced(username, (value) => (settled.value = value), {
    debounce: USERNAME_CHECK_DELAY_MS,
  })

  // The server's latest answer, and the username it's about.
  const answer = shallowRef<{ username: string; result: ServerAnswer } | null>(null)
  let inFlight: AbortController | null = null

  watch(settled, async (value) => {
    inFlight?.abort()
    inFlight = null
    if (findUsernameProblem(value)) return

    const controller = new AbortController()
    inFlight = controller
    let result: ServerAnswer
    try {
      const availability = await fetchUsernameAvailability(value, controller.signal)
      // Signed out or no profile yet: the route guard deals with those on the next navigation.
      result =
        availability.status === 'available' || availability.status === 'unavailable'
          ? availability.status
          : 'unknown'
    } catch (error) {
      if (controller.signal.aborted) return
      console.error(error)
      result = 'unknown'
    }
    if (!controller.signal.aborted) answer.value = { username: value, result }
  })

  const status = computed((): UsernameStatus => {
    const value = username.value
    if (value === '') return { kind: 'empty' }
    if (value !== settled.value) return { kind: 'typing' }
    const reason = findUsernameProblem(value)
    if (reason) return { kind: 'invalid', reason }
    if (answer.value?.username === value) return { kind: answer.value.result }
    return { kind: 'checking' }
  })

  /** Checks what's typed now, without waiting for typing to pause (when the form is submitted). */
  function checkNow() {
    settled.value = username.value
  }

  /** Records that saving found the username unavailable, such as taken in the meantime. */
  function markUnavailable(value: string) {
    // An older check still in flight mustn't overwrite this answer.
    inFlight?.abort()
    answer.value = { username: value, result: 'unavailable' }
  }

  return { status, checkNow, markUnavailable }
}
