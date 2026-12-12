import { AlertDialog } from '@base-ui/react/alert-dialog'
import { useEffect, useId, useRef, useState } from 'react'
import type { DragEvent as ReactDragEvent, RefObject } from 'react'
import { MAX_EDGE, MAX_MEGABYTES, MAX_USER_SET } from '../designs'
import type { AddResult, DesignsSnapshot, Refusal } from '../designs'
import { DeleteTag } from './DeleteTag'
import { Tabs } from './Tabs'
import { ToolPopover } from './ToolPopover'
import { useWide } from './useWide'

const REFUSALS: Record<Refusal, string> = {
  type: 'png or webp only',
  size: `too big: ${MAX_MEGABYTES} MB max`,
  pixels: `too big: ${MAX_EDGE} px max`,
  decode: "can't read this image",
}

function addNotice({ refused, skipped }: AddResult) {
  const lines = refused.map(({ name, refusal }) => `${name}: ${REFUSALS[refusal]}`)
  if (skipped) lines.push(`${skipped} skipped: ${MAX_USER_SET} max`)
  return lines.length ? lines.join('\n') : null
}

/** Milliseconds a notice stays up. */
const NOTICE_TIME = 3000

function nameFromId(id: string) {
  return id.replaceAll('-', ' ')
}

type DesignSet = 'demo' | 'yours'
const DESIGN_SETS: DesignSet[] = ['demo', 'yours']

/** Only a drag that carries files is taken, so dragging text or a link over the strip does nothing. */
function hasFiles(event: { dataTransfer: DataTransfer | null }) {
  return event.dataTransfer?.types.includes('Files') ?? false
}

