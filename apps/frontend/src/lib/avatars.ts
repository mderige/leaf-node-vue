import { AVATAR_PRESETS, type AvatarId, type AvatarPreset } from '@leaf-node/shared'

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

export { AVATAR_PRESETS }
