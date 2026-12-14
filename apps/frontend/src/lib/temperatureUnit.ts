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
