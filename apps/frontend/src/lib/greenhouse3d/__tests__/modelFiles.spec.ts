import { describe, expect, it } from 'vitest'
import { MODEL_KEYS } from '@leaf-node/shared'
import { sampleGreenhouseSlot } from '@/__tests__/plantFixtures'
import { MODEL_URLS, modelKeysInLayout } from '../modelFiles'

describe('MODEL_URLS', () => {
  it.each(MODEL_KEYS)('%s: points at its own model file', (key) => {
    expect(MODEL_URLS[key]).toMatch(new RegExp(`${key}(-[\\w-]+)?\\.glb$`))
  })
})

describe('modelKeysInLayout', () => {
  it('lists the models a layout uses, each once, in slot order', () => {
    const slots = [
      sampleGreenhouseSlot(1, 'trailing'),
      sampleGreenhouseSlot(2, 'upright'),
      sampleGreenhouseSlot(3, 'trailing'),
      sampleGreenhouseSlot(8, 'default'),
    ]
    expect(modelKeysInLayout(slots)).toEqual(['trailing', 'upright', 'default'])
  })

  it('is empty for an empty greenhouse', () => {
    expect(modelKeysInLayout([])).toEqual([])
  })
})
