<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Box, Check, CircleAlert, Info, LayoutGrid, List, LoaderCircle, X } from '@lucide/vue'
import { toGreenhousePlant, type Plant } from '@leaf-node/shared'
import Greenhouse3dView from '@/components/greenhouse/Greenhouse3dView.vue'
import GreenhouseEmptyPrompt from '@/components/greenhouse/GreenhouseEmptyPrompt.vue'
import GreenhousePlantPanel from '@/components/greenhouse/GreenhousePlantPanel.vue'
import GreenhousePlantPicker from '@/components/greenhouse/GreenhousePlantPicker.vue'
import GreenhouseShelves from '@/components/greenhouse/GreenhouseShelves.vue'
import GreenhouseStage from '@/components/greenhouse/GreenhouseStage.vue'
import { Button } from '@/components/ui/button'
import { useGreenhouseView } from '@/composables/useGreenhouseView'
import { useUnsavedChangesWarning } from '@/composables/useUnsavedChangesWarning'
import { slotNameInSentence } from '@/lib/greenhouseLabels'
import { useGreenhouseStore, type RotationDirection } from '@/stores/greenhouse'

const greenhouse = useGreenhouseStore()
const route = useRoute()

// ---------------------------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------------------------

// A greenhouse already in the store shows straight away while it's fetched again.
const status = ref<'loading' | 'loaded' | 'failed'>(greenhouse.greenhouse ? 'loaded' : 'loading')

async function load() {
  if (!greenhouse.greenhouse) status.value = 'loading'
  try {
    await greenhouse.load()
    status.value = 'loaded'
  } catch (error) {
    console.error(error)
    if (!greenhouse.greenhouse) status.value = 'failed'
  }
}

onMounted(load)

const isEmpty = computed(() => !greenhouse.isEditing && greenhouse.slots.length === 0)

// ---------------------------------------------------------------------------------------------
// 3D view or List view
// ---------------------------------------------------------------------------------------------

const viewMode = useGreenhouseView({ forceList: route.query.view === 'list' })
const showing3d = computed(() => viewMode.view.value === '3d')

const VIEW_OPTIONS = [
  { value: '3d', label: '3D', icon: Box },
  { value: 'list', label: 'List', icon: List },
] as const

const subtitle = computed(() => {
  if (!greenhouse.isEditing)
    return 'Your plants on display. Select one to see its photos and details.'
  return showing3d.value
    ? 'Choose + on an empty spot to place a plant, or select a plant to turn or remove it. Press Done to save.'
    : 'Choose an empty shelf to place a plant, or remove one. Press Done to save.'
})

// ---------------------------------------------------------------------------------------------
// Messages and focus
// ---------------------------------------------------------------------------------------------

/** A message shown above the shelves until the next action. */
const notice = ref<{ tone: 'info' | 'error'; text: string } | null>(null)
/** What screen readers hear after an action whose result is only visual. */
const announcement = ref('')

const CONFLICT_MESSAGE =
  'Your greenhouse was changed somewhere else. We’ve loaded the latest layout.'

const content = useTemplateRef<HTMLElement>('content')
const editButton = useTemplateRef<InstanceType<typeof Button>>('editButton')

/**
 * Moves focus to a slot's control, in whichever view is showing: an empty slot's button, or a
 * placed plant's button.
 */
async function focusSlot(slotNumber: number) {
  await nextTick()
  const slot = content.value?.querySelector<HTMLElement>(`[data-slot-number="${slotNumber}"]`)
  const control = slot?.matches('button') ? slot : slot?.querySelector<HTMLElement>('button')
  control?.focus()
}

async function focusEditButton() {
  await nextTick()
  const element = editButton.value?.$el
  if (element instanceof HTMLElement) element.focus()
}

// ---------------------------------------------------------------------------------------------
// The selected plant's panel (in Edit layout, only in 3D, where it turns and removes the plant)
// ---------------------------------------------------------------------------------------------

const panelOpen = ref(false)
const selectedSlotNumber = ref<number | null>(null)
const selectedSlot = computed(() =>
  selectedSlotNumber.value === null
    ? undefined
    : greenhouse.slotsByNumber.get(selectedSlotNumber.value),
)

function select(slotNumber: number) {
  selectedSlotNumber.value = slotNumber
  panelOpen.value = true
}

// ---------------------------------------------------------------------------------------------
// Edit layout
// ---------------------------------------------------------------------------------------------

function startEditing() {
  notice.value = null
  panelOpen.value = false
  greenhouse.startEditing()
  void focusSlot(1)
}

/** The panel's turn and remove buttons: in Edit layout, in the 3D view only. */
const panelEditing = computed(() => greenhouse.isEditing && showing3d.value)

