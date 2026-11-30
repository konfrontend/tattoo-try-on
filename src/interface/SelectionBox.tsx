import { useLayoutEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'
import type { Box, Decal, Flip, Point } from '../try-on'
import { FlipButtons } from './FlipButtons'
import { GestureLock } from './GestureLock'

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
function Grip({ box: boxRef, frame, grip }: { box: RefObject<Box | null>; frame: RefObject<HTMLDivElement | null>; grip: GripCommands }) {
  /** In canvas pixels; the box is placed inside the canvas frame's border. */
  const onCanvas = (event: ReactPointerEvent): Point => {
    const canvas = frame.current!.parentElement!
    const { left, top } = canvas.getBoundingClientRect()
    return { x: event.clientX - left - canvas.clientLeft, y: event.clientY - top - canvas.clientTop }
  }
  return (
    <button
      aria-label="scale and turn the selected design"
      className="sl-grip absolute top-full left-full -m-[calc(var(--swatch)/2)]"
      onPointerDown={(event) => {
        const box = boxRef.current
        if (!box) return
        event.currentTarget.setPointerCapture(event.pointerId)
        grip.start({ x: box.x + box.width / 2, y: box.y + box.height / 2 }, onCanvas(event))
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) grip.move(onCanvas(event))
      }}
      onPointerUp={grip.end}
      onPointerCancel={grip.end}
    />
  )
}

/** The Try-on's grip commands for the Selected Decal. */
export interface GripCommands {
  start(centre: Point, at: Point): void
  move(at: Point): void
  end(): void
}

/**
 * The Selected Decal's box, held inside the canvas, with the flips, Gesture lock and delete on its top edge and the grip
 * on its bottom right corner. `placeRef` receives the Try-on's box after each draw; it is written to the element, not to state,
 * as it changes on every frame of a drag or an orbit.
 */
export function SelectionBox({
  placeRef,
  decal,
  onFlip,
  gestureLock,
  onGestureLock,
  onDelete,
  grip,
}: {
  placeRef: RefObject<((box: Box | null) => void) | null>
  decal: Decal | undefined
  onFlip: (axis: keyof Flip) => void
  gestureLock: boolean
  onGestureLock: (on: boolean) => void
  onDelete: () => void
  grip: GripCommands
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
          {/* The spacing is what a small Button's hit area overhangs it by on both sides, so neighbouring hit areas meet and do not overlap. */}
          <div ref={row} className="absolute bottom-full left-0 mb-gap flex w-max min-w-full justify-between gap-[calc(var(--target)-var(--swatch))]">
            <div className="flex gap-[calc(var(--target)-var(--swatch))]">
              <FlipButtons flip={decal.flip} onFlip={onFlip} />
              <GestureLock on={gestureLock} onChange={onGestureLock} />
            </div>
            <button aria-label="delete the selected design" className="sl-button sl-glyph sl-button-small" onClick={onDelete}>
              {DELETE}
            </button>
          </div>
          <Grip box={box} frame={frame} grip={grip} />
        </>
      )}
    </div>
  )
}
