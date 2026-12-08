import { describe, expect, it, vi } from 'vitest'
import {
  canCreateWebGLContext,
  chooseGreenhouseView,
  readRememberedView,
  rememberView,
} from '../view'

/** A canvas whose getContext answers as given, for each context type asked for. */
function canvasWith(contexts: Partial<Record<string, unknown>>) {
  return () =>
    ({ getContext: (type: string) => contexts[type] ?? null }) as unknown as HTMLCanvasElement
}

describe('canCreateWebGLContext', () => {
  it('is true with WebGL 2, and releases the test context', () => {
    const loseContext = vi.fn<() => void>()
    const gl = { getExtension: () => ({ loseContext }) }

    expect(canCreateWebGLContext(canvasWith({ webgl2: gl }))).toBe(true)
    expect(loseContext).toHaveBeenCalledOnce()
  })

  it('falls back to WebGL 1', () => {
    expect(canCreateWebGLContext(canvasWith({ webgl: { getExtension: () => null } }))).toBe(true)
  })

  it('is false without either, or when creating the context throws', () => {
    expect(canCreateWebGLContext(canvasWith({}))).toBe(false)
    expect(
      canCreateWebGLContext(() => {
        throw new Error('blocked')
      }),
    ).toBe(false)
  })
})

describe('chooseGreenhouseView', () => {
  const withWebGL = () => true
  const withoutWebGL = () => false

  it('uses the List view when the address asks for it, without checking WebGL', () => {
    const webglAvailable = vi.fn<() => boolean>(withWebGL)
    expect(chooseGreenhouseView({ forceList: true, webglAvailable, remembered: '3d' })).toEqual({
      view: 'list',
      fallback: null,
    })
    expect(webglAvailable).not.toHaveBeenCalled()
  })

  it('uses the List view, as a fallback, without WebGL', () => {
    expect(
      chooseGreenhouseView({ forceList: false, webglAvailable: withoutWebGL, remembered: '3d' }),
    ).toEqual({ view: 'list', fallback: 'no-webgl' })
  })

  it('otherwise uses the remembered choice', () => {
    expect(
      chooseGreenhouseView({ forceList: false, webglAvailable: withWebGL, remembered: 'list' }),
    ).toEqual({ view: 'list', fallback: null })
    expect(
      chooseGreenhouseView({ forceList: false, webglAvailable: withWebGL, remembered: '3d' }),
    ).toEqual({ view: '3d', fallback: null })
  })

  it('defaults to 3D', () => {
    expect(
      chooseGreenhouseView({ forceList: false, webglAvailable: withWebGL, remembered: null }),
    ).toEqual({ view: '3d', fallback: null })
  })
})

describe('the remembered view', () => {
  function memoryStorage() {
    const items = new Map<string, string>()
    return {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    }
  }

  it('remembers the last choice', () => {
    const storage = memoryStorage()
    expect(readRememberedView(() => storage)).toBeNull()

    rememberView('list', () => storage)
    expect(readRememberedView(() => storage)).toBe('list')
    rememberView('3d', () => storage)
    expect(readRememberedView(() => storage)).toBe('3d')
  })

  it('ignores anything else stored under its key', () => {
    const storage = memoryStorage()
    storage.setItem('leaf-node:greenhouse-view', 'vr')
    expect(readRememberedView(() => storage)).toBeNull()
  })

  it('never breaks the page when storage is unavailable', () => {
    const blocked = () => {
      throw new Error('SecurityError')
    }
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }

    expect(readRememberedView(blocked)).toBeNull()
    expect(() => rememberView('list', blocked)).not.toThrow()
    expect(() => rememberView('list', () => full)).not.toThrow()
  })
})
