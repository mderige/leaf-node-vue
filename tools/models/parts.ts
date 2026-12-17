import type { Document, Material, Node, Primitive } from '@gltf-transform/core'
import { compactPrimitive } from '@gltf-transform/functions'
import {
  PLANT_PALETTE,
  type ModelPart,
} from '../../apps/frontend/src/lib/greenhouse3d/modelPack.ts'

/**
 * Splitting the House Plants set's models into coloured parts.
 *
 * Every model in the pack has one material whose colour comes from a palette texture: an 8 × 4
 * grid of colour swatches, with each face's texture coordinates pointing into one swatch. So a
 * face's swatch says what it is (a pot, soil, a leaf), and that's how the faces are sorted into
 * parts, each with a plain palette colour, before the texture is dropped.
 */

/** The swatch a texture coordinate points into, such as "r1c0": row 1, column 0. */
export function swatchAt(u: number, v: number): string {
  const column = Math.min(7, Math.max(0, Math.floor(u * 8)))
  const row = Math.min(3, Math.max(0, Math.floor(v * 4)))
  return `r${row}c${column}`
}

/** Which part each swatch the chosen models use belongs to. */
export const PART_FOR_SWATCH: Readonly<Record<string, ModelPart>> = {
  r0c2: 'pot', // grey
  r0c4: 'pot', // cream
  r0c7: 'pot', // tan
  r1c7: 'soil',
  r1c0: 'leaf', // lime green
  r1c1: 'leaf', // teal green
  r2c6: 'leaf', // yellow-green
}

/** The colour of each part, before the scene gives each plant its own leaf green. */
export const PART_COLOURS: Readonly<Record<ModelPart, string>> = {
  leaf: PLANT_PALETTE.leafGreens[0],
  leafAccent: PLANT_PALETTE.accentGreen,
  pot: PLANT_PALETTE.terracotta,
  soil: PLANT_PALETTE.soil,
  mossPole: PLANT_PALETTE.mossPole,
}

/** A hex colour as glTF wants it: linear RGBA. */
export function linearColour(hex: string): [number, number, number, number] {
  const channel = (offset: number) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }
  return [channel(1), channel(3), channel(5), 1]
}

/** One plain, slightly rough material per part, named after the part for the scene to find. */
export function createPartMaterials(document: Document): Map<ModelPart, Material> {
  return new Map(
    (Object.entries(PART_COLOURS) as [ModelPart, string][]).map(([part, hex]) => [
      part,
      document
        .createMaterial(part)
        .setBaseColorFactor(linearColour(hex))
        .setRoughnessFactor(0.8)
        .setMetallicFactor(0),
    ]),
  )
}

/** The three vertex indices of each triangle of a primitive. */
function* triangles(primitive: Primitive): Generator<[number, number, number]> {
  const indices = primitive.getIndices()
  const count = indices ? indices.getCount() : (primitive.getAttribute('POSITION')?.getCount() ?? 0)
  const at = (i: number) => (indices ? indices.getScalar(i) : i)
  for (let i = 0; i + 2 < count; i += 3) yield [at(i), at(i + 1), at(i + 2)]
}

/** The swatch a triangle points into, from the average of its texture coordinates. */
function triangleSwatch(primitive: Primitive, triangle: readonly number[]): string {
  const uv = primitive.getAttribute('TEXCOORD_0')
  if (!uv) throw new Error('A primitive to split has no texture coordinates')
  let u = 0
  let v = 0
  const point = [0, 0]
  for (const vertex of triangle) {
    uv.getElement(vertex, point)
    u += point[0]! / 3
    v += point[1]! / 3
  }
  return swatchAt(u, v)
}

/**
 * Replaces each textured primitive under these nodes with one primitive per part, keeping every
 * triangle exactly as it was, and drops the texture coordinates. `overrides` changes the part of
 * particular swatches for one model, such as the Sansevieria's dark bands.
 */
