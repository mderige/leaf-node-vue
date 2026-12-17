<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { ArrowRight, Activity, CircleAlert, RotateCcw, RotateCw, X } from '@lucide/vue'
import type { GreenhousePlant, Photo } from '@leaf-node/shared'
import PlantPhotoImage from '@/components/plants/PlantPhotoImage.vue'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { slotName } from '@/lib/greenhouseShelf'
import { GROWTH_STAGE_LABELS } from '@/lib/labels'
import { photoAltText } from '@/lib/photoAltText'
import { useCollectionStore } from '@/stores/collection'
import type { RotationDirection } from '@/stores/greenhouse'

/**
 * The selected plant's photos and details, beside the greenhouse (a bottom sheet on narrow phone
 * screens). It isn't modal, so the shelves stay usable: selecting another plant switches the
 * panel to it. Live readings arrive with Live Plant Telemetry; until then it says there's no live
 * data.
 *
 * In Edit layout (in the 3D view) it starts with buttons to turn the plant left or right and to
 * remove it from the shelf, and the Left and Right arrows turn it too. On phones it then shows
 * only the plant's name and those buttons, as a short bottom sheet, so the shelf stays in view
 * while the collector turns the plant.
 */
const props = defineProps<{
  plant: GreenhousePlant | null
  slotNumber: number | null
  /** Show the Edit layout controls. */
  editing: boolean
}>()

const emit = defineEmits<{
  rotate: [direction: RotationDirection]
  remove: []
}>()

const open = defineModel<boolean>('open', { required: true })

const collection = useCollectionStore()
const isPhone = useMediaQuery('(max-width: 639px)')
/** Arranging on a phone: just the name and the edit buttons, so the shelf stays visible. */
const compact = computed(() => props.editing && isPhone.value)

const photos = computed((): Photo[] =>
  props.plant && collection.photos?.plantId === props.plant.id ? collection.photos.photos : [],
)
const photoStatus = ref<'loading' | 'loaded' | 'failed'>('loading')

async function loadPhotos(plantId: string) {
  if (collection.photos?.plantId !== plantId) photoStatus.value = 'loading'
  try {
    await collection.loadPhotos(plantId)
    if (props.plant?.id === plantId) photoStatus.value = 'loaded'
  } catch (error) {
    console.error(error)
    if (props.plant?.id === plantId && collection.photos?.plantId !== plantId) {
      photoStatus.value = 'failed'
    }
  }
}

watch(
  () => (open.value ? props.plant?.id : undefined),
  (plantId) => {
    if (plantId) void loadPhotos(plantId)
  },
  { immediate: true },
)

const details = computed(() => {
  const plant = props.plant
  if (!plant) return []
  return [
    { term: 'Species', value: plant.species.commonName },
    { term: 'Botanical name', value: plant.species.botanicalName, italic: true },
    { term: 'Cultivar', value: plant.cultivar && `'${plant.cultivar.name}'` },
    { term: 'Growth stage', value: plant.growthStage && GROWTH_STAGE_LABELS[plant.growthStage] },
  ]
})

/** In Edit layout, the Left and Right arrows turn the plant, wherever focus is in the panel. */
function onKeydown(event: KeyboardEvent) {
  if (!props.editing || event.ctrlKey || event.metaKey || event.altKey) return
  const direction = event.key === 'ArrowLeft' ? 'left' : event.key === 'ArrowRight' ? 'right' : null
  if (!direction) return
  event.preventDefault()
  emit('rotate', direction)
}

/** Keeps the panel open when the collector selects another slot: it switches instead. */
function keepOpenForSlots(event: Event) {
  const target = event.target
  if (target instanceof Element && target.closest('[data-keeps-plant-panel]'))
    event.preventDefault()
}
</script>

