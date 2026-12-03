import { useLayoutEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'
import type { Box, Point } from '../try-on'
import { useWide } from './useWide'

/**
 * How far inside the canvas the box is held, in CSS pixels, so the Transform grip at its bottom right corner stays in reach:
 * an edge, and past that corner half a target. Until wide the Strips lie on the canvas, a target deep, and the box keeps clear of them too.
 */
const INSETS = {
  wide: { top: 16, right: 40, bottom: 40, left: 16 },
  narrow: { top: 60, right: 84, bottom: 84, left: 16 },
}

function clamp(value: number, low: number, high: number) {
  return Math.min(Math.max(value, low), Math.max(low, high))
}

/** The part of the box inside the canvas less the insets. */
function holdInside(box: Box, width: number, height: number, insets: (typeof INSETS)['wide']): Box {
  const left = clamp(box.x, insets.left, width - insets.right)
  const right = clamp(box.x + box.width, insets.left, width - insets.right)
  const top = clamp(box.y, insets.top, height - insets.bottom)
  const bottom = clamp(box.y + box.height, insets.top, height - insets.bottom)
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
 * The Selected Decal's box, held inside the canvas, with the Transform grip on its bottom right corner. `placeRef` receives
 * the Try-on's box after each draw; it is written to the element, not to state, as it changes on every frame of a drag or an orbit.
 */
export function SelectionBox({
  placeRef,
  selected,
  grip,
}: {
  placeRef: RefObject<((box: Box | null) => void) | null>
  selected: boolean
  grip: GripCommands
}) {
  const frame = useRef<HTMLDivElement>(null)
  /** The Try-on's last box, before it is held inside the canvas. */
  const box = useRef<Box | null>(null)
  const insets = INSETS[useWide() ? 'wide' : 'narrow']

  useLayoutEffect(() => {
    placeRef.current = (next) => {
      box.current = next
      const element = frame.current
      if (!element) return
      element.hidden = next === null
      if (!next) return
      const canvas = element.parentElement!
      const { x, y, width, height } = holdInside(next, canvas.clientWidth, canvas.clientHeight, insets)
      Object.assign(element.style, { translate: `${x}px ${y}px`, width: `${width}px`, height: `${height}px` })
    }
    return () => {
      placeRef.current = null
    }
  }, [placeRef, insets])

  return (
    // The box is the Decal's rectangle; the line is drawn outside it.
    <div ref={frame} hidden className="sl-selection pointer-events-none absolute top-0 left-0 -m-px box-content *:pointer-events-auto">
      {selected && <Grip box={box} frame={frame} grip={grip} />}
    </div>
  )
}
