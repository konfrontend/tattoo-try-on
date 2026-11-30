import { Popover } from '@base-ui/react/popover'
import type { ReactNode } from 'react'

/** A button over the canvas whose popover opens away from the canvas corner it sits in. `label` is a glyph or a swatch when `name` is given. */
export function ToolPopover({
  label,
  name,
  side,
  align = 'end',
  disabled,
  inverse,
  open,
  onOpenChange,
  className = '',
  children,
}: {
  label: ReactNode
  /** The accessible name of a glyph button. */
  name?: string
  side: 'top' | 'bottom'
  /** The button's edge the popover lines up with. */
  align?: 'start' | 'end'
  disabled?: boolean
  /** White paper at rest. */
  inverse?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
  children: ReactNode
}) {
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger disabled={disabled} aria-label={name} className={`sl-button ${name ? 'sl-glyph' : ''} ${inverse ? 'sl-button-inverse' : ''}`}>
        {label}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side={side} align={align} sideOffset={12} collisionPadding={16}>
          {/* Sleeve's panel is a child of the popup: Base UI sets `data-side` on the popup, which on Sleeve's panel means attached to its Button. */}
          <Popover.Popup className="outline-none">
            <div className="sl-popover">
              <div className={`sl-popover-body ${className}`}>{children}</div>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
