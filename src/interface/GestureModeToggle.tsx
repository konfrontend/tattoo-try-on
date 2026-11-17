import type { GestureMode } from '../try-on'

function MoveGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" shapeRendering="crispEdges" fill="currentColor" aria-hidden>
      <rect x="7" y="1" width="2" height="14" />
      <rect x="1" y="7" width="14" height="2" />
      <rect x="6" y="2" width="4" height="1" />
      <rect x="5" y="3" width="6" height="1" />
      <rect x="5" y="12" width="6" height="1" />
      <rect x="6" y="13" width="4" height="1" />
      <rect x="2" y="6" width="1" height="4" />
      <rect x="3" y="5" width="1" height="6" />
      <rect x="12" y="5" width="1" height="6" />
      <rect x="13" y="6" width="1" height="4" />
    </svg>
  )
}

export function GestureModeToggle({ mode, onMode }: { mode: GestureMode; onMode: (mode: GestureMode) => void }) {
  return (
    <button
      aria-label="lock gestures to the selected design"
      aria-pressed={mode === 'locked'}
      onClick={() => onMode(mode === 'locked' ? 'free' : 'locked')}
      className="fixed top-[calc(var(--spacing-edge)+env(safe-area-inset-top))] right-[calc(var(--spacing-edge)+var(--spacing-target)+var(--spacing-gutter)+env(safe-area-inset-right))] grid size-target place-items-center border-line border-ink bg-ground shadow-raised pressable aria-pressed:bg-accent aria-pressed:text-ground"
    >
      <MoveGlyph />
    </button>
  )
}
