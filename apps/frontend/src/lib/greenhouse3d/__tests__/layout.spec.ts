import { describe, expect, it } from 'vitest'
import type { GreenhousePlant } from '@leaf-node/shared'
import { monstera } from '@/__tests__/plantFixtures'
import {
  ARMCHAIR,
  BACK_WALL_Z,
  LEFT_WALL_X,
  RIGHT_WALL_X,
  rotationStepToRadians,
  RUG,
  SHELF,
  SHELF_CENTRE_Z,
  SHELF_FRONT_Z,
  SIDE_TABLE,
  SLOT_POSITIONS,
  slotPosition,
  WINDOWS,
} from '../layout'
import { isClick, slotButtonsInSlotOrder } from '../plants'

describe('slot positions', () => {
  it('has 12 distinct positions, one for each slot', () => {
    expect([...SLOT_POSITIONS.keys()]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    const distinct = new Set([...SLOT_POSITIONS.values()].map((position) => position.join()))
    expect(distinct.size).toBe(12)
    expect(() => slotPosition(13)).toThrow('There is no shelf slot 13')
  })

  it('follows the slot map: the top tier holds 1–6 and the bottom tier 7–12', () => {
    const { top, bottom } = SHELF.tierHeights
    for (const slot of [1, 2, 3, 4, 5, 6]) expect(slotPosition(slot)[1]).toBe(top)
    for (const slot of [7, 8, 9, 10, 11, 12]) expect(slotPosition(slot)[1]).toBe(bottom)
  })

  it('numbers each tier left to right, evenly spaced, with slot 7 below slot 1', () => {
    for (const tier of [
      [1, 2, 3, 4, 5, 6],
      [7, 8, 9, 10, 11, 12],
    ]) {
      const xs = tier.map((slot) => slotPosition(slot)[0])
      expect(xs).toEqual([...xs].sort((a, b) => a - b))
      const gaps = xs.slice(1).map((x, index) => x - xs[index]!)
      for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0]!)
      // Wide enough apart for the pots and their selection rings.
      expect(gaps[0]).toBeGreaterThan(0.37)
    }
    for (let spot = 1; spot <= 6; spot++) {
      expect(slotPosition(spot + 6)[0]).toBeCloseTo(slotPosition(spot)[0])
    }
  })

  it('keeps every slot on the shelf, between its side panels', () => {
    for (const [x, , z] of SLOT_POSITIONS.values()) {
      expect(Math.abs(x - SHELF.centreX)).toBeLessThan(SHELF.width / 2 - SHELF.sideThickness)
      expect(z).toBe(SHELF_CENTRE_Z)
    }
  })
})

describe('the sunroom', () => {
  it('stands the shelf against the back wall, inside the side walls', () => {
    expect(SHELF.backZ).toBeGreaterThan(BACK_WALL_Z)
    expect(SHELF.backZ - BACK_WALL_Z).toBeLessThan(0.1)
    expect(SHELF.centreX - SHELF.width / 2).toBeGreaterThan(LEFT_WALL_X)
    expect(SHELF.centreX + SHELF.width / 2).toBeLessThan(RIGHT_WALL_X)
  })

  it('lays the rug in front of the shelf, and keeps the furniture clear of it and of the walls', () => {
    expect(RUG.centre[1] - RUG.depth / 2).toBeGreaterThan(SHELF_FRONT_Z)
    for (const piece of [ARMCHAIR, SIDE_TABLE]) {
      // The widest the piece reaches from its centre, however it's turned.
      const reach = Math.hypot(piece.width, piece.depth) / 2
      const beyondShelfEnd = piece.centre[0] - reach > SHELF.centreX + SHELF.width / 2
      const inFrontOfShelf = piece.centre[1] - reach > SHELF_FRONT_Z
      expect(beyondShelfEnd || inFrontOfShelf).toBe(true)
      expect(piece.centre[0] + reach).toBeLessThan(RIGHT_WALL_X)
      expect(piece.centre[1] - reach).toBeGreaterThan(BACK_WALL_Z)
    }
  })

  it('puts the windows within the right-hand wall, between the sill and the ceiling', () => {
    expect(WINDOWS.fromZ).toBeGreaterThan(BACK_WALL_Z)
    expect(WINDOWS.sillHeight).toBeLessThan(WINDOWS.headHeight)
  })
})

