import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { argv } from 'node:process'
import { Document, Logger, NodeIO, type Node, type Scene } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { mergeDocuments, prune, reorder, unpartition } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import { MODEL_KEYS, type ModelKey } from '@leaf-node/shared'
import {
  MODEL_BUDGET_BYTES,
  modelCreditsSchema,
  modelPackSchema,
  modelSizesSchema,
  type ModelCredits,
  type ModelPart,
  type ModelSize,
} from '../../apps/frontend/src/lib/greenhouse3d/modelPack.ts'
import {
  boundsWhere,
  createPartMaterials,
  growthBase,
  partBounds,
  splitIntoParts,
  swatchBounds,
} from './parts.ts'
import { createMossPole, createSprout } from './shapes.ts'

/**
 * Prepares the greenhouse's six plant models from the House Plants set by Isa Lousberg (CC0),
 * kept in `assets/models-source/`. Re-run it with `npm run models:prepare` after changing a
 * source model, the palette or a recipe below.
 *
 * For each model it:
 * - sorts the faces into parts (leaves, pot, soil) and paints each part a plain colour from the
 *   models' palette (`apps/frontend/src/lib/greenhouse3d/modelPack.ts`), dropping the pack's
 *   palette texture;
 * - builds the climbing plant (vines up a moss pole) and the default sprout;
 * - puts the base of the pot at the origin, the models all facing +z as the pack made them;
 * - strips unused data and compresses with Meshopt, leaving every triangle and vertex position
 *   as the artist made it: no merging, quantizing or simplifying.
 *
 * It writes the six `.glb` files to `apps/frontend/src/assets/models/`, with `credits.json` (who
 * made what) and `model-sizes.json` (each model's size, for fitting plants on the shelf).
 */

export const SOURCE_DIR = resolve(import.meta.dirname, '../../assets/models-source')
export const OUTPUT_DIR = resolve(import.meta.dirname, '../../apps/frontend/src/assets/models')

interface SourceList {
  pack: ModelCredits['pack']
  models: { file: string; title: string; page: string; download: string }[]
}

export const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })

function mainScene(document: Document): Scene {
  const scene = document.getRoot().getDefaultScene()
  if (!scene) throw new Error('The model has no scene')
  return scene
}

/**
 * Adds a source model to the document, inside a new node named after it, and returns that node
 * so the recipe can place it.
 */
async function addSource(document: Document, file: string): Promise<Node> {
  const source = await io.read(resolve(SOURCE_DIR, file))
  const sourceScene = source.getRoot().getDefaultScene() ?? source.getRoot().listScenes()[0]
  if (!sourceScene) throw new Error(`${file} has no scene`)
  const copies = mergeDocuments(document, source)
  const copiedScene = copies.get(sourceScene) as Scene
  const holder = document.createNode(file.replace('.glb', ''))
  for (const root of copiedScene.listChildren()) {
    copiedScene.removeChild(root)
    holder.addChild(root)
  }
  copiedScene.dispose()
  mainScene(document).addChild(holder)
  return holder
}

/** The height of the top of the soil in a potted source model, before it's split into parts. */
function soilTop(pot: Node): number {
  return swatchBounds([pot], ['r1c7']).max[1]
}

interface Recipe {
  key: ModelKey
  /** Source files from `assets/models-source/`, credited to the pack's creator. */
  sources: string[]
  /** Parts made here for Leaf Node, credited as such. */
  madeForLeafNode: string[]
  /** Swatches whose part differs from the usual for this model. */
  overrides?: Record<string, ModelPart>
  /** Builds the model in the document, its source models already added in order. */
  build?: (context: {
    document: Document
    added: Node[]
    materials: ReturnType<typeof createPartMaterials>
  }) => void
}

/** How each model is made. */
const RECIPES: Recipe[] = [
  {
    key: 'upright',
    sources: ['sansevieria-plant.glb'],
    madeForLeafNode: [],
    // The Sansevieria's leaves: yellow-green edges as the leaf colour, dark bands as the accent.
    overrides: { r1c1: 'leafAccent', r2c6: 'leaf' },
  },
  { key: 'trailing', sources: ['pothos-plant-medium.glb'], madeForLeafNode: [] },
  {
    key: 'climbing',
    sources: [
      'pot-b-medium.glb',
      'pothos-vine-large.glb',
      'pothos-vine-medium-d.glb',
      'pothos-vine-small.glb',
    ],
    madeForLeafNode: ['Moss pole'],
    build: ({ document, added: [pot, ...vines], materials }) => {
      const soil = soilTop(pot!)
      const radius = 0.045
      mainScene(document).addChild(
        createMossPole(document, materials.get('mossPole')!, {
          radius,
          bottom: soil - 0.15,
          top: soil + 1.45,
        }),
      )
      // Each vine starts against the pole, higher up and further round than the last, with its
      // leaves turned away from the pole.
      const placements = [
        { angle: 0, start: soil - 0.02 },
        { angle: (130 * Math.PI) / 180, start: soil + 0.3 },
        { angle: (250 * Math.PI) / 180, start: soil + 0.75 },
      ]
      vines.forEach((vine, index) => {
        const { angle, start } = placements[index]!
        const { base, leanAngle } = growthBase([vine], 0.03)
        const turn = angle - leanAngle
        // Turning the vine about its holder's origin moves its base; put the base on the pole.
        const turnedBase = [
          base[0] * Math.cos(turn) + base[2] * Math.sin(turn),
          base[2] * Math.cos(turn) - base[0] * Math.sin(turn),
        ]
        const offset = radius + 0.015
        vine
          .setRotation([0, Math.sin(turn / 2), 0, Math.cos(turn / 2)])
          .setTranslation([
            Math.sin(angle) * offset - turnedBase[0]!,
            start - base[1],
            Math.cos(angle) * offset - turnedBase[1]!,
          ])
      })
    },
  },
  {
    key: 'rosette',
    sources: ['pot-c-small.glb', 'succulent.glb'],
    madeForLeafNode: [],
    // The succulent comes without a pot: it's set into the pack's small pot, sunk a little into
    // the soil.
    build: ({ added: [pot, succulent] }) => {
      const bottom = boundsWhere([succulent!], () => true).min[1]
      succulent!.setTranslation([0, soilTop(pot!) - bottom - 0.02, 0])
    },
  },
  { key: 'clumping', sources: ['zz-plant.glb'], madeForLeafNode: [] },
  {
    key: 'default',
    sources: ['pot-c-small.glb'],
    madeForLeafNode: ['Sprout'],
    build: ({ document, added: [pot], materials }) => {
      mainScene(document).addChild(
        createSprout(document, materials.get('leaf')!, { soil: soilTop(pot!) }),
      )
    },
  },
]

