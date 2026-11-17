import { AlertDialog } from '@base-ui/react/alert-dialog'
import { useEffect, useRef, useState } from 'react'
import type { DesignsSnapshot, Refusal } from '../designs'

const REFUSALS: Record<Refusal, string> = {
  type: 'png or webp only',
  size: 'too big: 20 MB max',
  decode: "can't read this image",
}

/** Milliseconds a notice stays up. */
const NOTICE_TIME = 3000

function name(id: string) {
  return id.replaceAll('-', ' ')
}

function PlusGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" shapeRendering="crispEdges" fill="currentColor" aria-hidden>
      <rect x="7" y="2" width="2" height="12" />
      <rect x="2" y="7" width="12" height="2" />
    </svg>
  )
}

function CrossGlyph() {
  return (
    <svg viewBox="0 0 8 8" width="8" height="8" shapeRendering="crispEdges" fill="currentColor" aria-hidden>
      <path d="M0 0h2v2H0zM2 2h2v2H2zM4 2h2v2H4zM6 0h2v2H6zM2 4h2v2H2zM4 4h2v2H4zM0 6h2v2H0zM6 6h2v2H6z" />
    </svg>
  )
}

/** A Promise-shaped confirmation, answered by the dialog it opens. */
function useConfirm() {
  const [answer, setAnswer] = useState<((yes: boolean) => void) | null>(null)
  return {
    asking: answer !== null,
    confirm: () => new Promise<boolean>((resolve) => setAnswer(() => resolve)),
    answer(yes: boolean) {
      answer?.(yes)
      setAnswer(null)
    },
  }
}

/**
 * One row along the bottom, or centred in the dock: the upload tile, then the tiles in `designs`. Each tile shows its Design on the Skin tone,
 * so black and white ink both show.
 */
export function DesignStrip({
  designs: { tiles, full: uploadsFull },
  tone,
  disabled,
  full,
  onDesign,
  onUpload,
  onRemove,
}: {
  designs: DesignsSnapshot
  /** A CSS colour. */
  tone: string
  disabled: boolean
  full: boolean
  onDesign: (id: string) => void
  /** Why the file was refused, or null. */
  onUpload: (file: File) => Promise<Refusal | null>
  onRemove: (id: string, confirm: () => Promise<boolean>) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const { asking, confirm, answer } = useConfirm()

  useEffect(() => {
    if (!notice) return
    const timeout = setTimeout(() => setNotice(null), NOTICE_TIME)
    return () => clearTimeout(timeout)
  }, [notice])

  const message = notice ?? (full ? 'limit reached: 10 placed' : uploadsFull ? '5 uploads: remove one first' : null)

  return (
    <div className="noise fixed inset-x-0 bottom-0 border-t-line border-ink pb-[env(safe-area-inset-bottom)] dock:right-auto dock:bottom-[calc(var(--spacing-edge)+env(safe-area-inset-bottom))] dock:left-1/2 dock:w-max dock:max-w-[70vw] dock:-translate-x-1/2 dock:border-line dock:pb-0">
      <div className="flex h-strip items-center gap-gutter overflow-x-auto px-[calc(var(--spacing-edge)+env(safe-area-inset-left))] [scrollbar-width:none] dock:px-gutter">
        <button
          aria-label="upload a design"
          disabled={uploadsFull}
          className="grid size-tile flex-none place-items-center border-line border-ink bg-ground disabled:opacity-40"
          onClick={() => input.current?.click()}
        >
          <PlusGlyph />
        </button>
        <input
          ref={input}
          type="file"
          accept="image/png,image/webp"
          hidden
          onChange={async (event) => {
            const file = event.currentTarget.files?.[0]
            // So picking the same file again still fires a change.
            event.currentTarget.value = ''
            if (!file) return
            const refused = await onUpload(file)
            setNotice(refused && REFUSALS[refused])
          }}
        />
        {tiles.map(({ id, src, upload }) => (
          <div key={id} className="relative size-tile flex-none">
            <button
              aria-label={upload ? `your ${name(id)}` : name(id)}
              disabled={disabled || full}
              className="size-full border-line border-ink p-inset disabled:opacity-40"
              style={{ background: tone }}
              onClick={() => onDesign(id)}
            >
              <img src={src} alt="" loading="lazy" draggable={false} className="size-full object-contain" />
            </button>
            {upload && (
              <button
                aria-label={`remove your ${name(id)}`}
                className="absolute top-0 right-0 grid size-5 place-items-center border-line border-ink bg-ground"
                onClick={() => onRemove(id, confirm)}
              >
                <CrossGlyph />
              </button>
            )}
          </div>
        ))}
      </div>
      {message && (
        <p role="status" className="pointer-events-none absolute inset-x-0 top-0 grid h-strip place-items-center">
          <span className="border-line border-ink bg-ground px-gutter py-inset">{message}</span>
        </p>
      )}
      <AlertDialog.Root open={asking} onOpenChange={(open) => open || answer(false)}>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className="fixed inset-0 bg-ground/60" />
          <AlertDialog.Popup className="fixed top-1/2 left-1/2 w-[min(20rem,calc(100vw-2*var(--spacing-edge)))] -translate-1/2 border-line border-ink bg-ground shadow-raised outline-none">
            <AlertDialog.Title className="noise border-b-line border-ink py-inset text-center font-normal">
              <span className="bg-ground px-gutter">remove upload</span>
            </AlertDialog.Title>
            <AlertDialog.Description className="p-edge">it is placed on the body. removing it takes it off too.</AlertDialog.Description>
            <div className="flex border-t-line border-ink">
              <AlertDialog.Close className="h-target flex-1 border-r-line border-ink">keep</AlertDialog.Close>
              <button className="h-target flex-1 bg-accent text-ground" onClick={() => answer(true)}>
                remove
              </button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  )
}
