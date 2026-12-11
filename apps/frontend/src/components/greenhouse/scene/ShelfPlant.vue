<script setup lang="ts">
import { computed } from 'vue'
import { Html } from '@tresjs/cientos'
import type { GreenhouseSlot } from '@leaf-node/shared'
import { rotationStepToRadians, slotPosition } from '@/lib/greenhouse3d/layout'
import {
  plantScale,
  plantTopHeight,
  plantVariation,
  stageScale,
} from '@/lib/greenhouse3d/plantSize'
import type { LoadedModel, ModelLibrary } from './modelLibrary'
import type { SceneAssets } from './sceneAssets'

/**
 * A placed plant on the shelf: its model, sized by its growth stage and its own small variation,
 * standing in a group at its slot and turned by its rotation step. Until its model has loaded, or
 * if it can't load, a simple placeholder pot stands in its place.
 */
const props = defineProps<{
  assets: SceneAssets
  library: ModelLibrary
  placed: GreenhouseSlot
  /** The plant's model, once loaded; null until then, or if it failed to load. */
  model: LoadedModel | null
  /** Selected, or focused from the keyboard: a ring on the shelf under the pot. */
  highlighted: boolean
  /** Shows the plant's name above it. */
  labelled: boolean
}>()

const emit = defineEmits<{
  select: [slotNumber: number]
  hover: [hovering: boolean]
}>()

/** The placeholder's top, above the shelf board, for its label. */
const PLACEHOLDER_TOP = 0.48
/** How far above the plant's top its label floats. */
const LABEL_GAP = 0.07

const plant = computed(() => props.placed.plant)
const position = computed(() => slotPosition(props.placed.slotNumber))
const turn = computed(() => rotationStepToRadians(props.placed.rotationStep))
const variation = computed(() => plantVariation(plant.value.id))

/** The plant's own copy of its model: shared geometry, with its leaves in its own green. */
const copy = computed(() =>
  props.model ? props.library.copyFor(props.model, variation.value.leafGreen) : null,
)
const scale = computed(() =>
  props.model ? plantScale(props.model.size, plant.value.growthStage, plant.value.id) : 1,
)

/** The shadow and the ring are sized with the plant, from Cutting up to Mature. */
const footprint = computed(() =>
  props.model ? stageScale(plant.value.growthStage) * variation.value.size : 1,
)
const labelHeight = computed(
  () =>
    (props.model
      ? plantTopHeight(plant.value.modelKey, plant.value.growthStage, plant.value.id)
      : PLACEHOLDER_TOP) + LABEL_GAP,
)
</script>

<template>
  <TresGroup :name="`slot-${placed.slotNumber}`" :position="position">
    <!-- The soft shadow and the selection ring lie on the shelf and don't turn with the plant. -->
    <TresMesh
      :geometry="assets.geometries.unitFlat"
      :material="assets.materials.shadow"
      :position="[0, 0.002, 0]"
      :scale="[0.38 * footprint, 1, 0.38 * footprint]"
    />
    <TresMesh
      v-if="highlighted"
      :geometry="assets.geometries.selectionRing"
      :material="assets.materials.selectionRing"
      :position="[0, 0.004, 0]"
      :scale="[Math.max(footprint, 0.7), 1, Math.max(footprint, 0.7)]"
    />

    <TresGroup
      :rotation="[0, turn, 0]"
      @click="emit('select', placed.slotNumber)"
      @pointerenter="emit('hover', true)"
      @pointerleave="emit('hover', false)"
    >
      <primitive v-if="copy" :object="copy" :scale="[scale, scale, scale]" />
      <TresGroup v-else name="placeholder">
        <TresMesh
          :geometry="assets.geometries.pot"
          :material="assets.materials.terracotta"
          :position="[0, 0.09, 0]"
        />
        <TresMesh
          :geometry="assets.geometries.potRim"
          :material="assets.materials.terracotta"
          :position="[0, 0.175, 0]"
        />
        <TresMesh
          :geometry="assets.geometries.soil"
          :material="assets.materials.soil"
          :position="[0, 0.188, 0]"
        />
        <TresMesh
          :geometry="assets.geometries.foliage"
          :material="assets.materials.foliage"
          :position="[0, 0.33, 0]"
          :scale="[1, 1.2, 1]"
        />
        <!-- Faces the way the plant does: towards the room at rotation step 0. -->
        <TresMesh
          :geometry="assets.geometries.foliage"
          :material="assets.materials.leaf"
          :position="[0, 0.3, 0.15]"
          :scale="[0.45, 0.22, 0.8]"
          :rotation="[-0.35, 0, 0]"
        />
      </TresGroup>
    </TresGroup>

    <!-- Kept below the app's sheets and dialogs (z-50), which Cientos would otherwise cover. -->
    <Html
      v-if="labelled"
      center
      :z-index-range="[40, 0]"
      :position="[0, labelHeight, 0]"
      wrapper-class="pointer-events-none"
    >
      <span
        class="block max-w-48 truncate rounded-full bg-forest-900/90 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-ivory shadow-md ring-1 ring-ivory/20"
        aria-hidden="true"
      >
        {{ plant.displayName }}
      </span>
    </Html>
  </TresGroup>
</template>
