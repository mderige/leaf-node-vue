<script setup lang="ts">
import { computed } from 'vue'
import PhotoPlaceholder from '@/components/common/PhotoPlaceholder.vue'
import { Badge } from '@/components/ui/badge'
import { formatUsdCents } from '@/lib/format'
import type { ListingSummary } from '@/types'

const props = withDefaults(
  defineProps<{
    listing: ListingSummary
    size?: 'default' | 'featured'
  }>(),
  { size: 'default' },
)

const price = computed(() => formatUsdCents(props.listing.priceCents))
</script>

<template>
  <article
    class="group relative flex flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-forest-700/40"
  >
    <div class="relative">
      <PhotoPlaceholder
        :tone="listing.tone"
        :label="`Photo of ${listing.name}`"
        :class="size === 'featured' ? 'aspect-[4/3]' : 'aspect-square'"
      />
      <Badge
        v-if="listing.sold"
        class="absolute top-3 left-3 bg-ink text-ivory"
      >
        Sold
      </Badge>
    </div>

    <div class="flex flex-1 flex-col gap-1 p-4">
      <p class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {{ listing.genus }} · {{ listing.growthStage }}
      </p>
      <h3 class="font-heading text-lg leading-snug font-medium text-ink">
        <RouterLink
          :to="{ name: 'listing', params: { id: listing.id } }"
          class="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
        >
          {{ listing.name }}
        </RouterLink>
      </h3>
      <div class="mt-auto flex items-baseline justify-between gap-2 pt-3">
        <span
          class="text-base font-semibold text-ink"
          :class="{ 'text-muted-foreground line-through': listing.sold }"
        >
          {{ price }}
        </span>
        <span class="truncate text-sm text-muted-foreground">@{{ listing.seller.username }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
/* The stretched link covers the card, so show the focus ring on the card. */
article:has(a:focus-visible) {
  outline: 3px solid var(--amber);
  outline-offset: 2px;
}
</style>
