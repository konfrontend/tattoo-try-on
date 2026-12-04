import type { KeyboardEvent } from 'react'
import type { PaperDollDrawing } from '../body-set'
import type { Side, TryOnSnapshot } from '../try-on'
import { RadioGroup } from './RadioGroup'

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
    <svg viewBox={`0 0 ${drawing.width} ${drawing.height}`} preserveAspectRatio="xMidYMid meet" className="block h-auto w-48 overflow-visible">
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

/** Front and back over the paper doll, whose drawing they switch, and the chosen Body part's name under it. */
export function PartPanel({
  paperDoll,
  bodyPart,
  onBodyPart,
  onSide,
}: {
  paperDoll: Record<Side, PaperDollDrawing>
  bodyPart: TryOnSnapshot['bodyPart']
  onBodyPart: (id: string) => void
  onSide: (side: Side) => void
}) {
  return (
    <div className="grid justify-items-start gap-gap">
      <RadioGroup
        label="body side"
        className="sl-radio"
        options={SIDES}
        value={bodyPart.side}
        onValueChange={onSide}
        option={(side) => ({ className: 'sl-radio-option', children: side })}
      />
      <PaperDoll drawing={paperDoll[bodyPart.side]} chosen={bodyPart.id} onPick={onBodyPart} />
      <p>{name(bodyPart.id)}</p>
    </div>
  )
}
