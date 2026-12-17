<script setup lang="ts">
import { computed, nextTick, onUnmounted, shallowReactive, useTemplateRef, watch } from 'vue'
import { useTres } from '@tresjs/core'
import { OrbitControls } from '@tresjs/cientos'
import { usePreferredReducedMotion } from '@vueuse/core'
import type { GreenhouseSlot, ModelKey } from '@leaf-node/shared'
import {
  CAMERA_FOV,
  CAMERA_LIMITS,
  CAMERA_TARGET,
  cameraPosition,
  cameraViewForKey,
  DEFAULT_CAMERA_VIEW,
} from '@/lib/greenhouse3d/camera'
import { modelKeysInLayout } from '@/lib/greenhouse3d/modelFiles'
import { GREENHOUSE_SLOTS } from '@/lib/greenhouseShelf'
import EmptySlotMarker from './EmptySlotMarker.vue'
import GreenhouseRoom from './GreenhouseRoom.vue'
import { createModelLibrary, type LoadedModel } from './modelLibrary'
import { createSceneAssets } from './sceneAssets'
import ShelfPlant from './ShelfPlant.vue'

/**
 * Everything inside the 3D canvas: the camera and its controls, the lights, the sunroom and the
 * placed plants. It renders only when something changes (on-demand), so it redraws after each
 * change to the layout, the selection or the camera, and when a plant model finishes loading.
 *
 * The room shows straight away, with a placeholder pot for each plant. Only the models the layout
 * uses are downloaded, each once, and each plant swaps its placeholder for its model as it
 * arrives. A model that fails to load is reported, and its plants keep their placeholders.
 *
 * In Edit layout, each empty slot shows a "+" marker that asks to add a plant there.
 */
const props = defineProps<{
  slots: readonly GreenhouseSlot[]
  /** Edit layout is on: empty slots show a "+" marker. */
  editing: boolean
  selectedSlotNumber: number | null
  /** The slot focused through the hidden slot buttons. */
  focusedSlotNumber: number | null
  /** The last camera key pressed; `seq` changes with every press, even of the same key. */
  cameraKey: { key: string; seq: number } | null
}>()

const emit = defineEmits<{
  select: [slotNumber: number]
  /** An empty slot's marker was chosen, in Edit layout. */
  add: [slotNumber: number]
  hover: [hovering: boolean]
}>()

const assets = createSceneAssets()
const library = createModelLibrary()
onUnmounted(() => {
  assets.dispose()
  library.dispose()
})

/** The parts of the orbit controls the keyboard uses. */
interface OrbitControlsInstance {
  getAzimuthalAngle(): number
  getPolarAngle(): number
  getDistance(): number
  update(): void
}

const { invalidate, camera } = useTres()

/** The models loaded so far. */
const models = shallowReactive(new Map<ModelKey, LoadedModel>())

watch(
  () => modelKeysInLayout(props.slots),
  (keys) => {
    for (const key of keys) {
      library.load(key).then(
        (model) => {
          models.set(key, model)
          nextTick(invalidate)
        },
        // Already reported by the library: the plants keep their placeholders.
        () => {},
      )
    }
  },
  { immediate: true },
)
const controls = useTemplateRef<{ instance: OrbitControlsInstance | null }>('controls')

// With reduced motion on, the camera stops the moment the pointer does: no damping glide.
const reducedMotion = usePreferredReducedMotion()
const damping = computed(() => reducedMotion.value !== 'reduce')

const initialPosition = cameraPosition(DEFAULT_CAMERA_VIEW)

/** The empty slots, which show a "+" marker in Edit layout. */
const emptySlotNumbers = computed(() => {
  if (!props.editing) return []
  const occupied = new Set(props.slots.map((slot) => slot.slotNumber))
  return GREENHOUSE_SLOTS.map((place) => place.slotNumber).filter((n) => !occupied.has(n))
})

/** The keyboard focus shows its plant's label first; otherwise the selected plant's. */
const labelledSlotNumber = computed(() => props.focusedSlotNumber ?? props.selectedSlotNumber)

watch(
  () => [props.slots, props.editing, props.selectedSlotNumber, props.focusedSlotNumber],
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

  <ShelfPlant
    v-for="placed in slots"
    :key="placed.plant.id"
    :assets="assets"
    :library="library"
    :placed="placed"
    :model="models.get(placed.plant.modelKey) ?? null"
    :highlighted="
      placed.slotNumber === selectedSlotNumber || placed.slotNumber === focusedSlotNumber
    "
    :labelled="placed.slotNumber === labelledSlotNumber"
    @select="emit('select', $event)"
    @hover="emit('hover', $event)"
  />

  <EmptySlotMarker
    v-for="slotNumber in emptySlotNumbers"
    :key="`empty-${slotNumber}`"
    :assets="assets"
    :slot-number="slotNumber"
    :highlighted="slotNumber === focusedSlotNumber"
    @add="emit('add', $event)"
    @hover="emit('hover', $event)"
  />
</template>
