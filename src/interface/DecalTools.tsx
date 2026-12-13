import { Toolbar } from '@base-ui/react/toolbar'
import type { Flip } from '../try-on'

// U+FE0E keeps iOS from drawing the glyphs as emoji.
const FLIPS: Record<keyof Flip, { name: string; glyph: string }> = {
  x: { name: 'flip left to right', glyph: '⬖︎' },
  y: { name: 'flip top to bottom', glyph: '⬘︎' },
}

const GESTURE_LOCK = '✥︎'

function Toggle({ name, glyph, on, onChange }: { name: string; glyph: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <Toolbar.Button aria-label={name} title={name} aria-pressed={on} className="sl-button sl-glyph" onClick={() => onChange(!on)}>
      <span className="sl-label">{glyph}</span>
    </Toolbar.Button>
  )
}

/** The Gesture lock, then the Selected Decal's Flips, as toggles of a Strip. */
export function DecalTools({
  flip,
  onFlip,
  gestureLock,
  onGestureLock,
}: {
  flip: Flip
  onFlip: (axis: keyof Flip) => void
  gestureLock: boolean
  onGestureLock: (on: boolean) => void
}) {
  return (
    <>
      <Toggle name="gesture lock" glyph={GESTURE_LOCK} on={gestureLock} onChange={onGestureLock} />
      {(['x', 'y'] as const).map((axis) => (
        <Toggle key={axis} {...FLIPS[axis]} on={flip[axis]} onChange={() => onFlip(axis)} />
      ))}
    </>
  )
}
