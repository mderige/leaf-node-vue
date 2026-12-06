<script setup lang="ts">
import { Plus } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import StatTile from '@/components/common/StatTile.vue'
import PlantCard from '@/components/plants/PlantCard.vue'
import { Button } from '@/components/ui/button'
import { plants } from '@/data/placeholder'

const stats = [
  { label: 'Plants', value: 24, hint: 'Across 11 genera' },
  { label: 'Healthy', value: 19, hint: 'Readings in range' },
  { label: 'Need attention', value: 2, hint: 'Check soil moisture' },
  { label: 'Listed for sale', value: 3, hint: '2 open requests' },
]
</script>

<template>
  <PageHeader title="My Collection" subtitle="Every plant you’ve grown, traded or brought home.">
    <template #actions>
      <Button>
        <Plus aria-hidden="true" />
        Add plant
      </Button>
    </template>
  </PageHeader>

  <section aria-label="Collection stats" class="mb-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
    <StatTile v-for="stat in stats" :key="stat.label" v-bind="stat" />
  </section>

  <section aria-labelledby="plants-heading">
    <h2 id="plants-heading" class="sr-only">Plants</h2>
    <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      <PlantCard v-for="plant in plants" :key="plant.id" :plant="plant" />
    </div>
  </section>
</template>
