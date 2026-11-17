import { Menu as BaseMenu } from '@base-ui/react/menu'

const ACCENTS = [
  { id: 'teal-blue', label: 'teal blue', swatch: 'bg-teal-blue' },
  { id: 'yellow-iris', label: 'yellow iris', swatch: 'bg-yellow-iris' },
  { id: 'hot-pink', label: 'hot pink', swatch: 'bg-hot-pink' },
] as const

export type Accent = (typeof ACCENTS)[number]['id']

function BarsGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" shapeRendering="crispEdges" fill="currentColor" aria-hidden>
      <rect x="2" y="3" width="12" height="2" />
      <rect x="2" y="7" width="12" height="2" />
      <rect x="2" y="11" width="12" height="2" />
    </svg>
  )
}

export function Menu({
  accent,
  onAccent,
  canPrint,
  onPrint,
}: {
  accent: Accent
  onAccent: (accent: Accent) => void
  canPrint: boolean
  onPrint: () => void
}) {
  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger
        aria-label="menu"
        className="fixed top-[calc(var(--spacing-edge)+env(safe-area-inset-top))] right-[calc(var(--spacing-edge)+env(safe-area-inset-right))] grid size-target place-items-center border-line border-ink bg-ground shadow-raised pressable data-popup-open:bg-accent data-popup-open:text-ground"
      >
        <BarsGlyph />
      </BaseMenu.Trigger>
      <BaseMenu.Portal>
        <BaseMenu.Positioner side="bottom" align="end" sideOffset={8}>
          <BaseMenu.Popup className="min-w-40 border-line border-ink bg-ground shadow-raised outline-none">
            <BaseMenu.Item
              disabled={!canPrint}
              onClick={onPrint}
              className="flex min-h-target cursor-pointer items-center border-b-line border-ink px-gutter outline-none select-none data-disabled:cursor-default data-disabled:opacity-40 data-highlighted:underline"
            >
              print
            </BaseMenu.Item>
            <BaseMenu.RadioGroup value={accent} onValueChange={onAccent}>
              {ACCENTS.map(({ id, label, swatch }) => (
                <BaseMenu.RadioItem
                  key={id}
                  value={id}
                  className="flex min-h-target cursor-pointer items-center gap-gutter border-b-line border-ink px-gutter outline-none select-none last:border-b-0 data-checked:bg-accent data-checked:text-ground data-highlighted:underline"
                >
                  <span className={`size-4 border-line border-current ${swatch}`} />
                  {label}
                </BaseMenu.RadioItem>
              ))}
            </BaseMenu.RadioGroup>
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  )
}
