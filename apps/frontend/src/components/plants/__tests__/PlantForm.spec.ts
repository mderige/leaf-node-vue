import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Cultivar, PlantSaveResponse, SpeciesSummary } from '@leaf-node/shared'
import { monstera, pinkPrincessSpecies, samplePlant } from '@/__tests__/plantFixtures'
import { plantFormValues, type PlantFormOutput } from '@/lib/plantForm'
import PlantForm from '../PlantForm.vue'

const { searchSpecies, fetchCultivars } = vi.hoisted(() => ({
  searchSpecies: vi.fn<(query: string, signal?: AbortSignal) => Promise<SpeciesSummary[]>>(),
  fetchCultivars: vi.fn<(speciesId: string, signal?: AbortSignal) => Promise<Cultivar[]>>(),
}))
vi.mock('@/api/species', () => ({ searchSpecies, fetchCultivars }))

const CULTIVARS: Record<string, Cultivar[]> = {
  [monstera.id]: [{ id: '9a3e8f00-0000-4000-8000-000000000001', name: 'Thai Constellation' }],
  [pinkPrincessSpecies.id]: [{ id: '9a3e8f00-0000-4000-8000-000000000002', name: 'Pink Princess' }],
}

const save = vi.fn<(values: PlantFormOutput) => Promise<PlantSaveResponse>>()

