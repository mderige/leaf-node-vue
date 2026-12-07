import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

/**
 * Where Clerk should go once someone finishes signing up: the "Setting up your account" screen,
 * which waits for the sign-up webhook to create the profile and then continues to the page they
 * were heading for (the current `redirect_url`).
 */
export function useAfterSignUpUrl() {
  const route = useRoute()
  const router = useRouter()
  return computed(
    () =>
      router.resolve({ name: 'setting-up', query: { redirect_url: route.query.redirect_url } })
        .href,
  )
}
