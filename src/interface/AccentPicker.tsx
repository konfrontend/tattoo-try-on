import { useState } from 'react'
import { Popover } from './ToolPopover'

const ACCENTS = [
  { id: 'teal-blue', label: 'teal blue', swatch: 'bg-teal-blue' },
  { id: 'yellow-iris', label: 'yellow iris', swatch: 'bg-yellow-iris' },
  { id: 'hot-pink', label: 'hot pink', swatch: 'bg-hot-pink' },
  { id: 'frost-grey', label: 'frost grey', swatch: 'bg-frost-grey' },
  { id: 'pearled-ivory', label: 'pearled ivory', swatch: 'bg-pearled-ivory' },
] as const

export type Accent = (typeof ACCENTS)[number]['id']

function AccentName({ accent }: { accent: Accent }) {
  const { label, swatch } = ACCENTS.find(({ id }) => id === accent)!
  return (
    <span className="flex items-center gap-gap">
      <span className={`block size-4 border-line border-current ${swatch}`} />
      {label}
    </span>
  )
}

/** The Accents as a list, each with a sample of its paper: the one place two Accents show together. */
export function AccentPicker({ accent, onAccent }: { accent: Accent; onAccent: (accent: Accent) => void }) {
  return (
    <div role="radiogroup" aria-label="accent" aria-orientation="vertical" className="sl-radio">
      {ACCENTS.map(({ id }) => (
        <button key={id} role="radio" aria-checked={id === accent} className="sl-radio-option" onClick={() => onAccent(id)}>
          <AccentName accent={id} />
        </button>
      ))}
    </div>
  )
}

/** The Accent picker behind a button that names the Accent. A pick closes it. */
export function AccentSelect({ accent, onAccent }: { accent: Accent; onAccent: (accent: Accent) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover
      label={
        // Every name lies in the one cell, so the button is as wide as the longest and keeps its width on a pick.
        <span className="grid">
          {ACCENTS.map(({ id }) => (
            <span key={id} aria-hidden={id !== accent} className={`col-start-1 row-start-1 ${id === accent ? '' : 'invisible'}`}>
              <AccentName accent={id} />
            </span>
          ))}
        </span>
      }
      side="bottom"
      align="start"
      inverse
      open={open}
      onOpenChange={setOpen}
    >
      <AccentPicker
        accent={accent}
        onAccent={(next) => {
          onAccent(next)
          setOpen(false)
        }}
      />
    </Popover>
  )
}
