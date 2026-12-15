import { z } from 'zod'
import { growthStageSchema, plantSchema } from './plants.ts'
import { refuseUnknownFields, validationErrorsSchema } from './text.ts'

/** How many plants the collection shows at first, and how many more each "Load more" adds. */
export const PLANT_PAGE_SIZE = 24

/** Longer search text is refused: no plant's names come close. */
export const PLANT_SEARCH_MAX_LENGTH = 100

/**
 * The orders a collection can be shown in:
 * - `newest`: the plants added most recently first.
 * - `name`: A–Z by the name the app shows for each plant (see `plantDisplayName`).
 * - `genus`: A–Z by genus, then by name within each genus.
 */
export const PLANT_SORTS = ['newest', 'name', 'genus'] as const
export const plantSortSchema = z.enum(PLANT_SORTS)
export type PlantSort = z.infer<typeof plantSortSchema>

export const PLANT_SORT_LABELS: Record<PlantSort, string> = {
  newest: 'Newest',
  name: 'Name',
  genus: 'Genus',
}

/**
 * The query string of `GET /api/plants`, every part optional:
 * - `q`: search text, matched loosely (small typos allowed) against each plant's nickname,
 *   species (common and botanical name) and cultivar. Empty text searches nothing.
 * - `sort`: one of `PLANT_SORTS`, `newest` if not given.
 * - `genus` and `growthStage`: only plants of that genus, or at that growth stage.
 * - `after`: the id of the last plant already shown, to get the plants after it in the same
 *   order. Without it, the list starts from the beginning.
 */
export const plantListQuerySchema = z.strictObject(
  {
    q: z
      .string()
      .trim()
      .max(PLANT_SEARCH_MAX_LENGTH, {
        error: `Search for at most ${PLANT_SEARCH_MAX_LENGTH} characters.`,
      })
      .optional(),
    sort: plantSortSchema.default('newest'),
    genus: z.string().trim().min(1).optional(),
    growthStage: growthStageSchema.optional(),
    after: z.uuid().optional(),
  },
  refuseUnknownFields,
)

/** What a page of the list is asked for with; the query string's values before checking. */
export type PlantListQuery = z.input<typeof plantListQuerySchema>
/** The same, checked, with the default sort filled in. */
export type PlantListOptions = z.output<typeof plantListQuerySchema>

/**
 * The answer from `GET /api/plants`:
 * - `found`: up to `PLANT_PAGE_SIZE` of the signed-in collector's plants, in the order asked
 *   for; `hasMore` says whether "Load more" would find more.
 * - `invalid`: the query string can't be used (HTTP 400).
 * - `not-found`: the `after` plant is no longer in the collection, so the list can't continue
 *   from it (HTTP 404). Start again from the beginning.
 */
export const plantListResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('found'), plants: z.array(plantSchema), hasMore: z.boolean() }),
  z.object({ status: z.literal('invalid'), errors: validationErrorsSchema }),
  z.object({ status: z.literal('not-found') }),
])
export type PlantListResponse = z.infer<typeof plantListResponseSchema>

/**
 * The answer from `GET /api/plants/summary`: statistics for the signed-in collector's whole
 * collection, whatever the list is showing.
 */
export const collectionSummarySchema = z.object({
  plantCount: z.number().int().nonnegative(),
  /** The genera of the collector's plants, A–Z, each once. */
  genera: z.array(z.string()),
})
export type CollectionSummary = z.infer<typeof collectionSummarySchema>
