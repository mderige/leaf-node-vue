<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { CircleAlert, MoveRight, Plus, Search, Sprout } from '@lucide/vue'
import { plantDisplayName, type Plant } from '@leaf-node/shared'
import PlantPhotoImage from '@/components/plants/PlantPhotoImage.vue'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { alreadyPlacedLabel, slotNameInSentence } from '@/lib/greenhouseLabels'
import { coverAltText } from '@/lib/photoAltText'
import { matchesPlantSearch } from '@/lib/plantSearch'
import { useCollectionStore } from '@/stores/collection'

/**
 * Chooses a plant from the collector's whole collection for an empty shelf slot, searching by
 * name, species or cultivar. Plants already on a shelf are labelled with it: choosing one moves it.
 */
const props = defineProps<{
  /** The slot being filled. */
  slotNumber: number | null
  /** Which slot each plant already on a shelf is in, by plant id. */
  placedIn: ReadonlyMap<string, number>
}>()

const open = defineModel<boolean>('open', { required: true })

const emit = defineEmits<{
  choose: [plant: Plant]
  /**
   * The dialog has closed. It was opened from a slot that has since changed, so the page decides
   * where focus goes, rather than the dialog returning it to a button that may be gone.
   */
  closed: []
}>()

const collection = useCollectionStore()
const search = ref('')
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

// Fresh each time it opens: the collection may have changed in another tab.
watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    search.value = ''
    void load()
  },
  { immediate: true },
)

const title = computed(() =>
  props.slotNumber === null
    ? 'Choose a plant'
    : `Choose a plant for ${slotNameInSentence(props.slotNumber)}`,
)

const plants = computed(() => collection.plants ?? [])
/** The plants matching the search, each with its name and, if it's on a shelf, a note saying so. */
const options = computed(() =>
  plants.value
    .filter((plant) => matchesPlantSearch(plant, search.value))
    .map((plant) => {
      const placedSlot = props.placedIn.get(plant.id)
      return {
        plant,
        name: plantDisplayName(plant),
        placedNote: placedSlot === undefined ? null : alreadyPlacedLabel(placedSlot),
      }
    }),
)

function choose(plant: Plant) {
  emit('choose', plant)
}

function onCloseAutoFocus(event: Event) {
  event.preventDefault()
  emit('closed')
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      class="flex max-h-[85svh] flex-col gap-4 sm:max-w-lg"
      @close-auto-focus="onCloseAutoFocus"
    >
      <DialogHeader>
        <DialogTitle class="font-heading text-xl">{{ title }}</DialogTitle>
        <DialogDescription>
          Pick any plant from your collection. A plant already on the shelf moves here.
        </DialogDescription>
      </DialogHeader>

      <div class="relative">
        <Search
          class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          v-model="search"
          type="search"
          aria-label="Search your plants by name, species or cultivar"
          placeholder="Search by name, species or cultivar"
          class="pl-9"
        />
      </div>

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

      <div v-else-if="plants.length === 0" class="space-y-3 py-4 text-center">
        <p class="text-sm text-muted-foreground">Your collection has no plants yet.</p>
        <Button as-child>
          <RouterLink :to="{ name: 'plant-new' }">
            <Plus aria-hidden="true" />
            Add a plant to your collection
          </RouterLink>
        </Button>
      </div>

      <p
        v-else-if="options.length === 0"
        role="status"
        class="py-4 text-center text-sm text-muted-foreground"
      >
        No plants match “{{ search.trim() }}”.
      </p>

      <ul
        v-else
        class="-mx-2 min-h-0 flex-1 space-y-1 overflow-y-auto px-2"
        aria-label="Your plants"
      >
        <li v-for="{ plant, name, placedNote } in options" :key="plant.id">
          <button
            type="button"
            class="flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-amber"
            :data-plant-id="plant.id"
            @click="choose(plant)"
          >
            <PlantPhotoImage
              v-if="plant.coverPhoto"
              :src="plant.coverPhoto.url"
              :alt="coverAltText(name)"
              loading="lazy"
              class="size-12 shrink-0 rounded-md bg-muted object-cover"
            />
            <span
              v-else
              class="flex size-12 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
            >
              <Sprout class="size-5" aria-hidden="true" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block truncate font-medium text-ink">{{ name }}</span>
              <span class="block truncate text-sm text-muted-foreground italic">
                {{ plant.species.botanicalName }}
              </span>
              <span
                v-if="placedNote"
                class="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-forest-700"
                data-placed-note
              >
                <MoveRight class="size-3.5" aria-hidden="true" />
                {{ placedNote }}
              </span>
            </span>
          </button>
        </li>
      </ul>
    </DialogContent>
  </Dialog>
</template>
