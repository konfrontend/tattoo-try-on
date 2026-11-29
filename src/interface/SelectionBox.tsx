import { useLayoutEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'
import type { Box, Decal, Flip, Transform } from '../try-on'
import { FlipButtons } from './FlipButtons'

/**
 * How far inside the canvas the box is held, in CSS pixels, so what hangs on it stays in reach and clear of the canvas's
 * own tools: an edge and a target of those at the top and bottom, then a gap; above the box, a target and a gap for its
 * buttons; past the grip's corner, half a target. Each side then rounds to whole edges and gaps.
 */
const INSETS = { top: 128, right: 40, bottom: 94, left: 16 }
/** The tool row keeps this far from the canvas's sides, in CSS pixels. */
const ROW_EDGE = 16

// U+FE0E keeps iOS from drawing the glyph as emoji.
const DELETE = '\u232B\uFE0E'

function clamp(value: number, low: number, high: number) {
  return Math.min(Math.max(value, low), Math.max(low, high))
}

/** The part of the box inside the canvas less the insets. */
function holdInside(box: Box, width: number, height: number): Box {
  const left = clamp(box.x, INSETS.left, width - INSETS.right)
  const right = clamp(box.x + box.width, INSETS.left, width - INSETS.right)
  const top = clamp(box.y, INSETS.top, height - INSETS.bottom)
  const bottom = clamp(box.y + box.height, INSETS.top, height - INSETS.bottom)
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/** One drag scales and turns the Decal at once, about the centre of its whole box, past the canvas's edge included. */
function Grip({ box: boxRef, frame, transform, onTransform }: { box: RefObject<Box | null>; frame: RefObject<HTMLDivElement | null>; transform: Transform; onTransform: (transform: Transform) => void }) {
  const start = useRef<{ centre: { x: number; y: number }; distance: number; angle: number; from: Transform } | null>(null)
  const polar = (event: ReactPointerEvent, centre: { x: number; y: number }) => ({
    distance: Math.hypot(event.clientX - centre.x, event.clientY - centre.y),
    angle: Math.atan2(event.clientY - centre.y, event.clientX - centre.x),
  })
  return (
    <button
      aria-label="scale and turn the selected design"
      className="absolute top-full left-full size-target -translate-1/2 cursor-grab touch-none p-[calc((var(--spacing-target)-var(--spacing-swatch))/2)] active:cursor-grabbing"
      onPointerDown={(event) => {
        const box = boxRef.current
        if (!box) return
        event.currentTarget.setPointerCapture(event.pointerId)
        // The box is placed inside the canvas frame's border.
        const canvas = frame.current!.parentElement!
        const { left, top } = canvas.getBoundingClientRect()
        const centre = { x: left + canvas.clientLeft + box.x + box.width / 2, y: top + canvas.clientTop + box.y + box.height / 2 }
        start.current = { centre, ...polar(event, centre), from: transform }
      }}
      onPointerMove={(event) => {
        const begun = start.current
        if (!begun || !event.currentTarget.hasPointerCapture(event.pointerId)) return
        const now = polar(event, begun.centre)
        // Screen angles grow clockwise, as y points down; the Transform's grow counter-clockwise.
        onTransform({ scale: (begun.from.scale * now.distance) / Math.max(1, begun.distance), angle: begun.from.angle - (now.angle - begun.angle) })
      }}
      onPointerUp={() => (start.current = null)}
      onPointerCancel={() => (start.current = null)}
    >
      <span className="sl-slider-face block size-full" />
    </button>
  )
}

/**
 * The Selected Decal's box, held inside the canvas, with the flips and delete on its top edge and the grip on its
 * bottom right corner. `placeRef` receives the Try-on's box after each draw; it is written to the element, not to state,
 * as it changes on every frame of a drag or an orbit.
 */
export function SelectionBox({
  placeRef,
  decal,
  onFlip,
  onDelete,
  onTransform,
}: {
  placeRef: RefObject<((box: Box | null) => void) | null>
  decal: Decal | undefined
  onFlip: (axis: keyof Flip) => void
  onDelete: () => void
  onTransform: (transform: Transform) => void
}) {
  const frame = useRef<HTMLDivElement>(null)
  const row = useRef<HTMLDivElement>(null)
  /** The Try-on's last box, before it is held inside the canvas. */
  const box = useRef<Box | null>(null)

  useLayoutEffect(() => {
    placeRef.current = (next) => {
      box.current = next
      const element = frame.current
      if (!element) return
      element.hidden = next === null
      if (!next) return
      const canvas = element.parentElement!
      const { x, y, width, height } = holdInside(next, canvas.clientWidth, canvas.clientHeight)
      Object.assign(element.style, { translate: `${x}px ${y}px`, width: `${width}px`, height: `${height}px` })
      // Centred on the box, but slid back onto the canvas when the box is narrower than the row.
      const tools = row.current
      if (!tools) return
      const left = clamp(x + (width - tools.offsetWidth) / 2, ROW_EDGE, canvas.clientWidth - ROW_EDGE - tools.offsetWidth)
      tools.style.translate = `${left - x}px`
    }
    return () => {
      placeRef.current = null
    }
  }, [placeRef])

  return (
    // The box is the Decal's rectangle; the line is drawn outside it.
    <div ref={frame} hidden className="pointer-events-none absolute top-0 left-0 -m-(--line) box-content border-line border-accent *:pointer-events-auto">
      {decal && (
        <>
          <div ref={row} className="absolute bottom-full left-0 mb-gap flex w-max min-w-full justify-between gap-gap">
            <div className="flex gap-gap">
              <FlipButtons flip={decal.flip} onFlip={onFlip} />
            </div>
            <button aria-label="delete the selected design" className="sl-button px-0 font-sign text-sign" onClick={onDelete}>
              {DELETE}
            </button>
          </div>
          <Grip box={box} frame={frame} transform={decal.transform} onTransform={onTransform} />
        </>
      )}
    </div>
  )
}
