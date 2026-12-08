/** What a shelf slot is called, such as "Shelf 4, empty" or "Shelf 2, Monstera 'Thai Constellation'". */
export function slotLabel(slotNumber: number, plant?: { displayName: string } | null): string {
  return plant ? `Shelf ${slotNumber}, ${plant.displayName}` : `Shelf ${slotNumber}, empty`
}

/** The picker's note on a plant that's already on a shelf, which choosing it moves. */
export function alreadyPlacedLabel(slotNumber: number): string {
  return `On shelf ${slotNumber} – will move here`
}