function overWithFiles(event: DragEvent | ReactDragEvent) {
  if (hasFiles(event)) event.preventDefault()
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
 * The Demo set and the User set as two tabs, the User set's led by the tile that adds to it: a row along the bottom, two columns beside the canvas when wide.
 * Files dropped onto the strip or onto `dropOn` are added too.
 * The "?" panel credits the Demo set, or says the User set stays on the device, by the open tab: it is at the foot when wide, beside the tabs otherwise.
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
  onDeleteDesign,
  restored,
  dropOn,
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
  onDeleteDesign: (id: string, confirm: () => Promise<boolean>) => void
  /** Settles once the User set kept on the device is read back. */
  restored: Promise<unknown>
  /** Another place that takes dropped files, such as the canvas. */
  dropOn?: RefObject<HTMLElement | null>
  /** There is a Selected Decal to delete. */
  selected: boolean
  /** Leave out where the Decal's own menu is the only way to delete it, to give its row to the canvas. */
  onDelete?: () => void
}) {
  const wide = useWide()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const replaceInput = useRef<HTMLInputElement>(null)
  const [replacing, setReplacing] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const { asking, confirm, answer } = useConfirm()
  const [isRestored, setRestored] = useState(false)
  /** Null until the User set is read back and the load rule picks a tab; "demo" shows meanwhile. */
  const [open, setOpen] = useState<DesignSet | null>(null)
  const shown = open ?? 'demo'

  useEffect(() => {
    let live = true
    const settle = () => live && setRestored(true)
    restored.then(settle, settle)
    return () => {
      live = false
    }
  }, [restored])

  if (isRestored && open === null) setOpen(userSet.length ? 'yours' : 'demo')

  useEffect(() => {
    if (!notice) return
    const timeout = setTimeout(() => setNotice(null), NOTICE_TIME)
    return () => clearTimeout(timeout)
  }, [notice])

  const tabId = (set: DesignSet) => `${id}-tab-${set}`
  const panelId = (set: DesignSet) => `${id}-panel-${set}`

  async function add(files: File[]) {
    if (!files.length) return
    const result = await onAdd(files)
    setNotice(addNotice(result))
  }

  function drop(event: DragEvent | ReactDragEvent) {
    if (!hasFiles(event)) return
    event.preventDefault()
    setOpen('yours')
    void add([...(event.dataTransfer?.files ?? [])])
  }
  const dropLatest = useRef(drop)
  useEffect(() => {
    dropLatest.current = drop
  })

  useEffect(() => {
    const target = dropOn?.current
    if (!target) return
    const onDrop = (event: DragEvent) => dropLatest.current(event)
    target.addEventListener('dragover', overWithFiles)
    target.addEventListener('drop', onDrop)
    return () => {
      target.removeEventListener('dragover', overWithFiles)
      target.removeEventListener('drop', onDrop)
    }
  }, [dropOn])

  const message = notice ?? (full ? 'limit reached: 10 placed' : userSetFull ? `${MAX_USER_SET} designs: remove one first` : null)

  const tiles: Record<DesignSet, { id: string; name: string; src: string; ink: string }[]> = {
    demo: demoSet.map((tile) => ({ ...tile, name: nameFromId(tile.id) })),
    yours: userSet,
  }

  const about = (
    <ToolPopover label="?" name="about these designs" glyph side="top" align="start">
      {shown === 'demo' ? (
        <p>
          demo catalogue by{' '}
          <a href="https://nataliiamusikhina.com" target="_blank" rel="noopener noreferrer" className="underline">
            Nataliia Musikhina
          </a>
        </p>
      ) : (
        <p>images stay on this device, not uploaded</p>
      )}
    </ToolPopover>
  )

  return (
    <div
      className="relative isolate flex min-h-0 min-w-0 flex-col border-t-line border-black wide:border-t-0 wide:border-l-line"
      onDragOver={overWithFiles}
      onDrop={drop}
    >
      {/* Its own layer: `grain` sets image-rendering, which the tiles' images would inherit. */}
      <div className="grain absolute inset-0 -z-10" />
      {/* In a row the tabs stand first and scroll away with the tiles; in two columns they stay at the top. */}
      <div className="flex min-h-0 flex-1 overflow-x-auto [scrollbar-width:none] wide:flex-col wide:overflow-x-visible">
        <div className="flex flex-none items-center gap-gap pl-edge wide:px-edge wide:pt-gap">
          <Tabs label="design sets" tabs={DESIGN_SETS} open={shown} onOpen={setOpen} vertical={!wide} tabId={tabId} panelId={panelId} />
          {!wide && about}
        </div>
        {DESIGN_SETS.map((set) => {
          const yours = set === 'yours'
          return (
            // Padded on every side, so a lifted tile's shadow is not cut by the scroll box. Smaller tiles in a row, to leave the canvas its height.
            <div
              key={set}
              role="tabpanel"
              id={panelId(set)}
              aria-labelledby={tabId(set)}
              hidden={shown !== set}
              className="flex min-h-0 flex-1 gap-gap p-edge [scrollbar-width:none] max-wide:py-[calc(2*var(--inset))] max-wide:pl-gap max-wide:[--tile:72px] wide:grid wide:grid-cols-2 wide:content-start wide:overflow-auto wide:pt-gap"
            >
              {yours && (
                <button aria-label="add designs" disabled={userSetFull} className="sl-tile" onClick={() => input.current?.click()}>
                  <span className="sl-label">add</span>
                </button>
              )}
              {tiles[set].map(({ id, name, src, ink }) => (
                <div key={id} className="relative flex-none">
                  <button aria-label={yours ? `your ${name}` : name} disabled={disabled || full} data-ink={ink} className="sl-tile" onClick={() => onDesign(id)}>
                    <img src={src} alt="" loading="lazy" draggable={false} />
                  </button>
                  {yours && (
                    <>
                      <button
                        aria-label={`replace your ${name}`}
                        className="sl-button sl-glyph sl-button-small absolute top-0 left-0"
                        onClick={() => {
                          setReplacing(id)
                          replaceInput.current?.click()
                        }}
                      >
                        {/* U+FE0E keeps iOS from drawing the glyph as emoji. */}
                        {'↻︎'}
                      </button>
                      <DeleteTag label={`remove your ${name}`} onClick={() => onDeleteDesign(id, confirm)} />
                    </>
                  )}
                </div>
              ))}
            </div>
          )
        })}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/webp"
        multiple
        hidden
        onChange={(event) => {
          const files = [...(event.currentTarget.files ?? [])]
          // So picking the same files again still fires a change.
          event.currentTarget.value = ''
          void add(files)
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
      {(wide || onDelete) && (
        <div className="flex justify-between px-edge pb-edge">
          {wide && about}
          {onDelete && (
            // Hidden, it keeps its place, so the canvas keeps its size.
            <button aria-label="delete the selected design" className="sl-button" style={{ visibility: selected ? undefined : 'hidden' }} onClick={onDelete}>
              delete
            </button>
          )}
        </div>
      )}
      {message && (
        <p role="status" className="pointer-events-none absolute top-edge left-edge z-10 border-line border-black bg-accent px-edge py-inset whitespace-pre-line">
          {message}
        </p>
      )}
      <AlertDialog.Root open={asking} onOpenChange={(open) => open || answer(false)}>
        <AlertDialog.Portal>
          <AlertDialog.Popup className="sl-popover fixed top-1/2 left-1/2 grid w-[min(20rem,calc(100vw-2*var(--edge)))] -translate-1/2 gap-edge p-edge outline-none">
            <AlertDialog.Title className="border-b-line border-black pb-edge font-normal">remove design</AlertDialog.Title>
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
