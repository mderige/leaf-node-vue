<script setup lang="ts">
import { ChartLine } from '@lucide/vue'

withDefaults(defineProps<{ label?: string }>(), { label: 'Chart placeholder' })
</script>

<template>
  <div
    class="flex min-h-48 flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/50 p-6 text-center text-sm text-muted-foreground"
  >
    <ChartLine class="size-6 text-forest-700" aria-hidden="true" />
    <span>{{ label }}</span>
  </div>
</template>
