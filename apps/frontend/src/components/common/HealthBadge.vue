<script setup lang="ts">
import { computed } from 'vue'
import { cn } from '@/lib/utils'
import type { HealthStatus } from '@/types'

const props = withDefaults(
  defineProps<{
    status: HealthStatus
    /** Use `dark` on forest backgrounds such as the greenhouse stage. */
    tone?: 'light' | 'dark'
    size?: 'sm' | 'md'
  }>(),
  { tone: 'light', size: 'md' },
)

const labels: Record<HealthStatus, string> = {
  healthy: 'Healthy',
  'at-risk': 'At risk',
  attention: 'Needs attention',
  offline: 'Offline',
}

const dotClass: Record<HealthStatus, string> = {
  healthy: 'bg-healthy',
  'at-risk': 'bg-at-risk',
  attention: 'bg-attention',
  offline: 'bg-offline',
}

const label = computed(() => labels[props.status])
</script>

<template>
  <span
    :class="
      cn(
        'inline-flex items-center gap-1.5 font-medium whitespace-nowrap',
        size === 'sm' ? 'text-xs' : 'text-sm',
        tone === 'dark' ? 'text-ivory' : 'text-ink',
      )
    "
  >
    <span
      :class="
        cn(
          'inline-block shrink-0 rounded-full',
          size === 'sm' ? 'size-2' : 'size-2.5',
          dotClass[status],
        )
      "
      aria-hidden="true"
    />
    {{ label }}
  </span>
</template>
