<script setup lang="ts">
import { SignUp } from '@clerk/vue'
import { useAfterSignUpUrl } from '@/composables/useAfterSignUpUrl'

const afterSignUpUrl = useAfterSignUpUrl()
</script>

<template>
  <div class="flex justify-center">
    <SignUp path="/sign-up" :force-redirect-url="afterSignUpUrl" />
  </div>
</template>
