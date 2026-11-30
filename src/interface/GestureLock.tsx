// Open, then closed; U+FE0E keeps iOS from drawing them as emoji.
const GLYPHS = ['\u{1F513}︎', '\u{1F512}︎']

/** On, every gesture moves the Selected Decal; off, a gesture moves the Decal it starts on, or else the view of the Doll. */
export function GestureLock({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button aria-label="gesture lock" aria-pressed={on} className="sl-button sl-glyph sl-button-small" onClick={() => onChange(!on)}>
      {GLYPHS[on ? 1 : 0]}
    </button>
  )
}
