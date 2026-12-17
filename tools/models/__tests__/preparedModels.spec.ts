import { readFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Document } from '@gltf-transform/core'
import { MeshoptDecoder } from 'meshoptimizer'
import { MODEL_KEYS, type ModelKey } from '@leaf-node/shared'
import {
  MODEL_BUDGET_BYTES,
  MODEL_PARTS,
  modelCreditsSchema,
  modelSizesSchema,
} from '../../../apps/frontend/src/lib/greenhouse3d/modelPack.ts'
import { partBounds } from '../parts.ts'
import { io, measureModel, OUTPUT_DIR } from '../prepare-models.ts'

/**
 * Checks the prepared files in `apps/frontend/src/assets/models/`, as committed. If one fails
 * after changing the script, the palette or a source model, run `npm run models:prepare`.
 */

const documents = new Map<ModelKey, Document>()

beforeAll(async () => {
  await MeshoptDecoder.ready
  for (const key of MODEL_KEYS) {
    documents.set(key, await io.read(resolve(OUTPUT_DIR, `${key}.glb`)))
  }
})

function documentFor(key: ModelKey): Document {
  const document = documents.get(key)
  if (!document) throw new Error(`${key}.glb wasn't read`)
  return document
}

async function readJson(file: string): Promise<unknown> {
  return JSON.parse(await readFile(resolve(OUTPUT_DIR, file), 'utf8'))
}

describe('the prepared plant models', () => {
  it('weigh less than the budget together', async () => {
    const sizes = await Promise.all(
      MODEL_KEYS.map(async (key) => (await stat(resolve(OUTPUT_DIR, `${key}.glb`))).size),
    )
    expect(sizes.reduce((sum, size) => sum + size, 0)).toBeLessThan(MODEL_BUDGET_BYTES)
  })

  it('come with valid credits for every model', async () => {
    const credits = modelCreditsSchema.parse(await readJson('credits.json'))
    expect(credits.models.map((model) => model.key).sort()).toEqual([...MODEL_KEYS].sort())
    expect(credits.pack).toMatchObject({ creator: 'Isa Lousberg', licence: 'CC0' })
  })

  it.each(MODEL_KEYS)('%s: matches its entry in model-sizes.json', async (key) => {
    const sizes = modelSizesSchema.parse(await readJson('model-sizes.json'))
    expect(measureModel(documentFor(key))).toEqual(sizes[key])
  })

  it.each(MODEL_KEYS)('%s: uses only plain palette colours, with no textures', (key) => {
    const root = documentFor(key).getRoot()
    expect(root.listTextures()).toEqual([])
    for (const material of root.listMaterials()) {
      expect(MODEL_PARTS).toContain(material.getName())
      expect(material.getBaseColorTexture()).toBeNull()
    }
    for (const mesh of root.listMeshes()) {
      for (const primitive of mesh.listPrimitives()) {
        expect(primitive.getAttribute('TEXCOORD_0')).toBeNull()
      }
    }
  })

  it.each(MODEL_KEYS)('%s: stands on the middle of its pot’s base', (key) => {
    const roots = documentFor(key).getRoot().getDefaultScene()!.listChildren()
    const pot = partBounds(roots, 'pot')
    expect(pot.min[1]).toBeCloseTo(0, 4)
    expect((pot.min[0] + pot.max[0]) / 2).toBeCloseTo(0, 4)
    expect((pot.min[2] + pot.max[2]) / 2).toBeCloseTo(0, 4)
  })

  it.each(MODEL_KEYS)('%s: has leaves, a pot and soil', (key) => {
    const names = documentFor(key)
      .getRoot()
      .listMaterials()
      .map((material) => material.getName())
    expect(names).toEqual(expect.arrayContaining(['leaf', 'pot', 'soil']))
  })
})
