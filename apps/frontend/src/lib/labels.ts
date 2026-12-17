import type { CareType, GrowthStage, PlantSort, VariegationLevel } from '@leaf-node/shared'

// How the app shows each of the API's fixed lists, in words.

export const GROWTH_STAGE_LABELS: Record<GrowthStage, string> = {
  cutting: 'Cutting',
  'rooted-cutting': 'Rooted cutting',
  juvenile: 'Juvenile',
  mature: 'Mature',
}

export const VARIEGATION_LABELS: Record<VariegationLevel, string> = {
  none: 'None',
  light: 'Light',
  medium: 'Medium',
  heavy: 'Heavy',
  unstable: 'Unstable',
}

export const CARE_TYPE_LABELS: Record<CareType, string> = {
  watering: 'Watering',
  feeding: 'Feeding',
  repotting: 'Repotting',
  pruning: 'Pruning',
  'pest-treatment': 'Pest treatment',
  other: 'Other',
}

export const PLANT_SORT_LABELS: Record<PlantSort, string> = {
  newest: 'Newest',
  name: 'Name',
  genus: 'Genus',
}