/** Builds one model as a document, ready to write. */
export async function buildModel(recipe: Recipe): Promise<Document> {
  const document = new Document().setLogger(new Logger(Logger.Verbosity.WARN))
  document.getRoot().setDefaultScene(document.createScene(recipe.key))
  const materials = createPartMaterials(document)

  const added: Node[] = []
  for (const file of recipe.sources) added.push(await addSource(document, file))
  recipe.build?.({ document, added, materials })
  splitIntoParts(document, added, materials, recipe.overrides)

  // Put the middle of the pot's base at the origin.
  const scene = mainScene(document)
  const roots = scene.listChildren()
  const pot = partBounds(roots, 'pot')
  const model = document
    .createNode(recipe.key)
    .setTranslation([-(pot.min[0] + pot.max[0]) / 2, -pot.min[1], -(pot.min[2] + pot.max[2]) / 2])
  for (const root of roots) {
    scene.removeChild(root)
    model.addChild(root)
  }
  scene.addChild(model)

  // Strip what the scene doesn't use: the palette texture, unused materials, and leftover
  // notes from the pack's export.
  for (const property of [
    ...document.getRoot().listNodes(),
    ...document.getRoot().listMeshes(),
    ...document.getRoot().listMaterials(),
  ]) {
    property.setExtras({})
  }
  await document.transform(unpartition(), prune(), reorder({ encoder: MeshoptEncoder }))
  document
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
  return document
}

/** A model's size, from its document, with the pot's base at the origin. */
export function measureModel(document: Document): ModelSize {
  const roots = mainScene(document).listChildren()
  const { min, max } = boundsWhere(roots, () => true)
  const pot = partBounds(roots, 'pot')
  const round = (value: number) => Math.round(value * 10000) / 10000
  return {
    height: round(max[1]),
    hang: round(Math.max(0, -min[1])),
    width: round(max[0] - min[0]),
    depth: round(max[2] - min[2]),
    potWidth: round(Math.max(pot.max[0] - pot.min[0], pot.max[2] - pot.min[2])),
  }
}

async function main() {
  await MeshoptEncoder.ready
  await MeshoptDecoder.ready
  const sourceList = JSON.parse(
    await readFile(resolve(SOURCE_DIR, 'sources.json'), 'utf8'),
  ) as SourceList
  const pack = modelPackSchema.parse(sourceList.pack)
  const sourceFor = (file: string) => {
    const source = sourceList.models.find((model) => model.file === file)
    if (!source) throw new Error(`${file} isn't in sources.json`)
    return source
  }

  await mkdir(OUTPUT_DIR, { recursive: true })
  const sizes: Partial<Record<ModelKey, ModelSize>> = {}
  let total = 0
  for (const recipe of RECIPES) {
    const document = await buildModel(recipe)
    sizes[recipe.key] = measureModel(document)
    const bytes = await io.writeBinary(document)
    await writeFile(resolve(OUTPUT_DIR, `${recipe.key}.glb`), bytes)
    total += bytes.byteLength
    console.log(`${recipe.key}.glb: ${(bytes.byteLength / 1024).toFixed(1)} KB`)
  }

  const credits = modelCreditsSchema.parse({
    pack,
    models: RECIPES.map((recipe) => ({
      key: recipe.key,
      sources: [...new Set(recipe.sources)].map((file) => ({
        name: sourceFor(file).title,
        creator: pack.creator,
        link: sourceFor(file).page,
        licence: pack.licence,
      })),
      madeForLeafNode: recipe.madeForLeafNode,
    })),
  })
  await writeFile(resolve(OUTPUT_DIR, 'credits.json'), `${JSON.stringify(credits, null, 2)}\n`)
  const checkedSizes = modelSizesSchema.parse(
    Object.fromEntries(MODEL_KEYS.map((key) => [key, sizes[key]])),
  )
  await writeFile(
    resolve(OUTPUT_DIR, 'model-sizes.json'),
    `${JSON.stringify(checkedSizes, null, 2)}\n`,
  )

  console.log(`Total: ${(total / 1024).toFixed(1)} KB of ${MODEL_BUDGET_BYTES / 1024} KB`)
  if (total > MODEL_BUDGET_BYTES) {
    throw new Error('The models are over their 1.5 MB budget')
  }
}

// Run when called as a script, not when the tests import it.
if (argv[1] && resolve(argv[1]) === import.meta.filename) await main()
