import { Popover as BasePopover } from '@base-ui/react/popover'
import { Toolbar } from '@base-ui/react/toolbar'
import { useId } from 'react'
import type { ReactNode } from 'react'
import { useInStrip } from './Strip'

/** Sleeve's `gap`, in px: how far a panel stands from its button. */
const APART = 12
/** Sleeve's `edge`, in px: how far a panel keeps from the window's sides. */
const EDGE = 16
/** Sleeve's `line`, in px. */
const LINE = 2

const STANDING = { sideOffset: APART, collisionPadding: EDGE, collisionAvoidance: { side: 'flip', align: 'shift', fallbackAxisSide: 'none' } } as const
// The line round a Strip is drawn outside it, so the panel's own line lies on it.
const FLUSH = { alignOffset: -LINE, collisionPadding: 0, collisionAvoidance: { side: 'flip', align: 'none', fallbackAxisSide: 'none' } } as const

export interface PopoverProps {
  label: ReactNode
  /** The accessible name and the tooltip, where the label does not say enough. */
  name?: string
  /** The label is one glyph. */
  glyph?: boolean
  /** The side of the button the panel opens on. It flips to the opposite side when that one has no room. */
  side: 'top' | 'bottom' | 'left'
  /** The edge of the button and of the panel that are flush, where there is room. */
  align?: 'start' | 'end'
  /** The panel hangs from its button with no gap, as a Select's does. */
  flush?: boolean
  disabled?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Added to the panel. */
  className?: string
  children: ReactNode
}

/** A button and the panel that opens from it; in a Strip the button is one of its tools. The panel holds `children` as they are: a Sleeve popover body, or a Radio list that fills it. */
export function Popover({ label, name, glyph, side, align = 'end', flush, disabled, open, onOpenChange, className = '', children }: PopoverProps) {
  const triggerId = useId()
  const inStrip = useInStrip()
  const trigger = { id: triggerId, disabled, 'aria-label': name, title: name, className: `sl-button ${glyph ? 'sl-glyph' : ''}`, children: label }
  return (
    <BasePopover.Root open={open} onOpenChange={onOpenChange}>
      {inStrip ? <Toolbar.Button render={<BasePopover.Trigger />} {...trigger} /> : <BasePopover.Trigger {...trigger} />}
      <BasePopover.Portal>
        <BasePopover.Positioner side={side} align={align} {...(flush ? FLUSH : STANDING)}>
          <BasePopover.Popup aria-labelledby={triggerId} className={`sl-popover max-h-(--available-height) max-w-(--available-width) outline-none ${className}`}>
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
}

/** A Popover whose panel pads its content, which scrolls when the panel has no room. */
export function ToolPopover({ children, ...popover }: PopoverProps) {
  return (
    <Popover {...popover}>
      <div className="sl-popover-body">{children}</div>
    </Popover>
  )
}
