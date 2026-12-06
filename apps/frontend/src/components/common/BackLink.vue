<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import type { RouteLocationRaw } from 'vue-router'

defineProps<{
  to: RouteLocationRaw
  label: string
}>()
</script>

<template>
  <RouterLink
    :to="to"
    class="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-ink"
  >
    <ArrowLeft class="size-4" aria-hidden="true" />
    {{ label }}
  </RouterLink>
</template>
