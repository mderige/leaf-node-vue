<script setup lang="ts">
import { computed } from 'vue'
import { Html } from '@tresjs/cientos'
import type { GreenhouseSlot } from '@leaf-node/shared'
import { rotationStepToRadians, slotPosition } from '@/lib/greenhouse3d/layout'
import type { SceneAssets } from './sceneAssets'

/**
 * A placed plant, until real models arrive (Step 3): a terracotta pot with a simple green shape
 * on top, and a small leaf on the side it faces. It stands in a group at its slot, turned by its
 * rotation step, so a real model can replace the pot and leaves without changing where it is.
 */
const props = defineProps<{
  assets: SceneAssets
  placed: GreenhouseSlot
  /** Selected, or focused from the keyboard: a ring on the shelf under the pot. */
  highlighted: boolean
  /** Shows the plant's name above it. */
  labelled: boolean
}>()

const emit = defineEmits<{
  select: [slotNumber: number]
  hover: [hovering: boolean]
}>()

const position = computed(() => slotPosition(props.placed.slotNumber))
const turn = computed(() => rotationStepToRadians(props.placed.rotationStep))
</script>

<template>
  <TresGroup :name="`slot-${placed.slotNumber}`" :position="position">
    <!-- The soft shadow and the selection ring lie on the shelf and don't turn with the plant. -->
    <TresMesh
      :geometry="assets.geometries.unitFlat"
      :material="assets.materials.shadow"
      :position="[0, 0.002, 0]"
      :scale="[0.38, 1, 0.38]"
    />
    <TresMesh
      v-if="highlighted"
      :geometry="assets.geometries.selectionRing"
      :material="assets.materials.selectionRing"
      :position="[0, 0.004, 0]"
    />

    <TresGroup
      :rotation="[0, turn, 0]"
      @click="emit('select', placed.slotNumber)"
      @pointerenter="emit('hover', true)"
      @pointerleave="emit('hover', false)"
    >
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

    <Html v-if="labelled" center :position="[0, 0.64, 0]" wrapper-class="pointer-events-none">
      <span
        class="block max-w-48 truncate rounded-full bg-forest-900/90 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-ivory shadow-md ring-1 ring-ivory/20"
        aria-hidden="true"
      >
        {{ placed.plant.displayName }}
      </span>
    </Html>
  </TresGroup>
</template>
