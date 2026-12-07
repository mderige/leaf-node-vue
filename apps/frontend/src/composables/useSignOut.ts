import { useClerk } from '@clerk/vue'
import { useRouter } from 'vue-router'

/** Returns a function that signs the collector out of Clerk and then shows Discover. */
export function useSignOut() {
  const clerk = useClerk()
  const router = useRouter()
  return () => clerk.value?.signOut({ redirectUrl: router.resolve({ name: 'discover' }).href })
}
