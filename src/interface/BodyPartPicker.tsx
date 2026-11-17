import { Dialog } from '@base-ui/react/dialog'
import { useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { PaperDollDrawing } from '../doll-set'
import type { Side } from '../try-on'

const SIDES: Side[] = ['front', 'back']

function name(id: string) {
  return id.replaceAll('-', ' ')
}

function UpGlyph() {
  return (
    <svg viewBox="0 0 8 8" width="8" height="8" shapeRendering="crispEdges" fill="currentColor" aria-hidden>
      <path d="M4 1 8 7H0Z" />
    </svg>
  )
}

function PaperDoll({ drawing, chosen, onPick }: { drawing: PaperDollDrawing; chosen: string; onPick: (id: string) => void }) {
  function pickByKey(event: KeyboardEvent, id: string) {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    onPick(id)
  }

  return (
    <svg viewBox={`0 0 ${drawing.width} ${drawing.height}`} className="min-h-0 max-w-full overflow-visible px-edge">
      {drawing.pieces.map(({ bodyPartId, outline, lines }) => (
        <g
          key={bodyPartId}
          role="button"
          tabIndex={0}
          aria-label={name(bodyPartId)}
          aria-pressed={bodyPartId === chosen}
          className="group cursor-pointer outline-none"
          onClick={() => onPick(bodyPartId)}
          onKeyDown={(event) => pickByKey(event, bodyPartId)}
        >
          <path
            d={outline}
            className="fill-ground stroke-ink stroke-[1.6] group-focus-visible:stroke-accent group-aria-pressed:fill-accent"
            strokeLinejoin="round"
          />
          {lines && <path d={lines} className="pointer-events-none fill-none stroke-ink stroke-[0.8] group-aria-pressed:stroke-ground" strokeLinecap="round" />}
        </g>
      ))}
      {drawing.brads.map(([x, y]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r={1.8} className="pointer-events-none fill-ground stroke-ink stroke-[0.8]" />
      ))}
    </svg>
  )
}

/** Picking a Body part closes the sheet; switching front and back keeps it open, to pick from the other drawing. */
export function BodyPartPicker({
  paperDoll,
  bodyPart,
  onBodyPart,
}: {
  paperDoll: Record<Side, PaperDollDrawing>
  bodyPart: { id: string; side: Side }
  onBodyPart: (id: string, side: Side) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="fixed bottom-[calc(var(--spacing-strip)+var(--spacing-gutter)+env(safe-area-inset-bottom))] left-[calc(var(--spacing-edge)+env(safe-area-inset-left))] flex h-target items-center gap-gutter border-line border-ink bg-ground px-gutter shadow-raised pressable data-popup-open:bg-accent data-popup-open:text-ground">
        {name(bodyPart.id)}, {bodyPart.side}
        <UpGlyph />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Popup className="fixed top-[calc(var(--spacing-edge)+var(--spacing-target)+var(--spacing-gutter)+env(safe-area-inset-top))] right-[calc(var(--spacing-edge)+env(safe-area-inset-right))] bottom-[calc(var(--spacing-strip)+2*var(--spacing-gutter)+var(--spacing-target)+env(safe-area-inset-bottom))] left-[calc(var(--spacing-edge)+env(safe-area-inset-left))] grid grid-rows-[auto_minmax(0,1fr)_auto] justify-items-center gap-gutter border-line border-ink bg-ground pb-gutter shadow-raised outline-none">
          <Dialog.Title className="noise w-full border-b-line border-ink py-inset text-center font-normal">
            <span className="bg-ground px-gutter">body part</span>
          </Dialog.Title>
          <PaperDoll
            drawing={paperDoll[bodyPart.side]}
            chosen={bodyPart.id}
            onPick={(id) => {
              onBodyPart(id, bodyPart.side)
              setOpen(false)
            }}
          />
          <div className="flex">
            {SIDES.map((side) => (
              <button
                key={side}
                aria-pressed={side === bodyPart.side}
                className="h-target border-line border-ink px-edge not-first:border-l-0 aria-pressed:bg-accent aria-pressed:text-ground"
                onClick={() => onBodyPart(bodyPart.id, side)}
              >
                {side}
              </button>
            ))}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
