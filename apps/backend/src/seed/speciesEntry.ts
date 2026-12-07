import { z } from 'zod'
import { growthHabitSchema } from '@leaf-node/shared'

/**
 * Lowest and highest plausible values for each care range, in its storage unit. Air temperature
 * is in °F, the app's storage unit for every temperature: 32–110 °F covers anything a plant could
 * be kept at indoors. Full summer sun gives about 60 mol/m²/day.
 */
export const CARE_LIMITS = {
  soilMoisturePct: { lowest: 0, highest: 100, wholeNumbers: true },
  airTemperatureF: { lowest: 32, highest: 110, wholeNumbers: true },
  humidityPct: { lowest: 0, highest: 100, wholeNumbers: true },
  dailyLightMol: { lowest: 0, highest: 65, wholeNumbers: false },
} as const

function careRange({
  lowest,
  highest,
  wholeNumbers,
}: (typeof CARE_LIMITS)[keyof typeof CARE_LIMITS]) {
  const value = (wholeNumbers ? z.number().int() : z.number()).min(lowest).max(highest)
  return z
    .tuple([value, value])
    .refine(([min, max]) => min < max, { error: 'The minimum must be below the maximum.' })
}

/** Suggested care ranges, each as `[minimum, maximum]`. */
export const careRangesSchema = z.strictObject({
  /** Soil moisture, in %. */
  soilMoisturePct: careRange(CARE_LIMITS.soilMoisturePct),
  /** Air temperature, in °F. */
  airTemperatureF: careRange(CARE_LIMITS.airTemperatureF),
  /** Relative humidity, in %. */
  humidityPct: careRange(CARE_LIMITS.humidityPct),
  /** The day's total light (daily light integral), in mol/m²/day. */
  dailyLightMol: careRange(CARE_LIMITS.dailyLightMol),
})

export type CareRanges = z.infer<typeof careRangesSchema>

/**
 * A cultivar name without quotes: letters, digits, spaces, apostrophes (' or ’), hyphens and
 * periods.
 */
const cultivarNameSchema = z
  .string()
  .max(60)
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} '’.-]*[\p{L}\p{N}.]$/u, {
    error: 'Cultivar names are written without quotes or extra spaces, such as Thai Constellation.',
  })

/** One species in the starter list file. */
export const speciesEntrySchema = z.strictObject({
  genus: z
    .string()
    .regex(/^[A-Z][a-z]+$/, { error: 'Genus: one capitalised word, such as Monstera.' }),
  speciesName: z.string().regex(/^[a-z]+(-[a-z]+)*$/, {
    error: 'Species name: lowercase, such as deliciosa or spiritus-sancti.',
  }),
  commonName: z
    .string()
    .max(60)
    .regex(/^\S(.*\S)?$/, { error: 'Common names have no spaces at either end.' }),
  growthHabit: growthHabitSchema,
  care: careRangesSchema,
  cultivars: z
    .array(cultivarNameSchema)
    .default([])
    .refine((names) => new Set(names.map((name) => name.toLowerCase())).size === names.length, {
      error: 'A species lists each cultivar once.',
    }),
})

export type SpeciesEntry = z.input<typeof speciesEntrySchema>

/** The species and its name in the form uniqueness compares, as the database does. */
export function botanicalNameKey(entry: Pick<SpeciesEntry, 'genus' | 'speciesName'>): string {
  return `${entry.genus} ${entry.speciesName}`.toLowerCase()
}

/** The whole starter list: every entry valid, and no species listed twice. */
export const speciesListSchema = z.array(speciesEntrySchema).superRefine((entries, context) => {
  const seen = new Set<string>()
  entries.forEach((entry, index) => {
    const key = botanicalNameKey(entry)
    if (seen.has(key)) {
      context.addIssue({
        code: 'custom',
        path: [index],
        message: `${entry.genus} ${entry.speciesName} is listed more than once.`,
      })
    }
    seen.add(key)
  })
})
