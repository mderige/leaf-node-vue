import type { Document, Material, Node } from '@gltf-transform/core'

/**
 * Shapes made in the script, in the House Plants set's low-poly style: flat-shaded facets, no
 * textures. Sizes are in the pack's units, like the models they join.
 */

type Vec3 = [number, number, number]

/** A mesh node from a list of triangles, each facet with its own flat normal. */
function facetedMesh(
  document: Document,
  name: string,
  faces: readonly (readonly [Vec3, Vec3, Vec3])[],
  material: Material,
): Node {
  const positions = new Float32Array(faces.length * 9)
  const normals = new Float32Array(faces.length * 9)
  faces.forEach(([a, b, c], face) => {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n = [
      ab[1]! * ac[2]! - ab[2]! * ac[1]!,
      ab[2]! * ac[0]! - ab[0]! * ac[2]!,
      ab[0]! * ac[1]! - ab[1]! * ac[0]!,
    ]
    const length = Math.hypot(n[0]!, n[1]!, n[2]!) || 1
    ;[a, b, c].forEach((vertex, corner) => {
      positions.set(vertex, face * 9 + corner * 3)
      normals.set([n[0]! / length, n[1]! / length, n[2]! / length], face * 9 + corner * 3)
    })
  })
  const primitive = document
    .createPrimitive()
    .setAttribute('POSITION', document.createAccessor().setType('VEC3').setArray(positions))
    .setAttribute('NORMAL', document.createAccessor().setType('VEC3').setArray(normals))
    .setIndices(
      document
        .createAccessor()
        .setType('SCALAR')
        .setArray(Uint16Array.from({ length: faces.length * 3 }, (_, i) => i)),
    )
    .setMaterial(material)
  return document.createNode(name).setMesh(document.createMesh(name).addPrimitive(primitive))
}

/** An upright cylinder with a top cap, standing on `bottom`, as triangles facing outwards. */
export function cylinderFaces(
  radius: number,
  bottom: number,
  top: number,
  sides: number,
): [Vec3, Vec3, Vec3][] {
  const ring = (y: number) =>
    Array.from({ length: sides }, (_, i): Vec3 => {
      const angle = (i / sides) * Math.PI * 2
      return [Math.sin(angle) * radius, y, Math.cos(angle) * radius]
    })
  const lower = ring(bottom)
  const upper = ring(top)
  const faces: [Vec3, Vec3, Vec3][] = []
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides
    faces.push([lower[i]!, lower[next]!, upper[next]!], [lower[i]!, upper[next]!, upper[i]!])
    faces.push([[0, top, 0], upper[i]!, upper[next]!])
  }
  return faces
}

/** The climbing plant's moss pole: a slim, eight-sided post. */
export function createMossPole(
  document: Document,
  material: Material,
  { radius, bottom, top }: { radius: number; bottom: number; top: number },
): Node {
  return facetedMesh(document, 'moss_pole', cylinderFaces(radius, bottom, top, 8), material)
}

/**
 * One leaf lying along +x from its stalk end at the origin: a pointed oval with a raised midrib
 * on top, and a little thickness below.
 */
export function leafFaces(length: number, width: number): [Vec3, Vec3, Vec3][] {
  const base: Vec3 = [0, 0, 0]
  const tip: Vec3 = [length, length * 0.12, 0]
  const left: Vec3 = [length * 0.45, length * 0.07, width / 2]
  const right: Vec3 = [length * 0.45, length * 0.07, -width / 2]
  const ridge: Vec3 = [length * 0.45, length * 0.13, 0]
  const keel: Vec3 = [length * 0.45, length * 0.02, 0]
  return [
    // Upper surface, either side of the midrib, facing up
    [base, left, ridge],
    [ridge, left, tip],
    [base, ridge, right],
    [ridge, tip, right],
    // Underside, facing down
    [base, keel, left],
    [keel, tip, left],
    [base, right, keel],
    [keel, right, tip],
  ]
}

/** A turn around an axis, as a glTF rotation quaternion. */
function quaternion(axis: Vec3, angle: number): [number, number, number, number] {
  const s = Math.sin(angle / 2)
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]
}

/** Two quaternions combined: `a` after `b`. */
function multiply(
  a: [number, number, number, number],
  b: [number, number, number, number],
): [number, number, number, number] {
  const [ax, ay, az, aw] = a
  const [bx, by, bz, bw] = b
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ]
}

/**
 * The default model's sprout: a short stem with two leaves at the top, opening up and outwards
 * to the left and right. `soil` is the height of the soil it grows from.
 */
export function createSprout(
  document: Document,
  leafMaterial: Material,
  { soil }: { soil: number },
): Node {
  const stemTop = soil + 0.28
  const sprout = document.createNode('sprout')
  sprout.addChild(
    facetedMesh(
      document,
      'sprout_stem',
      cylinderFaces(0.018, soil - 0.02, stemTop, 6),
      leafMaterial,
    ),
  )
  const leaf = leafFaces(0.2, 0.11)
  for (const [index, side] of [1, -1].entries()) {
    const node = facetedMesh(document, `sprout_leaf_${index + 1}`, leaf, leafMaterial)
      .setTranslation([0, stemTop - 0.01, 0])
      // Point left or right, tilt up by 35°, and twist a little so the pair isn't too neat.
      .setRotation(
        multiply(
          quaternion([0, 1, 0], side > 0 ? 0.25 : Math.PI + 0.25),
          quaternion([0, 0, 1], (35 * Math.PI) / 180),
        ),
      )
    sprout.addChild(node)
  }
  return sprout
}
