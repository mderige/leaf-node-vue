import { describe, expect, it } from 'vitest'
import {
  GREENHOUSE_SLOT_COUNT,
  greenhouseLayoutSaveSchema,
  greenhouseLayoutSchema,
  ROTATION_STEP_COUNT,
} from '../greenhouse.ts'

/** A plant id ending in the given number, such as plantId(3). */
const plantId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const entry = (slotNumber: number, n = slotNumber, rotationStep = 0) => ({
  slotNumber,
  plantId: plantId(n),
  rotationStep,
})

function messagesFor(value: unknown) {
  const result = greenhouseLayoutSchema.safeParse(value)
  return result.success ? [] : result.error.issues.map((issue) => issue.message)
}

describe('the shelf', () => {
  it('has 12 slots, and 8 directions a plant can face', () => {
    expect(GREENHOUSE_SLOT_COUNT).toBe(12)
    expect(ROTATION_STEP_COUNT).toBe(8)
  })
})

describe('greenhouseLayoutSchema', () => {
  it('accepts an empty layout, a full one, and every rotation step', () => {
    expect(greenhouseLayoutSchema.safeParse([]).success).toBe(true)
    const full = Array.from({ length: 12 }, (_, index) => entry(index + 1, index + 1, index % 8))
    expect(greenhouseLayoutSchema.safeParse(full).success).toBe(true)
  })

  it('refuses two plants in the same slot', () => {
    const result = greenhouseLayoutSchema.safeParse([entry(3, 1), entry(3, 2)])
    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        message: 'Each spot can hold only one plant.',
        path: [1, 'slotNumber'],
      }),
    ])
  })

  it('refuses the same plant in two slots', () => {
    expect(messagesFor([entry(1, 7), entry(2, 7)])).toEqual([
      'A plant can be in only one spot at a time.',
    ])
  })

  it('refuses slots outside 1–12', () => {
    expect(messagesFor([entry(0)])).toEqual(['Slot numbers run from 1 to 12.'])
    expect(messagesFor([entry(13)])).toEqual(['Slot numbers run from 1 to 12.'])
    expect(messagesFor([entry(2.5, 2)])).toEqual(['Slot numbers run from 1 to 12.'])
  })

  it('refuses rotation steps outside 0–7', () => {
    expect(messagesFor([entry(1, 1, 8)])).toEqual(['Rotation steps run from 0 to 7.'])
    expect(messagesFor([entry(1, 1, -1)])).toEqual(['Rotation steps run from 0 to 7.'])
  })

  it('refuses more than 12 entries', () => {
    const thirteen = Array.from({ length: 13 }, (_, index) => entry((index % 12) + 1, index + 1))
    expect(messagesFor(thirteen)).toContain('A greenhouse has only 12 shelf slots.')
  })

  it('refuses entries that are not a plant id, or carry other fields', () => {
    expect(messagesFor([{ slotNumber: 1, plantId: 'fern', rotationStep: 0 }])).toEqual([
      'Choose a plant from your collection.',
    ])
    expect(greenhouseLayoutSchema.safeParse([{ ...entry(1), owner: 'me' }]).success).toBe(false)
  })
})

describe('greenhouseLayoutSaveSchema', () => {
  it('needs the version the layout is based on', () => {
    expect(greenhouseLayoutSaveSchema.safeParse({ version: 4, slots: [entry(1)] }).success).toBe(
      true,
    )
    expect(greenhouseLayoutSaveSchema.safeParse({ slots: [] }).success).toBe(false)
    expect(greenhouseLayoutSaveSchema.safeParse({ version: -1, slots: [] }).success).toBe(false)
  })
})
