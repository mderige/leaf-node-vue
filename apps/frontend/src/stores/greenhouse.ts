import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { useAuth } from '@clerk/vue'
import {
  ROTATION_STEP_COUNT,
  type Greenhouse,
  type GreenhouseLayoutEntry,
  type GreenhousePlant,
  type GreenhouseSlot,
  type Plant,
} from '@leaf-node/shared'
import { fetchGreenhouse, putGreenhouseLayout } from '@/api/greenhouse'

/** What happened to a save: the outcomes the page explains to the collector. */
export type GreenhouseSaveOutcome = 'saved' | 'version-conflict' | 'invalid'

/** Which way to turn a plant: left is anticlockwise seen from above, right is clockwise. */
export type RotationDirection = 'left' | 'right'

/** A plant from the collection as the greenhouse shows it, to place it from the picker. */
export function toGreenhousePlant(plant: Plant): GreenhousePlant {
  return {
    id: plant.id,
    displayName: plant.displayName,
    species: plant.species,
    cultivar: plant.cultivar,
    growthStage: plant.growthStage,
    coverPhotoUrl: plant.coverPhoto?.url ?? null,
    modelKey: plant.modelKey,
  }
}

/** The parts of a layout the server saves, in slot order, for comparing two layouts. */
function layoutKey(slots: readonly GreenhouseSlot[]): string {
  const entries: GreenhouseLayoutEntry[] = [...slots]
    .sort((a, b) => a.slotNumber - b.slotNumber)
    .map(({ slotNumber, plant, rotationStep }) => ({ slotNumber, plantId: plant.id, rotationStep }))
  return JSON.stringify(entries)
}

/**
 * The signed-in collector's greenhouse: the layout as saved, and while Edit layout is on, a
 * separate draft copy that placing, moving and removing change. Done saves the whole draft at
 * once; Cancel throws it away. The List view and the 3D view both show and edit the same draft.
 *
 * Both are kept with the Clerk user they belong to, so nobody ever sees the previous collector's
 * greenhouse after a change of account.
 */
