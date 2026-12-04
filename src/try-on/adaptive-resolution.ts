import type * as THREE from 'three/webgpu'

/** The pixel ratio while settled; above 2 the extra pixels cost more than they show. */
const MAX_PIXEL_RATIO = 2
/** Without a draw for this long, in milliseconds, the view has settled. */
const SETTLE = 200
/** Milliseconds from submitting a frame until the GPU finishes it, above which a moving view lowers its resolution. */
const FRAME_BUDGET = 12
/** Of the frame budget: below it, a moving view raises its resolution again. */
const HEADROOM = 0.6
/** The lowest share of the full pixel ratio, along each edge. */
const MIN_SCALE = 0.5
const STEP = 0.8
/** In milliseconds; longer frame times are shader compiles, not frames. */
const MAX_SAMPLE = 250

/**
 * Lowers the resolution while the view moves, only as far as this device needs to keep up,
 * and draws once at full resolution when it settles. Each move starts at the scale the last one ended at.
 * Only on WebGPU, which reports when the GPU finishes a frame; the WebGL fallback keeps full resolution.
 */
export function createAdaptiveResolution(renderer: THREE.WebGPURenderer, onSettle: () => void) {
  const { device } = renderer.backend as { device?: GPUDevice }
  /** 1 while settled. */
  let scale = 1
  /** The scale the last move ended at. */
  let learned = 1
  /** The scale of the frame on screen, which a frame finishing since may have changed `scale` from. */
  let shown = 1
  let settled = true
  let lastDraw = -Infinity
  let settleTimer: ReturnType<typeof setTimeout> | undefined

  function settle() {
    if (settled) return
    settled = true
    learned = scale
    scale = 1
    if (shown === 1) return
    // Timers can fire a little before `performance.now()` says SETTLE has passed; this draw must not start a move.
    lastDraw = -Infinity
    onSettle()
  }

  function measured(ms: number, at: number) {
    // A frame drawn at another scale says nothing about this one.
    if (settled || at !== scale || ms > MAX_SAMPLE) return
    if (ms > FRAME_BUDGET) scale = Math.max(MIN_SCALE, scale * STEP)
    else if (ms < FRAME_BUDGET * HEADROOM) scale = Math.min(1, scale / STEP)
  }

  return {
    /** For the draw about to happen. */
    pixelRatio() {
      if (settled && performance.now() - lastDraw < SETTLE) {
        settled = false
        scale = learned
      }
      return Math.min(devicePixelRatio, MAX_PIXEL_RATIO) * scale
    },
    /** Right after the draw is submitted. */
    drawn() {
      if (!device) return
      const start = (lastDraw = performance.now())
      const at = (shown = scale)
      device.queue.onSubmittedWorkDone().then(() => measured(performance.now() - start, at))
      clearTimeout(settleTimer)
      settleTimer = setTimeout(settle, SETTLE)
    },
    dispose() {
      clearTimeout(settleTimer)
    },
  }
}