// Ending Edit layout, or switching to the List view during it (which can't turn plants), closes
// the panel, so it never shows a plant from a layout that's gone or edit controls that don't apply.
watch(
  () => greenhouse.isEditing,
  (editing) => {
    if (!editing) panelOpen.value = false
  },
)
watch(
  () => viewMode.view.value,
  () => {
    if (greenhouse.isEditing) panelOpen.value = false
  },
)

const pickerOpen = ref(false)
const pickerSlotNumber = ref<number | null>(null)

function openPicker(slotNumber: number) {
  pickerSlotNumber.value = slotNumber
  pickerOpen.value = true
}

function choose(plant: Plant) {
  const slotNumber = pickerSlotNumber.value
  if (slotNumber === null) return
  const from = greenhouse.slotOfPlant.get(plant.id)
  const placed = toGreenhousePlant(plant)
  if (greenhouse.place(slotNumber, placed)) {
    announcement.value =
      from === undefined
        ? `Placed ${placed.displayName} on ${slotNameInSentence(slotNumber)}.`
        : `Moved ${placed.displayName} from ${slotNameInSentence(from)} to ${slotNameInSentence(slotNumber)}.`
  }
  pickerOpen.value = false
}

function remove(slotNumber: number) {
  const removed = greenhouse.slotsByNumber.get(slotNumber)
  greenhouse.remove(slotNumber)
  if (removed) {
    announcement.value = `Removed ${removed.plant.displayName} from ${slotNameInSentence(slotNumber)}.`
  }
  void focusSlot(slotNumber)
}

/** Turns the plant in the open panel one 45° step. */
function rotateSelected(direction: RotationDirection) {
  const slotNumber = selectedSlotNumber.value
  const turned = slotNumber === null ? undefined : greenhouse.slotsByNumber.get(slotNumber)
  if (!turned || slotNumber === null) return
  if (greenhouse.rotate(slotNumber, direction) !== null) {
    announcement.value = `Turned ${turned.plant.displayName} ${direction}.`
  }
}

/** Removes the plant in the open panel, closing the panel. */
function removeSelected() {
  const slotNumber = selectedSlotNumber.value
  if (slotNumber === null) return
  panelOpen.value = false
  remove(slotNumber)
}

function cancel() {
  greenhouse.cancelEditing()
  notice.value = null
  announcement.value = 'Changes discarded.'
  void focusEditButton()
}

async function done() {
  notice.value = null
  try {
    const outcome = await greenhouse.save()
    if (outcome === 'saved') {
      announcement.value = 'Layout saved.'
      void focusEditButton()
    } else if (outcome === 'version-conflict') {
      notice.value = { tone: 'info', text: CONFLICT_MESSAGE }
      void focusEditButton()
    } else if (outcome === 'suspended') {
      notice.value = {
        tone: 'error',
        text: 'Your account is suspended, so changes to your greenhouse can’t be saved.',
      }
    } else {
      notice.value = {
        tone: 'error',
        text: 'This layout couldn’t be saved. Cancel and try arranging it again.',
      }
    }
  } catch (error) {
    console.error(error)
    notice.value = {
      tone: 'error',
      text: 'We couldn’t save your layout. Check your connection and press Done again.',
    }
  }
}

useUnsavedChangesWarning(() => greenhouse.hasUnsavedChanges, {
  message: 'Your greenhouse layout has unsaved changes. Leave without saving them?',
})

// Leaving the page ends Edit layout; the warning above has already asked about unsaved changes.
onUnmounted(() => greenhouse.cancelEditing())
</script>

