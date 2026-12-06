<script setup lang="ts">
import type { Component } from 'vue'
import HealthBadge from '@/components/common/HealthBadge.vue'
import type { HealthStatus } from '@/types'

defineProps<{
  label: string
  value: string
  unit?: string
  icon: Component
  status?: HealthStatus
  /** e.g. the target range for this reading */
  hint?: string
}>()
</script>

<template>
  <div class="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4">
    <span class="flex items-center gap-2 text-sm text-muted-foreground">
      <component :is="icon" class="size-4 shrink-0 text-forest-700" aria-hidden="true" />
      {{ label }}
    </span>
    <p class="font-heading text-3xl leading-none font-medium text-ink">
      {{ value }}<span v-if="unit" class="ml-1 font-sans text-base font-normal text-muted-foreground">{{ unit }}</span>
    </p>
    <div v-if="status || hint" class="flex flex-col gap-1">
      <HealthBadge v-if="status" :status="status" size="sm" />
      <p v-if="hint" class="text-xs text-muted-foreground">{{ hint }}</p>
    </div>
  </div>
</template>
