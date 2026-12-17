import { z } from 'zod'
import {
  acquiredOnSchema,
  acquisitionSourceSchema,
  cultivarIdSchema,
  growthStageSchema,
  nicknameSchema,
  nodeCountSchema,
  notesSchema,
  priceCentsSchema,
  speciesIdSchema,
  variegationLevelSchema,
  variegationNoteSchema,
  type GrowthStage,
  type Plant,
  type PlantCreateValues,
  type PlantUpdate,
  type VariegationLevel,
} from '@leaf-node/shared'

// ---------------------------------------------------------------------------------------------
// Dollars and cents
// ---------------------------------------------------------------------------------------------

const DOLLARS = /^(-?)\$?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/

/**
 * Whole cents from a dollar amount as a collector types it, such as "129.50", "$1,200" or "45";
 * null if it isn't a dollar amount. Worked out on the digits, so no floating-point rounding.
 */
export function parseDollars(text: string): number | null {
  const match = DOLLARS.exec(text.trim())
  if (!match) return null
  const [, sign, whole = '', fraction = ''] = match
  const cents = Number(whole.replace(/,/g, '')) * 100 + Number(fraction.padEnd(2, '0'))
  return sign ? -cents : cents
}

/** A price in whole cents as a dollar amount for a form field, such as 12950 as "129.50". */
export function centsToDollarInput(cents: number): string {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`
}

// ---------------------------------------------------------------------------------------------
// The form: what the collector types, checked by the same rules as the API
// ---------------------------------------------------------------------------------------------

/** Every field a plant has, in the order forms and records show them. */
export const PLANT_FIELDS = [
  'speciesId',
  'cultivarId',
  'nickname',
  'growthStage',
  'nodeCount',
  'variegation',
  'variegationNote',
  'acquiredOn',
  'acquisitionSource',
  'pricePaidCents',
  'estimatedValueCents',
  'notes',
] as const

export type PlantField = (typeof PLANT_FIELDS)[number]

/** Text with spaces trimmed, or null when it's empty. */
const blankAsNull = z
  .string()
  .trim()
  .transform((value) => (value === '' ? null : value))

const nodeCountInput = z
  .string()
  .trim()
  .transform((text, context) => {
    if (text === '') return null
    if (!/^-?\d+$/.test(text)) {
      context.issues.push({
        code: 'custom',
        message: 'Node count must be a whole number.',
        input: text,
      })
      return z.NEVER
    }
    return Number(text)
  })
  .pipe(nodeCountSchema)

const dollarsInput = z
  .string()
  .trim()
  .transform((text, context) => {
    if (text === '') return null
    const cents = parseDollars(text)
    if (cents === null) {
      context.issues.push({
        code: 'custom',
        message: 'Enter an amount in dollars, such as 129.50.',
        input: text,
      })
      return z.NEVER
    }
    return cents
  })
  .pipe(priceCentsSchema)

/**
 * The values of the add and edit plant forms. Inputs hold text, so the form starts with empty
 * strings; the pickers hold an id, or null when nothing is chosen. Prices are typed in dollars.
 */
export interface PlantFormValues {
  speciesId: string | null
  cultivarId: string | null
  nickname: string
  growthStage: GrowthStage | ''
  nodeCount: string
  variegation: VariegationLevel | ''
  variegationNote: string
  acquiredOn: string
  acquisitionSource: string
  pricePaid: string
  estimatedValue: string
  notes: string
}

/**
 * Checks the plant form with the same field rules as the API, so the browser shows the same
 * messages the server would, and turns its values into the body of a create request: empty fields
 * as null, the node count as a number and prices as whole cents.
 */
export const plantFormSchema = z
  .object({
    speciesId: speciesIdSchema,
    cultivarId: cultivarIdSchema,
    nickname: nicknameSchema,
    growthStage: blankAsNull.pipe(growthStageSchema.nullable()),
    nodeCount: nodeCountInput,
    variegation: blankAsNull.pipe(variegationLevelSchema.nullable()),
    variegationNote: variegationNoteSchema,
    acquiredOn: blankAsNull.pipe(acquiredOnSchema),
    acquisitionSource: acquisitionSourceSchema,
    pricePaid: dollarsInput,
    estimatedValue: dollarsInput,
    notes: notesSchema,
  })
  .transform(({ pricePaid, estimatedValue, ...fields }): Required<PlantCreateValues> => ({
    ...fields,
    pricePaidCents: pricePaid,
    estimatedValueCents: estimatedValue,
  }))

/** The form's values once checked: the body of a create request, with every field present. */
export type PlantFormOutput = z.output<typeof plantFormSchema>

/** The form field that shows the API's error for each plant field. */
export const PLANT_FORM_FIELD_FOR: Record<PlantField, keyof PlantFormValues> = {
  speciesId: 'speciesId',
  cultivarId: 'cultivarId',
  nickname: 'nickname',
  growthStage: 'growthStage',
  nodeCount: 'nodeCount',
  variegation: 'variegation',
  variegationNote: 'variegationNote',
  acquiredOn: 'acquiredOn',
  acquisitionSource: 'acquisitionSource',
  pricePaidCents: 'pricePaid',
  estimatedValueCents: 'estimatedValue',
  notes: 'notes',
}

// ---------------------------------------------------------------------------------------------
// Filling the form, and reading back what changed
// ---------------------------------------------------------------------------------------------

/** The add plant form before anything is chosen or typed. */
export function blankPlantForm(): PlantFormValues {
  return {
    speciesId: null,
    cultivarId: null,
    nickname: '',
    growthStage: '',
    nodeCount: '',
    variegation: '',
    variegationNote: '',
    acquiredOn: '',
    acquisitionSource: '',
    pricePaid: '',
    estimatedValue: '',
    notes: '',
  }
}

/** The edit form for a saved plant: its values as the form shows them, prices in dollars. */
export function plantFormValues(plant: Plant): PlantFormValues {
  const dollars = (cents: number | null) => (cents === null ? '' : centsToDollarInput(cents))
  return {
    speciesId: plant.species.id,
    cultivarId: plant.cultivar?.id ?? null,
    nickname: plant.nickname ?? '',
    growthStage: plant.growthStage ?? '',
    nodeCount: plant.nodeCount === null ? '' : String(plant.nodeCount),
    variegation: plant.variegation ?? '',
    variegationNote: plant.variegationNote ?? '',
    acquiredOn: plant.acquiredOn ?? '',
    acquisitionSource: plant.acquisitionSource ?? '',
    pricePaid: dollars(plant.pricePaidCents),
    estimatedValue: dollars(plant.estimatedValueCents),
    notes: plant.notes ?? '',
  }
}

/** Only the fields the edit form changed, as an update request. Empty when nothing changed. */
export function plantChanges(plant: Plant, edited: PlantFormOutput): PlantUpdate {
  const saved: PlantFormOutput = {
    speciesId: plant.species.id,
    cultivarId: plant.cultivar?.id ?? null,
    nickname: plant.nickname,
    growthStage: plant.growthStage,
    nodeCount: plant.nodeCount,
    variegation: plant.variegation,
    variegationNote: plant.variegationNote,
    acquiredOn: plant.acquiredOn,
    acquisitionSource: plant.acquisitionSource,
    pricePaidCents: plant.pricePaidCents,
    estimatedValueCents: plant.estimatedValueCents,
    notes: plant.notes,
  }
  return Object.fromEntries(
    PLANT_FIELDS.filter((field) => edited[field] !== saved[field]).map((field) => [
      field,
      edited[field],
    ]),
  )
}
