import type { Plugin } from 'vite'

/**
 * Keeps Three.js and TresJS in the greenhouse's 3D bundle: no other page should download them.
 * The check runs at the end of every production build (`vite build`) and fails the build if any
 * of their code ends up in another chunk.
 */

/** The 3D view's scene component: its chunk is the only one allowed to hold 3D code. */
export const SCENE_ENTRY = 'src/components/greenhouse/scene/GreenhouseScene.vue'

/** Modules of the 3D libraries: three, and TresJS (core and Cientos). */
const THREE_D_MODULE = /[\\/]node_modules[\\/](?:three|@tresjs)[\\/]/

export interface ChunkSummary {
  fileName: string
  /** The module the chunk was made for, when it's an entry or a dynamic import. */
  facadeModuleId: string | null
  moduleIds: readonly string[]
}

const toPosix = (path: string) => path.replaceAll('\\', '/')

/** What's wrong with where the 3D code went, or an empty list if it's all in the 3D chunk. */
export function find3dChunkProblems(
  chunks: readonly ChunkSummary[],
  sceneEntry: string = SCENE_ENTRY,
): string[] {
  const problems: string[] = []
  const sceneChunks = chunks.filter((chunk) =>
    toPosix(chunk.facadeModuleId ?? '').endsWith(sceneEntry),
  )
  const [sceneChunk] = sceneChunks
  if (sceneChunks.length !== 1 || !sceneChunk) {
    problems.push(`Expected one chunk for ${sceneEntry}, found ${sceneChunks.length}.`)
  } else if (!sceneChunk.moduleIds.some((id) => THREE_D_MODULE.test(id))) {
    problems.push(`The 3D chunk (${sceneChunk.fileName}) holds no Three.js or TresJS code.`)
  }

  for (const chunk of chunks) {
    if (chunk === sceneChunk) continue
    const misplaced = chunk.moduleIds.filter((id) => THREE_D_MODULE.test(id))
    const [first] = misplaced
    if (first) {
      const example = toPosix(first).split('/node_modules/').pop()
      problems.push(
        `${chunk.fileName} holds ${misplaced.length} Three.js or TresJS module(s), such as ${example}. ` +
          'They belong only in the 3D chunk: import them only from the 3D scene.',
      )
    }
  }
  return problems
}

export function sceneChunkGuard(): Plugin {
  return {
    name: 'leaf-node:scene-chunk-guard',
    apply: 'build',
    generateBundle(_options, bundle) {
      const chunks: ChunkSummary[] = Object.values(bundle).flatMap((output) =>
        output.type === 'chunk'
          ? [
              {
                fileName: output.fileName,
                facadeModuleId: output.facadeModuleId,
                moduleIds: output.moduleIds,
              },
            ]
          : [],
      )
      const problems = find3dChunkProblems(chunks)
      if (problems.length > 0) {
        this.error(`3D bundle check failed:\n- ${problems.join('\n- ')}`)
      }
    },
  }
}
