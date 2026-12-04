import { ContextMenu } from '@base-ui/react/context-menu'
import { useRef } from 'react'
import type { ReactNode, RefObject } from 'react'
import type { Box } from '../try-on'

/**
 * A menu for the Selected Decal, opened by a right click or a long press on it. `children` is the canvas, whose top left is
 * this element's; `boxRef` holds the Try-on's last selection box, null with none.
 */
export function DecalMenu({ boxRef, onDelete, children }: { boxRef: RefObject<Box | null>; onDelete: () => void; children: ReactNode }) {
  /** The last press, if by touch: the Try-on follows it as a gesture until it is cancelled. */
  const press = useRef<{ target: EventTarget; pointerId: number } | null>(null)

  function onSelected(area: HTMLElement, { clientX, clientY }: { clientX: number; clientY: number }) {
    const box = boxRef.current
    if (!box) return false
    const { left, top } = area.getBoundingClientRect()
    const x = clientX - left - box.x
    const y = clientY - top - box.y
    return x >= 0 && y >= 0 && x <= box.width && y <= box.height
  }

  return (
    <ContextMenu.Root
      onOpenChange={(open) => {
        if (!open || !press.current) return
        // A finger that moves on after the menu opens no longer moves the Decal.
        const { target, pointerId } = press.current
        target.dispatchEvent(new PointerEvent('pointercancel', { pointerId, pointerType: 'touch', bubbles: true, cancelable: true }))
      }}
    >
      <ContextMenu.Trigger
        // A long press would otherwise also select the menu's label or show the system callout.
        className="size-full select-none [-webkit-touch-callout:none]"
        // The Try-on stops the presses it takes at the canvas, so they are seen on their way down.
        onPointerDownCapture={(event) => {
          press.current = event.pointerType === 'touch' ? { target: event.target, pointerId: event.pointerId } : null
        }}
        onContextMenu={(event) => {
          if (!onSelected(event.currentTarget, event)) event.preventBaseUIHandler()
        }}
        onTouchStart={(event) => {
          // A second finger still reaches Base UI, which then gives up the long press.
          if (event.touches.length === 1 && !onSelected(event.currentTarget, event.touches[0])) event.preventBaseUIHandler()
        }}
      >
        {children}
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup aria-label="selected design" className="outline-none select-none [-webkit-touch-callout:none]">
            <ContextMenu.Item className="sl-button" render={<button />} nativeButton onClick={onDelete}>
              delete
            </ContextMenu.Item>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
