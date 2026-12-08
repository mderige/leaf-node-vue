<script setup lang="ts">
import { Sprout } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** The prompt shown while the collector's greenhouse has no plants. */
defineProps<{ class?: string }>()

const emit = defineEmits<{
  /** Start placing plants: turns on Edit layout. */
  add: []
}>()
</script>

<template>
  <div
    :class="
      cn(
        'flex max-w-xl flex-col items-center gap-3 rounded-2xl border border-dashed border-ivory/25 px-6 py-16 text-center text-ivory',
        $props.class,
      )
    "
    data-testid="greenhouse-empty"
  >
    <span class="flex size-12 items-center justify-center rounded-full bg-ivory/10 text-amber">
      <Sprout class="size-6" aria-hidden="true" />
    </span>
    <h2 class="text-xl font-medium">Your greenhouse is empty</h2>
    <p class="max-w-md text-sm text-ivory/80">
      Place plants from your collection on its 12 shelves. Moving them here never changes their
      records.
    </p>
    <Button class="mt-2 bg-amber text-ink hover:bg-amber/90" @click="emit('add')">
      Add your first plant
    </Button>
  </div>
</template>
