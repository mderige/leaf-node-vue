import { describe, expect, it } from 'vitest'
import { CARE_TYPES, GROWTH_STAGES, PLANT_SORTS, VARIEGATION_LEVELS } from '@leaf-node/shared'
import {
  CARE_TYPE_LABELS,
  GROWTH_STAGE_LABELS,
  PLANT_SORT_LABELS,
  VARIEGATION_LABELS,
} from '../labels'

describe('labels', () => {
  it('names the four growth stages', () => {
    expect(GROWTH_STAGES.map((stage) => GROWTH_STAGE_LABELS[stage])).toEqual([
      'Cutting',
      'Rooted cutting',
      'Juvenile',
      'Mature',
    ])
  })

  it('names the five variegation levels', () => {
    expect(VARIEGATION_LEVELS.map((level) => VARIEGATION_LABELS[level])).toEqual([
      'None',
      'Light',
      'Medium',
      'Heavy',
      'Unstable',
    ])
  })

  it('names the six care types', () => {
    expect(CARE_TYPES.map((type) => CARE_TYPE_LABELS[type])).toEqual([
      'Watering',
      'Feeding',
      'Repotting',
      'Pruning',
      'Pest treatment',
      'Other',
    ])
  })

  it('names each sort order', () => {
    expect(Object.keys(PLANT_SORT_LABELS)).toEqual([...PLANT_SORTS])
  })
})
