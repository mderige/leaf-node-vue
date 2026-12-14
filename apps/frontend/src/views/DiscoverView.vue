<script setup lang="ts">
import { ChevronDown, Search } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import ListingCard from '@/components/listings/ListingCard.vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { listings } from '@/data/placeholder'

const filters = ['Genus', 'Growth stage', 'Price', 'Ships to']
const featured = listings.slice(0, 3)
</script>

<template>
  <PageHeader
    title="Discover"
    subtitle="Rare aroids, hoyas and more from collectors you can trust."
  />

  <section aria-label="Search and filters" class="mb-12 space-y-4">
    <div class="relative max-w-2xl">
      <label for="discover-search" class="sr-only">Search listings</label>
      <Search
        class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        id="discover-search"
        type="search"
        placeholder="Search by species, cultivar or seller"
        class="h-11 bg-card pl-10 text-base"
      />
    </div>
    <ul class="flex flex-wrap gap-2" aria-label="Filters">
      <li v-for="filter in filters" :key="filter">
        <Button variant="outline" size="sm" class="rounded-full bg-card">
          {{ filter }}
          <ChevronDown class="size-3.5 text-muted-foreground" aria-hidden="true" />
        </Button>
      </li>
    </ul>
  </section>

  <section aria-labelledby="featured-heading" class="mb-14">
    <div class="mb-5 flex items-baseline justify-between">
      <h2 id="featured-heading" class="text-2xl font-medium">Featured</h2>
      <p class="text-sm text-muted-foreground">Hand-picked this week</p>
    </div>
    <div class="grid gap-6 md:grid-cols-3">
      <ListingCard
        v-for="listing in featured"
        :key="listing.id"
        :listing="listing"
        size="featured"
      />
    </div>
  </section>

  <section aria-labelledby="all-heading">
    <div class="mb-5 flex items-baseline justify-between">
      <h2 id="all-heading" class="text-2xl font-medium">All listings</h2>
      <p class="text-sm text-muted-foreground">{{ listings.length }} results</p>
    </div>
    <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      <ListingCard v-for="listing in listings" :key="listing.id" :listing="listing" />
    </div>
  </section>
</template>