<template>
  <Sheet v-model:open="open" :modal="false">
    <SheetContent
      :side="isPhone ? 'bottom' : 'right'"
      class="gap-0 overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      :class="{ 'data-[side=bottom]:max-h-[80svh]': !compact }"
      @interact-outside="keepOpenForSlots"
      @keydown="onKeydown"
    >
      <template v-if="plant">
        <SheetHeader class="pr-12" :class="{ 'gap-0.5 pb-3': compact }">
          <p
            v-if="slotNumber !== null"
            class="text-xs font-medium tracking-wide text-muted-foreground uppercase"
            data-testid="panel-slot-name"
          >
            {{ slotName(slotNumber) }}
          </p>
          <SheetTitle
            class="font-heading font-medium text-ink"
            :class="compact ? 'text-xl' : 'text-2xl'"
            >{{ plant.displayName }}</SheetTitle
          >
          <SheetDescription class="italic">{{ plant.species.botanicalName }}</SheetDescription>
        </SheetHeader>

        <div class="space-y-6 px-4" :class="compact ? 'pb-4' : 'pb-6'">
          <div
            v-if="editing"
            role="group"
            aria-label="Arrange this plant"
            class="flex flex-wrap gap-2"
            data-testid="panel-edit-controls"
          >
            <Button variant="outline" class="flex-1 bg-card" @click="emit('rotate', 'left')">
              <RotateCcw aria-hidden="true" />
              Turn left
            </Button>
            <Button variant="outline" class="flex-1 bg-card" @click="emit('rotate', 'right')">
              <RotateCw aria-hidden="true" />
              Turn right
            </Button>
            <Button
              variant="outline"
              class="bg-card text-destructive hover:text-destructive"
              :class="compact ? 'flex-1' : 'w-full'"
              @click="emit('remove')"
            >
              <X aria-hidden="true" />
              Remove<span :class="{ 'sr-only': compact }"> from shelf</span>
            </Button>
          </div>

          <template v-if="!compact">
            <section aria-label="Photos">
              <p
                v-if="photoStatus === 'loading' && photos.length === 0"
                role="status"
                class="text-sm text-muted-foreground"
              >
                Loading photos…
              </p>
              <p
                v-else-if="photoStatus === 'failed'"
                role="alert"
                class="flex items-center gap-1.5 text-sm text-destructive"
              >
                <CircleAlert class="size-4 shrink-0" aria-hidden="true" />
                We couldn’t load the photos.
              </p>
              <p v-else-if="photos.length === 0" class="text-sm text-muted-foreground">
                No photos yet.
              </p>
              <ul v-else class="grid grid-cols-3 gap-2">
                <li
                  v-for="(photo, index) in photos"
                  :key="photo.id"
                  :class="{ 'col-span-3': index === 0 }"
                >
                  <PlantPhotoImage
                    :src="photo.url"
                    :alt="photoAltText(plant.displayName, index, photos.length)"
                    loading="lazy"
                    class="w-full rounded-lg bg-muted object-cover"
                    :class="index === 0 ? 'aspect-[4/3]' : 'aspect-square'"
                  />
                </li>
              </ul>
            </section>

            <section aria-labelledby="panel-details-heading">
              <h3 id="panel-details-heading" class="mb-3 font-heading text-lg font-medium">
                Details
              </h3>
              <dl class="grid grid-cols-2 gap-x-4 gap-y-3">
                <div v-for="detail in details" :key="detail.term">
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
            </section>

            <section aria-labelledby="panel-readings-heading">
              <h3 id="panel-readings-heading" class="sr-only">Live readings</h3>
              <p
                class="flex items-center gap-2 rounded-lg border border-dashed px-3 py-2.5 text-sm text-muted-foreground"
              >
                <Activity class="size-4 shrink-0" aria-hidden="true" />
                No live data
              </p>
            </section>

            <Button variant="outline" class="w-full bg-card" as-child>
              <RouterLink :to="{ name: 'plant', params: { id: plant.id } }">
                Open plant record
                <ArrowRight aria-hidden="true" />
              </RouterLink>
            </Button>
          </template>
        </div>
      </template>
    </SheetContent>
  </Sheet>
</template>
