import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import type { GreenhousePlant, GreenhouseSlot } from '@leaf-node/shared'
import { monstera } from '@/__tests__/plantFixtures'
import GreenhouseShelves from '../GreenhouseShelves.vue'

// Placed plants' cover photos renew the Clerk session if they fail to load.
vi.mock('@clerk/vue', () => ({ getToken: async () => null }))

const thai: GreenhousePlant = {
  id: '00000000-0000-4000-8000-000000000001',
  displayName: "Monstera 'Thai Constellation'",
  species: monstera,
  cultivar: { id: '00000000-0000-4000-8000-0000000000c1', name: 'Thai Constellation' },
  growthStage: 'juvenile',
  coverPhotoUrl: '/api/plants/1/photos/1/file',
}
const pothos: GreenhousePlant = {
  ...thai,
  id: '00000000-0000-4000-8000-000000000002',
  displayName: 'Pothos',
  cultivar: null,
  coverPhotoUrl: null,
}

const placed: GreenhouseSlot[] = [
  { slotNumber: 2, rotationStep: 0, plant: thai },
  { slotNumber: 11, rotationStep: 5, plant: pothos },
]

function mountShelves(editing: boolean, selectedSlotNumber: number | null = null) {
  return mount(GreenhouseShelves, {
    props: {
      slotsByNumber: new Map(placed.map((slot) => [slot.slotNumber, slot])),
      editing,
      selectedSlotNumber,
    },
  })
}
type Shelves = ReturnType<typeof mountShelves>

/** Each slot's accessible name, by slot number, in page order. */
function slotNames(wrapper: Shelves) {
  return wrapper.findAll('[data-slot-number]').map((slot) => {
    const named = slot.attributes('aria-label') ? slot : slot.find('[aria-label]')
    return [Number(slot.attributes('data-slot-number')), named.attributes('aria-label')]
  })
}

/** The focusable controls, in tab order, by accessible name. */
function controls(wrapper: Shelves) {
  return wrapper.findAll('button').map((button) => button.attributes('aria-label'))
}

enableAutoUnmount(afterEach)

describe('GreenhouseShelves', () => {
  it('lays the slots out as two shelving units of two tiers of three', () => {
    const wrapper = mountShelves(false)

    const units = wrapper.findAll('section')
    expect(units.map((unit) => unit.find('h2').text())).toEqual([
      'Left shelving unit',
      'Right shelving unit',
    ])
    const tiers = wrapper.findAll('ul')
    expect(tiers.map((tier) => tier.attributes('aria-label'))).toEqual([
      'Left shelving unit, Upper tier',
      'Left shelving unit, Lower tier',
      'Right shelving unit, Upper tier',
      'Right shelving unit, Lower tier',
    ])
    expect(
      tiers.map((tier) =>
        tier.findAll('[data-slot-number]').map((slot) => slot.attributes('data-slot-number')),
      ),
    ).toEqual([
      ['1', '2', '3'],
      ['4', '5', '6'],
      ['7', '8', '9'],
      ['10', '11', '12'],
    ])
  })

  it('names every slot by its shelf and plant, or as empty', () => {
    const wrapper = mountShelves(false)

    expect(slotNames(wrapper)).toEqual([
      [1, 'Shelf 1, empty'],
      [2, "Shelf 2, Monstera 'Thai Constellation'"],
      [3, 'Shelf 3, empty'],
      [4, 'Shelf 4, empty'],
      [5, 'Shelf 5, empty'],
      [6, 'Shelf 6, empty'],
      [7, 'Shelf 7, empty'],
      [8, 'Shelf 8, empty'],
      [9, 'Shelf 9, empty'],
      [10, 'Shelf 10, empty'],
      [11, 'Shelf 11, Pothos'],
      [12, 'Shelf 12, empty'],
    ])
  })

  it('outside Edit layout, lets the keyboard reach each placed plant to open its panel', async () => {
    const wrapper = mountShelves(false, 11)

    expect(controls(wrapper)).toEqual([
      "Shelf 2, Monstera 'Thai Constellation'",
      'Shelf 11, Pothos',
    ])
    const pothosButton = wrapper.get('button[aria-label="Shelf 11, Pothos"]')
    expect(pothosButton.attributes('aria-pressed')).toBe('true')

    await wrapper
      .get(`button[aria-label="Shelf 2, Monstera 'Thai Constellation'"]`)
      .trigger('click')
    expect(wrapper.emitted('select')).toEqual([[2]])
  })

  it('in Edit layout, lets the keyboard reach every empty slot and every Remove button', async () => {
    const wrapper = mountShelves(true)

    expect(controls(wrapper)).toEqual([
      'Shelf 1, empty. Add a plant',
      "Remove Monstera 'Thai Constellation' from shelf 2",
      'Shelf 3, empty. Add a plant',
      'Shelf 4, empty. Add a plant',
      'Shelf 5, empty. Add a plant',
      'Shelf 6, empty. Add a plant',
      'Shelf 7, empty. Add a plant',
      'Shelf 8, empty. Add a plant',
      'Shelf 9, empty. Add a plant',
      'Shelf 10, empty. Add a plant',
      'Remove Pothos from shelf 11',
      'Shelf 12, empty. Add a plant',
    ])
    // A placed plant's group still says which shelf and plant it is.
    expect(slotNames(wrapper)[1]).toEqual([2, "Shelf 2, Monstera 'Thai Constellation'"])

    await wrapper.get('button[aria-label="Shelf 4, empty. Add a plant"]').trigger('click')
    await wrapper.get('button[aria-label="Remove Pothos from shelf 11"]').trigger('click')
    expect(wrapper.emitted('add')).toEqual([[4]])
    expect(wrapper.emitted('remove')).toEqual([[11]])
  })

  it("shows placed plants' cover photos, or a placeholder without one", () => {
    const wrapper = mountShelves(false)

    const thaiSlot = wrapper.get('[data-slot-number="2"]')
    expect(thaiSlot.get('img').attributes('src')).toBe(thai.coverPhotoUrl)
    expect(thaiSlot.text()).toContain("Monstera 'Thai Constellation'")
    expect(wrapper.get('[data-slot-number="11"]').find('img').exists()).toBe(false)
  })
})
