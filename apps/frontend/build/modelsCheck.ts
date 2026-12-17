import { readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { MODEL_KEYS } from '@leaf-node/shared'
import {
  MODEL_BUDGET_BYTES,
  modelCreditsSchema,
  modelSizesSchema,
} from '../src/lib/greenhouse3d/modelPack.ts'

/**
 * Checks the greenhouse's plant models, made by `npm run models:prepare`, on every production
 * build: all six files are there and together stay under the budget, their credits and sizes are
 * valid, and each file is emitted with a content-hashed name, so it can be cached for good.
 */

export const MODELS_DIR = fileURLToPath(new URL('../src/assets/models/', import.meta.url))

export interface ModelFolder {
  /** Each model file's size in bytes, by key; missing files are left out. */
  fileSizes: Partial<Record<string, number>>
  /** The parsed `credits.json` and `model-sizes.json`, or undefined if missing. */
  credits: unknown
  sizes: unknown
}

const kilobytes = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`

/** What's wrong with the model files, or an empty list if they're all fine. */
export function findModelFileProblems(folder: ModelFolder): string[] {
  const problems: string[] = []
  let total = 0
  for (const key of MODEL_KEYS) {
    const size = folder.fileSizes[key]
    if (size === undefined) problems.push(`${key}.glb is missing.`)
    else total += size
  }
  if (total > MODEL_BUDGET_BYTES) {
    problems.push(
      `The model files weigh ${kilobytes(total)} together, over the ${kilobytes(MODEL_BUDGET_BYTES)} budget.`,
    )
  }
  if (!modelCreditsSchema.safeParse(folder.credits).success) {
    problems.push('credits.json is missing or doesn’t match its schema.')
  }
  if (!modelSizesSchema.safeParse(folder.sizes).success) {
    problems.push('model-sizes.json is missing or doesn’t match its schema.')
  }
  return problems
}

/** What's wrong with how the build emitted the model files, from its output file names. */
export function findModelAssetProblems(fileNames: readonly string[]): string[] {
  return MODEL_KEYS.flatMap((key) => {
    const hashed = new RegExp(`^assets/${key}-[\\w-]{6,}\\.glb$`)
    return fileNames.some((name) => hashed.test(name))
      ? []
      : [`${key}.glb wasn’t emitted as a file with a hashed name (assets/${key}-<hash>.glb).`]
  })
}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return undefined
  }
}

export function readModelFolder(dir: string = MODELS_DIR): ModelFolder {
  const fileSizes: Partial<Record<string, number>> = {}
  for (const key of MODEL_KEYS) {
    try {
      fileSizes[key] = statSync(`${dir}/${key}.glb`).size
    } catch {
      // Missing: reported by findModelFileProblems.
    }
  }
  return {
    fileSizes,
    credits: readJson(`${dir}/credits.json`),
    sizes: readJson(`${dir}/model-sizes.json`),
  }
}

export function modelsCheck(): Plugin {
  return {
    name: 'leaf-node:models-check',
    apply: 'build',
    buildStart() {
      const problems = findModelFileProblems(readModelFolder())
      if (problems.length > 0) {
        this.error(
          `Plant models check failed (run \`npm run models:prepare\`):\n- ${problems.join('\n- ')}`,
        )
      }
    },
    generateBundle(_options, bundle) {
      const problems = findModelAssetProblems(Object.keys(bundle))
      if (problems.length > 0) {
        this.error(`Plant models check failed:\n- ${problems.join('\n- ')}`)
      }
    },
  }
}
