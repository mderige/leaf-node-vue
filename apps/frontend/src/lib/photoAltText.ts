/** Alt text for one of a plant's photos, such as "Constance — photo 2 of 5". */
export function photoAltText(plantName: string, index: number, total: number): string {
  return `${plantName} — photo ${index + 1} of ${total}`
}

/** Alt text for a plant's cover photo, where it stands for the plant in a list. */
export function coverAltText(plantName: string): string {
  return `${plantName} — cover photo`
}