export const useGreenhouseStore = defineStore('greenhouse', () => {
  const { userId } = useAuth()

  const saved = shallowRef<{ userId: string; greenhouse: Greenhouse } | null>(null)
  const draft = shallowRef<{ userId: string; slots: GreenhouseSlot[] } | null>(null)
  const isSaving = ref(false)

  /** The greenhouse as saved; null until loaded. */
  const greenhouse = computed(() =>
    saved.value && saved.value.userId === userId.value ? saved.value.greenhouse : null,
  )
  /** The saved layout's version, which a save must be based on. */
  const version = computed(() => greenhouse.value?.version ?? null)
  const draftSlots = computed(() =>
    draft.value && draft.value.userId === userId.value ? draft.value.slots : null,
  )
  const isEditing = computed(() => draftSlots.value !== null)

  /** The occupied slots to show: the draft while editing, otherwise the saved layout. */
  const slots = computed(
    (): readonly GreenhouseSlot[] => draftSlots.value ?? greenhouse.value?.slots ?? [],
  )
  /** The slots to show, by slot number. */
  const slotsByNumber = computed(() => new Map(slots.value.map((slot) => [slot.slotNumber, slot])))
  /** Which slot each placed plant is in, by plant id. */
  const slotOfPlant = computed(
    () => new Map(slots.value.map((slot) => [slot.plant.id, slot.slotNumber])),
  )

  /** Whether the draft differs from the saved layout. */
  const hasUnsavedChanges = computed(
    () =>
      draftSlots.value !== null &&
      greenhouse.value !== null &&
      layoutKey(draftSlots.value) !== layoutKey(greenhouse.value.slots),
  )

  function keep(loaded: Greenhouse) {
    const owner = userId.value
    if (owner) saved.value = { userId: owner, greenhouse: loaded }
  }

  function setDraft(next: GreenhouseSlot[]) {
    const owner = userId.value
    if (owner) draft.value = { userId: owner, slots: next }
  }

  async function load(): Promise<Greenhouse> {
    const loaded = await fetchGreenhouse()
    keep(loaded)
    return loaded
  }

  /** Turns on Edit layout, with a draft copy of the saved layout. */
  function startEditing() {
    if (!greenhouse.value || isEditing.value) return
    setDraft([...greenhouse.value.slots])
  }

  /**
   * Puts a plant in an empty slot of the draft. A plant already on a shelf moves there, keeping
   * its rotation; a new placement faces the front (rotation step 0). Returns whether it was
   * placed: not if the slot holds another plant, or if Edit layout is off.
   */
  function place(slotNumber: number, plant: GreenhousePlant): boolean {
    const current = draftSlots.value
    if (!current) return false
    const from = slotOfPlant.value.get(plant.id)
    if (from !== undefined) return move(from, slotNumber)
    if (slotsByNumber.value.has(slotNumber)) return false
    setDraft([...current, { slotNumber, rotationStep: 0, plant }])
    return true
  }

  /** Moves the draft's plant in one slot to an empty slot, keeping its rotation. */
  function move(fromSlotNumber: number, toSlotNumber: number): boolean {
    const current = draftSlots.value
    if (!current) return false
    if (fromSlotNumber === toSlotNumber) return slotsByNumber.value.has(fromSlotNumber)
    if (!slotsByNumber.value.has(fromSlotNumber) || slotsByNumber.value.has(toSlotNumber)) {
      return false
    }
    setDraft(
      current.map((slot) =>
        slot.slotNumber === fromSlotNumber ? { ...slot, slotNumber: toSlotNumber } : slot,
      ),
    )
    return true
  }

  /**
   * Turns the draft's plant in a slot one 45° step: left is anticlockwise seen from above, right
   * is clockwise. Eight turns the same way bring it back to where it started. Returns the new
   * rotation step, or null if the slot is empty or Edit layout is off.
   */
  function rotate(slotNumber: number, direction: RotationDirection): number | null {
    const current = draftSlots.value
    const slot = slotsByNumber.value.get(slotNumber)
    if (!current || !slot) return null
    const turn = direction === 'left' ? 1 : -1
    const rotationStep = (slot.rotationStep + turn + ROTATION_STEP_COUNT) % ROTATION_STEP_COUNT
    setDraft(
      current.map((placed) =>
        placed.slotNumber === slotNumber ? { ...placed, rotationStep } : placed,
      ),
    )
    return rotationStep
  }

  /** Takes the plant in a slot off the draft's shelves. Its collection record is untouched. */
  function remove(slotNumber: number) {
    const current = draftSlots.value
    if (!current) return
    setDraft(current.filter((slot) => slot.slotNumber !== slotNumber))
  }

  /** Turns off Edit layout, throwing the draft away: the saved layout shows again. */
  function cancelEditing() {
    draft.value = null
  }

  /**
   * Done: sends the whole draft. On success, or when the greenhouse was changed somewhere else
   * (the server then sends the current layout), Edit layout ends and the layout from the server
   * shows. If the layout is refused as invalid, or saving fails, the draft stays so nothing is lost.
   */
  async function save(): Promise<GreenhouseSaveOutcome> {
    const current = draftSlots.value
    const base = version.value
    if (!current || base === null) return 'invalid'
    if (!hasUnsavedChanges.value) {
      cancelEditing()
      return 'saved'
    }

    isSaving.value = true
    try {
      const answer = await putGreenhouseLayout({
        version: base,
        slots: current.map(({ slotNumber, plant, rotationStep }) => ({
          slotNumber,
          plantId: plant.id,
          rotationStep,
        })),
      })
      if (answer.status === 'saved' || answer.status === 'version-conflict') {
        keep(answer.greenhouse)
        cancelEditing()
      }
      return answer.status
    } finally {
      isSaving.value = false
    }
  }

  return {
    greenhouse,
    version,
    slots,
    slotsByNumber,
    slotOfPlant,
    isEditing,
    hasUnsavedChanges,
    isSaving,
    load,
    startEditing,
    place,
    move,
    rotate,
    remove,
    cancelEditing,
    save,
  }
})
