<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ChevronRight, CircleAlert, Plus, Sprout } from '@lucide/vue'
import { plantDisplayName } from '@leaf-node/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import PageHeader from '@/components/common/PageHeader.vue'
import PlantPhotoImage from '@/components/plants/PlantPhotoImage.vue'
import { Button } from '@/components/ui/button'
import { coverAltText } from '@/lib/photoAltText'
import { useCollectionStore } from '@/stores/collection'

const collection = useCollectionStore()

// A list already in the store shows straight away while it's fetched again.
const status = ref<'loading' | 'loaded' | 'failed'>(collection.plants ? 'loaded' : 'loading')

async function load() {
  if (!collection.plants) status.value = 'loading'
  try {
    await collection.loadPlants()
    status.value = 'loaded'
  } catch (error) {
    console.error(error)
    if (!collection.plants) status.value = 'failed'
  }
}

onMounted(load)
</script>

<template>
  <PageHeader title="My Collection" subtitle="Every plant you’ve grown, traded or brought home.">
    <template #actions>
      <Button as-child>
        <RouterLink :to="{ name: 'plant-new' }">
          <Plus aria-hidden="true" />
          Add plant
        </RouterLink>
      </Button>
    </template>
  </PageHeader>

  <p v-if="status === 'loading'" role="status" class="text-sm text-muted-foreground">
    Loading your plants…
  </p>

  <div
    v-else-if="status === 'failed'"
    role="alert"
    class="flex flex-wrap items-center gap-3 text-sm text-destructive"
  >
    <CircleAlert class="size-4 shrink-0" aria-hidden="true" />
    We couldn’t load your plants.
    <Button variant="outline" size="sm" class="bg-card" @click="load">Try again</Button>
  </div>

  <EmptyState
    v-else-if="!collection.plants?.length"
    :icon="Sprout"
    title="No plants yet"
    description="Add your first plant to start keeping its record. Your collection is private."
  >
    <Button as-child>
      <RouterLink :to="{ name: 'plant-new' }">
        <Plus aria-hidden="true" />
        Add plant
      </RouterLink>
    </Button>
  </EmptyState>

  <section v-else aria-labelledby="plants-heading">
    <h2 id="plants-heading" class="sr-only">Plants</h2>
    <ul class="max-w-3xl divide-y overflow-hidden rounded-xl border bg-card">
      <li v-for="plant in collection.plants" :key="plant.id">
        <RouterLink
          :to="{ name: 'plant', params: { id: plant.id } }"
          class="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-amber"
        >
          <span class="flex min-w-0 items-center gap-4">
            <PlantPhotoImage
              v-if="plant.coverPhoto"
              :src="plant.coverPhoto.url"
              :alt="coverAltText(plantDisplayName(plant))"
              loading="lazy"
              class="size-14 shrink-0 rounded-md bg-muted object-cover"
            />
            <span
              v-else
              class="flex size-14 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
              data-testid="no-cover-photo"
            >
              <Sprout class="size-5" aria-hidden="true" />
            </span>
            <span class="min-w-0">
              <span class="block truncate font-medium text-ink">{{ plantDisplayName(plant) }}</span>
              <span class="block truncate text-sm text-muted-foreground">
                <span class="italic">{{ plant.species.botanicalName }}</span>
              </span>
            </span>
          </span>
          <ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </RouterLink>
      </li>
    </ul>
  </section>
</template>
