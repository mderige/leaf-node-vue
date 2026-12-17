import { Box3, MeshStandardMaterial, type Material, type Mesh, type Object3D } from 'three'
import type { ModelKey } from '@leaf-node/shared'
import { MODEL_URLS } from '@/lib/greenhouse3d/modelFiles'
import { MODEL_PARTS, PLANT_PALETTE, type ModelPart } from '@/lib/greenhouse3d/modelPack'
import type { FitSize } from '@/lib/greenhouse3d/plantSize'
import { reportProblem } from '@/lib/monitoring'
import { loadModelFile } from './loadModelFile'

/** A model file, loaded and ready to copy for each plant that uses it. */
export interface LoadedModel {
  key: ModelKey
  /** The model as loaded, with the shared palette materials: copied, never drawn itself. */
  template: Object3D
  /** Measured from its bounding box (and its pot's), with the pot's base at the origin. */
  size: FitSize
}

function isMesh(object: Object3D): object is Mesh {
  return (object as Mesh).isMesh === true
}

function isModelPart(name: string): name is ModelPart {
  return (MODEL_PARTS as readonly string[]).includes(name)
}

/**
 * The plant models for one greenhouse scene. Each model file is downloaded once, however many
 * plants use it, and only when a plant asks for it. Plants sharing a model each get their own
 * copy that reuses its geometry and the shared palette materials (no GPU instancing).
 * `dispose` frees the geometry and materials when the scene closes.
 */
export function createModelLibrary() {
  const standard = (color: string) => new MeshStandardMaterial({ color, roughness: 0.8 })
  const materials = {
    leafGreens: PLANT_PALETTE.leafGreens.map(standard),
    leafAccent: standard(PLANT_PALETTE.accentGreen),
    pot: standard(PLANT_PALETTE.terracotta),
    soil: standard(PLANT_PALETTE.soil),
    mossPole: standard(PLANT_PALETTE.mossPole),
  }

  function materialFor(part: ModelPart, leafGreen: number): Material {
    if (part === 'leaf') return materials.leafGreens[leafGreen] ?? materials.leafGreens[0]!
    return materials[part]
  }

  const loads = new Map<ModelKey, Promise<LoadedModel>>()
  const templates: Object3D[] = []
  let disposed = false

  /** Swaps the file's own materials for the shared palette, remembering each mesh's part. */
  function prepare(key: ModelKey, scene: Object3D): LoadedModel {
    scene.traverse((object) => {
      if (!isMesh(object)) return
      const own = object.material as Material
      object.userData.part = isModelPart(own.name) ? own.name : 'leaf'
      own.dispose()
      object.material = materialFor(object.userData.part, 0)
    })
    const box = new Box3().setFromObject(scene)
    const pot = new Box3()
    scene.traverse((object) => {
      if (isMesh(object) && object.userData.part === 'pot') pot.expandByObject(object)
    })
    return {
      key,
      template: scene,
      size: {
        height: box.max.y,
        width: box.max.x - box.min.x,
        depth: box.max.z - box.min.z,
        potWidth: Math.max(pot.max.x - pot.min.x, pot.max.z - pot.min.z),
      },
    }
  }

  /**
   * The model, loading it the first time it's asked for. A model that fails to load is reported
   * once and stays failed, so its plants keep their placeholder pots.
   */
  function load(key: ModelKey): Promise<LoadedModel> {
    const existing = loads.get(key)
    if (existing) return existing
    const loading = loadModelFile(MODEL_URLS[key]).then(
      (scene) => {
        const model = prepare(key, scene)
        templates.push(scene)
        if (disposed) freeGeometry(scene)
        return model
      },
      (error: unknown) => {
        reportProblem('A greenhouse plant model failed to load', {
          error,
          tags: { feature: 'greenhouse-3d', reason: 'model-failed', modelKey: key },
        })
        throw error
      },
    )
    loads.set(key, loading)
    return loading
  }

  /** A plant's own copy of a model, sharing its geometry, with its leaves in one of the greens. */
  function copyFor(model: LoadedModel, leafGreen: number): Object3D {
    const copy = model.template.clone(true)
    copy.traverse((object) => {
      if (isMesh(object))
        object.material = materialFor(object.userData.part as ModelPart, leafGreen)
    })
    return copy
  }

  function freeGeometry(scene: Object3D) {
    scene.traverse((object) => {
      if (isMesh(object)) object.geometry.dispose()
    })
  }

  function dispose() {
    disposed = true
    for (const template of templates) freeGeometry(template)
    for (const material of [
      ...materials.leafGreens,
      materials.leafAccent,
      materials.pot,
      materials.soil,
      materials.mossPole,
    ]) {
      material.dispose()
    }
  }

  return { load, copyFor, dispose }
}

export type ModelLibrary = ReturnType<typeof createModelLibrary>
