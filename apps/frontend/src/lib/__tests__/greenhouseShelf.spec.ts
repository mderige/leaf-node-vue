import { describe, expect, it } from 'vitest'
import { GREENHOUSE_SLOT_COUNT } from '@leaf-node/shared'
import { GREENHOUSE_SHELF, GREENHOUSE_SLOTS, slotName, slotPlace } from '../greenhouseShelf'

describe('the slot map', () => {
  it('has every slot the API numbers on one shelf: top tier 1–6 and bottom tier 7–12', () => {
    expect(GREENHOUSE_SHELF).toEqual([
      { tier: 'top', slotNumbers: [1, 2, 3, 4, 5, 6] },
      { tier: 'bottom', slotNumbers: [7, 8, 9, 10, 11, 12] },
    ])
    expect(GREENHOUSE_SLOTS).toHaveLength(GREENHOUSE_SLOT_COUNT)
  })

  it('lists every slot once, in number order, with its spot counted left to right', () => {
    expect(GREENHOUSE_SLOTS.map((slot) => slot.slotNumber)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ])
    expect(GREENHOUSE_SLOTS[0]).toEqual({ slotNumber: 1, tier: 'top', spot: 1 })
    expect(GREENHOUSE_SLOTS[5]).toEqual({ slotNumber: 6, tier: 'top', spot: 6 })
    expect(GREENHOUSE_SLOTS[6]).toEqual({ slotNumber: 7, tier: 'bottom', spot: 1 })
    expect(slotPlace(12)).toEqual({ slotNumber: 12, tier: 'bottom', spot: 6 })
    expect(slotPlace(13)).toBeUndefined()
  })

  it('names each slot by its tier and spot', () => {
    expect(slotName(1)).toBe('Top shelf, spot 1')
    expect(slotName(4)).toBe('Top shelf, spot 4')
    expect(slotName(7)).toBe('Bottom shelf, spot 1')
    expect(slotName(12)).toBe('Bottom shelf, spot 6')
  })
})
