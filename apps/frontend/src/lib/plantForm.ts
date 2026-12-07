import {
  centsToDollarInput,
  PLANT_FIELDS,
  type Plant,
  type PlantFormOutput,
  type PlantFormValues,
  type PlantUpdate,
} from '@leaf-node/shared'

/** The add plant form before anything is chosen or typed. */
export function blankPlantForm(): PlantFormValues {
  return {
    speciesId: null,
    cultivarId: null,
    nickname: '',
    growthStage: '',
    nodeCount: '',
    variegation: '',
    variegationNote: '',
    acquiredOn: '',
    acquisitionSource: '',
    pricePaid: '',
    estimatedValue: '',
    notes: '',
  }
}

/** The edit form for a saved plant: its values as the form shows them, prices in dollars. */
export function plantFormValues(plant: Plant): PlantFormValues {
  const dollars = (cents: number | null) => (cents === null ? '' : centsToDollarInput(cents))
  return {
    speciesId: plant.species.id,
    cultivarId: plant.cultivar?.id ?? null,
    nickname: plant.nickname ?? '',
    growthStage: plant.growthStage ?? '',
    nodeCount: plant.nodeCount === null ? '' : String(plant.nodeCount),
    variegation: plant.variegation ?? '',
    variegationNote: plant.variegationNote ?? '',
    acquiredOn: plant.acquiredOn ?? '',
    acquisitionSource: plant.acquisitionSource ?? '',
    pricePaid: dollars(plant.pricePaidCents),
    estimatedValue: dollars(plant.estimatedValueCents),
    notes: plant.notes ?? '',
  }
}

/** Only the fields the edit form changed, as an update request. Empty when nothing changed. */
export function plantChanges(plant: Plant, edited: PlantFormOutput): PlantUpdate {
  const saved: PlantFormOutput = {
    speciesId: plant.species.id,
    cultivarId: plant.cultivar?.id ?? null,
    nickname: plant.nickname,
    growthStage: plant.growthStage,
    nodeCount: plant.nodeCount,
    variegation: plant.variegation,
    variegationNote: plant.variegationNote,
    acquiredOn: plant.acquiredOn,
    acquisitionSource: plant.acquisitionSource,
    pricePaidCents: plant.pricePaidCents,
    estimatedValueCents: plant.estimatedValueCents,
    notes: plant.notes,
  }
  return Object.fromEntries(
    PLANT_FIELDS.filter((field) => edited[field] !== saved[field]).map((field) => [
      field,
      edited[field],
    ]),
  )
}
