/**
 * Where the greenhouse's 12 slots are, and what they're called. The API only numbers them, 1 to
 * `GREENHOUSE_SLOT_COUNT`; the shelf they sit on is the frontend's.
 */

export type ShelfTier = 'top' | 'bottom'

/** Each tier of the shelf holds 6 slots. */
export const SLOTS_PER_TIER = 6

/**
 * Where the slots are: one wooden shelf with a top and a bottom tier of 6, each numbered left to
 * right as seen from the room. The List view lays its cards out from this, and the 3D view places
 * its plants from it.
 */
export const GREENHOUSE_SHELF: readonly { tier: ShelfTier; slotNumbers: readonly number[] }[] = [
  { tier: 'top', slotNumbers: [1, 2, 3, 4, 5, 6] },
  { tier: 'bottom', slotNumbers: [7, 8, 9, 10, 11, 12] },
]

/** Each slot's place on the shelf; `spot` counts 1 to 6 along its tier, left to right. */
export interface GreenhouseSlotPlace {
  slotNumber: number
  tier: ShelfTier
  spot: number
}

/** The 12 slots in number order, with where each one is. */
export const GREENHOUSE_SLOTS: readonly GreenhouseSlotPlace[] = GREENHOUSE_SHELF.flatMap(
  ({ tier, slotNumbers }) =>
    slotNumbers.map((slotNumber, index) => ({ slotNumber, tier, spot: index + 1 })),
)

/** Where a slot is on the shelf, or undefined for a number that isn't a slot. */
export function slotPlace(slotNumber: number): GreenhouseSlotPlace | undefined {
  return GREENHOUSE_SLOTS.find((place) => place.slotNumber === slotNumber)
}

export const TIER_NAMES: Record<ShelfTier, string> = { top: 'Top shelf', bottom: 'Bottom shelf' }

/** What a slot is called, such as "Top shelf, spot 4" or "Bottom shelf, spot 1". */
export function slotName(slotNumber: number): string {
  const place = slotPlace(slotNumber)
  return place ? `${TIER_NAMES[place.tier]}, spot ${place.spot}` : `Slot ${slotNumber}`
}
