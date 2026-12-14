import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Greenhouse } from '@leaf-node/shared'
import { sampleGreenhouseSlot } from '@/__tests__/plantFixtures'
import { MODEL_URLS } from '@/lib/greenhouse3d/modelFiles'
import { resetPrefetchedModelFiles } from '@/lib/greenhouse3d/prefetch'
import AppHeader from '../AppHeader.vue'

const { fetchGreenhouse, sceneImported } = vi.hoisted(() => ({
  fetchGreenhouse: vi.fn<() => Promise<Greenhouse>>(),
  sceneImported: vi.fn<() => void>(),
}))
vi.mock('@/api/greenhouse', () => ({
  fetchGreenhouse,
  putGreenhouseLayout: vi.fn<() => Promise<never>>(),
}))
// The 3D bundle: counts the prefetch's import instead of loading Three.js.
vi.mock('@/components/greenhouse/scene/GreenhouseScene.vue', () => {
  sceneImported()
  return { default: {} }
})

// Signed in: the Show blocks (sign-in buttons, user menu) render nothing here.
vi.mock('@clerk/vue', async () => {
  const { defineComponent, ref } = await import('vue')
  const nothing = defineComponent(() => () => null)
  return {
    useAuth: () => ({ isSignedIn: ref(true), userId: ref('user_1') }),
    Show: nothing,
    SignInButton: nothing,
    SignUpButton: nothing,
  }
})

const greenhouse: Greenhouse = {
  isPublic: false,
  version: 3,
  slots: [
    sampleGreenhouseSlot(1, 'trailing'),
    sampleGreenhouseSlot(2, 'upright'),
    sampleGreenhouseSlot(7, 'trailing'),
  ],
}

/** Whether the device can hover, as `(any-hover: hover)` reports it. */
let canHover = true

enableAutoUnmount(afterEach)

beforeEach(() => {
  setActivePinia(createPinia())
  fetchGreenhouse.mockReset().mockResolvedValue(greenhouse)
  canHover = true
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: canHover, media: query }))
  resetPrefetchedModelFiles()
  document.head.querySelectorAll('link[rel="prefetch"]').forEach((link) => link.remove())
})
afterEach(() => vi.unstubAllGlobals())

async function mountHeader() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['discover', 'collection', 'greenhouse', 'inbox'].map((name) => ({
      path: `/${name}`,
      name,
      component: { render: () => null },
    })),
  })
  await router.push('/discover')
  const wrapper = mount(AppHeader, {
    global: { plugins: [router], stubs: { UserMenu: true } },
  })
  const link = (label: string) => {
    const found = wrapper.findAll('nav a').find((a) => a.text().includes(label))
    if (!found) throw new Error(`No ${label} link`)
    return found
  }
  return { wrapper, link }
}

const prefetchedUrls = () =>
  [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="prefetch"]')].map((link) =>
    link.getAttribute('href'),
  )

describe('AppHeader: prefetching the 3D greenhouse', () => {
  it('fetches the 3D bundle and only the layout’s models, each once, on hovering the link', async () => {
    const { link } = await mountHeader()

    await link('My Greenhouse').trigger('pointerenter', { pointerType: 'mouse' })
    await flushPromises()

    expect(sceneImported).toHaveBeenCalled()
    expect(fetchGreenhouse).toHaveBeenCalledOnce()
    expect(prefetchedUrls()).toEqual([MODEL_URLS.trailing, MODEL_URLS.upright])

    await link('My Greenhouse').trigger('pointerenter', { pointerType: 'mouse' })
    await flushPromises()
    expect(fetchGreenhouse).toHaveBeenCalledOnce()
    expect(prefetchedUrls()).toHaveLength(2)
  })

  it('prefetches when the link gets keyboard focus', async () => {
    const { link } = await mountHeader()

    await link('My Greenhouse').trigger('focus')
    await flushPromises()

    expect(prefetchedUrls()).toEqual([MODEL_URLS.trailing, MODEL_URLS.upright])
  })

  it('uses the greenhouse already loaded instead of fetching it again', async () => {
    const { useGreenhouseStore } = await import('@/stores/greenhouse')
    await useGreenhouseStore().load()
    fetchGreenhouse.mockClear()
    const { link } = await mountHeader()

    await link('My Greenhouse').trigger('focus')
    await flushPromises()

    expect(fetchGreenhouse).not.toHaveBeenCalled()
    expect(prefetchedUrls()).toEqual([MODEL_URLS.trailing, MODEL_URLS.upright])
  })

  it('does nothing for a touch', async () => {
    const { link } = await mountHeader()

    await link('My Greenhouse').trigger('pointerenter', { pointerType: 'touch' })
    await flushPromises()

    expect(fetchGreenhouse).not.toHaveBeenCalled()
    expect(prefetchedUrls()).toEqual([])
  })

  it('does nothing on a touch-only device', async () => {
    canHover = false
    const { link } = await mountHeader()

    await link('My Greenhouse').trigger('focus')
    await flushPromises()

    expect(fetchGreenhouse).not.toHaveBeenCalled()
    expect(prefetchedUrls()).toEqual([])
  })

  it('does nothing for the other links', async () => {
    const { link } = await mountHeader()

    await link('My Collection').trigger('pointerenter', { pointerType: 'mouse' })
    await link('Discover').trigger('focus')
    await flushPromises()

    expect(fetchGreenhouse).not.toHaveBeenCalled()
    expect(prefetchedUrls()).toEqual([])
  })
})
