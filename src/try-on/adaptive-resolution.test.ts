import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type * as THREE from 'three/webgpu'
import { createAdaptiveResolution } from './adaptive-resolution'

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('devicePixelRatio', 3)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('a single draw is at the full pixel ratio, at most 2', () => {
  const resolution = createAdaptiveResolution(gpu().renderer, () => {})

  expect(resolution.pixelRatio()).toBe(2)
})

test('slow frames while the view moves lower the resolution, to half at most', async () => {
  const { draws } = gpu()

  expect(await draws([20, 20, 20, 20, 20, 20, 20, 20])).toEqual([2, 2, 1.6, 1.28, 1.024, 1, 1, 1])
})

test('fast frames while the view moves raise the resolution again, and frames near the budget keep it', async () => {
  const { draws } = gpu()

  expect(await draws([20, 20, 20, 10, 10, 5, 5, 5, 5])).toEqual([2, 2, 1.6, 1.28, 1.28, 1.28, 1.6, 2, 2])
})

test('a settled view draws once more at the full pixel ratio, even when the timer fires a little early', async () => {
  const { renderer, draws } = gpu()
  const settledRatios: number[] = []
  const resolution = createAdaptiveResolution(renderer, () => {
    // As if the timer fired 1 ms before `performance.now()` shows the settle time has passed.
    const now = performance.now()
    vi.spyOn(performance, 'now').mockReturnValue(now - 1)
    settledRatios.push(resolution.pixelRatio())
    resolution.drawn()
    vi.mocked(performance.now).mockRestore()
  })
  await draws([20, 20, 20], resolution)

  vi.advanceTimersByTime(1000)

  expect(settledRatios).toEqual([2])
})

test('a settled view draws again when its last frame was below full resolution, though the scale since rose', async () => {
  const { renderer, draws } = gpu()
  const onSettle = vi.fn()
  const resolution = createAdaptiveResolution(renderer, onSettle)
  // The last frame is drawn at ×0.8, and finishes fast enough to raise the scale back to ×1.
  await draws([20, 20, 5], resolution)

  vi.advanceTimersByTime(1000)

  expect(onSettle).toHaveBeenCalledOnce()
})

test('a move starts, from its second draw, at the resolution the last move ended at', async () => {
  const { renderer, draws } = gpu()
  const resolution = createAdaptiveResolution(renderer, () => {})
  await draws([20, 20, 20], resolution)
  vi.advanceTimersByTime(1000)

  expect(await draws([10, 10], resolution)).toEqual([2, 1.28])
})

test('without WebGPU, which cannot tell when a frame is finished, the resolution stays full', async () => {
  const resolution = createAdaptiveResolution({ backend: {} } as unknown as THREE.WebGPURenderer, () => {})
  const ratios: number[] = []
  for (let i = 0; i < 4; i++) {
    ratios.push(resolution.pixelRatio())
    resolution.drawn()
    vi.advanceTimersByTime(50)
  }

  expect(ratios).toEqual([2, 2, 2, 2])
})

test('frame times over 250 ms are shader compiles, not frames, and change nothing', async () => {
  const { renderer, complete, finish } = gpu()
  const resolution = createAdaptiveResolution(renderer, () => {})
  resolution.pixelRatio()
  resolution.drawn()
  await finish(10)
  // The move keeps drawing while its first frame compiles.
  for (let i = 0; i < 3; i++) {
    resolution.pixelRatio()
    resolution.drawn()
    vi.advanceTimersByTime(100)
  }
  await complete()

  expect(resolution.pixelRatio()).toBe(2)
})

test('a frame drawn before the last change of resolution changes nothing', async () => {
  const { renderer, finish } = gpu()
  const resolution = createAdaptiveResolution(renderer, () => {})
  resolution.pixelRatio()
  resolution.drawn()
  await finish(20)
  // Two frames in flight at once, both slow: only the first lowers the resolution.
  resolution.pixelRatio()
  resolution.drawn()
  resolution.pixelRatio()
  resolution.drawn()
  await finish(20)
  await finish(0)

  expect(resolution.pixelRatio()).toBe(1.6)
})

test('a disposed view does not draw when it settles', async () => {
  const { renderer, draws } = gpu()
  const onSettle = vi.fn()
  const resolution = createAdaptiveResolution(renderer, onSettle)
  await draws([20, 20, 20], resolution)

  resolution.dispose()
  vi.advanceTimersByTime(1000)

  expect(onSettle).not.toHaveBeenCalled()
})

/** A WebGPU renderer whose frames the test finishes by hand, each after `ms`. */
function gpu() {
  const pending: (() => void)[] = []
  const device = { queue: { onSubmittedWorkDone: () => new Promise<void>((resolve) => pending.push(resolve)) } }
  const renderer = { backend: { device } } as unknown as THREE.WebGPURenderer
  /** The GPU finishes the oldest frame in flight. */
  async function complete() {
    pending.shift()?.()
    await Promise.resolve()
  }
  async function finish(ms: number) {
    vi.advanceTimersByTime(ms)
    await complete()
  }
  return {
    renderer,
    complete,
    finish,
    /** Draws once per frame time, each right after the last finishes; the pixel ratio of each, to 3 places. */
    async draws(frameTimes: number[], resolution = createAdaptiveResolution(renderer, () => {})) {
      const ratios: number[] = []
      for (const ms of frameTimes) {
        ratios.push(Number(resolution.pixelRatio().toFixed(3)))
        resolution.drawn()
        await finish(ms)
      }
      return ratios
    },
  }
}
