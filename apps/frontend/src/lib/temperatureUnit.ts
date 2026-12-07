import type { TemperatureUnit } from '@leaf-node/shared'

/**
 * The temperature unit a new collector starts with, from their browser's languages (most preferred
 * first, as in `navigator.languages`): Fahrenheit if the first one that names a region names the
 * United States, Celsius otherwise, including when none names a region.
 */
export function defaultTemperatureUnit(locales: readonly string[]): TemperatureUnit {
  for (const tag of locales) {
    let region: string | undefined
    try {
      region = new Intl.Locale(tag).region
    } catch {
      continue // Not a valid language tag.
    }
    if (region) return region === 'US' ? 'fahrenheit' : 'celsius'
  }
  return 'celsius'
}

export const TEMPERATURE_SYMBOLS: Record<TemperatureUnit, string> = {
  fahrenheit: '°F',
  celsius: '°C',
}

/**
 * A temperature for display. Temperatures are stored in °F everywhere and only converted here,
 * rounded to whole degrees, in the collector's chosen unit.
 */
export function displayTemperature(fahrenheit: number, unit: TemperatureUnit): number {
  return Math.round(unit === 'celsius' ? ((fahrenheit - 32) * 5) / 9 : fahrenheit)
}
