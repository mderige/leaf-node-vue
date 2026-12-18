import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DOMWrapper, enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import type {
  CareLogDeleteResponse,
  CareLogEntry,
  CareLogEntryInput,
  CareLogSaveResponse,
} from '@leaf-node/shared'
import { samplePlant } from '@/__tests__/plantFixtures'
import CareLog from '../CareLog.vue'

const api = vi.hoisted(() => ({
  fetchCareLog: vi.fn<(plantId: string) => Promise<CareLogEntry[]>>(),
  postCareLogEntry:
    vi.fn<(plantId: string, entry: CareLogEntryInput) => Promise<CareLogSaveResponse>>(),
  putCareLogEntry:
    vi.fn<
      (plantId: string, entryId: string, entry: CareLogEntryInput) => Promise<CareLogSaveResponse>
    >(),
  deleteCareLogEntry: vi.fn<(plantId: string, entryId: string) => Promise<CareLogDeleteResponse>>(),
}))
vi.mock('@/api/careLog', () => api)

const plant = samplePlant({ nickname: 'Constance' })

function entry(n: number, fields: Partial<CareLogEntry> = {}): CareLogEntry {
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    type: 'watering',
    occurredOn: '2025-03-14',
    note: null,
    ...fields,
  }
}

beforeEach(() => {
  for (const mock of Object.values(api)) mock.mockReset()
  api.fetchCareLog.mockResolvedValue([])
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
// Registered last so it runs first: unmount, then clear the page.
enableAutoUnmount(afterEach)

async function openLog(entries: CareLogEntry[] = []) {
  api.fetchCareLog.mockResolvedValue(entries)
  const wrapper = mount(CareLog, { props: { plant }, attachTo: document.body })
  await flushPromises()
  return wrapper
}

type Log = Awaited<ReturnType<typeof openLog>>

/** Each entry's lines: its type and date, then its note if it has one. */
const listed = (wrapper: Log) =>
  wrapper
    .findAll('[data-entry-id]')
    .map((item) => item.findAll('p').map((line) => line.text().replace(/\s+/g, ' ')))
const buttonIn = (root: ParentNode, name: string) =>
  [...root.querySelectorAll('button')].find((button) => button.textContent?.trim() === name)
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')
const dialogField = (selector: string) => new DOMWrapper(dialog()!.querySelector(selector)!)
const announced = (wrapper: Log) =>
  wrapper
    .findAll('[aria-live]')
    .map((region) => region.text())
    .filter(Boolean)

/** Submits the entry form. VeeValidate waits a moment before it validates, so let that pass. */
async function submitDialog() {
  dialog()!.querySelector<HTMLButtonElement>('button[type="submit"]')!.click()
  await new Promise((resolve) => setTimeout(resolve, 50))
  await flushPromises()
}

describe('CareLog', () => {
  describe('showing the log', () => {
    it('lists each entry as the server orders it, with its type, date and note', async () => {
      const wrapper = await openLog([
        entry(2, { type: 'repotting', occurredOn: '2025-04-02', note: 'Into bark mix' }),
        entry(1),
      ])

      expect(listed(wrapper)).toEqual([
        ['Repotting · April 2, 2025', 'Into bark mix'],
        ['Watering · March 14, 2025'],
      ])
      expect(api.fetchCareLog).toHaveBeenCalledWith(plant.id)
    })

    it('says when nothing is logged yet, and that the log is private', async () => {
      const wrapper = await openLog([])
      expect(wrapper.text()).toContain('Nothing logged yet.')
      expect(wrapper.text()).toContain('The care log is visible only to you.')
    })

    it('says when the log can’t load, and tries again', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      api.fetchCareLog.mockRejectedValueOnce(new Error('offline'))
      const wrapper = mount(CareLog, { props: { plant }, attachTo: document.body })
      await flushPromises()
      expect(wrapper.get('[role="alert"]').text()).toContain('We couldn’t load the care log.')

      api.fetchCareLog.mockResolvedValue([entry(1)])
      await wrapper
        .findAll('button')
        .find((button) => button.text() === 'Try again')!
        .trigger('click')
      await flushPromises()
      expect(listed(wrapper)).toEqual([['Watering · March 14, 2025']])
    })
  })

  describe('adding an entry', () => {
    it('starts on today’s date where the collector is, and saves the entry', async () => {
      // Late evening: in some time zones it's already tomorrow in UTC.
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 11, 14, 23, 30))
      const saved = entry(5, { type: 'feeding', occurredOn: '2026-12-14', note: 'Half strength' })
      api.postCareLogEntry.mockResolvedValue({ status: 'saved', entries: [saved] })
      const wrapper = await openLog([])

      await wrapper
        .findAll('button')
        .find((button) => button.text() === 'Add entry')!
        .trigger('click')
      await flushPromises()
      expect(dialog()?.textContent).toContain('Add a care-log entry')
      expect(dialog()?.textContent).toContain('December 14, 2026')

      await dialogField('#care-log-type').setValue('feeding')
      await dialogField('#care-log-note').setValue('  Half strength ')
      await submitDialog()

      expect(api.postCareLogEntry).toHaveBeenCalledWith(plant.id, {
        type: 'feeding',
        occurredOn: '2026-12-14',
        note: 'Half strength',
      })
      expect(dialog()).toBeNull()
      expect(listed(wrapper)).toEqual([['Feeding · December 14, 2026', 'Half strength']])
      expect(announced(wrapper)).toContain('Entry added.')
    })

    it('asks for a type without saving', async () => {
      const wrapper = await openLog([])
      await wrapper
        .findAll('button')
        .find((button) => button.text() === 'Add entry')!
        .trigger('click')
      await flushPromises()

      await submitDialog()
      expect(dialog()?.textContent).toContain('Choose a type of care.')
      expect(api.postCareLogEntry).not.toHaveBeenCalled()
    })

    it('shows the API’s answer on the note when Other has no note, until something changes', async () => {
      api.postCareLogEntry.mockResolvedValue({
        status: 'invalid',
        errors: { formErrors: [], fieldErrors: { note: ['Add a note to say what you did.'] } },
      })
      const wrapper = await openLog([])
      await wrapper
        .findAll('button')
        .find((button) => button.text() === 'Add entry')!
        .trigger('click')
      await flushPromises()

      await dialogField('#care-log-type').setValue('other')
      await submitDialog()

      expect(api.postCareLogEntry).toHaveBeenCalledWith(plant.id, {
        type: 'other',
        occurredOn: expect.any(String),
        note: null,
      })
      expect(dialog()?.textContent).toContain('Add a note to say what you did.')
      expect(dialogField('#care-log-note').attributes('aria-invalid')).toBe('true')

      await dialogField('#care-log-note').setValue('Wiped the leaves')
      await flushPromises()
      expect(dialog()?.textContent).not.toContain('Add a note to say what you did.')
      expect(dialogField('#care-log-note').attributes('aria-invalid')).toBeUndefined()
    })
  })

  describe('editing an entry', () => {
    it('starts with the entry’s values and saves the change', async () => {
      const original = entry(1, {
        type: 'feeding',
        occurredOn: '2025-03-10',
        note: 'Half strength',
      })
      const changed = { ...original, note: 'Full strength' }
      api.putCareLogEntry.mockResolvedValue({ status: 'saved', entries: [changed] })
      const wrapper = await openLog([original])

      buttonIn(document.body, 'Edit Feeding on March 10, 2025')!.click()
      await flushPromises()
      expect(dialog()?.textContent).toContain('Edit entry')
      expect((dialogField('#care-log-type').element as HTMLSelectElement).value).toBe('feeding')
      expect(dialog()?.textContent).toContain('March 10, 2025')

      await dialogField('#care-log-note').setValue('Full strength')
      await submitDialog()

      expect(api.putCareLogEntry).toHaveBeenCalledWith(plant.id, original.id, {
        type: 'feeding',
        occurredOn: '2025-03-10',
        note: 'Full strength',
      })
      expect(listed(wrapper)).toEqual([['Feeding · March 10, 2025', 'Full strength']])
      expect(announced(wrapper)).toContain('Entry saved.')
    })

    it('says so when the entry was removed meanwhile, as from another tab', async () => {
      api.putCareLogEntry.mockResolvedValue({ status: 'not-found' })
      await openLog([entry(1)])

      buttonIn(document.body, 'Edit Watering on March 14, 2025')!.click()
      await flushPromises()
      api.fetchCareLog.mockResolvedValue([])
      await submitDialog()

      expect(dialog()?.textContent).toContain('This entry has been removed, so it can’t be saved.')
      expect(api.fetchCareLog).toHaveBeenCalledTimes(2)
    })
  })

  describe('removing an entry', () => {
    it('asks first, then removes it', async () => {
      api.deleteCareLogEntry.mockResolvedValue({ status: 'deleted', entries: [entry(1)] })
      const wrapper = await openLog([
        entry(2, { type: 'pruning', occurredOn: '2025-04-01' }),
        entry(1),
      ])

      buttonIn(document.body, 'Remove Pruning on April 1, 2025')!.click()
      await flushPromises()
      expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain(
        'Pruning on April 1, 2025 is deleted from Constance’s care log.',
      )
      expect(api.deleteCareLogEntry).not.toHaveBeenCalled()

      buttonIn(document.body, 'Remove entry')!.click()
      await flushPromises()

      expect(api.deleteCareLogEntry).toHaveBeenCalledWith(plant.id, entry(2).id)
      expect(listed(wrapper)).toEqual([['Watering · March 14, 2025']])
      expect(document.querySelector('[role="alertdialog"]')).toBeNull()
      expect(announced(wrapper)).toContain('Pruning on April 1, 2025 removed.')
    })

    it('keeps the entry if the collector changes their mind', async () => {
      const wrapper = await openLog([entry(1)])

      buttonIn(document.body, 'Remove Watering on March 14, 2025')!.click()
      await flushPromises()
      buttonIn(document.body, 'Keep entry')!.click()
      await flushPromises()

      expect(api.deleteCareLogEntry).not.toHaveBeenCalled()
      expect(listed(wrapper)).toEqual([['Watering · March 14, 2025']])
    })
  })
})
