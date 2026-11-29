import { useEffect, useRef } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'

/** Pad cells painted, across and down; the canvas is scaled up smoothly, as its colours change slowly. */
const CELLS = [44, 28]

const KEY_STEP = 0.05

/**
 * Sleeve's pad: a field of colour with a cursor on the picked place. `x` and `y` run 0 to 1 from the top left;
 * a pick may lie beyond them. `colorAt` gives a place's CSS colour, and the pad is painted again when it changes.
 */
export function Pad({
  label,
  x,
  y,
  colorAt,
  onPick,
}: {
  label: string
  x: number
  y: number
  colorAt: (x: number, y: number) => string
  onPick: (x: number, y: number) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const context = canvas.current?.getContext('2d')
    if (!context) return
    const [across, down] = CELLS
    for (let j = 0; j < down; j++) {
      for (let i = 0; i < across; i++) {
        context.fillStyle = colorAt((i + 0.5) / across, (j + 0.5) / down)
        context.fillRect(i, j, 1, 1)
      }
    }
  }, [colorAt])

  function pick(event: PointerEvent) {
    // The canvas, not the pad: the pad's box includes its border.
    const rect = canvas.current!.getBoundingClientRect()
    onPick((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height)
  }

  function step(event: KeyboardEvent) {
    const [across, down] = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key] ?? []
    if (across === undefined) return
    event.preventDefault()
    onPick(x + across * KEY_STEP, y + down * KEY_STEP)
  }

  return (
    <div
      role="application"
      aria-label={label}
      tabIndex={0}
      className="sl-color-pad"
      // Captured, so a drag past the pad keeps picking, held at its edge.
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        pick(event)
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) pick(event)
      }}
      onKeyDown={step}
    >
      <canvas ref={canvas} width={CELLS[0]} height={CELLS[1]} className="block size-full" />
      <span className="sl-color-cursor" style={{ left: `${x * 100}%`, top: `${y * 100}%` }} />
    </div>
  )
}
