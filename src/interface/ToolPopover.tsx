import { Popover as BasePopover } from '@base-ui/react/popover'
import { useId, useMemo } from 'react'
import type { ReactNode, Ref } from 'react'

export interface PopoverProps {
  label: ReactNode
  /** The accessible name of a glyph button. */
  name?: string
  /** The side of the button the panel opens on. It flips to the opposite side when that one has no room. */
  side: 'top' | 'bottom'
  /** The edge of the button and of the panel that stay flush. */
  align?: 'start' | 'end'
  disabled?: boolean
  /** White paper at rest. */
  inverse?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** What the button does with the pointer, before it opens or closes the panel. */
  trigger?: Pick<BasePopover.Trigger.Props, 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onClick'>
  /** Where the panel's top left corner is in the viewport while the panel stands alone, off its button. */
  unattachedAt?: { x: number; y: number } | null
  /** The panel's element, set after everything the panel holds. */
  panel?: Ref<HTMLDivElement>
  children: ReactNode
}

/**
 * A button and the panel that opens from it and forms one box with it. `label` is a glyph or a swatch when `name` is given.
 * The panel holds `children` as they are: a Sleeve popover body, or a Radio list that fills it.
 */
export function Popover({ label, name, side, align = 'end', disabled, inverse, open, onOpenChange, trigger, unattachedAt, panel, children }: PopoverProps) {
  const triggerId = useId()
  const x = unattachedAt?.x
  const y = unattachedAt?.y
  const point = useMemo(() => (x === undefined || y === undefined ? undefined : { getBoundingClientRect: () => new DOMRect(x, y) }), [x, y])
  return (
    <BasePopover.Root open={open} onOpenChange={onOpenChange}>
      <BasePopover.Trigger {...trigger} id={triggerId} disabled={disabled} aria-label={name} className={`sl-button ${name ? 'sl-glyph' : ''} ${inverse ? 'sl-button-inverse' : ''}`}>
        {label}
      </BasePopover.Trigger>
      <BasePopover.Portal>
        {point ? (
          <BasePopover.Positioner anchor={point} side="bottom" align="start" collisionPadding={16} collisionAvoidance={{ side: 'shift', align: 'shift', fallbackAxisSide: 'none' }}>
            {/* Sleeve reads `data-side` on a panel as attached, and Base UI sets it on every popup. */}
            <BasePopover.Popup ref={panel} aria-labelledby={triggerId} className="sl-popover outline-none" render={(props) => <div {...props} data-side={undefined} />}>
              {children}
            </BasePopover.Popup>
          </BasePopover.Positioner>
        ) : (
          // No align avoidance: Base UI then neither shifts the panel along the button's edge nor flips its alignment.
          <BasePopover.Positioner side={side} align={align} collisionPadding={16} collisionAvoidance={{ side: 'flip', align: 'none', fallbackAxisSide: 'none' }}>
            {/* Base UI sets `data-side` and `data-align` on the popup, and the button's size and the room left on the positioner. */}
            <BasePopover.Popup
              ref={panel}
              aria-labelledby={triggerId}
              className="sl-popover max-h-(--available-height) max-w-(--available-width) outline-none [--trigger-height:var(--anchor-height)] [--trigger-width:var(--anchor-width)]"
            >
              {children}
            </BasePopover.Popup>
          </BasePopover.Positioner>
        )}
      </BasePopover.Portal>
    </BasePopover.Root>
  )
}

/** A Popover over the canvas whose panel pads its content. `className` goes on the padded body, which scrolls when the panel has no room. */
export function ToolPopover({ className = '', children, ...popover }: PopoverProps & { className?: string }) {
  return (
    <Popover {...popover}>
      <div className={`sl-popover-body ${className}`}>{children}</div>
    </Popover>
  )
}
