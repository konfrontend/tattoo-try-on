const ACCENTS = [
  { id: 'teal-blue', label: 'teal blue', swatch: 'bg-teal-blue' },
  { id: 'yellow-iris', label: 'yellow iris', swatch: 'bg-yellow-iris' },
  { id: 'hot-pink', label: 'hot pink', swatch: 'bg-hot-pink' },
  { id: 'frost-grey', label: 'frost grey', swatch: 'bg-frost-grey' },
  { id: 'pearled-ivory', label: 'pearled ivory', swatch: 'bg-pearled-ivory' },
] as const

export type Accent = (typeof ACCENTS)[number]['id']

/** A sample of the Accent's paper. */
export function AccentSwatch({ accent }: { accent: Accent }) {
  return <span className={`block size-4 border-line border-current ${ACCENTS.find(({ id }) => id === accent)!.swatch}`} />
}

/** Each Accent with a sample of its paper, the one place two Accents show together. */
export function AccentPicker({ accent, onAccent }: { accent: Accent; onAccent: (accent: Accent) => void }) {
  return (
    <div role="radiogroup" aria-label="accent" className="grid gap-gap">
      {ACCENTS.map(({ id, label }) => (
        <button key={id} role="radio" aria-checked={id === accent} aria-pressed={id === accent} className="sl-button sl-button-inverse justify-items-start" onClick={() => onAccent(id)}>
          <span className="flex items-center gap-gap">
            <AccentSwatch accent={id} />
            {label}
          </span>
        </button>
      ))}
    </div>
  )
}
