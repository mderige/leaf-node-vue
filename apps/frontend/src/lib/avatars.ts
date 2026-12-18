import { AVATAR_IDS, type AvatarId } from '@leaf-node/shared'

/** What each preset's picture shows, for screen readers and tooltips. */
const AVATAR_LABELS: Record<AvatarId, string> = {
  'monstera-leaf': 'Monstera leaf',
  'fern-frond': 'Fern frond',
  seedling: 'Seedling with two leaves',
  'potted-cactus': 'Cactus in a clay pot',
  'snake-plant': 'Snake plant in a pot',
  'trailing-pothos': 'Trailing pothos vine',
  'succulent-rosette': 'Succulent rosette',
  'alocasia-leaf': 'Arrow-shaped alocasia leaf',
  'hanging-planter': 'Hanging planter',
  'orchid-bloom': 'Orchid flower',
  'string-of-pearls': 'String of pearls',
  'calathea-leaf': 'Striped calathea leaf',
}

export interface AvatarPreset {
  id: AvatarId
  label: string
}

/** The preset avatars a collector can choose from, in the API's order. */
export const AVATAR_PRESETS: AvatarPreset[] = AVATAR_IDS.map((id) => ({
  id,
  label: AVATAR_LABELS[id],
}))

// Every SVG in assets/avatars, by file name: one per preset id, plus `default`.
const files = import.meta.glob<string>('../assets/avatars/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})
const urls = new Map(
  Object.entries(files).map(([path, url]) => [path.replace(/^.*\/(.+)\.svg$/, '$1'), url]),
)

/** The picture for the default avatar, shown until a collector chooses a preset. */
export const DEFAULT_AVATAR_URL = urls.get('default') ?? ''

/** The picture for a preset avatar, or the default one for null or an unknown id. */
export function avatarUrl(id: AvatarId | null | undefined): string {
  return (id && urls.get(id)) || DEFAULT_AVATAR_URL
}

/** The ids that have a picture, for the test that checks each preset has one. */
export const AVATAR_FILE_IDS = [...urls.keys()]

/** The preset with this id, or undefined for null or an id that isn't a preset. */
export function findAvatarPreset(id: string | null | undefined): AvatarPreset | undefined {
  return AVATAR_PRESETS.find((preset) => preset.id === id)
}
