import type { GestureMode } from '../try-on'

// U+FE0E keeps iOS from drawing the glyph as emoji.
const LOCK = '\u25C8\uFE0E'

export function GestureModeToggle({ mode, disabled, onMode }: { mode: GestureMode; disabled: boolean; onMode: (mode: GestureMode) => void }) {
  return (
    <button
      aria-label="lock gestures to the selected design"
      aria-pressed={mode === 'locked'}
      disabled={disabled}
      onClick={() => onMode(mode === 'locked' ? 'free' : 'locked')}
      className="sl-button sl-glyph"
    >
      {LOCK}
    </button>
  )
}
