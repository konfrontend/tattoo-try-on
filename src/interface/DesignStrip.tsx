import type { DesignTile } from '../designs'

function name(id: string) {
  return id.replaceAll('-', ' ')
}

/** One row along the bottom. Each tile shows its Design on the Skin tone, so black and white ink both show. */
export function DesignStrip({
  designs,
  tone,
  disabled,
  full,
  onDesign,
}: {
  designs: DesignTile[]
  /** A CSS colour. */
  tone: string
  disabled: boolean
  full: boolean
  onDesign: (id: string) => void
}) {
  return (
    <div className="noise fixed inset-x-0 bottom-0 border-t-line border-ink pb-[env(safe-area-inset-bottom)]">
      <div className="flex h-strip items-center gap-gutter overflow-x-auto px-[calc(var(--spacing-edge)+env(safe-area-inset-left))] [scrollbar-width:none]">
        {designs.map(({ id, src }) => (
          <button
            key={id}
            aria-label={name(id)}
            disabled={disabled || full}
            className="size-tile flex-none border-line border-ink p-inset disabled:opacity-40"
            style={{ background: tone }}
            onClick={() => onDesign(id)}
          >
            <img src={src} alt="" loading="lazy" draggable={false} className="size-full object-contain" />
          </button>
        ))}
      </div>
      {full && (
        <p role="status" className="pointer-events-none absolute inset-x-0 top-0 grid h-strip place-items-center">
          <span className="border-line border-ink bg-ground px-gutter py-inset">limit reached: 10 placed</span>
        </p>
      )}
    </div>
  )
}
