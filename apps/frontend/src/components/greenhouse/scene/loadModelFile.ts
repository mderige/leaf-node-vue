import type { Object3D } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

let loader: GLTFLoader | null = null

/** Downloads and decodes one plant model file (glTF, Meshopt-compressed). */
export async function loadModelFile(url: string): Promise<Object3D> {
  loader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.loadAsync(url)
  return gltf.scene
}
