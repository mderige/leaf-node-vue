import { describe, expect, it } from 'vitest'
import { GROWTH_STAGES, MODEL_KEYS } from '@leaf-node/shared'
import { TIER_CLEAR_HEIGHT } from '../layout'
import { PLANT_PALETTE } from '../modelPack'
import {
  fitScale,
  MATURE_HEIGHT,
  MAX_POT_WIDTH,
  MAX_SIZE_VARIATION,
  MAX_SPREAD,
  MODEL_SIZES,
  plantScale,
  plantTopHeight,
  plantVariation,
  STAGE_SCALES,
  stageScale,
} from '../plantSize'

const plantIds = Array.from(
  { length: 200 },
  (_, n) => `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`,
)

describe('stage scales', () => {
  it('grow from Cutting to Mature, each clearly bigger than the last', () => {
    const scales = GROWTH_STAGES.map((stage) => STAGE_SCALES[stage])
    expect(scales[0]).toBeCloseTo(0.42, 2)
    expect(scales[scales.length - 1]).toBe(1)
    for (let i = 1; i < scales.length; i++) {
      // More than the widest variation between two plants of the same stage.
      expect(scales[i]! / scales[i - 1]!).toBeGreaterThan(1 + 2 * MAX_SIZE_VARIATION)
    }
  })

  it('treat a plant with no stage as Juvenile', () => {
    expect(stageScale(null)).toBe(STAGE_SCALES.juvenile)
  })
})

describe('the Mature fit', () => {
  it.each(MODEL_KEYS)(
    '%s: reaches the Mature height, the widest spread or the widest pot, and passes none',
    (key) => {
      const size = MODEL_SIZES[key]
      const scale = fitScale(size)
      const used = [
        (size.height * scale) / MATURE_HEIGHT,
        (Math.max(size.width, size.depth) * scale) / MAX_SPREAD,
        (size.potWidth * scale) / MAX_POT_WIDTH,
      ]
      for (const share of used) expect(share).toBeLessThanOrEqual(1 + 1e-9)
      expect(Math.max(...used)).toBeCloseTo(1, 9)
    },
  )

  it('fits the tall models to the Mature height', () => {
    for (const key of ['upright', 'clumping'] as const) {
      expect(plantTopHeight(key, 'mature')).toBeCloseTo(MATURE_HEIGHT, 9)
    }
  })

  it.each(MODEL_KEYS)('%s: fits under the bottom tier, at its largest variation', (key) => {
    const largest = Math.max(...plantIds.map((id) => plantTopHeight(key, 'mature', id)))
    expect(largest).toBeLessThan(TIER_CLEAR_HEIGHT.bottom)
  })

  it('leaves a margin under the tighter tier for the tallest plant there could be', () => {
    // The tallest fitted model, Mature, at its largest variation.
    const tallest = Math.max(
      ...Object.values(MODEL_SIZES).map(
        (size) => size.height * fitScale(size) * (1 + MAX_SIZE_VARIATION),
      ),
    )
    expect(TIER_CLEAR_HEIGHT.bottom).toBeLessThanOrEqual(TIER_CLEAR_HEIGHT.top)
    expect(tallest).toBeLessThan(TIER_CLEAR_HEIGHT.bottom - 0.02)
  })
})

describe('plantVariation', () => {
  it('is the same every time for the same plant', () => {
    for (const id of plantIds.slice(0, 20)) expect(plantVariation(id)).toEqual(plantVariation(id))
  })

  it('stays within its limits, and uses every leaf green', () => {
    const variations = plantIds.map(plantVariation)
    for (const { leafGreen, size } of variations) {
      expect(Number.isInteger(leafGreen)).toBe(true)
      expect(leafGreen).toBeGreaterThanOrEqual(0)
      expect(leafGreen).toBeLessThan(PLANT_PALETTE.leafGreens.length)
      expect(size).toBeGreaterThanOrEqual(1 - MAX_SIZE_VARIATION)
      expect(size).toBeLessThanOrEqual(1 + MAX_SIZE_VARIATION)
    }
    expect(new Set(variations.map((v) => v.leafGreen)).size).toBe(PLANT_PALETTE.leafGreens.length)
    expect(new Set(variations.map((v) => v.size.toFixed(3))).size).toBeGreaterThan(50)
  })

  it('differs between plants', () => {
    expect(plantVariation(plantIds[0]!)).not.toEqual(plantVariation(plantIds[1]!))
  })
})

describe('plantScale', () => {
  it('multiplies the fit by the stage and the variation', () => {
    const size = MODEL_SIZES.upright
    const id = plantIds[3]!
    expect(plantScale(size, 'cutting')).toBeCloseTo(fitScale(size) * STAGE_SCALES.cutting)
    expect(plantScale(size, 'mature', id)).toBeCloseTo(fitScale(size) * plantVariation(id).size)
  })
})

describe('plantTopHeight', () => {
  it.each(MODEL_KEYS)('%s: is the model’s top, scaled with the plant', (key) => {
    const size = MODEL_SIZES[key]
    expect(plantTopHeight(key, 'rooted-cutting')).toBeCloseTo(
      size.height * fitScale(size) * STAGE_SCALES['rooted-cutting'],
    )
  })

  it('rises with each stage', () => {
    const tops = GROWTH_STAGES.map((stage) => plantTopHeight('trailing', stage))
    expect([...tops].sort((a, b) => a - b)).toEqual(tops)
  })

  it('includes the plant’s own variation when given its id', () => {
    const id = plantIds[7]!
    expect(plantTopHeight('rosette', null, id)).toBeCloseTo(
      plantTopHeight('rosette', null) * plantVariation(id).size,
    )
  })
})
