import { Slider } from '@base-ui/react/slider'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Popover } from './ToolPopover'

/** How far the pointer travels, in px, before a press on the button is a drag and not a click. */
const DRAG_SLOP = 2

/**
 * A button and a panel that holds one upright slider. With a mouse it scrubs: a press on the button opens the panel alone, with the thumb under the pointer,
 * a drag changes the value, and the release closes the panel. A press without a drag, a tap or the keyboard opens the panel from the button and leaves it open.
 */
export function SliderPopover({
  label,
  name,
  side,
  align,
  value,
  min,
  max,
  valueText,
  onValueChange,
}: {
  /** The button's glyph. */
  label: ReactNode
  /** The accessible name of the button and of the slider. */
  name: string
  side: 'top' | 'bottom'
  align?: 'start' | 'end'
  /** A whole number, as `min` and `max` are. */
  value: number
  min: number
  max: number
  valueText: (value: number) => string
  onValueChange: (value: number) => void
}) {
  const [open, setOpen] = useState(false)
  const [scrubAt, setScrubAt] = useState<{ x: number; y: number } | null>(null)
  /** The press that began the scrub. `corner` is the panel's top left corner, known once the panel is laid out. */
  const scrub = useRef<{ x: number; y: number; from: number; moved: boolean; corner: boolean } | null>(null)
  /** A press on the button was handled here, so the click that ends it must not toggle the panel. */
  const pressed = useRef(false)
  const control = useRef<HTMLDivElement | null>(null)
  const thumb = useRef<HTMLDivElement | null>(null)

  /** The length of the line the thumb's centre moves along, in px. */
  const travel = () => control.current!.offsetHeight - thumb.current!.offsetHeight

  const end = (keepOpen: boolean) => {
    scrub.current = null
    pressed.current = true
    setScrubAt(null)
    setOpen(keepOpen)
  }

  return (
    <Popover
      label={label}
      name={name}
      side={side}
      align={align}
      open={open}
      onOpenChange={setOpen}
      unattachedAt={scrubAt}
      trigger={{
        onPointerDown: (event) => {
          pressed.current = false
          if (event.pointerType !== 'mouse' || event.button !== 0 || open) return
          event.currentTarget.setPointerCapture(event.pointerId)
          scrub.current = { x: event.clientX, y: event.clientY, from: value, moved: false, corner: false }
          setScrubAt({ x: event.clientX, y: event.clientY })
          setOpen(true)
        },
        onPointerMove: (event) => {
          const press = scrub.current
          if (!press) return
          if (Math.abs(event.clientY - press.y) > DRAG_SLOP) press.moved = true
          if (!press.moved) return
          const next = Math.round(press.from + ((press.y - event.clientY) / travel()) * (max - min))
          onValueChange(Math.min(max, Math.max(min, next)))
        },
        onPointerUp: () => scrub.current && end(!scrub.current.moved),
        onPointerCancel: () => scrub.current && end(false),
        onClick: (event) => {
          if (!pressed.current) return
          pressed.current = false
          event.preventBaseUIHandler()
        },
      }}
    >
      <div className="sl-popover-body p-inset">
        <Slider.Root value={value} min={min} max={max} step={1} orientation="vertical" thumbAlignment="edge" onValueChange={onValueChange} className="h-40 w-target">
          <Slider.Control
            ref={(element) => {
              control.current = element
              const press = scrub.current
              if (!element || !press || press.corner) return
              press.corner = true
              const panel = element.closest('.sl-popover')!.getBoundingClientRect()
              const line = element.getBoundingClientRect()
              const size = thumb.current!.offsetHeight
              setScrubAt({
                x: press.x - (line.left + line.width / 2 - panel.left),
                y: press.y - (line.top + size / 2 + (1 - (value - min) / (max - min)) * (line.height - size) - panel.top),
              })
            }}
            className="sl-slider-control sl-slider-upright"
          >
            <Slider.Track className="sl-slider-track">
              <Slider.Thumb ref={thumb} aria-label={name} getAriaValueText={(_, percent) => valueText(percent)} className="sl-slider-thumb">
                <span className="sl-slider-face" />
              </Slider.Thumb>
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      </div>
    </Popover>
  )
}
