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
 * The upload tile, then the tiles in `designs`: a row along the bottom, two columns beside the canvas when wide.
 * Black ink lies on white paper and white ink on black, so both show.
 */
export function DesignStrip({
  designs: { tiles, full: uploadsFull },
  disabled,
  full,
  onDesign,
  onUpload,
  onRemove,
}: {
  designs: DesignsSnapshot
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
    <div className="relative isolate min-h-0 min-w-0 border-t-line border-black wide:border-t-0 wide:border-l-line">
      {/* Its own layer: `grain` sets image-rendering, which the tiles' images would inherit. */}
      <div className="grain absolute inset-0 -z-10" />
      {/* Padded on every side, so a lifted tile's shadow is not cut by the scroll box. */}
      <div className="flex size-full gap-gap overflow-auto p-edge [scrollbar-width:none] wide:grid wide:grid-cols-2 wide:content-start">
        <button aria-label="upload a design" disabled={uploadsFull} className="sl-tile grid place-items-center bg-accent font-sign text-sign" onClick={() => input.current?.click()}>
          {/* U+FE0E keeps iOS from drawing the glyph as emoji. */}
          {'\u27E1\uFE0E'}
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
        {tiles.map(({ id, src, ink, upload }) => (
          <div key={id} className="relative flex-none">
            <button
              aria-label={upload ? `your ${name(id)}` : name(id)}
              disabled={disabled || full}
              className={`sl-tile ${ink === 'black' ? 'bg-white' : 'bg-black'}`}
              onClick={() => onDesign(id)}
            >
              <img src={src} alt="" loading="lazy" draggable={false} className="size-full object-contain" />
            </button>
            {upload && (
              <button
                aria-label={`remove your ${name(id)}`}
                className="absolute top-0 right-0 grid size-6 place-items-center border-line border-black bg-accent font-sign"
                onClick={() => onRemove(id, confirm)}
              >
                {'\u2715\uFE0E'}
              </button>
            )}
          </div>
        ))}
      </div>
      {message && (
        <p role="status" className="pointer-events-none absolute top-edge left-edge border-line border-black bg-accent px-edge py-inset">
          {message}
        </p>
      )}
      <AlertDialog.Root open={asking} onOpenChange={(open) => open || answer(false)}>
        <AlertDialog.Portal>
          <AlertDialog.Popup className="fixed top-1/2 left-1/2 grid w-[min(20rem,calc(100vw-2*var(--spacing-edge)))] -translate-1/2 gap-edge border-line border-black bg-accent p-edge shadow-raised outline-none">
            <AlertDialog.Title className="border-b-line border-black pb-edge font-normal">remove upload</AlertDialog.Title>
            <AlertDialog.Description>it is placed on the body. removing it takes it off too.</AlertDialog.Description>
            <div className="flex gap-gap">
              <AlertDialog.Close className="sl-button flex-1">keep</AlertDialog.Close>
              <button aria-pressed className="sl-button flex-1" onClick={() => answer(true)}>
                remove
              </button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  )
}
