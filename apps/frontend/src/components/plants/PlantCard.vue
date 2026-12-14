<script setup lang="ts">
import HealthBadge from '@/components/common/HealthBadge.vue'
import PhotoPlaceholder from '@/components/common/PhotoPlaceholder.vue'
import { Badge } from '@/components/ui/badge'
import type { PlantSummary } from '@/types'

withDefaults(
  defineProps<{
    plant: PlantSummary
    /** Health comes from sensors, so hide it on public views. */
    showHealth?: boolean
    /** Link the card to the owner's plant record. Off on public views. */
    linked?: boolean
  }>(),
  { showHealth: true, linked: true },
)
</script>

<template>
  <article
    class="group relative flex flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-forest-700/40"
  >
    <div class="relative">
      <PhotoPlaceholder :tone="plant.tone" :label="`Photo of ${plant.name}`" class="aspect-[4/3]" />
      <Badge v-if="plant.forSale" class="absolute top-3 left-3 bg-amber text-ink">For sale</Badge>
    </div>
    <div class="flex flex-1 flex-col gap-1 p-4">
      <p class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {{ plant.genus }}
      </p>
      <h3 class="font-heading text-lg leading-snug font-medium text-ink">
        <RouterLink
          v-if="linked"
          :to="{ name: 'plant', params: { id: plant.id } }"
          class="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
        >
          {{ plant.name }}
        </RouterLink>
        <template v-else>{{ plant.name }}</template>
      </h3>
      <p v-if="plant.nickname" class="text-sm text-muted-foreground">“{{ plant.nickname }}”</p>
      <div class="mt-auto flex items-center justify-between gap-2 pt-3">
        <HealthBadge v-if="showHealth" :status="plant.health" size="sm" />
        <span class="ml-auto text-xs text-muted-foreground">Since {{ plant.acquired }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
article:has(a:focus-visible) {
  outline: 3px solid var(--amber);
  outline-offset: 2px;
}
</style>
