<script setup lang="ts">
import { useRouter } from 'vue-router'
import type { Plant } from '@leaf-node/shared'
import BackLink from '@/components/common/BackLink.vue'
import PageHeader from '@/components/common/PageHeader.vue'
import PlantForm from '@/components/plants/PlantForm.vue'
import type { PlantFormOutput } from '@/lib/plantForm'
import { useCollectionStore } from '@/stores/collection'

const router = useRouter()
const collection = useCollectionStore()

function save(values: PlantFormOutput) {
  return collection.addPlant(values)
}

function openRecord(plant: Plant) {
  void router.push({ name: 'plant', params: { id: plant.id } })
}
</script>

<template>
  <div class="mb-6"><BackLink :to="{ name: 'collection' }" label="Back to My Collection" /></div>
  <PageHeader title="Add plant" subtitle="Choose its species, then add whatever else you know." />
  <PlantForm
    submit-label="Add plant"
    :cancel-to="{ name: 'collection' }"
    :save="save"
    @saved="openRecord"
  />
</template>
