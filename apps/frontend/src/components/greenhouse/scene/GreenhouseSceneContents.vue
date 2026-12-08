<script setup lang="ts">
import { computed, nextTick, onUnmounted, useTemplateRef, watch } from 'vue'
import { useTres } from '@tresjs/core'
import { OrbitControls } from '@tresjs/cientos'
import { usePreferredReducedMotion } from '@vueuse/core'
import type { GreenhouseSlot } from '@leaf-node/shared'
import {
  CAMERA_FOV,
  CAMERA_LIMITS,
  CAMERA_TARGET,
  cameraPosition,
  cameraViewForKey,
  DEFAULT_CAMERA_VIEW,
} from '@/lib/greenhouse3d/camera'
import GreenhouseRoom from './GreenhouseRoom.vue'
import PlaceholderPlant from './PlaceholderPlant.vue'
import { createSceneAssets } from './sceneAssets'

/**
 * Everything inside the 3D canvas: the camera and its controls, the lights, the sunroom and the
 * placed plants. It renders only when something changes (on-demand), so it redraws after each
 * change to the layout, the selection or the camera.
 */
const props = defineProps<{
  slots: readonly GreenhouseSlot[]
  selectedSlotNumber: number | null
  /** The plant focused through the hidden plant buttons. */
  focusedSlotNumber: number | null
  /** The last camera key pressed; `seq` changes with every press, even of the same key. */
  cameraKey: { key: string; seq: number } | null
}>()

const emit = defineEmits<{
  select: [slotNumber: number]
  hover: [hovering: boolean]
}>()

const assets = createSceneAssets()
onUnmounted(() => assets.dispose())

/** The parts of the orbit controls the keyboard uses. */
interface OrbitControlsInstance {
  getAzimuthalAngle(): number
  getPolarAngle(): number
  getDistance(): number
  update(): void
}

const { invalidate, camera } = useTres()
const controls = useTemplateRef<{ instance: OrbitControlsInstance | null }>('controls')

// With reduced motion on, the camera stops the moment the pointer does: no damping glide.
const reducedMotion = usePreferredReducedMotion()
const damping = computed(() => reducedMotion.value !== 'reduce')

const initialPosition = cameraPosition(DEFAULT_CAMERA_VIEW)

/** The keyboard focus shows its plant's label first; otherwise the selected plant's. */
const labelledSlotNumber = computed(() => props.focusedSlotNumber ?? props.selectedSlotNumber)

watch(
  () => [props.slots, props.selectedSlotNumber, props.focusedSlotNumber],
  () => nextTick(invalidate),
  { deep: true },
)

watch(
  () => props.cameraKey,
  (pressed) => {
    const orbit = controls.value?.instance
    const active = camera.value
    if (!pressed || !orbit || !active) return
    const next = cameraViewForKey(pressed.key, {
      azimuth: orbit.getAzimuthalAngle(),
      polar: orbit.getPolarAngle(),
      distance: orbit.getDistance(),
    })
    if (!next) return
    active.position.set(...cameraPosition(next))
    orbit.update()
    invalidate()
  },
)
</script>

<template>
  <TresPerspectiveCamera :position="initialPosition" :fov="CAMERA_FOV" :near="0.05" :far="40" />
  <OrbitControls
    ref="controls"
    make-default
    :target="CAMERA_TARGET"
    :enable-pan="false"
    :enable-damping="damping"
    :damping-factor="0.12"
    :min-azimuth-angle="CAMERA_LIMITS.minAzimuth"
    :max-azimuth-angle="CAMERA_LIMITS.maxAzimuth"
    :min-polar-angle="CAMERA_LIMITS.minPolar"
    :max-polar-angle="CAMERA_LIMITS.maxPolar"
    :min-distance="CAMERA_LIMITS.minDistance"
    :max-distance="CAMERA_LIMITS.maxDistance"
  />

  <!--
    A soft, warm fill light from the room, plus one warm sunlight coming in through the windows on
    the right, so it falls across the plants from the side and lights the faces turned to the room.
  -->
  <TresHemisphereLight :args="['#fff6e8', '#b0845a', 1.8]" />
  <TresDirectionalLight :position="[6, 4.5, 2.5]" :intensity="2.3" color="#ffd9a8" />

  <GreenhouseRoom :assets="assets" />

  <PlaceholderPlant
    v-for="placed in slots"
    :key="placed.plant.id"
    :assets="assets"
    :placed="placed"
    :highlighted="
      placed.slotNumber === selectedSlotNumber || placed.slotNumber === focusedSlotNumber
    "
    :labelled="placed.slotNumber === labelledSlotNumber"
    @select="emit('select', $event)"
    @hover="emit('hover', $event)"
  />
</template>
