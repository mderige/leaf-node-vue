<script setup lang="ts">
import { computed } from 'vue'
import { SHELF, SLOT_SPACING, slotPosition } from '@/lib/greenhouse3d/layout'
import type { SceneAssets } from './sceneAssets'

/**
 * An empty slot in Edit layout: a round "+" badge standing on the shelf board, facing the room.
 * Clicking or tapping it, or anywhere in the generous invisible area around it, asks to add a
 * plant there, which opens the plant picker.
 */
const props = defineProps<{
  assets: SceneAssets
  slotNumber: number
  /** Focused from the keyboard: a ring on the shelf under the badge. */
  highlighted: boolean
}>()

const emit = defineEmits<{
  add: [slotNumber: number]
  hover: [hovering: boolean]
}>()

/** How high the badge's middle stands above the board. */
const BADGE_HEIGHT = 0.12
/** The invisible target: most of the slot's width and the shelf's depth, up to this height. */
const HIT_HEIGHT = 0.32

const position = computed(() => slotPosition(props.slotNumber))
const hitScale: [number, number, number] = [SLOT_SPACING * 0.9, HIT_HEIGHT, SHELF.depth]
</script>

<template>
  <TresGroup :name="`empty-slot-${slotNumber}`" :position="position">
    <TresMesh
      v-if="highlighted"
      :geometry="assets.geometries.selectionRing"
      :material="assets.materials.selectionRing"
      :position="[0, 0.004, 0]"
      :scale="[0.7, 1, 0.7]"
    />
    <TresMesh
      :geometry="assets.geometries.addMarker"
      :material="assets.materials.addMarker"
      :position="[0, BADGE_HEIGHT, 0.04]"
      :scale="highlighted ? [1.2, 1.2, 1.2] : [1, 1, 1]"
    />
    <TresMesh
      name="hit-area"
      :geometry="assets.geometries.unitBox"
      :material="assets.materials.hitArea"
      :position="[0, HIT_HEIGHT / 2, 0]"
      :scale="hitScale"
      @click="emit('add', slotNumber)"
      @pointerenter="emit('hover', true)"
      @pointerleave="emit('hover', false)"
    />
  </TresGroup>
</template>
