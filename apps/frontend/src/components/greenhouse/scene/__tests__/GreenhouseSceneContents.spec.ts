import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type Object3D } from 'three'
import type { GreenhouseSlot } from '@leaf-node/shared'
import { sampleGreenhouseSlot } from '@/__tests__/plantFixtures'
import { MODEL_URLS } from '@/lib/greenhouse3d/modelFiles'
import GreenhouseSceneContents from '../GreenhouseSceneContents.vue'
import { createModelLibrary } from '../modelLibrary'

const { loadModelFile, reportProblem, invalidate } = vi.hoisted(() => ({
  loadModelFile: vi.fn<(url: string) => Promise<Object3D>>(),
  reportProblem: vi.fn<(message: string, details: object) => void>(),
  invalidate: vi.fn<() => void>(),
}))
vi.mock('../loadModelFile', () => ({ loadModelFile }))
vi.mock('@/lib/monitoring', () => ({ reportProblem }))

// The canvas's context, and Cientos's controls and labels: not drawn in tests.
vi.mock('@tresjs/core', async () => {
  const { ref } = await import('vue')
  return { useTres: () => ({ invalidate, camera: ref(null) }) }
})
vi.mock('@tresjs/cientos', async () => {
  const { defineComponent, h } = await import('vue')
  return {
    OrbitControls: defineComponent(() => () => null),
    Html: defineComponent(
      (_, { slots }) =>
        () =>
          h('div', { class: 'label' }, slots.default?.()),
    ),
  }
})

/** A small model as the file would give it: a pot and leaves, named by part. */
function fakeModel(): Object3D {
  const scene = new Group()
  for (const part of ['pot', 'soil', 'leaf']) {
    scene.add(new Mesh(new BoxGeometry(0.5, 1, 0.5), new MeshStandardMaterial({ name: part })))
  }
  return scene
}

