// Open, then closed. Apple's systems have padlocks only as colour emoji, U+FE0E or not, so the button draws the glyph's
// silhouette in its text colour: a transparent fill over an unblurred shadow.
const GLYPHS = ['\u{1F513}︎', '\u{1F512}︎']

/** On, every gesture moves the Selected Decal; off, a gesture moves the Decal it starts on, or else the view of the Doll. */
export function GestureLock({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      aria-label="gesture lock"
      aria-pressed={on}
      className="sl-button sl-glyph sl-button-small [-webkit-text-fill-color:transparent] [text-shadow:0_0_0_currentColor]"
      onClick={() => onChange(!on)}>
      {GLYPHS[on ? 1 : 0]}
    </button>
  )
}
