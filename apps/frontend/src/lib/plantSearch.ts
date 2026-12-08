import { plantDisplayName, type Plant } from '@leaf-node/shared'

/**
 * Whether a plant matches what the collector typed: every word must appear in its name, its
 * species (common or botanical name) or its cultivar, ignoring letter case. An empty search
 * matches every plant.
 *
 * Filters on the client, for lists already loaded, until the collection search (Personal
 * Collection Step 4) exists on the server.
 */
export function matchesPlantSearch(plant: Plant, search: string): boolean {
  const words = search.toLocaleLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const haystack = [
    plantDisplayName(plant),
    plant.species.commonName,
    plant.species.botanicalName,
    plant.cultivar?.name ?? '',
  ]
    .join(' ')
    .toLocaleLowerCase()
  return words.every((word) => haystack.includes(word))
}