/** A model load that the test finishes when it chooses. */
function deferred() {
  let resolve!: (model: Object3D) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<Object3D>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

enableAutoUnmount(afterEach)

beforeEach(() => {
  loadModelFile.mockReset()
  reportProblem.mockReset()
  invalidate.mockReset()
  // jsdom has no 2D canvas: the scene's drawn textures come out blank.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})

function mountScene(slots: GreenhouseSlot[], { editing = false } = {}) {
  return mount(GreenhouseSceneContents, {
    props: { slots, editing, selectedSlotNumber: null, focusedSlotNumber: null, cameraKey: null },
    global: { stubs: { GreenhouseRoom: true } },
  })
}

const slotGroup = (wrapper: ReturnType<typeof mountScene>, slotNumber: number) =>
  wrapper.find(`[name="slot-${slotNumber}"]`)
const hasPlaceholder = (wrapper: ReturnType<typeof mountScene>, slotNumber: number) =>
  slotGroup(wrapper, slotNumber).find('[name="placeholder"]').exists()
const hasModel = (wrapper: ReturnType<typeof mountScene>, slotNumber: number) =>
  slotGroup(wrapper, slotNumber).find('primitive').exists()

describe('GreenhouseSceneContents: plant models', () => {
  it('shows a placeholder pot until the plant’s model loads, then the model', async () => {
    const upright = deferred()
    loadModelFile.mockReturnValue(upright.promise)
    const wrapper = mountScene([sampleGreenhouseSlot(1, 'upright')])
    await flushPromises()

    expect(hasPlaceholder(wrapper, 1)).toBe(true)
    expect(hasModel(wrapper, 1)).toBe(false)

    upright.resolve(fakeModel())
    await flushPromises()

    expect(hasPlaceholder(wrapper, 1)).toBe(false)
    expect(hasModel(wrapper, 1)).toBe(true)
    expect(invalidate).toHaveBeenCalled()
  })

  it('downloads only the models the layout uses, each once', async () => {
    loadModelFile.mockImplementation(async () => fakeModel())
    const wrapper = mountScene([
      sampleGreenhouseSlot(1, 'trailing'),
      sampleGreenhouseSlot(2, 'upright'),
      sampleGreenhouseSlot(9, 'trailing'),
    ])
    await flushPromises()

    expect(loadModelFile.mock.calls.map(([url]) => url).sort()).toEqual(
      [MODEL_URLS.trailing, MODEL_URLS.upright].sort(),
    )
    for (const slotNumber of [1, 2, 9]) expect(hasModel(wrapper, slotNumber)).toBe(true)

    // A plant placed later with a model already loaded doesn't download it again.
    await wrapper.setProps({
      slots: [sampleGreenhouseSlot(1, 'trailing'), sampleGreenhouseSlot(4, 'upright')],
    })
    await flushPromises()
    expect(loadModelFile).toHaveBeenCalledTimes(2)
    expect(hasModel(wrapper, 4)).toBe(true)
  })

  it('keeps the placeholder and reports it when a model fails to load', async () => {
    const error = new Error('404')
    loadModelFile.mockImplementation(async (url) => {
      if (url === MODEL_URLS.climbing) throw error
      return fakeModel()
    })
    const wrapper = mountScene([
      sampleGreenhouseSlot(1, 'climbing'),
      sampleGreenhouseSlot(2, 'climbing'),
      sampleGreenhouseSlot(3, 'default'),
    ])
    await flushPromises()

    expect(hasPlaceholder(wrapper, 1)).toBe(true)
    expect(hasPlaceholder(wrapper, 2)).toBe(true)
    expect(hasModel(wrapper, 3)).toBe(true)
    expect(reportProblem).toHaveBeenCalledExactlyOnceWith(expect.any(String), {
      error,
      tags: { feature: 'greenhouse-3d', reason: 'model-failed', modelKey: 'climbing' },
    })
  })

  it('frees the models’ geometry and materials when the scene closes', async () => {
    const model = fakeModel()
    loadModelFile.mockResolvedValue(model)
    const wrapper = mountScene([sampleGreenhouseSlot(1, 'clumping')])
    await flushPromises()
    const mesh = model.children[0] as Mesh
    const geometryDisposed = vi.fn<() => void>()
    const materialDisposed = vi.fn<() => void>()
    mesh.geometry.addEventListener('dispose', geometryDisposed)
    ;(mesh.material as MeshStandardMaterial).addEventListener('dispose', materialDisposed)

    wrapper.unmount()

    expect(geometryDisposed).toHaveBeenCalled()
    expect(materialDisposed).toHaveBeenCalled()
  })
})

describe('createModelLibrary', () => {
  it('gives plants sharing a model their own copies, sharing its geometry and palette materials', async () => {
    const model = fakeModel()
    loadModelFile.mockResolvedValue(model)
    const library = createModelLibrary()
    const loaded = await library.load('rosette')

    const first = library.copyFor(loaded, 0)
    const second = library.copyFor(loaded, 0)
    const other = library.copyFor(loaded, 2)

    expect(first).not.toBe(second)
    const meshes = (copy: Object3D) => copy.children as Mesh[]
    meshes(first).forEach((mesh, i) => {
      expect(mesh.geometry).toBe((model.children[i] as Mesh).geometry)
      expect(mesh.material).toBe(meshes(second)[i]!.material)
      expect(mesh.material).toBeInstanceOf(MeshStandardMaterial)
    })
    // Only the leaves change colour with the plant's variation.
    const [pot, soil, leaf] = meshes(other)
    expect(pot!.material).toBe(meshes(first)[0]!.material)
    expect(soil!.material).toBe(meshes(first)[1]!.material)
    expect(leaf!.material).not.toBe(meshes(first)[2]!.material)
    library.dispose()
  })

  it('measures each model, and its pot, from their bounding boxes', async () => {
    loadModelFile.mockResolvedValue(fakeModel())
    const library = createModelLibrary()

    const { size } = await library.load('upright')

    expect(size.height).toBeCloseTo(0.5)
    expect(size.width).toBeCloseTo(0.5)
    expect(size.depth).toBeCloseTo(0.5)
    expect(size.potWidth).toBeCloseTo(0.5)
    library.dispose()
  })
})

describe('GreenhouseSceneContents: Edit layout markers', () => {
  const markedSlots = (wrapper: ReturnType<typeof mountScene>) =>
    wrapper.findAll('[name^="empty-slot-"]').map((marker) => marker.attributes('name'))

  beforeEach(() => loadModelFile.mockImplementation(async () => fakeModel()))

  it('shows no markers outside Edit layout', async () => {
    const wrapper = mountScene([sampleGreenhouseSlot(1, 'upright')])
    await flushPromises()

    expect(markedSlots(wrapper)).toEqual([])
  })

  it('shows a "+" marker on each empty slot in Edit layout, and none on placed plants', async () => {
    const wrapper = mountScene(
      [sampleGreenhouseSlot(1, 'upright'), sampleGreenhouseSlot(8, 'trailing')],
      { editing: true },
    )
    await flushPromises()

    expect(markedSlots(wrapper)).toEqual(
      [2, 3, 4, 5, 6, 7, 9, 10, 11, 12].map((n) => `empty-slot-${n}`),
    )

    // Placing a plant takes its slot's marker away.
    await wrapper.setProps({
      slots: [sampleGreenhouseSlot(1, 'upright'), sampleGreenhouseSlot(2, 'upright')],
    })
    expect(markedSlots(wrapper)).not.toContain('empty-slot-2')
    expect(markedSlots(wrapper)).toContain('empty-slot-8')
  })

  it('asks to add a plant when a marker is clicked', async () => {
    const wrapper = mountScene([], { editing: true })
    await flushPromises()

    await wrapper.get('[name="empty-slot-5"] [name="hit-area"]').trigger('click')

    expect(wrapper.emitted('add')).toEqual([[5]])
  })
})
