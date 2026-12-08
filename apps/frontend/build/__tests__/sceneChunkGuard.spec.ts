import { describe, expect, it } from 'vitest'
import { find3dChunkProblems, SCENE_ENTRY, type ChunkSummary } from '../sceneChunkGuard.ts'

const root = '/app/apps/frontend'
const three = `${root}/node_modules/three/build/three.module.js`
const tres = `${root}/node_modules/@tresjs/core/dist/tres.js`
const cientos = `${root}/node_modules/@tresjs/cientos/dist/trescientos.js`

const sceneChunk: ChunkSummary = {
  fileName: 'assets/GreenhouseScene-abc.js',
  facadeModuleId: `${root}/${SCENE_ENTRY}`,
  moduleIds: [`${root}/${SCENE_ENTRY}`, three, tres, cientos],
}
const entryChunk: ChunkSummary = {
  fileName: 'assets/index-def.js',
  facadeModuleId: `${root}/index.html`,
  moduleIds: [`${root}/src/main.ts`, `${root}/node_modules/vue/dist/vue.runtime.esm-bundler.js`],
}
const collectionChunk: ChunkSummary = {
  fileName: 'assets/CollectionView-ghi.js',
  facadeModuleId: `${root}/src/views/CollectionView.vue`,
  moduleIds: [`${root}/src/views/CollectionView.vue`],
}

describe('find3dChunkProblems', () => {
  it('passes when all the 3D code is in the 3D chunk', () => {
    expect(find3dChunkProblems([entryChunk, collectionChunk, sceneChunk])).toEqual([])
  })

  it('fails when 3D code leaks into another chunk', () => {
    const leaky = { ...collectionChunk, moduleIds: [...collectionChunk.moduleIds, three] }

    expect(find3dChunkProblems([entryChunk, leaky, sceneChunk])).toEqual([
      expect.stringContaining(
        'assets/CollectionView-ghi.js holds 1 Three.js or TresJS module(s), such as three/build/three.module.js',
      ),
    ])
  })

  it('fails when TresJS ends up in a shared chunk of its own', () => {
    const vendor = {
      fileName: 'assets/vendor.js',
      facadeModuleId: null,
      moduleIds: [tres, cientos],
    }
    const sceneWithoutTres = { ...sceneChunk, moduleIds: [`${root}/${SCENE_ENTRY}`, three] }

    expect(find3dChunkProblems([entryChunk, vendor, sceneWithoutTres])).toEqual([
      expect.stringContaining('assets/vendor.js holds 2 Three.js or TresJS module(s)'),
    ])
  })

  it('fails when there is no separate 3D chunk', () => {
    const together = {
      ...entryChunk,
      moduleIds: [...entryChunk.moduleIds, `${root}/${SCENE_ENTRY}`, three],
    }

    expect(find3dChunkProblems([together])).toEqual([
      `Expected one chunk for ${SCENE_ENTRY}, found 0.`,
      expect.stringContaining('assets/index-def.js holds 1 Three.js or TresJS module(s)'),
    ])
  })

  it('fails when the 3D chunk holds no 3D code, so the check would prove nothing', () => {
    const empty = { ...sceneChunk, moduleIds: [`${root}/${SCENE_ENTRY}`] }

    expect(find3dChunkProblems([entryChunk, empty])).toEqual([
      'The 3D chunk (assets/GreenhouseScene-abc.js) holds no Three.js or TresJS code.',
    ])
  })

  it('understands Windows paths', () => {
    const windows = {
      ...sceneChunk,
      facadeModuleId: `C:\\app\\${SCENE_ENTRY.replaceAll('/', '\\')}`,
      moduleIds: ['C:\\app\\node_modules\\three\\build\\three.module.js'],
    }
    expect(find3dChunkProblems([entryChunk, windows])).toEqual([])
  })
})
