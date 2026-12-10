import {
  modelSizesSchema,
  PLANT_PALETTE,
  type GrowthStage,
  type ModelKey,
  type ModelSize,
} from '@leaf-node/shared'
import modelSizesFile from '@/assets/models/model-sizes.json'

/**
 * How big each plant is on the shelf, in metres: plain numbers, with no Three.js, so the scene,
 * the labels and the tests all agree.
 *
 * A model is first fitted to the Mature size (the same for both tiers, so a plant never changes
 * size when it moves), then scaled by its growth stage, pot and all, and finally by its own small
 * variation.
 */

/** Each model's size as prepared, written by the preparation script beside the model files. */
export const MODEL_SIZES = modelSizesSchema.parse(modelSizesFile)

/**
 * How tall a Mature plant stands, pot included. The tighter tier is the bottom one, so this is
 * its clear height (TIER_CLEAR_HEIGHT.bottom in the layout, 0.66 m) less a margin for the
 * variation and some air above the leaves.
 */
export const MATURE_HEIGHT = 0.58

/**
 * The widest a Mature plant may spread, across or front to back. A little more than a slot
 * (SLOT_SPACING in the layout), so
 * neighbouring leaves can just touch, but no more: a wide, low model is fitted to this instead of
 * the Mature height, so it doesn't swamp its neighbours.
 */
export const MAX_SPREAD = 0.5

/**
 * The widest a Mature plant's pot may be. Without it, a short model (the succulent, the sprout)
 * fitted to the Mature height would grow a pot far bigger than its neighbours'; with it, short
 * plants stay short, in pots of about the same size as the rest.
 */
export const MAX_POT_WIDTH = 0.28

/** How big each growth stage is, relative to Mature. A plant with no stage is Juvenile. */
export const STAGE_SCALES: Readonly<Record<GrowthStage, number>> = {
  cutting: 0.42,
  'rooted-cutting': 0.6,
  juvenile: 0.8,
  mature: 1,
}

export function stageScale(stage: GrowthStage | null): number {
  return STAGE_SCALES[stage ?? 'juvenile']
}

/** A plant's variation can change its size by up to this much either way. */
export const MAX_SIZE_VARIATION = 0.06

/** The parts of a model's size that fitting it needs. */
export type FitSize = Pick<ModelSize, 'height' | 'width' | 'depth' | 'potWidth'>

/**
 * The scale that fits a model, as prepared, to the Mature size: its top at the Mature height, its
 * spread at the widest allowed, or its pot at the widest allowed, whichever is smallest. Works
 * from a size measured when the model loads, or from the prepared sizes.
 */
export function fitScale(size: FitSize): number {
  return Math.min(
    MATURE_HEIGHT / size.height,
    MAX_SPREAD / Math.max(size.width, size.depth),
    MAX_POT_WIDTH / size.potWidth,
  )
}

/**
 * A small, stable hash of a plant's id (FNV-1a), so the same plant always gets the same
 * variation.
 */
function hashId(id: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

export interface PlantVariation {
  /** Which of the palette's leaf greens the plant's leaves are. */
  leafGreen: number
  /** A size factor, between 1 − MAX_SIZE_VARIATION and 1 + MAX_SIZE_VARIATION. */
  size: number
}

/**
 * The plant's own small tweak, worked out from its id, so plants sharing a model don't look like
 * clones: one of the shared leaf greens, and a few percent of size.
 */
export function plantVariation(plantId: string): PlantVariation {
  const hash = hashId(plantId)
  const leafGreen = hash % PLANT_PALETTE.leafGreens.length
  const fraction = ((hash >>> 8) % 1001) / 1000
  return { leafGreen, size: 1 - MAX_SIZE_VARIATION + fraction * 2 * MAX_SIZE_VARIATION }
}

/**
 * The scale to draw a plant's model at, from the model's measured size, the plant's growth stage
 * and, if given, its id for its variation.
 */
export function plantScale(size: FitSize, stage: GrowthStage | null, plantId?: string): number {
  return fitScale(size) * stageScale(stage) * (plantId ? plantVariation(plantId).size : 1)
}

/**
 * How high the top of a plant reaches above its shelf board, from its model and growth stage
 * (pots and leaves differ, so it's per model), and with its id, its variation too. Labels sit
 * above it, and later, health badges.
 */
export function plantTopHeight(
  modelKey: ModelKey,
  stage: GrowthStage | null,
  plantId?: string,
): number {
  const size = MODEL_SIZES[modelKey]
  return size.height * plantScale(size, stage, plantId)
}

/** How tall the tallest plant could ever be: the tallest fitted model, Mature, at its largest. */
export function tallestPossiblePlant(): number {
  return Math.max(
    ...Object.values(MODEL_SIZES).map(
      (size) => size.height * fitScale(size) * (1 + MAX_SIZE_VARIATION),
    ),
  )
}
