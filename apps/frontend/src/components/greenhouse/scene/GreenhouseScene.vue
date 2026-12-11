<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { TresCanvas, type TresContext } from '@tresjs/core'
import type { GreenhouseSlot } from '@leaf-node/shared'
import { isClick } from '@/lib/greenhouse3d/plants'
import { SCENE_COLOURS } from './sceneAssets'
import GreenhouseSceneContents from './GreenhouseSceneContents.vue'

/**
 * The 3D greenhouse canvas. This component, and everything it imports (Three.js, TresJS and
 * Cientos), is loaded only by the 3D view, as its own bundle: no other page downloads it.
 *
 * It reads the layout it's given and doesn't fetch anything. A click on a plant selects it, a
 * click on an empty slot's "+" marker (in Edit layout) asks to add a plant there, and a click on
 * empty space clears the selection; a drag that turns the camera is none of these.
 */
const props = defineProps<{
  slots: readonly GreenhouseSlot[]
  editing: boolean
  selectedSlotNumber: number | null
  focusedSlotNumber: number | null
  cameraKey: { key: string; seq: number } | null
}>()

const emit = defineEmits<{
  /** The renderer has started and drawn the scene. */
  ready: []
  select: [slotNumber: number]
  add: [slotNumber: number]
  clear: []
  /** The 3D view can't carry on: the page switches to the List view. */
  failed: [reason: 'start-failed' | 'context-lost', error?: unknown]
}>()

// Where the pointer went down, to tell a click from a drag that turns the camera. Recorded in the
// capture phase, before the canvas's own pointer handling sees the release.
let pressedAt: { x: number; y: number } | null = null
let lastPressWasClick = false

function onPointerDown(event: PointerEvent) {
  pressedAt = { x: event.clientX, y: event.clientY }
}
function onPointerUp(event: PointerEvent) {
  lastPressWasClick = isClick(pressedAt, { x: event.clientX, y: event.clientY }, event.pointerType)
  pressedAt = null
}

function select(slotNumber: number) {
  if (lastPressWasClick) emit('select', slotNumber)
}
function add(slotNumber: number) {
  if (lastPressWasClick) emit('add', slotNumber)
}
function clear() {
  if (lastPressWasClick) emit('clear')
}

const hovering = ref(false)
// A plant or marker that disappears under the pointer never says the pointer left it.
watch(
  () => [props.slots, props.editing],
  () => (hovering.value = false),
)

let canvas: HTMLCanvasElement | null = null
function onContextLost(event: Event) {
  event.preventDefault()
  emit('failed', 'context-lost')
}

function onReady(context: TresContext) {
  const renderer = context.renderer.instance
  if ('domElement' in renderer) {
    canvas = renderer.domElement
    canvas.addEventListener('webglcontextlost', onContextLost)
  }
  emit('ready')
}

onUnmounted(() => canvas?.removeEventListener('webglcontextlost', onContextLost))
</script>

<template>
  <div
    class="size-full"
    :class="{ 'cursor-pointer': hovering }"
    @pointerdown.capture="onPointerDown"
    @pointerup.capture="onPointerUp"
  >
    <TresCanvas
      render-mode="on-demand"
      :dpr="[1, 2]"
      :clear-color="SCENE_COLOURS.background"
      antialias
      @ready="onReady"
      @error="emit('failed', 'start-failed', $event)"
      @pointermissed="clear"
    >
      <GreenhouseSceneContents
        :slots="slots"
        :editing="editing"
        :selected-slot-number="selectedSlotNumber"
        :focused-slot-number="focusedSlotNumber"
        :camera-key="cameraKey"
        @select="select"
        @add="add"
        @hover="hovering = $event"
      />
    </TresCanvas>
  </div>
</template>
