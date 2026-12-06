<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{
  icon: Component
  title: string
  description?: string
}>()
</script>

<template>
  <div
    class="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-card px-6 py-16 text-center"
  >
    <span class="flex size-12 items-center justify-center rounded-full bg-muted text-forest-700">
      <component :is="icon" class="size-6" aria-hidden="true" />
    </span>
    <h2 class="text-xl font-medium text-ink">{{ title }}</h2>
    <p v-if="description" class="max-w-md text-sm text-muted-foreground">{{ description }}</p>
    <div v-if="$slots.default" class="mt-2 flex flex-wrap justify-center gap-2">
      <slot />
    </div>
  </div>
</template>
