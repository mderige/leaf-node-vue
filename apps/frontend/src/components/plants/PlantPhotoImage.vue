<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { getToken } from '@clerk/vue'

/**
 * One of a plant's photos. The API serves photos only to their owner, checking the Clerk session
 * cookie the browser sends with the image request. That cookie lasts about a minute and is renewed
 * in the background, so if a photo fails to load, the session is renewed and the photo tried once
 * more.
 */
const props = defineProps<{
  src: string
  alt: string
}>()

const attempt = ref(1)
watch(
  () => props.src,
  () => (attempt.value = 1),
)

const source = computed(() =>
  attempt.value === 1 ? props.src : `${props.src}?attempt=${attempt.value}`,
)

async function retryOnce() {
  if (attempt.value > 1) return
  try {
    await getToken()
  } finally {
    attempt.value = 2
  }
}
</script>

<template>
  <img :src="source" :alt="alt" decoding="async" @error="retryOnce" />
</template>
