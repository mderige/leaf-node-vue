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
  modelKey: 'climbing',
}
const pothos: GreenhousePlant = {
  ...thai,
  id: '00000000-0000-4000-8000-000000000002',
  displayName: 'Pothos',
  cultivar: null,
  coverPhotoUrl: null,
  modelKey: 'climbing',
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
  it('lays the slots out as one shelf: a top and a bottom row of 6, in slot order', () => {
    const wrapper = mountShelves(false)

    expect(wrapper.findAll('h2').map((heading) => heading.text())).toEqual([
      'Top shelf',
      'Bottom shelf',
    ])
    const rows = wrapper.findAll('ul')
    expect(rows.map((row) => row.attributes('data-tier'))).toEqual(['top', 'bottom'])
    expect(
      rows.map((row) =>
        row.findAll('[data-slot-number]').map((slot) => slot.attributes('data-slot-number')),
      ),
    ).toEqual([
      ['1', '2', '3', '4', '5', '6'],
      ['7', '8', '9', '10', '11', '12'],
    ])
    // Each card shows its spot along the row.
    expect(wrapper.get('[data-slot-number="2"]').text()).toContain('Spot 2')
    expect(wrapper.get('[data-slot-number="11"]').text()).toContain('Spot 5')
  })

  it('names every slot by its shelf, spot and plant, or as empty', () => {
    const wrapper = mountShelves(false)

    expect(slotNames(wrapper)).toEqual([
      [1, 'Top shelf, spot 1, empty'],
      [2, "Top shelf, spot 2, Monstera 'Thai Constellation'"],
      [3, 'Top shelf, spot 3, empty'],
      [4, 'Top shelf, spot 4, empty'],
      [5, 'Top shelf, spot 5, empty'],
      [6, 'Top shelf, spot 6, empty'],
      [7, 'Bottom shelf, spot 1, empty'],
      [8, 'Bottom shelf, spot 2, empty'],
      [9, 'Bottom shelf, spot 3, empty'],
      [10, 'Bottom shelf, spot 4, empty'],
      [11, 'Bottom shelf, spot 5, Pothos'],
      [12, 'Bottom shelf, spot 6, empty'],
    ])
  })

  it('outside Edit layout, lets the keyboard reach each placed plant to open its panel', async () => {
    const wrapper = mountShelves(false, 11)

    expect(controls(wrapper)).toEqual([
      "Top shelf, spot 2, Monstera 'Thai Constellation'",
      'Bottom shelf, spot 5, Pothos',
    ])
    const pothosButton = wrapper.get('button[aria-label="Bottom shelf, spot 5, Pothos"]')
    expect(pothosButton.attributes('aria-pressed')).toBe('true')

    await wrapper
      .get(`button[aria-label="Top shelf, spot 2, Monstera 'Thai Constellation'"]`)
      .trigger('click')
    expect(wrapper.emitted('select')).toEqual([[2]])
  })

  it('in Edit layout, lets the keyboard reach every empty slot and every Remove button', async () => {
    const wrapper = mountShelves(true)

    expect(controls(wrapper)).toEqual([
      'Top shelf, spot 1, empty. Add a plant',
      "Remove Monstera 'Thai Constellation' from top shelf, spot 2",
      'Top shelf, spot 3, empty. Add a plant',
      'Top shelf, spot 4, empty. Add a plant',
      'Top shelf, spot 5, empty. Add a plant',
      'Top shelf, spot 6, empty. Add a plant',
      'Bottom shelf, spot 1, empty. Add a plant',
      'Bottom shelf, spot 2, empty. Add a plant',
      'Bottom shelf, spot 3, empty. Add a plant',
      'Bottom shelf, spot 4, empty. Add a plant',
      'Remove Pothos from bottom shelf, spot 5',
      'Bottom shelf, spot 6, empty. Add a plant',
    ])
    // A placed plant's group still says where it is and which plant it is.
    expect(slotNames(wrapper)[1]).toEqual([2, "Top shelf, spot 2, Monstera 'Thai Constellation'"])

    await wrapper.get('button[aria-label="Top shelf, spot 4, empty. Add a plant"]').trigger('click')
    await wrapper
      .get('button[aria-label="Remove Pothos from bottom shelf, spot 5"]')
      .trigger('click')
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