async function mountForm(props: Partial<InstanceType<typeof PlantForm>['$props']> = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/collection', name: 'collection', component: { render: () => null } }],
  })
  await router.push({ name: 'collection' })
  const wrapper = mount(PlantForm, {
    props: { submitLabel: 'Add plant', cancelTo: { name: 'collection' }, save, ...props },
    global: { plugins: [router] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

type FormWrapper = Awaited<ReturnType<typeof mountForm>>

const errorFor = (wrapper: FormWrapper, id: string) => wrapper.get(`#${id}-error`).text()
const formMessage = (wrapper: FormWrapper) => wrapper.get('#plant-form-message')

/** VeeValidate waits a moment before it validates, so let the clock run past that. */
async function settle() {
  await vi.advanceTimersByTimeAsync(50)
  await flushPromises()
}

async function submit(wrapper: FormWrapper) {
  await wrapper.get('form').trigger('submit')
  await settle()
}

/** Types in the species picker, waits for the search, then picks the first match. */
async function chooseSpecies(wrapper: FormWrapper, species: SpeciesSummary) {
  searchSpecies.mockResolvedValueOnce([species])
  const input = wrapper.get('#plant-species')
  await input.setValue(species.commonName.slice(0, 6))
  await vi.advanceTimersByTimeAsync(250)
  await flushPromises()
  await input.trigger('keydown', { key: 'ArrowDown' })
  await input.trigger('keydown', { key: 'Enter' })
  // The picker puts the chosen name back in the input after a moment; let that happen first.
  await vi.advanceTimersByTimeAsync(500)
  await flushPromises()
}

beforeEach(() => {
  vi.useFakeTimers()
  searchSpecies.mockReset()
  fetchCultivars.mockReset()
  fetchCultivars.mockImplementation(async (speciesId) => CULTIVARS[speciesId] ?? [])
  save.mockReset()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  Element.prototype.scrollIntoView = vi.fn<() => void>()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
// Registered last so it runs first: unmount, then clear the page.
enableAutoUnmount(afterEach)

describe('PlantForm', () => {
  it('requires a species, and says so', async () => {
    const wrapper = await mountForm()

    await submit(wrapper)

    expect(save).not.toHaveBeenCalled()
    expect(errorFor(wrapper, 'plant-species')).toBe('Choose a species from the list.')
    expect(wrapper.get('#plant-species').attributes('aria-invalid')).toBe('true')
    expect(formMessage(wrapper).text()).toBe('Please fix the highlighted fields, then save again.')
    expect(document.activeElement?.id).toBe('plant-species')
  })

  it.each([
    ['plant-nickname', 'n'.repeat(51), 'Nicknames can have at most 50 characters.'],
    ['plant-node-count', 'twelve', 'Node count must be a whole number.'],
    ['plant-node-count', '1000', 'Node count must be between 0 and 999.'],
    [
      'plant-variegation-note',
      'v'.repeat(201),
      'Variegation notes can have at most 200 characters.',
    ],
    ['plant-source', 's'.repeat(101), 'Sources can have at most 100 characters.'],
    ['plant-price-paid', '12.345', 'Enter an amount in dollars, such as 129.50.'],
    ['plant-price-paid', '-5', 'Prices can’t be negative.'],
    ['plant-estimated-value', '100000.01', 'Prices can be at most $100,000.'],
    ['plant-notes', 'x'.repeat(2001), 'Notes can have at most 2,000 characters.'],
  ])('explains what is wrong with #%s = %j', async (id, text, message) => {
    const wrapper = await mountForm()

    await wrapper.get(`#${id}`).setValue(text)
    await submit(wrapper)

    expect(errorFor(wrapper, id)).toBe(message)
    expect(wrapper.get(`#${id}`).attributes('aria-invalid')).toBe('true')
    expect(save).not.toHaveBeenCalled()
  })

  it('counts the characters that will be saved', async () => {
    const wrapper = await mountForm()

    await wrapper.get('#plant-nickname').setValue('  Big Mon  ')
    await settle()

    expect(wrapper.get('#plant-nickname-count').text()).toBe('7/50')
  })

  it('saves a plant with only its species', async () => {
    save.mockResolvedValue({ status: 'saved', plant: samplePlant() })
    const wrapper = await mountForm()

    await chooseSpecies(wrapper, monstera)
    await submit(wrapper)

    expect(save).toHaveBeenCalledWith({
      speciesId: monstera.id,
      cultivarId: null,
      nickname: null,
      growthStage: null,
      nodeCount: null,
      variegation: null,
      variegationNote: null,
      acquiredOn: null,
      acquisitionSource: null,
      pricePaidCents: null,
      estimatedValueCents: null,
      notes: null,
    })
    expect(wrapper.emitted('saved')).toEqual([[samplePlant()]])
  })

  it('sends trimmed text, whole numbers and prices in cents', async () => {
    save.mockResolvedValue({ status: 'saved', plant: samplePlant() })
    const wrapper = await mountForm()

    await chooseSpecies(wrapper, monstera)
    await wrapper.get('#plant-cultivar').setValue(CULTIVARS[monstera.id]?.[0]?.id)
    await wrapper.get('#plant-nickname').setValue('  Big Mon  ')
    await wrapper.get('#plant-growth-stage').setValue('juvenile')
    await wrapper.get('#plant-node-count').setValue(' 12 ')
    await wrapper.get('#plant-variegation').setValue('medium')
    await wrapper.get('#plant-price-paid').setValue('$1,129.5')
    await wrapper.get('#plant-estimated-value').setValue('200')
    await wrapper.get('#plant-notes').setValue('Repotted.\nNew leaf!')
    await submit(wrapper)

    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        speciesId: monstera.id,
        cultivarId: CULTIVARS[monstera.id]?.[0]?.id,
        nickname: 'Big Mon',
        growthStage: 'juvenile',
        nodeCount: 12,
        variegation: 'medium',
        pricePaidCents: 112950,
        estimatedValueCents: 20000,
        notes: 'Repotted.\nNew leaf!',
      }),
    )
  })

  it('lists the chosen species’ cultivars, and starts again when the species changes', async () => {
    save.mockResolvedValue({ status: 'saved', plant: samplePlant() })
    const wrapper = await mountForm()
    const cultivarNames = () =>
      wrapper.findAll('#plant-cultivar option').map((option) => option.text())

    expect(cultivarNames()).toEqual(['No cultivar'])

    await chooseSpecies(wrapper, monstera)
    expect(cultivarNames()).toEqual(['No cultivar', 'Thai Constellation'])
    await wrapper.get('#plant-cultivar').setValue(CULTIVARS[monstera.id]?.[0]?.id)

    await chooseSpecies(wrapper, pinkPrincessSpecies)
    expect(cultivarNames()).toEqual(['No cultivar', 'Pink Princess'])
    expect((wrapper.get('#plant-cultivar').element as HTMLSelectElement).value).toBe('')

    await submit(wrapper)
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ speciesId: pinkPrincessSpecies.id, cultivarId: null }),
    )
  })

  it('starts from a saved plant’s values when editing', async () => {
    const plant = samplePlant({
      nickname: 'Big Mon',
      nodeCount: 12,
      pricePaidCents: 12950,
      acquiredOn: '2025-03-14',
    })
    save.mockResolvedValue({ status: 'saved', plant })
    const wrapper = await mountForm({
      initialValues: plantFormValues(plant),
      initialSpecies: plant.species,
      submitLabel: 'Save changes',
    })

    expect((wrapper.get('#plant-species').element as HTMLInputElement).value).toBe(
      'Swiss cheese plant (Monstera deliciosa)',
    )
    expect((wrapper.get('#plant-nickname').element as HTMLInputElement).value).toBe('Big Mon')
    expect((wrapper.get('#plant-price-paid').element as HTMLInputElement).value).toBe('129.50')
    expect(wrapper.get('#plant-acquired-on').text()).toContain('March 14, 2025')

    await submit(wrapper)
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        speciesId: monstera.id,
        nickname: 'Big Mon',
        nodeCount: 12,
        pricePaidCents: 12950,
        acquiredOn: '2025-03-14',
      }),
    )
  })

  it('shows the server’s errors on the fields they are about', async () => {
    save.mockResolvedValue({
      status: 'invalid',
      errors: {
        formErrors: [],
        fieldErrors: {
          cultivarId: ['Choose a cultivar of the chosen species.'],
          pricePaidCents: ['Prices can be at most $100,000.'],
        },
      },
    })
    const wrapper = await mountForm()

    await chooseSpecies(wrapper, monstera)
    await submit(wrapper)

    expect(errorFor(wrapper, 'plant-cultivar')).toBe('Choose a cultivar of the chosen species.')
    expect(errorFor(wrapper, 'plant-price-paid')).toBe('Prices can be at most $100,000.')
    expect(formMessage(wrapper).text()).toBe('Please fix the highlighted fields, then save again.')
    expect(wrapper.emitted('saved')).toBeUndefined()
  })

  it('keeps the server’s errors while the form is checked again, until something changes', async () => {
    save.mockResolvedValue({
      status: 'invalid',
      errors: {
        formErrors: [],
        fieldErrors: { cultivarId: ['Choose a cultivar of the chosen species.'] },
      },
    })
    const wrapper = await mountForm()
    await chooseSpecies(wrapper, monstera)
    await submit(wrapper)

    // Leaving another field checks the form again; the server's verdict still stands.
    await wrapper.get('#plant-nickname').trigger('blur')
    await settle()
    expect(errorFor(wrapper, 'plant-cultivar')).toBe('Choose a cultivar of the chosen species.')

    await wrapper.get('#plant-nickname').setValue('Constance')
    await settle()
    expect(wrapper.find('#plant-cultivar-error').exists()).toBe(false)
    expect(wrapper.get('#plant-cultivar').attributes('aria-invalid')).toBeUndefined()
  })

  it('says when the plant is gone', async () => {
    save.mockResolvedValue({ status: 'not-found' })
    const wrapper = await mountForm()

    await chooseSpecies(wrapper, monstera)
    await submit(wrapper)

    expect(formMessage(wrapper).text()).toBe('This plant is no longer in your collection.')
  })

  it('keeps the values when saving fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    save.mockRejectedValue(new Error('offline'))
    const wrapper = await mountForm()

    await chooseSpecies(wrapper, monstera)
    await wrapper.get('#plant-nickname').setValue('Big Mon')
    await submit(wrapper)

    expect(formMessage(wrapper).text()).toBe(
      'We couldn’t save the plant. Your changes are still here, so you can try again.',
    )
    expect((wrapper.get('#plant-nickname').element as HTMLInputElement).value).toBe('Big Mon')
  })

  it('labels every field', async () => {
    const wrapper = await mountForm()

    for (const control of wrapper.findAll(
      'input:not([type="hidden"]), select, textarea, button[id]',
    )) {
      const id = control.attributes('id')
      const labelled =
        (id && wrapper.find(`label[for="${id}"]`).exists()) || control.attributes('aria-labelledby')
      expect(labelled, `#${id} has a label`).toBeTruthy()
    }
  })
})
