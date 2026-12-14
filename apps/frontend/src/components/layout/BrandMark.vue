<script setup lang="ts">
import { Sprout } from '@lucide/vue'
import { cn } from '@/lib/utils'

withDefaults(
  defineProps<{
    tone?: 'light' | 'dark'
    /** Below 360px wide, show only the mark. Screen readers still get the name. */
    markOnlyWhenNarrow?: boolean
  }>(),
  {
    tone: 'dark',
    markOnlyWhenNarrow: false,
  },
)
</script>

<template>
  <RouterLink
    :to="{ name: 'discover' }"
    :class="
      cn(
        'inline-flex shrink-0 items-center gap-2 rounded-md font-heading text-xl font-semibold tracking-tight whitespace-nowrap',
        tone === 'dark' ? 'text-ivory' : 'text-ink',
      )
    "
  >
    <span class="flex size-8 items-center justify-center rounded-lg bg-forest-700 text-ivory">
      <Sprout class="size-4.5" aria-hidden="true" />
    </span>
    <span :class="markOnlyWhenNarrow && 'max-[360px]:sr-only'">Leaf Node</span>
  </RouterLink>
</template>
