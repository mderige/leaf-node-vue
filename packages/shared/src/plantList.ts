import { z } from 'zod'
import { growthStageSchema, plantSchema } from './plants.ts'
import { invalidSchema, notFoundSchema } from './outcomes.ts'
import { refuseUnknownFields } from './text.ts'

/** Longer search text is refused: no plant's names come close. */
export const PLANT_SEARCH_MAX_LENGTH = 100

/**
 * The orders a collection can be shown in:
 * - `newest`: the plants added most recently first.
 * - `name`: A–Z by the name the app shows for each plant, its `displayName`.
 * - `genus`: A–Z by genus, then by name within each genus.
 */
export const PLANT_SORTS = ['newest', 'name', 'genus'] as const
export const plantSortSchema = z.enum(PLANT_SORTS).meta({ id: 'PlantSort' })
export type PlantSort = z.infer<typeof plantSortSchema>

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

/**
 * The answer from `GET /api/plants`:
 * - `found`: a page of the signed-in collector's plants, in the order asked for; `hasMore`
 *   says whether "Load more" would find more.
 * - `invalid`: the query string can't be used (HTTP 400).
 * - `not-found`: the `after` plant is no longer in the collection, so the list can't continue
 *   from it (HTTP 404). Start again from the beginning.
 */
export const plantListResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('found'), plants: z.array(plantSchema), hasMore: z.boolean() }),
  invalidSchema,
  notFoundSchema,
])
export type PlantListResponse = z.infer<typeof plantListResponseSchema>

/**
 * The answer from `GET /api/plants/summary`: statistics for the signed-in collector's whole
 * collection, whatever the list is showing.
 */
export const collectionSummarySchema = z
  .object({
    plantCount: z.number().int().nonnegative(),
    /** The genera of the collector's plants, A–Z, each once. */
    genera: z.array(z.string()),
  })
  .meta({ id: 'CollectionSummary' })
export type CollectionSummary = z.infer<typeof collectionSummarySchema>
