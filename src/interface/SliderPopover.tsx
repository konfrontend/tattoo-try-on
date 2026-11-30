import { Slider } from '@base-ui/react/slider'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Popover } from './ToolPopover'
import type { PopoverProps } from './ToolPopover'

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
  side: PopoverProps['side']
  align?: PopoverProps['align']
  /** A whole number, as `min` and `max` are. */
  value: number
  min: number
  max: number
  valueText: (value: number) => string
  onValueChange: (value: number) => void
}) {
  const [open, setOpen] = useState(false)
  const [scrubAt, setScrubAt] = useState<{ x: number; y: number } | null>(null)
  /** The press that began the Scrub, and the button that holds its pointer. `corner` is true once the panel's top left corner is known, which needs the panel laid out. */
  const scrub = useRef<{ button: HTMLElement; pointerId: number; x: number; y: number; from: number; moved: boolean; corner: boolean } | null>(null)
  /** The press now on the button began a Scrub, so the click that ends it must not toggle the panel. */
  const scrubbed = useRef(false)
  const control = useRef<HTMLDivElement | null>(null)
  const thumb = useRef<HTMLDivElement | null>(null)

  /** The length of the line the thumb's centre moves along, in px. */
  const travel = () => control.current!.offsetHeight - thumb.current!.offsetHeight

  const endScrub = () => {
    const press = scrub.current
    if (!press) return
    scrub.current = null
    setScrubAt(null)
    if (press.button.hasPointerCapture(press.pointerId)) press.button.releasePointerCapture(press.pointerId)
  }

  return (
    <Popover
      label={label}
      name={name}
      side={side}
      align={align}
      open={open}
      onOpenChange={(next) => {
        if (!next) endScrub()
        setOpen(next)
      }}
      unattachedAt={scrubAt}
      panel={(panel) => {
        const press = scrub.current
        const line = control.current
        if (!panel || !press || press.corner || !line || !thumb.current) return
        press.corner = true
        const box = panel.getBoundingClientRect()
        const rail = line.getBoundingClientRect()
        const size = thumb.current.offsetHeight
        setScrubAt({
          x: press.x - (rail.left + rail.width / 2 - box.left),
          y: press.y - (rail.top + size / 2 + (1 - (value - min) / (max - min)) * (rail.height - size) - box.top),
        })
      }}
      trigger={{
        onPointerDown: (event) => {
          scrubbed.current = false
          if (event.pointerType !== 'mouse' || event.button !== 0 || open) return
          event.currentTarget.setPointerCapture(event.pointerId)
          scrub.current = { button: event.currentTarget, pointerId: event.pointerId, x: event.clientX, y: event.clientY, from: value, moved: false, corner: false }
          scrubbed.current = true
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
        onPointerUp: () => {
          const press = scrub.current
          if (!press) return
          endScrub()
          setOpen(!press.moved)
        },
        onPointerCancel: () => {
          scrubbed.current = false
          if (!scrub.current) return
          endScrub()
          setOpen(false)
        },
        onClick: (event) => {
          // A click the keyboard makes has no `detail`, and so ends no press.
          const endsScrub = scrubbed.current && event.detail !== 0
          scrubbed.current = false
          if (endsScrub) event.preventBaseUIHandler()
        },
      }}
    >
      <div className="sl-popover-body p-inset">
        <Slider.Root value={value} min={min} max={max} step={1} orientation="vertical" thumbAlignment="edge" onValueChange={onValueChange} className="h-40 w-target">
          <Slider.Control ref={control} className="sl-slider-control sl-slider-upright">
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
