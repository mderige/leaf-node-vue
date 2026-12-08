import type { GreenhouseSlot } from '@leaf-node/shared'
import { slotLabel } from '@/lib/greenhouseLabels'

/** A placed plant as the 3D view's hidden list of plant buttons shows it. */
export interface PlantButton {
  slotNumber: number
  plantId: string
  /** Such as "Shelf 2, Monstera 'Thai Constellation'". */
  label: string
}

/**
 * The placed plants in slot order, which is the order Tab moves through them in the 3D view:
 * each button focuses (and highlights) one plant.
 */
export function plantButtonsInSlotOrder(slots: readonly GreenhouseSlot[]): PlantButton[] {
  return [...slots]
    .sort((a, b) => a.slotNumber - b.slotNumber)
    .map(({ slotNumber, plant }) => ({
      slotNumber,
      plantId: plant.id,
      label: slotLabel(slotNumber, plant),
    }))
}

/** How far, in CSS pixels, the pointer can move between pressing and releasing for a click. */
export const CLICK_TOLERANCE_PX = 5

/**
 * Whether a press and release count as a click rather than a drag that turned the camera: the
 * pointer moved no more than a few pixels.
 */
export function isClick(
  down: { x: number; y: number } | null,
  up: { x: number; y: number },
  tolerance = CLICK_TOLERANCE_PX,
): boolean {
  if (!down) return false
  return Math.hypot(up.x - down.x, up.y - down.y) <= tolerance
}
