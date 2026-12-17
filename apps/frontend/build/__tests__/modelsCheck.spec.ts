// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { MODEL_KEYS } from '@leaf-node/shared'
import { MODEL_BUDGET_BYTES } from '../../src/lib/greenhouse3d/modelPack.ts'
import {
  findModelAssetProblems,
  findModelFileProblems,
  readModelFolder,
  type ModelFolder,
} from '../modelsCheck.ts'

const prepared = readModelFolder()

describe('findModelFileProblems', () => {
  it('passes for the prepared model files', () => {
    expect(findModelFileProblems(prepared)).toEqual([])
  })

  it('fails when a model file is missing', () => {
    const { upright: _, ...others } = prepared.fileSizes
    expect(findModelFileProblems({ ...prepared, fileSizes: others })).toEqual([
      'upright.glb is missing.',
    ])
  })

  it('fails when the files go over the budget', () => {
    const fileSizes = Object.fromEntries(MODEL_KEYS.map((key) => [key, MODEL_BUDGET_BYTES / 5]))
    expect(findModelFileProblems({ ...prepared, fileSizes })).toEqual([
      expect.stringContaining('over the 1536.0 KB budget'),
    ])
  })

  it('fails when the credits or sizes are missing or invalid', () => {
    const broken: ModelFolder = {
      ...prepared,
      credits: { pack: {}, models: [] },
      sizes: undefined,
    }
    expect(findModelFileProblems(broken)).toEqual([
      expect.stringContaining('credits.json'),
      expect.stringContaining('model-sizes.json'),
    ])
  })
})

describe('findModelAssetProblems', () => {
  const hashedNames = MODEL_KEYS.map((key) => `assets/${key}-C3k9_aZ1.glb`)

  it('passes when every model is emitted with a hashed name', () => {
    expect(findModelAssetProblems([...hashedNames, 'assets/index-Df3a.js'])).toEqual([])
  })

  it('fails for a model without a hashed name, or not emitted at all', () => {
    const names = hashedNames.filter(
      (name) => !name.includes('trailing') && !name.includes('default'),
    )
    expect(findModelAssetProblems([...names, 'assets/trailing.glb'])).toEqual([
      expect.stringContaining('trailing.glb'),
      expect.stringContaining('default.glb'),
    ])
  })
})
