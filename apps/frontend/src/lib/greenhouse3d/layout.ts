import { ROTATION_STEP_COUNT } from '@leaf-node/shared'
import { GREENHOUSE_SLOTS, SLOTS_PER_TIER } from '@/lib/greenhouseShelf'

/**
 * The 3D greenhouse's fixed measurements and slot positions, in metres: a cozy house sunroom with
 * one wooden shelf. Plain numbers, with no Three.js, so they can be tested without WebGL and
 * shared by the scene and the camera limits.
 *
 * Axes: x runs left to right as seen from the room facing the shelf, y is up, and z runs from the
 * back wall, where the shelf stands (negative), towards the room (positive). The floor is at
 * y = 0 and the middle of the room at x = 0, z = 0.
 */

export type Vec3 = readonly [x: number, y: number, z: number]

export const ROOM = {
  width: 5,
  depth: 4,
  ceilingHeight: 2.7,
} as const

export const LEFT_WALL_X = -ROOM.width / 2
/** The wall of windows. */
export const RIGHT_WALL_X = ROOM.width / 2
/** The solid wall the shelf stands against. */
export const BACK_WALL_Z = -ROOM.depth / 2
export const FRONT_WALL_Z = ROOM.depth / 2

/** The wall of big windows on the right: solid wall below the sill and above the window heads. */
export const WINDOWS = {
  sillHeight: 0.55,
  headHeight: 2.35,
  /** The glazed stretch of the wall, from near the back corner towards the front. */
  fromZ: -1.8,
  toZ: 1.8,
  /** Panes across that stretch, divided by upright frames. */
  paneCount: 3,
} as const

/**
 * The wooden shelf against the back wall: two side panels and two tiers. The tier heights are the
 * tops of the boards. It sits left of the room's middle, leaving the corner by the windows for
 * the armchair.
 */
export const SHELF = {
  centreX: -0.5,
  width: 2.4,
  /** Front to back. */
  depth: 0.36,
  /** The shelf's back, just clear of the back wall. */
  backZ: BACK_WALL_Z + 0.03,
  tierHeights: { top: 1.2, bottom: 0.5 },
  boardThickness: 0.04,
  sideThickness: 0.05,
  /** The side panels stand a little above the top board. */
  height: 1.3,
} as const

export const SHELF_CENTRE_Z = SHELF.backZ + SHELF.depth / 2
export const SHELF_FRONT_Z = SHELF.backZ + SHELF.depth

/** The space for each slot along a tier, between the side panels. */
export const SLOT_SPACING = (SHELF.width - 2 * SHELF.sideThickness) / SLOTS_PER_TIER

/**
 * The clear height above each tier's board: the bottom tier's runs up to the underside of the
 * top board, and the top tier has nothing above it but the ceiling. The bottom tier is the
 * tighter one, so it limits how tall a plant can be.
 */
export const TIER_CLEAR_HEIGHT = {
  bottom: SHELF.tierHeights.top - SHELF.boardThickness - SHELF.tierHeights.bottom,
  top: ROOM.ceilingHeight - SHELF.tierHeights.top,
} as const

/**
 * Where each slot's plant stands: on the top of its board, in the middle of the board's depth.
 * Follows the slot map (`greenhouseShelf.ts`): top tier 1–6 and bottom tier 7–12, left to right.
 */
export const SLOT_POSITIONS: ReadonlyMap<number, Vec3> = new Map(
  GREENHOUSE_SLOTS.map(({ slotNumber, tier, spot }): [number, Vec3] => {
    const left = SHELF.centreX - SHELF.width / 2 + SHELF.sideThickness
    return [
      slotNumber,
      [left + SLOT_SPACING * (spot - 0.5), SHELF.tierHeights[tier], SHELF_CENTRE_Z],
    ]
  }),
)

export function slotPosition(slotNumber: number): Vec3 {
  const position = SLOT_POSITIONS.get(slotNumber)
  if (!position) throw new Error(`There is no shelf slot ${slotNumber}`)
  return position
}

/** A piece of furniture's footprint and height, for placing it and keeping the camera out of it. */
export interface Footprint {
  /** Middle of the footprint on the floor: x, z. */
  centre: readonly [x: number, z: number]
  /** Across, as the piece faces, and front to back. */
  width: number
  depth: number
  height: number
  /** Turn around the upright axis, in radians; 0 faces the room (towards +z). */
  turn: number
}

/** The rug on the floor in front of the shelf. */
export const RUG = {
  centre: [SHELF.centreX, -0.75] as const,
  width: 2.3,
  depth: 1.5,
} as const

/** The armchair by the windows, turned a little towards the shelf. */
export const ARMCHAIR: Footprint = {
  centre: [1.55, -0.95],
  width: 0.85,
  depth: 0.8,
  height: 0.9,
  turn: -0.55,
}

/** The small round side table beside the armchair, between it and the shelf. */
export const SIDE_TABLE: Footprint = {
  centre: [0.94, -1.25],
  width: 0.46,
  depth: 0.46,
  height: 0.55,
  turn: 0,
}

/**
 * A plant's turn around its upright axis, in radians: each rotation step is 45°, turning
 * anticlockwise seen from above. Step 0 faces the room.
 */
export function rotationStepToRadians(rotationStep: number): number {
  const step = ((rotationStep % ROTATION_STEP_COUNT) + ROTATION_STEP_COUNT) % ROTATION_STEP_COUNT
  return (step * 2 * Math.PI) / ROTATION_STEP_COUNT
}
