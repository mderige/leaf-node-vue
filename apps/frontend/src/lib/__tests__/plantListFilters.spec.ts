import { describe, expect, it } from 'vitest'
import { PLANT_SEARCH_MAX_LENGTH } from '@leaf-node/shared'
import {
  filtersFromQuery,
  isFiltered,
  listQueryFor,
  NO_FILTERS,
  queryFromFilters,
} from '../plantListFilters'

describe('filtersFromQuery', () => {
  it('shows the newest plants, unfiltered, for an address without a query', () => {
    expect(filtersFromQuery({})).toEqual(NO_FILTERS)
  })

  it('reads the search, sort and filters', () => {
    expect(
      filtersFromQuery({
        q: ' pink ',
        sort: 'genus',
        genus: 'Philodendron',
        growthStage: 'mature',
      }),
    ).toEqual({ q: 'pink', sort: 'genus', genus: 'Philodendron', growthStage: 'mature' })
  })

  it('leaves out values the list cannot use, so the collection still opens', () => {
    expect(
      filtersFromQuery({ sort: 'oldest', growthStage: 'seedling', genus: ['A', 'B'], q: null }),
    ).toEqual(NO_FILTERS)
  })

  it('shortens a search that is too long', () => {
    expect(filtersFromQuery({ q: 'a'.repeat(PLANT_SEARCH_MAX_LENGTH + 5) }).q).toHaveLength(
      PLANT_SEARCH_MAX_LENGTH,
    )
  })
})

describe('queryFromFilters', () => {
  it('leaves the defaults out of the address', () => {
    expect(queryFromFilters(NO_FILTERS)).toEqual({})
    expect(queryFromFilters({ ...NO_FILTERS, genus: 'Monstera' })).toEqual({ genus: 'Monstera' })
  })

  it('gives back the same filters when read again', () => {
    const filters = {
      q: 'pink',
      sort: 'name',
      genus: 'Philodendron',
      growthStage: 'cutting',
    } as const
    expect(filtersFromQuery(queryFromFilters(filters) as Record<string, string>)).toEqual(filters)
  })
})

describe('isFiltered', () => {
  it('counts a search or a filter, but not the sort order', () => {
    expect(isFiltered({ ...NO_FILTERS, sort: 'name' })).toBe(false)
    expect(isFiltered({ ...NO_FILTERS, q: 'pink' })).toBe(true)
    expect(isFiltered({ ...NO_FILTERS, genus: 'Monstera' })).toBe(true)
    expect(isFiltered({ ...NO_FILTERS, growthStage: 'juvenile' })).toBe(true)
  })
})

describe('listQueryFor', () => {
  it('asks the API only for the search and filters that are set', () => {
    expect(listQueryFor(NO_FILTERS)).toEqual({
      sort: 'newest',
      q: undefined,
      genus: undefined,
      growthStage: undefined,
    })
    expect(
      listQueryFor({ q: 'pink', sort: 'genus', genus: 'Monstera', growthStage: 'mature' }),
    ).toEqual({ q: 'pink', sort: 'genus', genus: 'Monstera', growthStage: 'mature' })
  })
})
