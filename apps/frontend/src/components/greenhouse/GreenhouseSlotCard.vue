<script setup lang="ts">
import { computed } from 'vue'
import { Plus, Sprout, X } from '@lucide/vue'
import type { GreenhouseSlot } from '@leaf-node/shared'
import PlantPhotoImage from '@/components/plants/PlantPhotoImage.vue'
import { coverAltText } from '@/lib/photoAltText'
import { slotLabel, slotNameInSentence } from '@/lib/greenhouseLabels'
import { slotPlace } from '@/lib/greenhouseShelf'

/**
 * One shelf slot in the List view. Outside Edit layout, a placed plant is a button that opens its
 * panel, and an empty slot is just labelled. In Edit layout, an empty slot is a button that opens
 * the plant picker, and a placed plant has a Remove button.
 */
const props = defineProps<{
  slotNumber: number
  /** The plant in this slot and which way it faces, if the slot isn't empty. */
  placed: GreenhouseSlot | undefined
  editing: boolean
  /** Whether this slot's plant is the one shown in the panel. */
  selected: boolean
}>()

const emit = defineEmits<{
  /** Open the panel for this slot's plant. */
  select: [slotNumber: number]
  /** Choose a plant for this empty slot. */
  add: [slotNumber: number]
  /** Take this slot's plant off the shelf. */
  remove: [slotNumber: number]
}>()

const plant = computed(() => props.placed?.plant ?? null)
const label = computed(() => slotLabel(props.slotNumber, plant.value))
/** The spot along its tier; the tier's heading names the shelf. */
const spotCaption = computed(() => `Spot ${slotPlace(props.slotNumber)?.spot ?? props.slotNumber}`)
</script>

<template>
  <!-- A placed plant -->
  <div
    v-if="plant"
    :role="editing ? 'group' : undefined"
    :aria-label="editing ? label : undefined"
    class="relative flex h-full flex-col overflow-hidden rounded-xl bg-card text-ink shadow-sm ring-1 ring-forest-900/10 transition-shadow"
    :class="{ 'ring-3 ring-amber': selected && !editing }"
    :data-slot-number="slotNumber"
  >
    <PlantPhotoImage
      v-if="plant.coverPhotoUrl"
      :src="plant.coverPhotoUrl"
      :alt="coverAltText(plant.displayName)"
      loading="lazy"
      class="aspect-square w-full bg-muted object-cover"
    />
    <span
      v-else
      class="flex aspect-square w-full items-center justify-center bg-forest-700/10 text-forest-700/60"
    >
      <Sprout class="size-8" stroke-width="1.5" aria-hidden="true" />
    </span>
    <span class="flex flex-1 flex-col gap-0.5 px-2.5 py-2">
      <span class="text-xs text-muted-foreground">{{ spotCaption }}</span>
      <span class="line-clamp-2 text-sm leading-snug font-medium">{{ plant.displayName }}</span>
    </span>

    <!-- Outside Edit layout the whole card opens the panel. -->
    <button
      v-if="!editing"
      type="button"
      :aria-label="label"
      :aria-pressed="selected"
      class="absolute inset-0 rounded-xl focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber"
      data-keeps-plant-panel
      @click="emit('select', slotNumber)"
    />
    <button
      v-else
      type="button"
      :aria-label="`Remove ${plant.displayName} from ${slotNameInSentence(slotNumber)}`"
      class="absolute top-1.5 right-1.5 inline-flex items-center gap-1 rounded-full bg-forest-900/80 px-2 py-1 text-xs font-medium text-ivory backdrop-blur-sm transition-colors hover:bg-attention focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-amber"
      @click="emit('remove', slotNumber)"
    >
      <X class="size-3.5" aria-hidden="true" />
      Remove
    </button>
  </div>

  <!-- An empty slot, in Edit layout: choose a plant for it -->
  <button
    v-else-if="editing"
    type="button"
    :aria-label="`${label}. Add a plant`"
    class="flex h-full min-h-40 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-amber/60 p-2 text-center text-amber transition-colors hover:border-amber hover:bg-ivory/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber"
    :data-slot-number="slotNumber"
    data-keeps-plant-panel
    @click="emit('add', slotNumber)"
  >
    <span class="flex size-9 items-center justify-center rounded-full bg-amber/15">
      <Plus class="size-5" aria-hidden="true" />
    </span>
    <span class="text-sm font-medium">Add a plant</span>
    <span class="text-xs text-ivory/70">{{ spotCaption }}</span>
  </button>

  <!-- An empty slot, outside Edit layout -->
  <div
    v-else
    role="group"
    :aria-label="label"
    class="flex h-full min-h-40 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-ivory/25 p-2 text-center text-ivory/70"
    :data-slot-number="slotNumber"
  >
    <span class="text-xs">{{ spotCaption }}</span>
    <span class="text-sm">Empty</span>
  </div>
</template>
