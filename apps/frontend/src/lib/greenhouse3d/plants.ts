import type { GreenhouseSlot } from '@leaf-node/shared'
import { slotLabel } from '@/lib/greenhouseLabels'
import { GREENHOUSE_SLOTS } from '@/lib/greenhouseShelf'

/** A shelf slot as the 3D view's hidden list of slot buttons shows it. */
export interface SlotButton {
  slotNumber: number
  /** The placed plant's id, or null for an empty slot (listed only in Edit layout). */
  plantId: string | null
  /**
   * Such as "Top shelf, spot 2, Monstera 'Thai Constellation'", or for an empty slot in Edit
   * layout "Top shelf, spot 3, empty. Add a plant", as the List view's cards say it.
   */
  label: string
}

/**
 * The 3D view's slot buttons in slot order, which is the order Tab moves through them: each
 * button focuses (and highlights) one plant, and Enter opens its panel. In Edit layout the empty
 * slots are listed too, and Enter on one opens the plant picker for it.
 */
export function slotButtonsInSlotOrder(
  slots: readonly GreenhouseSlot[],
  { includeEmpty }: { includeEmpty: boolean },
): SlotButton[] {
  const placed = new Map(slots.map((slot) => [slot.slotNumber, slot.plant]))
  return GREENHOUSE_SLOTS.flatMap(({ slotNumber }): SlotButton[] => {
    const plant = placed.get(slotNumber)
    if (plant) return [{ slotNumber, plantId: plant.id, label: slotLabel(slotNumber, plant) }]
    if (!includeEmpty) return []
    return [{ slotNumber, plantId: null, label: `${slotLabel(slotNumber)}. Add a plant` }]
  })
}

/**
 * How far, in CSS pixels, the pointer can move between pressing and releasing for a click: a
 * little further for a finger, which wobbles more than a mouse.
 */
export const CLICK_TOLERANCE_PX = { mouse: 5, touch: 10 } as const

/**
 * Whether a press and release count as a click (or tap) rather than a drag that turned the
 * camera: the pointer moved no more than a few pixels.
 */
export function isClick(
  down: { x: number; y: number } | null,
  up: { x: number; y: number },
  pointerType: string = 'mouse',
): boolean {
  if (!down) return false
  const tolerance = pointerType === 'touch' ? CLICK_TOLERANCE_PX.touch : CLICK_TOLERANCE_PX.mouse
  return Math.hypot(up.x - down.x, up.y - down.y) <= tolerance
}