<template>
  <GreenhouseStage title="My Greenhouse" :subtitle="subtitle">
    <template v-if="status === 'loaded'" #actions>
      <div
        role="group"
        aria-label="View"
        class="inline-flex rounded-lg bg-forest-900/60 p-1 ring-1 ring-ivory/15"
      >
        <button
          v-for="option in VIEW_OPTIONS"
          :key="option.value"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-amber aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          :class="
            viewMode.view.value === option.value
              ? 'bg-ivory text-ink'
              : 'text-ivory hover:bg-ivory/10'
          "
          :aria-pressed="viewMode.view.value === option.value"
          :aria-disabled="option.value === '3d' && !viewMode.can3d.value"
          @click="viewMode.choose(option.value)"
        >
          <component :is="option.icon" class="size-4" aria-hidden="true" />
          {{ option.label }}
        </button>
      </div>
      <div role="group" aria-label="Layout" class="flex flex-wrap gap-2">
        <template v-if="greenhouse.isEditing">
          <Button
            variant="outline"
            class="border-ivory/25 bg-transparent text-ivory hover:bg-ivory/10 hover:text-ivory"
            :disabled="greenhouse.isSaving"
            @click="cancel"
          >
            <X aria-hidden="true" />
            Cancel
          </Button>
          <Button
            class="bg-amber text-ink hover:bg-amber/90"
            :aria-disabled="greenhouse.isSaving"
            @click="!greenhouse.isSaving && done()"
          >
            <LoaderCircle
              v-if="greenhouse.isSaving"
              class="animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            <Check v-else aria-hidden="true" />
            {{ greenhouse.isSaving ? 'Saving…' : 'Done' }}
          </Button>
        </template>
        <Button
          v-else
          ref="editButton"
          variant="outline"
          class="border-ivory/25 bg-transparent text-ivory hover:bg-ivory/10 hover:text-ivory"
          @click="startEditing"
        >
          <LayoutGrid aria-hidden="true" />
          Edit layout
        </Button>
      </div>
    </template>

    <p class="sr-only" role="status" aria-live="polite">{{ announcement }}</p>

    <p v-if="status === 'loading'" role="status" class="text-sm text-ivory/80">
      Loading your greenhouse…
    </p>

    <div
      v-else-if="status === 'failed'"
      role="alert"
      class="flex flex-wrap items-center gap-3 text-sm text-ivory"
    >
      <CircleAlert class="size-4 shrink-0 text-amber" aria-hidden="true" />
      We couldn’t load your greenhouse.
      <Button
        variant="outline"
        size="sm"
        class="border-ivory/25 bg-transparent text-ivory hover:bg-ivory/10 hover:text-ivory"
        @click="load"
      >
        Try again
      </Button>
    </div>

    <div v-else ref="content" class="flex h-full flex-col gap-5">
      <div
        v-if="viewMode.notice.value"
        role="status"
        class="flex items-start gap-2 rounded-xl bg-ivory/10 px-4 py-3 text-sm text-ivory ring-1 ring-ivory/15"
        data-testid="greenhouse-view-notice"
      >
        <Info class="mt-0.5 size-4 shrink-0 text-amber" aria-hidden="true" />
        {{ viewMode.notice.value }}
      </div>

      <div
        v-if="notice"
        :role="notice.tone === 'error' ? 'alert' : 'status'"
        class="flex items-start gap-2 rounded-xl px-4 py-3 text-sm"
        :class="notice.tone === 'error' ? 'bg-attention text-white' : 'bg-amber text-ink'"
        data-testid="greenhouse-notice"
      >
        <CircleAlert
          v-if="notice.tone === 'error'"
          class="mt-0.5 size-4 shrink-0"
          aria-hidden="true"
        />
        <Info v-else class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {{ notice.text }}
      </div>

      <Greenhouse3dView
        v-if="showing3d"
        class="h-[65svh] min-h-90 lg:h-auto lg:flex-1"
        :slots="greenhouse.slots"
        :editing="greenhouse.isEditing"
        :selected-slot-number="panelOpen ? selectedSlotNumber : null"
        @select="select"
        @add="openPicker"
        @rotate="rotateSelected"
        @clear="panelOpen = false"
        @failed="viewMode.fallBack"
      >
        <div
          v-if="isEmpty"
          class="pointer-events-none absolute inset-0 flex items-center justify-center p-6"
        >
          <GreenhouseEmptyPrompt
            class="pointer-events-auto border-solid bg-forest-900/85 py-10 backdrop-blur-sm"
            @add="startEditing"
          />
        </div>
      </Greenhouse3dView>

      <GreenhouseEmptyPrompt v-else-if="isEmpty" class="mx-auto" @add="startEditing" />

      <div v-else>
        <GreenhouseShelves
          :slots-by-number="greenhouse.slotsByNumber"
          :editing="greenhouse.isEditing"
          :selected-slot-number="panelOpen ? selectedSlotNumber : null"
          @select="select"
          @add="openPicker"
          @remove="remove"
        />
      </div>
    </div>
  </GreenhouseStage>

  <GreenhousePlantPicker
    v-model:open="pickerOpen"
    :slot-number="pickerSlotNumber"
    :placed-in="greenhouse.slotOfPlant"
    @choose="choose"
    @closed="pickerSlotNumber !== null && focusSlot(pickerSlotNumber)"
  />

  <GreenhousePlantPanel
    v-model:open="panelOpen"
    :plant="selectedSlot?.plant ?? null"
    :slot-number="selectedSlotNumber"
    :editing="panelEditing"
    @rotate="rotateSelected"
    @remove="removeSelected"
  />
</template>
