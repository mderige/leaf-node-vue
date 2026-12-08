import { SHELF, SHELF_CENTRE_Z, type Vec3 } from './layout'

/**
 * The 3D greenhouse's orbit camera: where it looks, its limits, and what the keyboard does. The
 * scene gives these to OrbitControls, so the mouse, touch and keys all stay within the same
 * limits.
 *
 * The camera's place is described around the target, as OrbitControls (and Three.js's Spherical)
 * do: `azimuth` turns left and right around the upright axis (0 is straight out from the shelf
 * into the room, negative to the left), `polar` is the angle down from straight overhead, and
 * `distance` is how far it is from the target. Angles are in radians.
 */

export interface CameraView {
  azimuth: number
  polar: number
  distance: number
}

const degrees = (value: number) => (value * Math.PI) / 180

/** The middle of the shelf, between its two tiers. */
export const CAMERA_TARGET: Vec3 = [SHELF.centreX, 0.95, SHELF_CENTRE_Z]

/**
 * The limits. Together they keep the camera inside the sunroom, in front of the shelf, clear of
 * the walls, ceiling and furniture:
 * - no panning, so it always looks at the middle of the shelf;
 * - a small turn either way, more to the left so it can look across towards the windows, and
 *   never so far that it reaches the left wall or swings round beside the shelf;
 * - from looking down a little from above the top tier to looking up a little from below the
 *   middle of the shelf, so it never reaches the ceiling or the floor;
 * - from close enough to see a plant's details to the far side of the rug, short of the front
 *   wall.
 */
export const CAMERA_LIMITS = {
  minAzimuth: degrees(-32),
  maxAzimuth: degrees(10),
  minPolar: degrees(65),
  maxPolar: degrees(94),
  minDistance: 1.5,
  maxDistance: 3.3,
} as const

/**
 * Standing in the room at about eye height, facing the shelf from a little to its left, so the
 * whole shelf is in view with the windows and the armchair at the side.
 */
export const DEFAULT_CAMERA_VIEW: CameraView = {
  azimuth: degrees(-26),
  polar: degrees(76),
  distance: 3.2,
}

/** The camera's vertical field of view, in degrees. */
export const CAMERA_FOV = 52

/** How far one key press turns the camera or moves it closer or back. */
export const CAMERA_KEY_STEPS = {
  angle: degrees(5),
  /** Each + or − press changes the distance by this factor. */
  distance: 1.12,
} as const

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

/** The nearest view within the limits. */
export function clampCameraView(view: CameraView): CameraView {
  return {
    azimuth: clamp(view.azimuth, CAMERA_LIMITS.minAzimuth, CAMERA_LIMITS.maxAzimuth),
    polar: clamp(view.polar, CAMERA_LIMITS.minPolar, CAMERA_LIMITS.maxPolar),
    distance: clamp(view.distance, CAMERA_LIMITS.minDistance, CAMERA_LIMITS.maxDistance),
  }
}

/**
 * The view after pressing a key, kept within the limits, or null for keys that don't move the
 * camera:
 * - Left and Right arrows turn it around the shelf;
 * - Up and Down arrows look from higher or lower;
 * - + (or =) moves closer and − (or _) moves back.
 */
export function cameraViewForKey(key: string, view: CameraView): CameraView | null {
  const { angle, distance: distanceStep } = CAMERA_KEY_STEPS
  switch (key) {
    case 'ArrowLeft':
      return clampCameraView({ ...view, azimuth: view.azimuth - angle })
    case 'ArrowRight':
      return clampCameraView({ ...view, azimuth: view.azimuth + angle })
    case 'ArrowUp':
      return clampCameraView({ ...view, polar: view.polar - angle })
    case 'ArrowDown':
      return clampCameraView({ ...view, polar: view.polar + angle })
    case '+':
    case '=':
      return clampCameraView({ ...view, distance: view.distance / distanceStep })
    case '-':
    case '_':
    case '−':
      return clampCameraView({ ...view, distance: view.distance * distanceStep })
    default:
      return null
  }
}

/** Where the camera is for a view, looking at the target. */
export function cameraPosition(view: CameraView, target: Vec3 = CAMERA_TARGET): Vec3 {
  const horizontal = view.distance * Math.sin(view.polar)
  return [
    target[0] + horizontal * Math.sin(view.azimuth),
    target[1] + view.distance * Math.cos(view.polar),
    target[2] + horizontal * Math.cos(view.azimuth),
  ]
}
