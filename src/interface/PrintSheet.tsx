import { Dialog } from '@base-ui/react/dialog'
import { useEffect, useState } from 'react'

const FILE_NAME = 'tattoo-try-on.png'

type Encoding = { file: File; url: string } | 'loading' | 'error'

/** The Print as a file and an object URL once encoded, the URL revoked when the Print changes or the sheet closes. */
function useEncoding(print: Promise<Blob>) {
  const [encoding, setEncoding] = useState<Encoding>('loading')
  useEffect(() => {
    let live = true
    let url: string | undefined
    print.then(
      (blob) => {
        if (!live) return
        const file = new File([blob], FILE_NAME, { type: blob.type })
        url = URL.createObjectURL(file)
        setEncoding({ file, url })
      },
      (error) => {
        console.error(error)
        if (live) setEncoding('error')
      },
    )
    return () => {
      live = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [print])
  return encoding
}

/** Its own tap, after the file is built: Safari can lose the Print tap's activation while the view renders. */
function share(file: File) {
  navigator.share({ files: [file] }).catch((error: unknown) => {
    // Closing the share sheet rejects too.
    if (!(error instanceof DOMException && error.name === 'AbortError')) console.error(error)
  })
}

function CrossGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" shapeRendering="crispEdges" fill="currentColor" aria-hidden>
      <path d="M2 2h2v2H2zM4 4h2v2H4zM6 6h4v4H6zM10 10h2v2h-2zM12 12h2v2h-2zM12 2h2v2h-2zM10 4h2v2h-2zM4 10h2v2H4zM2 12h2v2H2z" />
    </svg>
  )
}

const BUTTON = 'grid h-target flex-1 place-items-center border-line border-ink bg-ground shadow-raised pressable'

/** Full screen over the Try-on: the Print once it is encoded, to save or share; closing it goes back to editing. */
export function PrintSheet({ print, onClose }: { print: Promise<Blob>; onClose: () => void }) {
  const encoding = useEncoding(print)
  const ready = typeof encoding === 'object'
  const shareable = ready && navigator.canShare?.({ files: [encoding.file] }) === true

  return (
    <Dialog.Root open onOpenChange={(open) => open || onClose()}>
      <Dialog.Portal>
        <Dialog.Popup className="fixed inset-0 flex flex-col gap-gutter bg-ground pt-[calc(var(--spacing-edge)+var(--spacing-target)+var(--spacing-gutter)+env(safe-area-inset-top))] pr-[calc(var(--spacing-edge)+env(safe-area-inset-right))] pb-[calc(var(--spacing-edge)+env(safe-area-inset-bottom))] pl-[calc(var(--spacing-edge)+env(safe-area-inset-left))] outline-none">
          <Dialog.Title className="sr-only">print</Dialog.Title>
          <Dialog.Close
            aria-label="close"
            className="fixed top-[calc(var(--spacing-edge)+env(safe-area-inset-top))] right-[calc(var(--spacing-edge)+env(safe-area-inset-right))] grid size-target place-items-center border-line border-ink bg-ground shadow-raised pressable"
          >
            <CrossGlyph />
          </Dialog.Close>
          <div className="flex min-h-0 flex-1 items-center justify-center">
            {encoding === 'loading' && (
              <p>
                LOADING<span className="ml-[0.2ch] inline-block h-[1.1em] w-[1ch] translate-y-[0.2em] animate-blink bg-ink" />
              </p>
            )}
            {encoding === 'error' && <p role="alert">ERROR</p>}
            {ready && <img src={encoding.url} alt="your print" className="max-h-full max-w-full border-line border-ink" />}
          </div>
          {ready && (
            <div className="mx-auto flex w-full max-w-80 gap-gutter">
              <a href={encoding.url} download={FILE_NAME} className={BUTTON}>
                SAVE
              </a>
              {shareable && (
                <button className={BUTTON} onClick={() => share(encoding.file)}>
                  SHARE
                </button>
              )}
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
