import type { KeyboardEvent } from 'react'
import type { PaperDollDrawing } from '../doll-set'
import type { Side } from '../try-on'

const SIDES: Side[] = ['front', 'back']

function name(id: string) {
  return id.replaceAll('-', ' ')
}

function PaperDoll({ drawing, chosen, onPick }: { drawing: PaperDollDrawing; chosen: string; onPick: (id: string) => void }) {
  function pickByKey(event: KeyboardEvent, id: string) {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    onPick(id)
  }

  return (
    <svg viewBox={`0 0 ${drawing.width} ${drawing.height}`} preserveAspectRatio="xMidYMid meet" className="size-full min-h-0 min-w-0 overflow-visible">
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
            className="fill-accent stroke-black stroke-[1.6] group-hover:fill-white group-focus-visible:stroke-[3] group-aria-pressed:fill-black"
            strokeLinejoin="round"
          />
          {lines && <path d={lines} className="pointer-events-none fill-none stroke-black stroke-[0.8] group-aria-pressed:stroke-accent" strokeLinecap="round" />}
        </g>
      ))}
      {drawing.brads.map(([x, y]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r={1.8} className="pointer-events-none fill-accent stroke-black stroke-[0.8]" />
      ))}
    </svg>
  )
}

/** The paper doll fills the panel; front and back switch the drawing. */
export function PartPanel({
  paperDoll,
  bodyPart,
  onBodyPart,
  onSide,
}: {
  paperDoll: Record<Side, PaperDollDrawing>
  bodyPart: { id: string; side: Side }
  onBodyPart: (id: string) => void
  onSide: (side: Side) => void
}) {
  return (
    <div className="grid size-full grid-cols-[minmax(0,1fr)_auto] gap-gap">
      <PaperDoll drawing={paperDoll[bodyPart.side]} chosen={bodyPart.id} onPick={onBodyPart} />
      <div className="flex flex-col items-end justify-between gap-gap">
        <div role="radiogroup" aria-label="body side" className="sl-radio">
          {SIDES.map((side) => (
            <button key={side} role="radio" aria-checked={side === bodyPart.side} className="sl-radio-option" onClick={() => onSide(side)}>
              {side}
            </button>
          ))}
        </div>
        <p className="text-right">{name(bodyPart.id)}</p>
      </div>
    </div>
  )
}
