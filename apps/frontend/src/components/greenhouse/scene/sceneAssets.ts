import {
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  RingGeometry,
  SphereGeometry,
  SRGBColorSpace,
  type BufferGeometry,
  type Material,
  type Texture,
} from 'three'
import { ROOM } from '@/lib/greenhouse3d/layout'

/**
 * The colours of the sunroom, from the app's palette: warm woods, soft ivory and sand walls,
 * terracotta, and deep forest greens as accents.
 */
export const SCENE_COLOURS = {
  background: '#f3ead8',
  floor: '#b0845a',
  floorSeam: '#8a6a4b', // --wood
  wall: '#f3ead8',
  ceiling: '#f5f0e6', // --ivory
  /** Skirting boards, window frames and the rug's inner line. */
  accent: '#24503a', // --forest-700
  armchair: '#2e5e45',
  glass: '#e8f1ea',
  sky: '#eef4ef',
  garden: '#9dbd84',
  wood: '#8a6a4b', // --wood
  darkWood: '#6f533a',
  rug: '#c4683f',
  rugBorder: '#f5f0e6', // --ivory
  terracotta: '#c4683f',
  soil: '#3b2a1e',
  foliage: '#3f7d4e',
  leaf: '#5c9a5f',
  highlight: '#e9c46a', // --amber
  /** The "+" on the Edit layout markers. */
  markerPlus: '#12271c', // --forest-900
} as const

function canvasTexture(
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D) => void,
): Texture {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context) draw(context)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** A soft round shadow: dark in the middle, fading to nothing at the edge. */
function createShadowTexture(): Texture {
  const size = 128
  return canvasTexture(size, size, (context) => {
    const middle = size / 2
    const gradient = context.createRadialGradient(middle, middle, 0, middle, middle, middle)
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0.5)')
    gradient.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)')
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, size, size)
  })
}

/**
 * The Edit layout marker on an empty slot: a round amber badge with a dark "+", with a thin ivory
 * edge so it stands out against the wood and the wall.
 */
function createAddMarkerTexture(): Texture {
  const size = 128
  return canvasTexture(size, size, (context) => {
    const middle = size / 2
    context.beginPath()
    context.arc(middle, middle, middle - 4, 0, Math.PI * 2)
    context.fillStyle = SCENE_COLOURS.highlight
    context.fill()
    context.lineWidth = 6
    context.strokeStyle = SCENE_COLOURS.rugBorder
    context.stroke()
    context.fillStyle = SCENE_COLOURS.markerPlus
    const arm = size * 0.27
    const thickness = size * 0.1
    context.fillRect(middle - arm, middle - thickness / 2, arm * 2, thickness)
    context.fillRect(middle - thickness / 2, middle - arm, thickness, arm * 2)
  })
}

/** Wooden floorboards running into the room, with staggered joints: 1 m of floor per repeat. */
function createFloorTexture(): Texture {
  const size = 256
  const boards = 8
  const boardWidth = size / boards
  const texture = canvasTexture(size, size, (context) => {
    context.fillStyle = SCENE_COLOURS.floor
    context.fillRect(0, 0, size, size)
    for (let board = 0; board < boards; board++) {
      const x = board * boardWidth
      // Every other board a slightly different shade, so the floor doesn't look painted.
      if (board % 2 === 0) {
        context.fillStyle = 'rgba(60, 35, 15, 0.06)'
        context.fillRect(x, 0, boardWidth, size)
      }
      context.fillStyle = SCENE_COLOURS.floorSeam
      context.fillRect(x, 0, 1.5, size)
      context.fillRect(x, (board * 97) % size, boardWidth, 1.5)
    }
  })
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(ROOM.width, ROOM.depth)
  return texture
}

/** A terracotta rug with an ivory border and a thin forest-green line inside it. */
function createRugTexture(): Texture {
  const width = 256
  const height = 168
  return canvasTexture(width, height, (context) => {
    context.fillStyle = SCENE_COLOURS.rugBorder
    context.fillRect(0, 0, width, height)
    context.fillStyle = SCENE_COLOURS.rug
    context.fillRect(12, 12, width - 24, height - 24)
    context.strokeStyle = SCENE_COLOURS.accent
    context.lineWidth = 3
    context.strokeRect(24, 24, width - 48, height - 48)
    context.strokeStyle = SCENE_COLOURS.rugBorder
    context.lineWidth = 2
    context.strokeRect(34, 34, width - 68, height - 68)
  })
}

/** The view through the windows: a bright, soft sky fading to a hint of garden green. */
function createOutdoorTexture(): Texture {
  const height = 128
  return canvasTexture(4, height, (context) => {
    const gradient = context.createLinearGradient(0, 0, 0, height)
    // The backdrop's lower third, seen through the bottom of the windows, is garden.
    gradient.addColorStop(0, SCENE_COLOURS.sky)
    gradient.addColorStop(0.5, '#f6f3e2')
    gradient.addColorStop(0.62, '#dfe6c6')
    gradient.addColorStop(0.72, '#c3d6a8')
    gradient.addColorStop(1, SCENE_COLOURS.garden)
    context.fillStyle = gradient
    context.fillRect(0, 0, 4, height)
  })
}

