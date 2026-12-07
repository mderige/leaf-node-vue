<script setup lang="ts">
import { SignIn } from '@clerk/vue'
import { useAfterSignUpUrl } from '@/composables/useAfterSignUpUrl'

// Clerk turns some sign-in attempts into sign-ups (a new account through a social provider):
// those go through the setting-up screen too.
const afterSignUpUrl = useAfterSignUpUrl()
</script>

<template>
  <div class="flex justify-center">
    <SignIn path="/sign-in" :sign-up-force-redirect-url="afterSignUpUrl" />
  </div>
</template>
