<script setup lang="ts">
defineProps<{
  label: string
  value: string | number
  hint?: string
}>()
</script>

<template>
  <div class="rounded-xl border bg-card px-5 py-4">
    <p class="text-sm text-muted-foreground">{{ label }}</p>
    <p class="mt-1 font-heading text-3xl font-medium text-ink">{{ value }}</p>
    <p v-if="hint" class="mt-1 text-xs text-muted-foreground">{{ hint }}</p>
  </div>
</template>
