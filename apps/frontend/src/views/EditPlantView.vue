<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CircleAlert, SearchX } from '@lucide/vue'
import {
  plantDisplayName,
  type Plant,
  type PlantFormOutput,
  type PlantSaveResponse,
} from '@leaf-node/shared'
import BackLink from '@/components/common/BackLink.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import PageHeader from '@/components/common/PageHeader.vue'
import PlantForm from '@/components/plants/PlantForm.vue'
import { Button } from '@/components/ui/button'
import { usePlant } from '@/composables/usePlant'
import { plantChanges, plantFormValues } from '@/lib/plantForm'
import { useCollectionStore } from '@/stores/collection'

const route = useRoute()
const router = useRouter()
const collection = useCollectionStore()

const plantId = computed(() => String(route.params.id))
const { plant, status, reload } = usePlant(plantId)

const record = computed(() => ({ name: 'plant', params: { id: plantId.value } }))

/** Sends only what changed. With nothing changed, there's nothing to save. */
async function save(values: PlantFormOutput): Promise<PlantSaveResponse> {
  const current = plant.value
  if (!current) return { status: 'not-found' }
  const changes = plantChanges(current, values)
  if (Object.keys(changes).length === 0) return { status: 'saved', plant: current }
  return collection.updatePlant(current.id, changes)
}

function openRecord(saved: Plant) {
  void router.push({ name: 'plant', params: { id: saved.id } })
}
</script>

<template>
  <div class="mb-6"><BackLink :to="record" label="Back to the plant" /></div>

  <template v-if="plant">
    <PageHeader
      :title="`Edit ${plantDisplayName(plant)}`"
      subtitle="Change any detail. Only the species is required."
    />
    <!-- Keyed by plant, so the form starts again from the plant's values if it changes. -->
    <PlantForm
      :key="plant.id"
      submit-label="Save changes"
      :initial-values="plantFormValues(plant)"
      :initial-species="plant.species"
      :cancel-to="record"
      :save="save"
      @saved="openRecord"
    />
  </template>

  <p v-else-if="status === 'loading'" role="status" class="text-sm text-muted-foreground">
    Loading the plant…
  </p>

  <EmptyState
    v-else-if="status === 'not-found'"
    :icon="SearchX"
    title="Plant not found"
    description="It isn’t in your collection. It may have been removed."
  >
    <Button as-child
      ><RouterLink :to="{ name: 'collection' }">Go to My Collection</RouterLink></Button
    >
  </EmptyState>

  <div v-else role="alert" class="flex flex-wrap items-center gap-3 text-sm text-destructive">
    <CircleAlert class="size-4 shrink-0" aria-hidden="true" />
    We couldn’t load this plant.
    <Button variant="outline" size="sm" class="bg-card" @click="reload">Try again</Button>
  </div>
</template>
