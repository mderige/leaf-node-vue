<script setup lang="ts">
defineProps<{
  title: string
  subtitle?: string
}>()
</script>

<template>
  <header class="flex flex-col gap-4 pb-8 sm:flex-row sm:items-end sm:justify-between">
    <div class="min-w-0 space-y-2">
      <slot name="eyebrow" />
      <h1 class="text-3xl font-medium text-ink sm:text-4xl">{{ title }}</h1>
      <p v-if="subtitle" class="max-w-2xl text-base text-muted-foreground">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.actions" class="flex shrink-0 flex-wrap items-center gap-2">
      <slot name="actions" />
    </div>
  </header>
</template>
