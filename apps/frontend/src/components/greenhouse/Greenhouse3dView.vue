<script setup lang="ts">
import { computed, defineAsyncComponent, onErrorCaptured, ref } from 'vue'
import type { GreenhouseSlot } from '@leaf-node/shared'
import { cameraViewForKey, DEFAULT_CAMERA_VIEW } from '@/lib/greenhouse3d/camera'
import { plantButtonsInSlotOrder } from '@/lib/greenhouse3d/plants'
import type { FallbackReason } from '@/lib/greenhouse3d/view'

/**
 * The 3D view of the collector's greenhouse. The scene itself is a separate bundle (Three.js and
 * TresJS), loaded only when this view opens, with a loading note until it has drawn.
 *
 * Keyboard and screen readers: the 3D area takes focus, the arrow keys turn the camera, and + and
 * − move it closer or back. After it, a visually hidden list holds one button per placed plant,
 * in slot order: focusing one highlights that plant and shows its name in 3D, and Enter or Space
 * opens its panel. Escape clears the selection.
 *
 * If the bundle doesn't load, the scene fails to start, or the graphics are lost, it says so with
 * `failed`, and the page switches to the List view.
 */
const props = defineProps<{
  slots: readonly GreenhouseSlot[]
  /** The plant whose panel is open, if any. */
  selectedSlotNumber: number | null
}>()

const emit = defineEmits<{
  select: [slotNumber: number]
  clear: []
  failed: [reason: Exclude<FallbackReason, 'no-webgl'>, error?: unknown]
}>()

let hasFailed = false
function fail(reason: Exclude<FallbackReason, 'no-webgl'>, error?: unknown) {
  if (hasFailed) return
  hasFailed = true
  emit('failed', reason, error)
}

const GreenhouseScene = defineAsyncComponent(() =>
  import('./scene/GreenhouseScene.vue').catch((error: unknown) => {
    fail('bundle-failed', error)
    throw error
  }),
)

// Anything the scene throws while starting or drawing ends the 3D view.
onErrorCaptured((error) => {
  fail('start-failed', error)
  return false
})

const ready = ref(false)

const REGION_LABEL =
  '3D greenhouse. Use arrow keys to look around, plus and minus to move closer or back, Tab to move between plants.'

const plantButtons = computed(() => plantButtonsInSlotOrder(props.slots))
/** The plant whose hidden button has keyboard focus. */
const focusedSlotNumber = ref<number | null>(null)

/** The last camera key pressed, passed to the scene; `seq` tells repeated presses apart. */
const cameraKey = ref<{ key: string; seq: number } | null>(null)

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    focusedSlotNumber.value = null
    emit('clear')
    return
  }
  // Leave browser shortcuts alone, such as Ctrl or Cmd with + and − to zoom the page.
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (!cameraViewForKey(event.key, DEFAULT_CAMERA_VIEW)) return
  event.preventDefault()
  cameraKey.value = { key: event.key, seq: (cameraKey.value?.seq ?? 0) + 1 }
}
</script>

<template>
  <div
    class="relative overflow-hidden rounded-2xl bg-forest-900 ring-1 ring-ivory/10"
    data-keeps-plant-panel
    @keydown="onKeydown"
  >
    <div
      tabindex="0"
      role="application"
      :aria-label="REGION_LABEL"
      class="absolute inset-0 rounded-2xl focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-amber"
      data-testid="greenhouse-3d-region"
    >
      <GreenhouseScene
        :slots="slots"
        :selected-slot-number="selectedSlotNumber"
        :focused-slot-number="focusedSlotNumber"
        :camera-key="cameraKey"
        @ready="ready = true"
        @select="emit('select', $event)"
        @clear="emit('clear')"
        @failed="fail"
      />
    </div>

    <p
      v-if="!ready"
      role="status"
      class="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-ivory/80"
    >
      Loading the 3D greenhouse…
    </p>

    <ul v-if="plantButtons.length > 0" class="sr-only" aria-label="Plants on the shelves">
      <li v-for="button in plantButtons" :key="button.plantId">
        <button
          type="button"
          :aria-pressed="button.slotNumber === selectedSlotNumber"
          :data-slot-number="button.slotNumber"
          @focus="focusedSlotNumber = button.slotNumber"
          @blur="focusedSlotNumber = null"
          @click="emit('select', button.slotNumber)"
        >
          {{ button.label }}
        </button>
      </li>
    </ul>

    <!-- Shown over the scene, such as the empty-greenhouse prompt -->
    <slot />
  </div>
</template>
