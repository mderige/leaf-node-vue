<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import { Check, CircleAlert, Info, LayoutGrid, LoaderCircle, Sprout, X } from '@lucide/vue'
import { toGreenhousePlant, type Plant } from '@leaf-node/shared'
import GreenhousePlantPanel from '@/components/greenhouse/GreenhousePlantPanel.vue'
import GreenhousePlantPicker from '@/components/greenhouse/GreenhousePlantPicker.vue'
import GreenhouseShelves from '@/components/greenhouse/GreenhouseShelves.vue'
import GreenhouseStage from '@/components/greenhouse/GreenhouseStage.vue'
import { Button } from '@/components/ui/button'
import { useUnsavedChangesWarning } from '@/composables/useUnsavedChangesWarning'
import { useGreenhouseStore } from '@/stores/greenhouse'

const greenhouse = useGreenhouseStore()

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

const subtitle = computed(() =>
  greenhouse.isEditing
    ? 'Choose an empty shelf to place a plant, or remove one. Press Done to save.'
    : 'Your plants on display. Select one to see its photos and details.',
)

// ---------------------------------------------------------------------------------------------
// Messages and focus
// ---------------------------------------------------------------------------------------------

/** A message shown above the shelves until the next action. */
const notice = ref<{ tone: 'info' | 'error'; text: string } | null>(null)
/** What screen readers hear after an action whose result is only visual. */
const announcement = ref('')

const CONFLICT_MESSAGE =
  'Your greenhouse was changed somewhere else. We’ve loaded the latest layout.'

const shelves = useTemplateRef<HTMLElement>('shelves')
const editButton = useTemplateRef<InstanceType<typeof Button>>('editButton')

/** Moves focus to a slot's control: an empty slot's button, or a placed plant's button. */
async function focusSlot(slotNumber: number) {
  await nextTick()
  const slot = shelves.value?.querySelector<HTMLElement>(`[data-slot-number="${slotNumber}"]`)
  const control = slot?.matches('button') ? slot : slot?.querySelector<HTMLElement>('button')
  control?.focus()
}

async function focusEditButton() {
  await nextTick()
  const element = editButton.value?.$el
  if (element instanceof HTMLElement) element.focus()
}

// ---------------------------------------------------------------------------------------------
// The selected plant's panel (outside Edit layout)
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
        ? `Placed ${placed.displayName} on shelf ${slotNumber}.`
        : `Moved ${placed.displayName} from shelf ${from} to shelf ${slotNumber}.`
  }
  pickerOpen.value = false
}

function remove(slotNumber: number) {
  const removed = greenhouse.slotsByNumber.get(slotNumber)
  greenhouse.remove(slotNumber)
  if (removed) announcement.value = `Removed ${removed.plant.displayName} from shelf ${slotNumber}.`
  void focusSlot(slotNumber)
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

    <template v-else>
      <div
        v-if="notice"
        :role="notice.tone === 'error' ? 'alert' : 'status'"
        class="mb-5 flex items-start gap-2 rounded-xl px-4 py-3 text-sm"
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

      <div
        v-if="isEmpty"
        class="mx-auto flex max-w-xl flex-col items-center gap-3 rounded-2xl border border-dashed border-ivory/25 px-6 py-16 text-center"
        data-testid="greenhouse-empty"
      >
        <span class="flex size-12 items-center justify-center rounded-full bg-ivory/10 text-amber">
          <Sprout class="size-6" aria-hidden="true" />
        </span>
        <h2 class="text-xl font-medium">Your greenhouse is empty</h2>
        <p class="max-w-md text-sm text-ivory/80">
          Place plants from your collection on its 12 shelves. Moving them here never changes their
          records.
        </p>
        <Button class="mt-2 bg-amber text-ink hover:bg-amber/90" @click="startEditing">
          Add your first plant
        </Button>
      </div>

      <div v-else ref="shelves">
        <GreenhouseShelves
          :slots-by-number="greenhouse.slotsByNumber"
          :editing="greenhouse.isEditing"
          :selected-slot-number="panelOpen ? selectedSlotNumber : null"
          @select="select"
          @add="openPicker"
          @remove="remove"
        />
      </div>
    </template>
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
  />
</template>
