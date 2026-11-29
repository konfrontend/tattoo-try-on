import type { Flip } from '../try-on'

// Each glyph pair is idle, then flipped; U+FE0E keeps iOS from drawing them as emoji.
const GLYPHS: Record<keyof Flip, [string, string]> = {
  x: ['⬖︎', '⬗︎'],
  y: ['⬘︎', '⬙︎'],
}

const NAMES: Record<keyof Flip, string> = { x: 'flip left to right', y: 'flip top to bottom' }

export function FlipButtons({ flip, onFlip }: { flip: Flip; onFlip: (axis: keyof Flip) => void }) {
  return (['x', 'y'] as const).map((axis) => (
    <button key={axis} aria-label={NAMES[axis]} aria-pressed={flip[axis]} className="sl-button px-0 font-sign text-sign" onClick={() => onFlip(axis)}>
      {GLYPHS[axis][flip[axis] ? 1 : 0]}
    </button>
  ))
}
