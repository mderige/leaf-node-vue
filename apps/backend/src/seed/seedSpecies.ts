import { eq } from 'drizzle-orm'
import type { Database } from '../db/client.ts'
import { cultivars, species, type SpeciesRow } from '../db/schema.ts'
import { botanicalNameKey, speciesListSchema, type CareRanges } from './speciesEntry.ts'

export interface SeedResult {
  speciesAdded: number
  speciesUpdated: number
  speciesUnchanged: number
  cultivarsAdded: number
}

/** The columns a species row takes from a list entry. */
function speciesValues(entry: {
  genus: string
  speciesName: string
  commonName: string
  growthHabit: SpeciesRow['growthHabit']
  care: CareRanges
}) {
  const { care } = entry
  return {
    genus: entry.genus,
    speciesName: entry.speciesName,
    commonName: entry.commonName,
    growthHabit: entry.growthHabit,
    soilMoistureMinPct: care.soilMoisturePct[0],
    soilMoistureMaxPct: care.soilMoisturePct[1],
    airTemperatureMinF: care.airTemperatureF[0],
    airTemperatureMaxF: care.airTemperatureF[1],
    humidityMinPct: care.humidityPct[0],
    humidityMaxPct: care.humidityPct[1],
    dailyLightMinMol: care.dailyLightMol[0],
    dailyLightMaxMol: care.dailyLightMol[1],
  }
}

/**
 * Loads a species list into the database, all or nothing. Every entry is checked against the
 * schema first, so a mistake anywhere in the list changes nothing; the error names each problem.
 *
 * Safe to run any number of times: species are matched by botanical name (ignoring letter case)
 * and cultivars by name within their species, so a second run creates no duplicates. A species
 * whose details changed in the list is updated. Nothing is ever deleted, as plants may use it.
 */
export async function seedSpecies(db: Database, list: unknown): Promise<SeedResult> {
  const entries = speciesListSchema.parse(list)
  const result: SeedResult = {
    speciesAdded: 0,
    speciesUpdated: 0,
    speciesUnchanged: 0,
    cultivarsAdded: 0,
  }

  await db.transaction(async (tx) => {
    const existing = new Map(
      (await tx.select().from(species)).map((row) => [row.botanicalNameLower, row]),
    )

    for (const entry of entries) {
      const values = speciesValues(entry)
      const current = existing.get(botanicalNameKey(entry))
      let speciesId: string

      if (!current) {
        const [added] = await tx.insert(species).values(values).returning({ id: species.id })
        if (!added) throw new Error(`Could not add ${entry.genus} ${entry.speciesName}`)
        speciesId = added.id
        result.speciesAdded++
      } else {
        speciesId = current.id
        const changed = (Object.keys(values) as (keyof typeof values)[]).some(
          (column) => values[column] !== current[column],
        )
        if (changed) {
          await tx.update(species).set(values).where(eq(species.id, current.id))
          result.speciesUpdated++
        } else {
          result.speciesUnchanged++
        }
      }

      if (entry.cultivars.length > 0) {
        const added = await tx
          .insert(cultivars)
          .values(entry.cultivars.map((name) => ({ speciesId, name })))
          // Already listed for this species, in any letter case: keep it as it is.
          .onConflictDoNothing({ target: [cultivars.speciesId, cultivars.nameLower] })
          .returning({ id: cultivars.id })
        result.cultivarsAdded += added.length
      }
    }
  })

  return result
}
