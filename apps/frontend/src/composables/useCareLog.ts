import { ref, shallowRef, watch, type Ref } from 'vue'
import type {
  CareLogDeleteResponse,
  CareLogEntry,
  CareLogEntryInput,
  CareLogSaveResponse,
} from '@leaf-node/shared'
import { deleteCareLogEntry, fetchCareLog, postCareLogEntry, putCareLogEntry } from '@/api/careLog'

export type CareLogStatus = 'loading' | 'loaded' | 'failed'

/**
 * One plant's care log, newest first, for its owner. Every change answers with the whole log, so
 * the entries are always in the server's order. Only the plant record shows the log, so it's
 * kept here rather than in a store.
 */
export function useCareLog(plantId: Ref<string>) {
  const entries = shallowRef<CareLogEntry[]>([])
  const status = ref<CareLogStatus>('loading')

  /** Keeps the whole log the server answered with, unless another plant is shown by now. */
  function keep(forPlantId: string, answered: CareLogEntry[]) {
    if (plantId.value !== forPlantId) return
    entries.value = answered
    status.value = 'loaded'
  }

  async function load() {
    const id = plantId.value
    status.value = 'loading'
    try {
      keep(id, await fetchCareLog(id))
    } catch (error) {
      console.error(error)
      if (plantId.value === id) status.value = 'failed'
    }
  }

  watch(plantId, load, { immediate: true })

  async function add(entry: CareLogEntryInput): Promise<CareLogSaveResponse> {
    const id = plantId.value
    const answer = await postCareLogEntry(id, entry)
    if (answer.status === 'saved') keep(id, answer.entries)
    return answer
  }

  async function save(entryId: string, entry: CareLogEntryInput): Promise<CareLogSaveResponse> {
    const id = plantId.value
    const answer = await putCareLogEntry(id, entryId, entry)
    if (answer.status === 'saved') keep(id, answer.entries)
    // Deleted meanwhile, as from another tab: show the log as it is now.
    else if (answer.status === 'not-found') await load()
    return answer
  }

  async function remove(entryId: string): Promise<CareLogDeleteResponse> {
    const id = plantId.value
    const answer = await deleteCareLogEntry(id, entryId)
    if (answer.status === 'deleted') keep(id, answer.entries)
    else await load()
    return answer
  }

  return { entries, status, reload: load, add, save, remove }
}
