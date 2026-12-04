import { useState } from 'react'
import { RadioGroup } from './RadioGroup'
import { Popover } from './ToolPopover'

export const ACCENTS = [
  { id: 'teal-blue', label: 'teal blue', swatch: 'bg-teal-blue' },
  { id: 'yellow-iris', label: 'yellow iris', swatch: 'bg-yellow-iris' },
  { id: 'hot-pink', label: 'hot pink', swatch: 'bg-hot-pink' },
  { id: 'frost-grey', label: 'frost grey', swatch: 'bg-frost-grey' },
  { id: 'pearled-ivory', label: 'pearled ivory', swatch: 'bg-pearled-ivory' },
] as const

export type Accent = (typeof ACCENTS)[number]['id']

function Sample({ accent }: { accent: Accent }) {
  return <span className={`sl-sample ${ACCENTS.find(({ id }) => id === accent)!.swatch}`} />
}

/** The Accents as a list, each with a sample of its paper, behind a button with a sample of the picked one. A pick closes the list, but for one by an arrow key, which moves on through it. */
export function AccentSelect({ accent, onAccent }: { accent: Accent; onAccent: (accent: Accent) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover
      label={
        <>
          <Sample accent={accent} />
          <span className="sl-label">theme</span>
        </>
      }
      side="bottom"
      align="start"
      flush
      open={open}
      onOpenChange={setOpen}
    >
      <RadioGroup
        label="accent"
        vertical
        className="sl-radio"
        options={ACCENTS.map(({ id }) => id)}
        value={accent}
        onValueChange={onAccent}
        onClick={() => setOpen(false)}
        option={(id) => ({
          className: 'sl-radio-option',
          children: (
            <>
              <Sample accent={id} />
              <span className="sl-label">{ACCENTS.find((each) => each.id === id)!.label}</span>
            </>
          ),
        })}
      />
    </Popover>
  )
}
