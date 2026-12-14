<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { MapPin, Warehouse } from '@lucide/vue'
import CollectorAvatar from '@/components/common/CollectorAvatar.vue'
import ListingCard from '@/components/listings/ListingCard.vue'
import PlantCard from '@/components/plants/PlantCard.vue'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { listings, plants } from '@/data/placeholder'

const route = useRoute()
const username = computed(() => String(route.params.username))

const publicPlants = plants.slice(0, 4)
const currentListings = listings.slice(0, 3)
</script>

<template>
  <section
    aria-labelledby="profile-name"
    class="mb-10 flex flex-col gap-6 rounded-2xl border bg-card p-6 sm:flex-row sm:items-start lg:p-8"
  >
    <CollectorAvatar :avatar-id="null" size="xl" />
    <div class="min-w-0 flex-1 space-y-3">
      <div>
        <h1 id="profile-name" class="text-3xl font-medium text-ink sm:text-4xl">Theo Achterberg</h1>
        <p class="text-muted-foreground">@{{ username }}</p>
      </div>
      <p class="flex items-center gap-1.5 text-sm text-muted-foreground">
        <MapPin class="size-4" aria-hidden="true" />
        Asheville, NC
      </p>
      <p class="max-w-2xl leading-relaxed text-ink/90">
        Aroid grower for ten years, mostly Anthurium and Philodendron. I propagate from my own
        mother plants and ship carefully in all seasons.
      </p>
    </div>
    <div class="flex flex-wrap gap-2 sm:flex-col">
      <Button>Follow</Button>
      <Button variant="outline" class="bg-card" as-child>
        <RouterLink :to="`/collectors/${username}/greenhouse`">
          <Warehouse aria-hidden="true" />
          View greenhouse
        </RouterLink>
      </Button>
    </div>
  </section>

  <Tabs default-value="plants" class="gap-6">
    <TabsList aria-label="Profile sections">
      <TabsTrigger value="plants" class="px-4">Public plants</TabsTrigger>
      <TabsTrigger value="listings" class="px-4">Current listings</TabsTrigger>
    </TabsList>
    <TabsContent value="plants">
      <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <PlantCard
          v-for="plant in publicPlants"
          :key="plant.id"
          :plant="plant"
          :show-health="false"
          :linked="false"
        />
      </div>
    </TabsContent>
    <TabsContent value="listings">
      <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <ListingCard v-for="listing in currentListings" :key="listing.id" :listing="listing" />
      </div>
    </TabsContent>
  </Tabs>
</template>
