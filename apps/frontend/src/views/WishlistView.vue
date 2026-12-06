<script setup lang="ts">
import PageHeader from '@/components/common/PageHeader.vue'
import ListingCard from '@/components/listings/ListingCard.vue'
import { listings } from '@/data/placeholder'
import type { ListingSummary } from '@/types'

const saved: ListingSummary[] = [
  ...listings.slice(1, 4),
  { ...listings[6]!, sold: true },
  listings[4]!,
]
</script>

<template>
  <PageHeader title="Wishlist" subtitle="Listings you’ve saved to come back to." />
  <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
    <ListingCard v-for="listing in saved" :key="listing.id" :listing="listing" />
  </div>
</template>
