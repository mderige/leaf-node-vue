import { describe, expect, it } from 'vitest'
import {
  CAMERA_KEY_STEPS,
  CAMERA_LIMITS,
  CAMERA_TARGET,
  cameraPosition,
  cameraViewForKey,
  clampCameraView,
  DEFAULT_CAMERA_VIEW,
  type CameraView,
} from '../camera'
import {
  ARMCHAIR,
  FRONT_WALL_Z,
  LEFT_WALL_X,
  RIGHT_WALL_X,
  ROOM,
  SHELF,
  SHELF_CENTRE_Z,
  SHELF_FRONT_Z,
  SIDE_TABLE,
  type Footprint,
  type Vec3,
} from '../layout'

const { minAzimuth, maxAzimuth, minPolar, maxPolar, minDistance, maxDistance } = CAMERA_LIMITS

describe('cameraViewForKey', () => {
  const start: CameraView = { azimuth: 0, polar: 1.4, distance: 2.5 }

  it('turns left and right, and looks from higher or lower, in small steps', () => {
    expect(cameraViewForKey('ArrowLeft', start)?.azimuth).toBeCloseTo(-CAMERA_KEY_STEPS.angle)
    expect(cameraViewForKey('ArrowRight', start)?.azimuth).toBeCloseTo(CAMERA_KEY_STEPS.angle)
    expect(cameraViewForKey('ArrowUp', start)?.polar).toBeCloseTo(1.4 - CAMERA_KEY_STEPS.angle)
    expect(cameraViewForKey('ArrowDown', start)?.polar).toBeCloseTo(1.4 + CAMERA_KEY_STEPS.angle)
  })

  it('moves closer with + or = and back with − or _', () => {
    for (const key of ['+', '=']) {
      expect(cameraViewForKey(key, start)?.distance).toBeCloseTo(2.5 / CAMERA_KEY_STEPS.distance)
    }
    for (const key of ['-', '_', '−']) {
      expect(cameraViewForKey(key, start)?.distance).toBeCloseTo(2.5 * CAMERA_KEY_STEPS.distance)
    }
  })

  it('stops at the limits however often a key is pressed', () => {
    let view = start
    for (let press = 0; press < 100; press++) {
      for (const key of ['ArrowLeft', 'ArrowUp', '+']) view = cameraViewForKey(key, view)!
    }
    expect(view).toEqual({ azimuth: minAzimuth, polar: minPolar, distance: minDistance })

    for (let press = 0; press < 100; press++) {
      for (const key of ['ArrowRight', 'ArrowDown', '-']) view = cameraViewForKey(key, view)!
    }
    expect(view).toEqual({ azimuth: maxAzimuth, polar: maxPolar, distance: maxDistance })
  })

  it('ignores other keys, leaving them to the page', () => {
    for (const key of ['Tab', 'Enter', ' ', 'Escape', 'a', 'PageDown']) {
      expect(cameraViewForKey(key, start)).toBeNull()
    }
  })
})

describe('the camera limits', () => {
  it('aim at the middle of the shelf, between its tiers', () => {
    expect(CAMERA_TARGET[0]).toBe(SHELF.centreX)
    expect(CAMERA_TARGET[2]).toBe(SHELF_CENTRE_Z)
    expect(CAMERA_TARGET[1]).toBeGreaterThan(SHELF.tierHeights.bottom)
    expect(CAMERA_TARGET[1]).toBeLessThan(SHELF.tierHeights.top)
  })

  it('start standing in the room at about eye height, facing the shelf, within the limits', () => {
    expect(clampCameraView(DEFAULT_CAMERA_VIEW)).toEqual(DEFAULT_CAMERA_VIEW)
    const [, y, z] = cameraPosition(DEFAULT_CAMERA_VIEW)
    expect(y).toBeGreaterThan(1.5)
    expect(y).toBeLessThan(1.8)
    expect(z).toBeGreaterThan(SHELF_FRONT_Z + 2)
  })

  it('turn only a little either way, with no panning (the target is fixed)', () => {
    expect(minAzimuth).toBeGreaterThanOrEqual(-Math.PI / 5)
    expect(maxAzimuth).toBeLessThanOrEqual(Math.PI / 5)
    expect(minPolar).toBeGreaterThan(Math.PI / 4)
    expect(maxPolar).toBeLessThan((2 * Math.PI) / 3)
  })

  const MARGIN = 0.2

  /** Whether a point is inside a piece of furniture's box, with the margin around it. */
  function isInside([x, y, z]: Vec3, { centre, width, depth, height, turn }: Footprint) {
    // Into the piece's own axes: turned back by its turn.
    const dx = x - centre[0]
    const dz = z - centre[1]
    const across = dx * Math.cos(turn) - dz * Math.sin(turn)
    const along = dx * Math.sin(turn) + dz * Math.cos(turn)
    return (
      Math.abs(across) < width / 2 + MARGIN &&
      Math.abs(along) < depth / 2 + MARGIN &&
      y < height + MARGIN
    )
  }

  /** What's wrong with a camera position, if anything. */
  function problemWith(position: Vec3): string | null {
    const [x, y, z] = position
    if (x < LEFT_WALL_X + MARGIN || x > RIGHT_WALL_X - MARGIN) return 'at a side wall'
    if (z > FRONT_WALL_Z - MARGIN) return 'at the front wall'
    if (z < SHELF_FRONT_Z + MARGIN) return 'at or behind the shelf'
    if (y < MARGIN || y > ROOM.ceilingHeight - MARGIN) return 'at the floor or ceiling'
    if (isInside(position, ARMCHAIR)) return 'in the armchair'
    if (isInside(position, SIDE_TABLE)) return 'in the side table'
    return null
  }

  it('keep the camera inside the room, in front of the shelf and clear of the furniture', () => {
    const steps = 16
    const within = (min: number, max: number) =>
      Array.from({ length: steps + 1 }, (_, index) => min + ((max - min) * index) / steps)

    const problems: string[] = []
    for (const azimuth of within(minAzimuth, maxAzimuth)) {
      for (const polar of within(minPolar, maxPolar)) {
        for (const distance of within(minDistance, maxDistance)) {
          const position = cameraPosition({ azimuth, polar, distance })
          const problem = problemWith(position)
          if (problem) {
            problems.push(`${position.map((value) => value.toFixed(2)).join(', ')} is ${problem}`)
          }
        }
      }
    }
    expect(problems).toEqual([])
  })

  it('would catch a camera outside the room or in the furniture', () => {
    expect(problemWith([0, 1.6, 0])).toBeNull()
    expect(problemWith([0, 1.6, FRONT_WALL_Z + 1])).toBe('at the front wall')
    expect(problemWith([SHELF.centreX, 1, SHELF_CENTRE_Z])).toBe('at or behind the shelf')
    expect(problemWith([ARMCHAIR.centre[0], 0.6, ARMCHAIR.centre[1]])).toBe('in the armchair')
  })
})
