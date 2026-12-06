<script setup lang="ts">
import HealthBadge from '@/components/common/HealthBadge.vue'
import type { HealthStatus } from '@/types'

withDefaults(defineProps<{ tone?: 'light' | 'dark' }>(), { tone: 'light' })

const states: HealthStatus[] = ['healthy', 'at-risk', 'attention', 'offline']
</script>

<template>
  <div>
    <h2 class="sr-only">Health legend</h2>
    <ul class="flex flex-wrap gap-x-5 gap-y-2">
      <li v-for="state in states" :key="state">
        <HealthBadge :status="state" :tone="tone" size="sm" />
      </li>
    </ul>
  </div>
</template>
