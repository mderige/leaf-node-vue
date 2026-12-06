<script setup lang="ts">
import { Sprout } from '@lucide/vue'
import { cn } from '@/lib/utils'

withDefaults(defineProps<{ tone?: 'light' | 'dark'; to?: string }>(), {
  tone: 'dark',
  to: '/discover',
})
</script>

<template>
  <RouterLink
    :to="to"
    :class="
      cn(
        'inline-flex items-center gap-2 rounded-md font-heading text-xl font-semibold tracking-tight',
        tone === 'dark' ? 'text-ivory' : 'text-ink',
      )
    "
  >
    <span
      :class="
        cn(
          'flex size-8 items-center justify-center rounded-lg',
          tone === 'dark' ? 'bg-forest-700 text-ivory' : 'bg-forest-700 text-ivory',
        )
      "
    >
      <Sprout class="size-4.5" aria-hidden="true" />
    </span>
    Leaf Node
  </RouterLink>
</template>
