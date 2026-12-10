import { AlertDialog } from '@base-ui/react/alert-dialog'
import { useEffect, useRef, useState } from 'react'
import type { AddResult, DesignsSnapshot, Refusal } from '../designs'

const REFUSALS: Record<Refusal, string> = {
  type: 'png or webp only',
  size: 'too big: 10 MB max',
  pixels: 'too big: 8192 px max',
  decode: "can't read this image",
}

function addNotice({ refused, skipped }: AddResult) {
  const lines = refused.map(({ name, refusal }) => `${name}: ${REFUSALS[refusal]}`)
  if (skipped) lines.push(`${skipped} skipped: 10 max`)
  return lines.length ? lines.join('\n') : null
}

/** Milliseconds a notice stays up. */
const NOTICE_TIME = 3000

function nameOf(id: string) {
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
 * The tile that adds Designs to the User set, then the User set's tiles and the Demo set's: a row along the bottom, two columns beside the canvas when wide.
 * Delete, for the Selected Decal, is at the foot when `onDelete` is given.
 * Black ink lies on white paper and white ink on black, so both show.
 */
export function DesignStrip({
  designs: { demoSet, userSet, full: userSetFull },
  disabled,
  full,
  onDesign,
  onAdd,
  onReplace,
  onRemove,
  selected,
  onDelete,
}: {
  designs: DesignsSnapshot
  disabled: boolean
  full: boolean
  onDesign: (id: string) => void
  onAdd: (files: File[]) => Promise<AddResult>
  /** Why the file was refused, or null. */
  onReplace: (id: string, file: File) => Promise<Refusal | null>
  onRemove: (id: string, confirm: () => Promise<boolean>) => void
  /** There is a Selected Decal to delete. */
  selected: boolean
  /** Leave out where the Decal's own menu is the only way to delete it, to give its row to the canvas. */
  onDelete?: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const replaceInput = useRef<HTMLInputElement>(null)
  const [replacing, setReplacing] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const { asking, confirm, answer } = useConfirm()

  useEffect(() => {
    if (!notice) return
    const timeout = setTimeout(() => setNotice(null), NOTICE_TIME)
    return () => clearTimeout(timeout)
  }, [notice])

  const message = notice ?? (full ? 'limit reached: 10 placed' : userSetFull ? '10 uploads: remove one first' : null)

  return (
    <div className="relative isolate flex min-h-0 min-w-0 flex-col border-t-line border-black wide:border-t-0 wide:border-l-line">
      {/* Its own layer: `grain` sets image-rendering, which the tiles' images would inherit. */}
      <div className="grain absolute inset-0 -z-10" />
      {/* Padded on every side, so a lifted tile's shadow is not cut by the scroll box. Smaller tiles in a row, to leave the canvas its height. */}
      <div className="flex min-h-0 flex-1 gap-gap overflow-auto p-edge [scrollbar-width:none] max-wide:py-[calc(2*var(--inset))] max-wide:[--tile:72px] wide:grid wide:grid-cols-2 wide:content-start">
        <button aria-label="upload a design" disabled={userSetFull} className="sl-tile" onClick={() => input.current?.click()}>
          <span className="sl-label">upload</span>
        </button>
        <input
          ref={input}
          type="file"
          accept="image/png,image/webp"
          multiple
          hidden
          onChange={async (event) => {
            const files = [...(event.currentTarget.files ?? [])]
            // So picking the same files again still fires a change.
            event.currentTarget.value = ''
            if (files.length) setNotice(addNotice(await onAdd(files)))
          }}
        />
        <input
          ref={replaceInput}
          type="file"
          accept="image/png,image/webp"
          hidden
          onChange={async (event) => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (!file || !replacing) return
            const refused = await onReplace(replacing, file)
            setNotice(refused && REFUSALS[refused])
          }}
        />
        {[...userSet.map((tile) => ({ ...tile, user: true })), ...demoSet.map((tile) => ({ ...tile, name: nameOf(tile.id), user: false }))].map(({ id, name, src, ink, user }) => (
          <div key={id} className="relative flex-none">
            <button
              aria-label={user ? `your ${name}` : name}
              disabled={disabled || full}
              data-ink={ink}
              className="sl-tile"
              onClick={() => onDesign(id)}
            >
              <img src={src} alt="" loading="lazy" draggable={false} />
            </button>
            {user && (
              <>
                <button
                  aria-label={`replace your ${name}`}
                  className="sl-button sl-glyph sl-button-small absolute top-0 left-0"
                  onClick={() => {
                    setReplacing(id)
                    replaceInput.current?.click()
                  }}
                >
                  {/* U+FE0E keeps iOS from drawing the glyphs as emoji. */}
                  {'\u21BB\uFE0E'}
                </button>
                <button
                  aria-label={`remove your ${name}`}
                  className="sl-button sl-glyph sl-button-small absolute top-0 right-0"
                  onClick={() => onRemove(id, confirm)}
                >
                  {'\u2715\uFE0E'}
                </button>
              </>
            )}
          </div>
        ))}
      </div>
      {onDelete && (
        // Hidden, it keeps its place, so the canvas keeps its size.
        <div className="flex px-edge pb-edge wide:justify-end">
          <button aria-label="delete the selected design" className="sl-button" style={{ visibility: selected ? undefined : 'hidden' }} onClick={onDelete}>
            delete
          </button>
        </div>
      )}
      {message && (
        <p role="status" className="pointer-events-none absolute whitespace-pre-line top-edge left-edge border-line border-black bg-accent px-edge py-inset">
          {message}
        </p>
      )}
      <AlertDialog.Root open={asking} onOpenChange={(open) => open || answer(false)}>
        <AlertDialog.Portal>
          <AlertDialog.Popup className="sl-popover fixed top-1/2 left-1/2 grid w-[min(20rem,calc(100vw-2*var(--edge)))] -translate-1/2 gap-edge p-edge outline-none">
            <AlertDialog.Title className="border-b-line border-black pb-edge font-normal">remove upload</AlertDialog.Title>
            <AlertDialog.Description>it is placed on the body. removing it takes it off too.</AlertDialog.Description>
            <div className="flex gap-gap">
              <AlertDialog.Close className="sl-button flex-1">keep</AlertDialog.Close>
              <button className="sl-button flex-1" onClick={() => answer(true)}>
                remove
              </button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  )
}
