<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CircleAlert, LoaderCircle, Lock, Pencil, SearchX, Trash2 } from '@lucide/vue'
import { plantDisplayName, type Plant } from '@leaf-node/shared'
import BackLink from '@/components/common/BackLink.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import PageHeader from '@/components/common/PageHeader.vue'
import CareLog from '@/components/plants/CareLog.vue'
import PlantPhotos from '@/components/plants/PlantPhotos.vue'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { usePlant } from '@/composables/usePlant'
import { formatPlainDate, formatUsdCents } from '@/lib/format'
import { GROWTH_STAGE_LABELS, VARIEGATION_LABELS } from '@/lib/labels'
import { useCollectionStore } from '@/stores/collection'

const route = useRoute()
const router = useRouter()
const collection = useCollectionStore()

const plantId = computed(() => String(route.params.id))
const { plant, status, reload } = usePlant(plantId)

const name = computed(() => (plant.value ? plantDisplayName(plant.value) : ''))

type Detail = { term: string; value: string | null; italic?: boolean; multiline?: boolean }

function identity(p: Plant): Detail[] {
  return [
    { term: 'Common name', value: p.species.commonName },
    { term: 'Botanical name', value: p.species.botanicalName, italic: true },
    { term: 'Cultivar', value: p.cultivar && `'${p.cultivar.name}'` },
    { term: 'Nickname', value: p.nickname },
  ]
}

function traits(p: Plant): Detail[] {
  return [
    { term: 'Growth stage', value: p.growthStage && GROWTH_STAGE_LABELS[p.growthStage] },
    { term: 'Node count', value: p.nodeCount === null ? null : String(p.nodeCount) },
    { term: 'Variegation', value: p.variegation && VARIEGATION_LABELS[p.variegation] },
    { term: 'Variegation note', value: p.variegationNote },
  ]
}

function acquisition(p: Plant): Detail[] {
  const price = (cents: number | null) => (cents === null ? null : formatUsdCents(cents))
  return [
    { term: 'Acquired on', value: p.acquiredOn && formatPlainDate(p.acquiredOn) },
    { term: 'Source', value: p.acquisitionSource },
    { term: 'Price paid', value: price(p.pricePaidCents) },
    { term: 'Estimated value', value: price(p.estimatedValueCents) },
  ]
}

const sections = computed(() =>
  plant.value
    ? [
        { title: 'Identity', details: identity(plant.value) },
        { title: 'Traits', details: traits(plant.value) },
        {
          title: 'Acquisition',
          details: acquisition(plant.value),
          note: 'Prices are visible only to you.',
        },
      ]
    : [],
)

const confirmOpen = ref(false)
const removing = ref(false)
const removeError = ref<string | null>(null)

async function remove() {
  const current = plant.value
  if (!current || removing.value) return
  removing.value = true
  removeError.value = null
  try {
    await collection.removePlant(current.id)
    // Removed now, or already gone: either way it's no longer in the collection.
    confirmOpen.value = false
    await router.push({ name: 'collection' })
  } catch (error) {
    console.error(error)
    removeError.value = 'We couldn’t remove the plant. Please try again.'
  } finally {
    removing.value = false
  }
}
</script>

<template>
  <div class="mb-6"><BackLink :to="{ name: 'collection' }" label="Back to My Collection" /></div>

  <template v-if="plant">
    <PageHeader :title="name" :subtitle="plant.species.botanicalName">
      <template #eyebrow>
        <Badge variant="outline" class="gap-1"><Lock aria-hidden="true" />Private</Badge>
      </template>
      <template #actions>
        <Button variant="outline" class="bg-card" as-child>
          <RouterLink :to="{ name: 'plant-edit', params: { id: plant.id } }">
            <Pencil aria-hidden="true" />
            Edit
          </RouterLink>
        </Button>

        <AlertDialog v-model:open="confirmOpen">
          <AlertDialogTrigger as-child>
            <Button variant="destructive">
              <Trash2 aria-hidden="true" />
              Remove
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove {{ name }}?</AlertDialogTitle>
              <AlertDialogDescription>
                Its record is deleted from your collection. This can’t be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <p
              v-if="removeError"
              role="alert"
              class="flex items-center gap-1.5 text-sm text-destructive"
            >
              <CircleAlert class="size-4 shrink-0" aria-hidden="true" />
              {{ removeError }}
            </p>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep plant</AlertDialogCancel>
              <Button
                class="bg-attention text-white hover:bg-attention/90"
                :aria-disabled="removing"
                @click="remove"
              >
                <LoaderCircle
                  v-if="removing"
                  class="animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                {{ removing ? 'Removing…' : 'Remove plant' }}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </template>
    </PageHeader>

    <div class="mb-6 max-w-5xl">
      <PlantPhotos :plant="plant" />
    </div>

    <div class="grid max-w-5xl gap-6 lg:grid-cols-2">
      <Card v-for="section in sections" :key="section.title">
        <CardHeader
          ><CardTitle class="font-heading text-xl">{{ section.title }}</CardTitle></CardHeader
        >
        <CardContent class="space-y-4">
          <dl class="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <div v-for="detail in section.details" :key="detail.term">
              <dt class="text-sm text-muted-foreground">{{ detail.term }}</dt>
              <dd
                v-if="detail.value"
                class="text-sm font-medium text-ink"
                :class="{ italic: detail.italic }"
              >
                {{ detail.value }}
              </dd>
              <dd v-else class="text-sm text-muted-foreground">Not recorded</dd>
            </div>
          </dl>
          <p v-if="section.note" class="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Lock class="size-3.5" aria-hidden="true" />
            {{ section.note }}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle class="font-heading text-xl">Notes</CardTitle></CardHeader>
        <CardContent>
          <p v-if="plant.notes" class="text-sm whitespace-pre-line text-ink">{{ plant.notes }}</p>
          <p v-else class="text-sm text-muted-foreground">No notes yet.</p>
        </CardContent>
      </Card>
    </div>

    <div class="mt-6 max-w-5xl">
      <CareLog :plant="plant" />
    </div>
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
