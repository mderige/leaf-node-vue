import { slotName } from '@/lib/greenhouseShelf'

/** A slot's name inside a sentence, such as "top shelf, spot 4". */
export function slotNameInSentence(slotNumber: number): string {
  const name = slotName(slotNumber)
  return name.charAt(0).toLowerCase() + name.slice(1)
}

/**
 * What a shelf slot is called, such as "Top shelf, spot 4, empty" or
 * "Bottom shelf, spot 2, Monstera 'Thai Constellation'".
 */
export function slotLabel(slotNumber: number, plant?: { displayName: string } | null): string {
  return `${slotName(slotNumber)}, ${plant ? plant.displayName : 'empty'}`
}

/** The picker's note on a plant that's already on the shelf, which choosing it moves. */
export function alreadyPlacedLabel(slotNumber: number): string {
  return `On ${slotNameInSentence(slotNumber)} – will move here`
}
