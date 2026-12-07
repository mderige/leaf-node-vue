import { Router } from 'express'
import { z } from 'zod'
import {
  cultivarListResponseSchema,
  SPECIES_SEARCH_MAX_LENGTH,
  speciesSearchResponseSchema,
} from '@leaf-node/shared'
import type { Database } from '../db/client.ts'
import { findSpecies, listCultivars, searchSpecies } from '../species.ts'
import { requireCollector } from './requireProfile.ts'

const speciesIdSchema = z.uuid()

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
      res.status(400).json({
        error: `Search for at most ${SPECIES_SEARCH_MAX_LENGTH} characters.`,
      })
      return
    }
    res.json(speciesSearchResponseSchema.parse({ species: await searchSpecies(db, query) }))
  })

  router.get('/species/:speciesId/cultivars', async (req, res) => {
    if (!(await requireCollector(db, req, res))) return

    const speciesId = speciesIdSchema.safeParse(req.params.speciesId)
    if (!speciesId.success || !(await findSpecies(db, speciesId.data))) {
      res.status(404).json({ status: 'not-found' })
      return
    }
    const cultivars = await listCultivars(db, speciesId.data)
    res.json(cultivarListResponseSchema.parse({ cultivars }))
  })

  return router
}