export function splitIntoParts(
  document: Document,
  nodes: readonly Node[],
  materials: ReadonlyMap<ModelPart, Material>,
  overrides: Readonly<Record<string, ModelPart>> = {},
): void {
  for (const node of nodes.flatMap((root) => [root, ...descendants(root)])) {
    const mesh = node.getMesh()
    if (!mesh) continue
    for (const primitive of mesh.listPrimitives()) {
      if (!primitive.getAttribute('TEXCOORD_0')) continue
      const byPart = new Map<ModelPart, number[]>()
      for (const triangle of triangles(primitive)) {
        const swatch = triangleSwatch(primitive, triangle)
        const part = overrides[swatch] ?? PART_FOR_SWATCH[swatch]
        if (!part) {
          throw new Error(`${mesh.getName()} uses swatch ${swatch}, which has no part: add it`)
        }
        const list = byPart.get(part) ?? []
        list.push(...triangle)
        byPart.set(part, list)
      }
      for (const [part, indices] of byPart) {
        const piece = document.createPrimitive().setMode(primitive.getMode())
        for (const semantic of primitive.listSemantics()) {
          if (semantic === 'TEXCOORD_0') continue
          piece.setAttribute(semantic, primitive.getAttribute(semantic))
        }
        const vertexCount = primitive.getAttribute('POSITION')!.getCount()
        const IndexArray = vertexCount > 65535 ? Uint32Array : Uint16Array
        piece.setIndices(
          document.createAccessor().setType('SCALAR').setArray(new IndexArray(indices)),
        )
        piece.setMaterial(materials.get(part)!)
        // Keep only the vertices this part's triangles use.
        mesh.addPrimitive(compactPrimitive(piece))
      }
      mesh.removePrimitive(primitive)
      primitive.dispose()
    }
  }
}

export function descendants(node: Node): Node[] {
  return node.listChildren().flatMap((child) => [child, ...descendants(child)])
}

export interface Bounds {
  min: [number, number, number]
  max: [number, number, number]
}

/**
 * The world-space bounds of the triangles under these nodes that pass `include`, which is given
 * the primitive and, for textured ones, the triangle's swatch.
 */
export function boundsWhere(
  nodes: readonly Node[],
  include: (primitive: Primitive, swatch: string | null) => boolean,
): Bounds {
  const min: [number, number, number] = [Infinity, Infinity, Infinity]
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity]
  const point = [0, 0, 0]
  for (const node of nodes.flatMap((root) => [root, ...descendants(root)])) {
    const mesh = node.getMesh()
    if (!mesh) continue
    const m = node.getWorldMatrix()
    for (const primitive of mesh.listPrimitives()) {
      const position = primitive.getAttribute('POSITION')!
      const textured = Boolean(primitive.getAttribute('TEXCOORD_0'))
      for (const triangle of triangles(primitive)) {
        if (!include(primitive, textured ? triangleSwatch(primitive, triangle) : null)) continue
        for (const vertex of triangle) {
          position.getElement(vertex, point)
          for (let axis = 0; axis < 3; axis++) {
            const world =
              m[axis]! * point[0]! +
              m[4 + axis]! * point[1]! +
              m[8 + axis]! * point[2]! +
              m[12 + axis]!
            min[axis] = Math.min(min[axis]!, world)
            max[axis] = Math.max(max[axis]!, world)
          }
        }
      }
    }
  }
  if (!Number.isFinite(min[0])) throw new Error('Nothing matched, so there are no bounds')
  return { min, max }
}

/** The bounds of the faces in one of these swatches, before the model is split into parts. */
export function swatchBounds(nodes: readonly Node[], swatches: readonly string[]): Bounds {
  return boundsWhere(nodes, (_, swatch) => swatch !== null && swatches.includes(swatch))
}

/** The bounds of one part, after the model is split. */
export function partBounds(nodes: readonly Node[], part: ModelPart): Bounds {
  return boundsWhere(nodes, (primitive) => primitive.getMaterial()?.getName() === part)
}

/**
 * Where a piece grows from, such as the bottom of a vine's stem: the average position of its
 * vertices within `band` of its lowest point, and how its foliage leans from there, as an angle
 * around the upright axis (0 towards +z, a quarter turn towards +x).
 */
export function growthBase(
  nodes: readonly Node[],
  band: number,
): { base: [number, number, number]; leanAngle: number } {
  const vertices: [number, number, number][] = []
  const point = [0, 0, 0]
  for (const node of nodes.flatMap((root) => [root, ...descendants(root)])) {
    const mesh = node.getMesh()
    if (!mesh) continue
    const m = node.getWorldMatrix()
    for (const primitive of mesh.listPrimitives()) {
      const position = primitive.getAttribute('POSITION')!
      for (let i = 0; i < position.getCount(); i++) {
        position.getElement(i, point)
        vertices.push(
          [0, 1, 2].map(
            (axis) =>
              m[axis]! * point[0]! +
              m[4 + axis]! * point[1]! +
              m[8 + axis]! * point[2]! +
              m[12 + axis]!,
          ) as [number, number, number],
        )
      }
    }
  }
  const lowest = Math.min(...vertices.map((vertex) => vertex[1]))
  const near = vertices.filter((vertex) => vertex[1] < lowest + band)
  const average = (list: [number, number, number][], axis: number) =>
    list.reduce((sum, vertex) => sum + vertex[axis]!, 0) / list.length
  const base: [number, number, number] = [average(near, 0), lowest, average(near, 2)]
  const leanAngle = Math.atan2(average(vertices, 0) - base[0], average(vertices, 2) - base[2])
  return { base, leanAngle }
}
