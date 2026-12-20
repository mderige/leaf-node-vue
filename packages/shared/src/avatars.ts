import { z } from 'zod'

/**
 * The preset botanical avatars a collector can choose from. The profile stores only the id, so ids
 * never change once released. The pictures, and the labels that describe them, belong to the
 * frontend.
 */
export const AVATAR_IDS = [
  'monstera-leaf',
  'fern-frond',
  'seedling',
  'potted-cactus',
  'snake-plant',
  'trailing-pothos',
  'succulent-rosette',
  'alocasia-leaf',
  'hanging-planter',
  'orchid-bloom',
  'string-of-pearls',
  'calathea-leaf',
] as const

export type AvatarId = (typeof AVATAR_IDS)[number]

export const avatarIdSchema = z
  .enum(AVATAR_IDS, { error: 'Choose one of the preset avatars.' })
  .meta({ id: 'AvatarId' })
