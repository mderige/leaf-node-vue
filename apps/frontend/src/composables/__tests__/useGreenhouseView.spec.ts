import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useGreenhouseView } from '../useGreenhouseView'

const { reportProblem } = vi.hoisted(() => ({
  reportProblem: vi.fn<(message: string, details: object) => void>(),
}))
vi.mock('@/lib/monitoring', () => ({ reportProblem }))

const NOTICE = '3D isn’t available on this device, so we’re showing the List view.'

beforeEach(() => {
  localStorage.clear()
  reportProblem.mockReset()
})

describe('useGreenhouseView', () => {
  it('opens in 3D by default, with no notice', () => {
    const { view, can3d, notice } = useGreenhouseView({ forceList: false, detectWebGL: () => true })

    expect(view.value).toBe('3d')
    expect(can3d.value).toBe(true)
    expect(notice.value).toBeNull()
  })

  it('remembers the collector’s choice for next time', () => {
    useGreenhouseView({ forceList: false, detectWebGL: () => true }).choose('list')

    expect(useGreenhouseView({ forceList: false, detectWebGL: () => true }).view.value).toBe('list')
  })

  it('opens in the List view for ?view=list without checking WebGL, and can still switch to 3D', () => {
    const detectWebGL = vi.fn<() => boolean>(() => true)
    const { view, notice, choose } = useGreenhouseView({ forceList: true, detectWebGL })

    expect(view.value).toBe('list')
    expect(notice.value).toBeNull()
    expect(detectWebGL).not.toHaveBeenCalled()

    choose('3d')
    expect(view.value).toBe('3d')
  })

  it('uses the List view without WebGL, says why, and reports it', () => {
    localStorage.setItem('leaf-node:greenhouse-view', '3d')
    const { view, can3d, notice, choose } = useGreenhouseView({
      forceList: false,
      detectWebGL: () => false,
    })

    expect(view.value).toBe('list')
    expect(can3d.value).toBe(false)
    expect(notice.value).toBe(NOTICE)
    expect(reportProblem).toHaveBeenCalledWith(expect.any(String), {
      error: undefined,
      tags: { feature: 'greenhouse-3d', reason: 'no-webgl' },
    })

    choose('3d')
    expect(view.value).toBe('list')
  })

  it.each(['bundle-failed', 'start-failed', 'context-lost'] as const)(
    'falls back to the List view when 3D fails: %s',
    (reason) => {
      const { view, can3d, notice, fallBack, show } = useGreenhouseView({
        forceList: false,
        detectWebGL: () => true,
      })
      const error = new Error('broken')

      fallBack(reason, error)

      expect(view.value).toBe('list')
      expect(can3d.value).toBe(false)
      expect(notice.value).toBe(NOTICE)
      expect(reportProblem).toHaveBeenCalledWith(expect.any(String), {
        error,
        tags: { feature: 'greenhouse-3d', reason },
      })
      // It stays on the List view for the rest of the visit.
      show('3d')
      expect(view.value).toBe('list')
    },
  )

  it('reports only the first failure', () => {
    const { fallBack } = useGreenhouseView({ forceList: false, detectWebGL: () => true })

    fallBack('start-failed')
    fallBack('context-lost')

    expect(reportProblem).toHaveBeenCalledOnce()
  })

  it('doesn’t remember an automatic fallback as the collector’s choice', () => {
    useGreenhouseView({ forceList: false, detectWebGL: () => true }).fallBack('context-lost')

    expect(useGreenhouseView({ forceList: false, detectWebGL: () => true }).view.value).toBe('3d')
  })

  it('shows a view for now without remembering it', () => {
    useGreenhouseView({ forceList: false, detectWebGL: () => true }).show('list')

    expect(useGreenhouseView({ forceList: false, detectWebGL: () => true }).view.value).toBe('3d')
  })
})
