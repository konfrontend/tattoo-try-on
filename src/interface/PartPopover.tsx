import { useState } from 'react'
import type { PaperDollDrawing } from '../body-set'
import type { Side, TryOnSnapshot } from '../try-on'
import { PartPanel } from './PartPanel'
import { ToolPopover } from './ToolPopover'

/** The Body part picker behind its button. A part pick closes it; a side pick keeps it open, to pick from the other drawing. */
export function PartPopover({
  paperDoll,
  bodyPart,
  onBodyPart,
  disabled,
}: {
  paperDoll: Record<Side, PaperDollDrawing>
  bodyPart: TryOnSnapshot['bodyPart']
  onBodyPart: (bodyPart: TryOnSnapshot['bodyPart']) => void
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  return (
    <ToolPopover label={<span className="sl-label">part</span>} side="top" align="start" disabled={disabled} open={open} onOpenChange={setOpen}>
      <PartPanel
        paperDoll={paperDoll}
        bodyPart={bodyPart}
        onBodyPart={(id) => {
          onBodyPart({ id, side: bodyPart.side })
          setOpen(false)
        }}
        onSide={(side) => onBodyPart({ id: bodyPart.id, side })}
      />
    </ToolPopover>
  )
}
