<script setup lang="ts">
import { Leaf } from '@lucide/vue'
import { cn } from '@/lib/utils'
import type { PhotoTone } from '@/types'

withDefaults(
  defineProps<{
    tone?: PhotoTone
    label?: string
    class?: string
  }>(),
  { tone: 'fern', label: 'Plant photo placeholder' },
)

const toneClass: Record<PhotoTone, string> = {
  fern: 'bg-forest-700/12 text-forest-700/60',
  moss: 'bg-healthy/15 text-forest-700/60',
  clay: 'bg-at-risk/15 text-forest-700/60',
  sand: 'bg-secondary text-forest-700/60',
}
</script>

<template>
  <div
    role="img"
    :aria-label="label"
    :class="cn('flex items-center justify-center overflow-hidden', toneClass[tone], $props.class)"
  >
    <Leaf class="size-10" stroke-width="1.25" aria-hidden="true" />
  </div>
</template>
