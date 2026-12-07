import { describe, expect, it } from 'vitest'
import { AVATAR_PRESETS, findAvatarPreset } from '../avatars.ts'
import { BIO_MAX_LENGTH, displayName, NAME_MAX_LENGTH, profileUpdateSchema } from '../profile.ts'

function messages(value: unknown): string[] {
  const result = profileUpdateSchema.safeParse(value)
  return result.success ? [] : result.error.issues.map((issue) => issue.message)
}

describe('profileUpdateSchema', () => {
  it('accepts a full update', () => {
    const update = {
      name: 'Mara Lindqvist',
      bio: 'Aroids, mostly. Too many Anthuriums.',
      avatarId: 'monstera-leaf',
      temperatureUnit: 'celsius',
    }

    expect(profileUpdateSchema.parse(update)).toEqual(update)
  })

  it.each([
    { name: 'Mara' },
    { bio: 'Hoyas and ferns' },
    { avatarId: 'fern-frond' },
    { temperatureUnit: 'fahrenheit' },
  ])('accepts the single field %o', (update) => {
    expect(profileUpdateSchema.parse(update)).toEqual(update)
  })

  it('trims the name and bio', () => {
    expect(profileUpdateSchema.parse({ name: '  Mara  ', bio: '\n Ferns \n' })).toEqual({
      name: 'Mara',
      bio: 'Ferns',
    })
  })

  it.each(['', '   ', null])('clears the name and bio with %j', (value) => {
    expect(profileUpdateSchema.parse({ name: value, bio: value })).toEqual({
      name: null,
      bio: null,
    })
  })

  it('accepts a name and bio at their limits, after trimming', () => {
    const update = { name: `  ${'n'.repeat(NAME_MAX_LENGTH)}  `, bio: 'b'.repeat(BIO_MAX_LENGTH) }

    expect(profileUpdateSchema.safeParse(update).success).toBe(true)
  })

  it('refuses a name over 50 characters', () => {
    expect(messages({ name: 'n'.repeat(NAME_MAX_LENGTH + 1) })).toEqual([
      'Names can have at most 50 characters.',
    ])
  })

  it('refuses a bio over 160 characters', () => {
    expect(messages({ bio: 'b'.repeat(BIO_MAX_LENGTH + 1) })).toEqual([
      'Bios can have at most 160 characters.',
    ])
  })

  it('keeps line breaks in a bio but not in a name', () => {
    expect(profileUpdateSchema.parse({ bio: 'Aroids\nHoyas' })).toEqual({ bio: 'Aroids\nHoyas' })
    expect(messages({ name: 'Mara\nLindqvist' })).toEqual(['Names must be a single line of text.'])
    expect(messages({ bio: 'Aroids\u0007' })).toEqual(['Bios must be plain text.'])
  })

  it.each(['rose', 'Monstera-Leaf', '', null])('refuses the avatar id %j', (avatarId) => {
    expect(messages({ avatarId })).toEqual(['Choose one of the preset avatars.'])
  })

  it('refuses an unknown temperature unit', () => {
    expect(profileUpdateSchema.safeParse({ temperatureUnit: 'kelvin' }).success).toBe(false)
  })

  it('refuses a username, alone or with other fields', () => {
    expect(messages({ username: 'FernQueen' })).toEqual(['Usernames can’t be changed.'])
    expect(messages({ name: 'Mara', username: 'FernQueen' })).toEqual([
      'Usernames can’t be changed.',
    ])
  })

  it('refuses other unknown fields, naming them', () => {
    expect(messages({ name: 'Mara', id: 'someone-else', role: 'admin' })).toEqual([
      'Unknown fields: id, role. You can update name, bio, avatarId, temperatureUnit.',
    ])
  })

  it('refuses an empty update', () => {
    expect(messages({})).toEqual(['Send at least one of name, bio, avatarId, temperatureUnit.'])
  })
})

describe('displayName', () => {
  it('uses the name when there is one, otherwise the username', () => {
    expect(displayName({ name: 'Mara', username: 'fernwood' })).toBe('Mara')
    expect(displayName({ name: null, username: 'fernwood' })).toBe('fernwood')
  })
})

describe('AVATAR_PRESETS', () => {
  it('has 12 presets with unique ids and labels', () => {
    expect(AVATAR_PRESETS).toHaveLength(12)
    expect(new Set(AVATAR_PRESETS.map((preset) => preset.id)).size).toBe(12)
    expect(new Set(AVATAR_PRESETS.map((preset) => preset.label)).size).toBe(12)
  })

  it('finds a preset by id', () => {
    expect(findAvatarPreset('fern-frond')?.label).toBe('Fern frond')
    expect(findAvatarPreset('rose')).toBeUndefined()
    expect(findAvatarPreset(null)).toBeUndefined()
  })
})
