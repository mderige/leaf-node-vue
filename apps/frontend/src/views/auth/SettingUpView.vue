<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTimeout, useTimeoutPoll } from '@vueuse/core'
import { LoaderCircle, Sprout } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { useSignOut } from '@/composables/useSignOut'
import { continueTo } from '@/router/access'
import { useProfileStore } from '@/stores/profile'

const POLL_INTERVAL_MS = 3000
// After this long, offer a way out in case the profile never arrives.
const SLOW_AFTER_MS = 30_000

const route = useRoute()
const router = useRouter()
const profileStore = useProfileStore()
const signOut = useSignOut()

const unreachable = ref(false)
const slow = useTimeout(SLOW_AFTER_MS)

// Checks right away, then every few seconds until the profile exists. Stops when the screen closes.
const polling = useTimeoutPoll(checkProfile, POLL_INTERVAL_MS, {
  immediate: false,
  immediateCallback: true,
})
onMounted(polling.resume)

async function checkProfile() {
  try {
    const me = await profileStore.refresh()
    unreachable.value = false
    // The collector may have left this screen while the request was in flight.
    if (!polling.isActive.value) return
    if (me.status === 'ready') {
      polling.pause()
      await router.replace(continueTo(route.query.redirect_url))
    } else if (me.status === 'signed-out') {
      polling.pause()
      await router.replace({ name: 'sign-in' })
    }
  } catch (error) {
    unreachable.value = true
    console.error(error)
  }
}
</script>

<template>
  <!-- Sized like Clerk's sign-in and sign-up cards -->
  <section
    class="mx-auto w-full max-w-[25rem] rounded-xl border bg-card px-6 py-10 text-center shadow-sm sm:px-10"
    aria-labelledby="setting-up-title"
  >
    <span
      class="mx-auto flex size-12 items-center justify-center rounded-full bg-muted text-forest-700"
    >
      <Sprout class="size-6" aria-hidden="true" />
    </span>
    <h1 id="setting-up-title" class="mt-5 text-2xl font-medium text-ink">
      Setting up your account
    </h1>
    <p class="mt-2 text-sm text-muted-foreground" role="status">
      <template v-if="unreachable">We can’t reach Leaf Node right now. We’ll keep trying.</template>
      <template v-else-if="slow">
        This is taking longer than usual. You can keep waiting, or sign out and try again later.
      </template>
      <template v-else>
        This usually takes a few seconds. We’ll take you in as soon as it’s ready.
      </template>
    </p>
    <LoaderCircle
      class="mx-auto mt-6 size-5 animate-spin text-forest-700 motion-reduce:animate-none"
      aria-hidden="true"
    />
    <Button v-if="slow" variant="link" class="mt-4" @click="signOut">Sign out</Button>
  </section>
</template>
 