describe('rotationStepToRadians', () => {
  it('turns 45° per step, step 0 facing the room', () => {
    expect(rotationStepToRadians(0)).toBe(0)
    expect(rotationStepToRadians(1)).toBeCloseTo(Math.PI / 4)
    expect(rotationStepToRadians(2)).toBeCloseTo(Math.PI / 2)
    expect(rotationStepToRadians(4)).toBeCloseTo(Math.PI)
    expect(rotationStepToRadians(7)).toBeCloseTo((7 * Math.PI) / 4)
  })

  it('wraps steps outside 0–7 round to the same direction', () => {
    expect(rotationStepToRadians(8)).toBe(0)
    expect(rotationStepToRadians(-1)).toBeCloseTo((7 * Math.PI) / 4)
  })
})

describe('slotButtonsInSlotOrder', () => {
  const plant = (n: number, displayName: string): GreenhousePlant => ({
    id: `00000000-0000-4000-8000-00000000000${n}`,
    displayName,
    species: monstera,
    cultivar: null,
    growthStage: null,
    coverPhotoUrl: null,
    modelKey: 'climbing',
  })
  const layout = [
    { slotNumber: 11, rotationStep: 0, plant: plant(1, 'Pothos') },
    { slotNumber: 2, rotationStep: 3, plant: plant(2, "Monstera 'Thai Constellation'") },
    { slotNumber: 7, rotationStep: 0, plant: plant(3, 'Hoya') },
  ]

  it('lists the placed plants in slot order, labelled by shelf, spot and name', () => {
    expect(slotButtonsInSlotOrder(layout, { includeEmpty: false })).toEqual([
      {
        slotNumber: 2,
        plantId: plant(2, '').id,
        label: "Top shelf, spot 2, Monstera 'Thai Constellation'",
      },
      { slotNumber: 7, plantId: plant(3, '').id, label: 'Bottom shelf, spot 1, Hoya' },
      { slotNumber: 11, plantId: plant(1, '').id, label: 'Bottom shelf, spot 5, Pothos' },
    ])
  })

  it('lists all 12 slots in Edit layout, with the empty ones offering to add a plant', () => {
    const buttons = slotButtonsInSlotOrder(layout, { includeEmpty: true })

    expect(buttons.map((button) => button.slotNumber)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ])
    expect(buttons[0]).toEqual({
      slotNumber: 1,
      plantId: null,
      label: 'Top shelf, spot 1, empty. Add a plant',
    })
    expect(buttons[1]?.label).toBe("Top shelf, spot 2, Monstera 'Thai Constellation'")
  })

  it('is empty for an empty greenhouse outside Edit layout', () => {
    expect(slotButtonsInSlotOrder([], { includeEmpty: false })).toEqual([])
  })
})

describe('isClick', () => {
  it('counts a press and release a few pixels apart as a click', () => {
    expect(isClick({ x: 100, y: 100 }, { x: 100, y: 100 })).toBe(true)
    expect(isClick({ x: 100, y: 100 }, { x: 103, y: 104 })).toBe(true)
  })

  it('treats a longer move as a drag that turned the camera', () => {
    expect(isClick({ x: 100, y: 100 }, { x: 106, y: 100 })).toBe(false)
    expect(isClick({ x: 100, y: 100 }, { x: 140, y: 130 })).toBe(false)
  })

  it('allows a finger a little more wobble than a mouse', () => {
    expect(isClick({ x: 100, y: 100 }, { x: 108, y: 100 }, 'touch')).toBe(true)
    expect(isClick({ x: 100, y: 100 }, { x: 108, y: 100 }, 'mouse')).toBe(false)
    expect(isClick({ x: 100, y: 100 }, { x: 112, y: 100 }, 'touch')).toBe(false)
  })

  it('ignores a release without a press in the scene', () => {
    expect(isClick(null, { x: 0, y: 0 })).toBe(false)
  })
})
