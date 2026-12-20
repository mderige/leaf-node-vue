import { Router } from 'express'
import { z } from 'zod'
import type { ZodOpenApiPathsObject } from 'zod-openapi'
import {
  cultivarListResponseSchema,
  errorMessageSchema,
  notFoundSchema,
  SPECIES_SEARCH_MAX_LENGTH,
  speciesSearchResponseSchema,
} from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { documentAnswers } from '../openapi/describe.ts'
import { findSpecies, listCultivars, searchSpecies } from '../species.ts'
import { collectorGuard, requireCollector } from './requireProfile.ts'
import { responder } from './responder.ts'

const speciesIdSchema = z.uuid()

const sendMatches = responder(speciesSearchResponseSchema, 200)
const sendSearchTooLong = responder(errorMessageSchema, 400)
const sendCultivars = responder(cultivarListResponseSchema, 200)
const sendNotFound = responder(notFoundSchema, 404)

export const speciesPaths: ZodOpenApiPathsObject = {
  '/api/species': {
    get: {
      operationId: 'searchSpecies',
      summary: 'The species that best match a search, typos included',
      tags: ['Species'],
      requestParams: {
        query: z.object({ q: z.string().max(SPECIES_SEARCH_MAX_LENGTH).optional() }),
      },
      responses: documentAnswers(sendMatches, sendSearchTooLong, collectorGuard),
    },
  },
  '/api/species/{speciesId}/cultivars': {
    get: {
      operationId: 'listCultivars',
      summary: 'A species’ cultivars, A–Z',
      tags: ['Species'],
      requestParams: { path: z.object({ speciesId: speciesIdSchema }) },
      responses: documentAnswers(sendCultivars, sendNotFound, collectorGuard),
    },
  },
}

/**
 * The shared species list, for signed-in collectors choosing a plant's species:
 * - `GET /api/species?q=…` finds the best matches for what they typed, typos included.
 * - `GET /api/species/:speciesId/cultivars` lists a species' cultivars.
 */
export function speciesRouter({ db }: { db: Database }) {
  const router = Router()

  router.get('/species', async (req, res) => {
    if (!(await requireCollector(db, req, res))) return

    const query = typeof req.query.q === 'string' ? req.query.q : ''
    if (query.length > SPECIES_SEARCH_MAX_LENGTH) {
      sendSearchTooLong(res, {
        error: `Search for at most ${SPECIES_SEARCH_MAX_LENGTH} characters.`,
      })
      return
    }
    sendMatches(res, { species: await searchSpecies(db, query) })
  })

  router.get('/species/:speciesId/cultivars', async (req, res) => {
    if (!(await requireCollector(db, req, res))) return

    const speciesId = speciesIdSchema.safeParse(req.params.speciesId)
    if (!speciesId.success || !(await findSpecies(db, speciesId.data))) {
      sendNotFound(res, { status: 'not-found' })
      return
    }
    sendCultivars(res, { cultivars: await listCultivars(db, speciesId.data) })
  })

  return router
}