/** A flat geometry lying on the floor (or a shelf), facing up. */
function flat<T extends BufferGeometry>(geometry: T): T {
  geometry.rotateX(-Math.PI / 2)
  return geometry
}

/**
 * Every geometry, texture and material the scene uses, created once and shared by all the meshes
 * that use them. Sizes that vary (walls, boards, frames, shadows) use one unit geometry, scaled
 * per mesh. `dispose` frees them all from the graphics card when the scene closes.
 */
export function createSceneAssets() {
  const textures = {
    shadow: createShadowTexture(),
    floor: createFloorTexture(),
    rug: createRugTexture(),
    outdoor: createOutdoorTexture(),
    addMarker: createAddMarkerTexture(),
  }

  const geometries = {
    /** A 1 m cube, scaled into boards, frames and furniture. */
    unitBox: new BoxGeometry(1, 1, 1),
    /** A 1 m-wide, 1 m-tall cylinder, scaled into the side table. */
    unitCylinder: new CylinderGeometry(0.5, 0.5, 1, 32),
    /** A 1 m square lying flat, facing up, scaled into the floor, the rug and shadow patches. */
    unitFlat: flat(new PlaneGeometry(1, 1)),
    /** A 1 m square standing upright, facing the room, scaled into walls and window panes. */
    unitPane: new PlaneGeometry(1, 1),
    pot: new CylinderGeometry(0.11, 0.08, 0.18, 24),
    potRim: new CylinderGeometry(0.12, 0.12, 0.03, 24),
    soil: new CylinderGeometry(0.1, 0.1, 0.01, 24),
    foliage: new SphereGeometry(0.14, 20, 14),
    selectionRing: flat(new RingGeometry(0.15, 0.185, 48)),
    /** The Edit layout "+" badge, standing upright and facing the room. */
    addMarker: new CircleGeometry(0.075, 40),
  }

  const materials = {
    floor: new MeshStandardMaterial({ map: textures.floor, roughness: 0.75 }),
    wall: new MeshStandardMaterial({ color: SCENE_COLOURS.wall, roughness: 0.95 }),
    ceiling: new MeshStandardMaterial({ color: SCENE_COLOURS.ceiling, roughness: 0.95 }),
    accent: new MeshStandardMaterial({ color: SCENE_COLOURS.accent, roughness: 0.6 }),
    /** Light and slightly tinted: no refraction, reflections or shadows. */
    glass: new MeshStandardMaterial({
      color: SCENE_COLOURS.glass,
      transparent: true,
      opacity: 0.12,
      roughness: 0.1,
      metalness: 0,
      side: DoubleSide,
      depthWrite: false,
    }),
    /** Unlit, so the world outside stays bright whatever the room's lighting. */
    outdoor: new MeshBasicMaterial({ map: textures.outdoor }),
    wood: new MeshStandardMaterial({ color: SCENE_COLOURS.wood, roughness: 0.8 }),
    darkWood: new MeshStandardMaterial({ color: SCENE_COLOURS.darkWood, roughness: 0.75 }),
    rug: new MeshStandardMaterial({ map: textures.rug, roughness: 1 }),
    armchair: new MeshStandardMaterial({ color: SCENE_COLOURS.armchair, roughness: 0.95 }),
    terracotta: new MeshStandardMaterial({ color: SCENE_COLOURS.terracotta, roughness: 0.85 }),
    soil: new MeshStandardMaterial({ color: SCENE_COLOURS.soil, roughness: 1 }),
    foliage: new MeshStandardMaterial({ color: SCENE_COLOURS.foliage, roughness: 0.7 }),
    leaf: new MeshStandardMaterial({ color: SCENE_COLOURS.leaf, roughness: 0.7 }),
    /** A soft shadow patch, instead of real-time shadows. */
    shadow: new MeshBasicMaterial({ map: textures.shadow, transparent: true, depthWrite: false }),
    selectionRing: new MeshBasicMaterial({
      color: SCENE_COLOURS.highlight,
      transparent: true,
      opacity: 0.9,
    }),
    /** Unlit, so the "+" badges look the same wherever the light falls. */
    addMarker: new MeshBasicMaterial({ map: textures.addMarker, transparent: true }),
    /**
     * Not drawn, but still hit by clicks and taps: a generous target around each "+" badge, so
     * it's easy to tap on a phone.
     */
    hitArea: new MeshBasicMaterial({ visible: false }),
  }

  function dispose() {
    for (const geometry of Object.values(geometries)) geometry.dispose()
    for (const material of Object.values(materials) as Material[]) material.dispose()
    for (const texture of Object.values(textures)) texture.dispose()
  }

  return { geometries, materials, dispose }
}

export type SceneAssets = ReturnType<typeof createSceneAssets>
