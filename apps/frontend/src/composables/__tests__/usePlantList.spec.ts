import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import type { Plant, PlantListQuery, PlantListResponse } from '@leaf-node/shared'
import { samplePlant } from '@/__tests__/plantFixtures'
import { usePlantList } from '../usePlantList'

const fetchPlants = vi.hoisted(() =>
  vi.fn<(query: PlantListQuery, signal?: AbortSignal) => Promise<PlantListResponse>>(),
)
vi.mock('@/api/plants', () => ({ fetchPlants }))

const bigMon = samplePlant({ id: '00000000-0000-4000-8000-000000000001', nickname: 'Big Mon' })
const pinky = samplePlant({ id: '00000000-0000-4000-8000-000000000002', nickname: 'Pinky' })
const found = (plants: Plant[], hasMore = false): PlantListResponse => ({
  status: 'found',
  plants,
  hasMore,
})

/** An answer the test sends when it chooses, and the request it answers. */
function waitingAnswer() {
  let send!: (answer: PlantListResponse) => void
  let signal: AbortSignal | undefined
  fetchPlants.mockImplementationOnce((_query, requestSignal) => {
    signal = requestSignal
    return new Promise((resolve) => (send = resolve))
  })
  return { send: (answer: PlantListResponse) => send(answer), aborted: () => signal?.aborted }
}

/** Runs the composable as a component would, until `stop`. */
function useListIn(query: Parameters<typeof usePlantList>[0]) {
  const scope = effectScope()
  const list = scope.run(() => usePlantList(query))!
  return { ...list, stop: () => scope.stop() }
}

beforeEach(() => fetchPlants.mockReset())
afterEach(() => vi.restoreAllMocks())

describe('usePlantList', () => {
  it('keeps only the answer to the latest query, cancelling the one before', async () => {
    const query = ref({ q: 'big' })
    const late = waitingAnswer()
    const list = useListIn(query)

    const latest = waitingAnswer()
    query.value = { q: 'pink' }
    await nextTick()
    expect(late.aborted()).toBe(true)

    latest.send(found([pinky]))
    late.send(found([bigMon]))
    await flushPromises()

    expect(list.plants.value).toEqual([pinky])
    expect(list.status.value).toBe('loaded')
    list.stop()
  })

  it('does not ask again for a new query object asking for the same plants', async () => {
    fetchPlants.mockResolvedValue(found([bigMon]))
    const query = ref<PlantListQuery>({ q: 'big' })
    const list = useListIn(query)
    await flushPromises()

    query.value = { q: 'big' }
    await flushPromises()

    expect(fetchPlants).toHaveBeenCalledOnce()
    list.stop()
  })

  it('loads nothing for a null query, and loads afresh each time there is one', async () => {
    fetchPlants.mockResolvedValue(found([bigMon]))
    const open = ref(false)
    const list = useListIn(() => (open.value ? {} : null))
    await flushPromises()
    expect(fetchPlants).not.toHaveBeenCalled()

    open.value = true
    await flushPromises()
    open.value = false
    await flushPromises()
    open.value = true
    await flushPromises()

    expect(fetchPlants).toHaveBeenCalledTimes(2)
    expect(list.plants.value).toEqual([bigMon])
    list.stop()
  })

  it('cancels its request when the component using it goes away', async () => {
    const answer = waitingAnswer()
    const list = useListIn({})

    list.stop()

    expect(answer.aborted()).toBe(true)
  })
})
