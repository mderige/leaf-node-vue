import { z } from 'zod'

/**
 * The preset botanical avatars a collector can choose from. The profile stores only the id, so ids
 * never change once released; labels describe the picture for screen readers. The pictures are
 * SVGs that ship with the frontend, one per id (`apps/frontend/src/assets/avatars/<id>.svg`).
 */
export const AVATAR_PRESETS = [
  { id: 'monstera-leaf', label: 'Monstera leaf' },
  { id: 'fern-frond', label: 'Fern frond' },
  { id: 'seedling', label: 'Seedling with two leaves' },
  { id: 'potted-cactus', label: 'Cactus in a clay pot' },
  { id: 'snake-plant', label: 'Snake plant in a pot' },
  { id: 'trailing-pothos', label: 'Trailing pothos vine' },
  { id: 'succulent-rosette', label: 'Succulent rosette' },
  { id: 'alocasia-leaf', label: 'Arrow-shaped alocasia leaf' },
  { id: 'hanging-planter', label: 'Hanging planter' },
  { id: 'orchid-bloom', label: 'Orchid flower' },
  { id: 'string-of-pearls', label: 'String of pearls' },
  { id: 'calathea-leaf', label: 'Striped calathea leaf' },
] as const

export type AvatarPreset = (typeof AVATAR_PRESETS)[number]
export type AvatarId = AvatarPreset['id']

export const AVATAR_IDS = AVATAR_PRESETS.map((preset) => preset.id) as [AvatarId, ...AvatarId[]]

export const avatarIdSchema = z.enum(AVATAR_IDS, {
  error: 'Choose one of the preset avatars.',
})

/** The preset with this id, or undefined for null or an id that isn't a preset. */
export function findAvatarPreset(id: string | null | undefined): AvatarPreset | undefined {
  return AVATAR_PRESETS.find((preset) => preset.id === id)
}
