import { describe, expect, it } from 'vitest'
import { AVATAR_IDS } from '@leaf-node/shared'
import {
  AVATAR_FILE_IDS,
  AVATAR_PRESETS,
  avatarUrl,
  DEFAULT_AVATAR_URL,
  findAvatarPreset,
} from '../avatars'

describe('AVATAR_PRESETS', () => {
  it('has every preset the API accepts, in its order, each with its own label', () => {
    expect(AVATAR_PRESETS.map((preset) => preset.id)).toEqual(AVATAR_IDS)
    expect(AVATAR_PRESETS.every((preset) => preset.label.trim() !== '')).toBe(true)
    expect(new Set(AVATAR_PRESETS.map((preset) => preset.label)).size).toBe(AVATAR_PRESETS.length)
  })
})

describe('avatar pictures', () => {
  it('has exactly one picture for each preset, plus the default', () => {
    expect([...AVATAR_FILE_IDS].sort()).toEqual(
      [...AVATAR_PRESETS.map((preset) => preset.id), 'default'].sort(),
    )
  })

  it('gives each preset its own picture, different from the default', () => {
    const urls = AVATAR_PRESETS.map((preset) => avatarUrl(preset.id))

    expect(new Set(urls).size).toBe(AVATAR_PRESETS.length)
    expect(urls).not.toContain(DEFAULT_AVATAR_URL)
  })

  it('falls back to the default picture without a preset', () => {
    expect(DEFAULT_AVATAR_URL).not.toBe('')
    expect(avatarUrl(null)).toBe(DEFAULT_AVATAR_URL)
  })
})

describe('findAvatarPreset', () => {
  it('finds a preset by id', () => {
    expect(findAvatarPreset('fern-frond')?.label).toBe('Fern frond')
    expect(findAvatarPreset('rose')).toBeUndefined()
    expect(findAvatarPreset(null)).toBeUndefined()
  })
})
