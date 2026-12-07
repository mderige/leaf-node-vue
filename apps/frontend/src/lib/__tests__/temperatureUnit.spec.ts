import { describe, expect, it } from 'vitest'
import { defaultTemperatureUnit, displayTemperature } from '../temperatureUnit'

describe('defaultTemperatureUnit', () => {
  it.each([
    [['en-US'], 'fahrenheit'],
    [['es-US'], 'fahrenheit'],
    [['en-GB'], 'celsius'],
    [['en-CA'], 'celsius'],
    [['de-DE'], 'celsius'],
    [['en-us'], 'fahrenheit'],
  ])('gives %j %s', (locales, unit) => {
    expect(defaultTemperatureUnit(locales)).toBe(unit)
  })

  it('defaults to Celsius when no locale names a region', () => {
    expect(defaultTemperatureUnit(['en'])).toBe('celsius')
    expect(defaultTemperatureUnit(['en', 'fr'])).toBe('celsius')
    expect(defaultTemperatureUnit([])).toBe('celsius')
  })

  it('uses the first locale that names a region', () => {
    expect(defaultTemperatureUnit(['en', 'en-US', 'en-GB'])).toBe('fahrenheit')
    expect(defaultTemperatureUnit(['fr', 'en-GB', 'en-US'])).toBe('celsius')
  })

  it('skips tags that are not valid locales', () => {
    expect(defaultTemperatureUnit(['not a locale', 'en-US'])).toBe('fahrenheit')
  })
})

describe('displayTemperature', () => {
  it('converts the stored °F to Celsius, rounded to whole degrees', () => {
    expect(displayTemperature(32, 'celsius')).toBe(0)
    expect(displayTemperature(74, 'celsius')).toBe(23)
    expect(displayTemperature(-40, 'celsius')).toBe(-40)
  })

  it('keeps Fahrenheit as it is, rounded to whole degrees', () => {
    expect(displayTemperature(73.9, 'fahrenheit')).toBe(74)
  })
})
