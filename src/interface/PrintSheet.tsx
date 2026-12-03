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

const BUTTON = 'sl-button flex-1 grid place-items-center'

/** Full screen over the Try-on: the Print once it is encoded, to save or share; closing it goes back to editing. */
export function PrintSheet({ print, onClose }: { print: Promise<Blob>; onClose: () => void }) {
  const encoding = useEncoding(print)
  const ready = typeof encoding === 'object'
  const shareable = ready && navigator.canShare?.({ files: [encoding.file] }) === true

  return (
    <Dialog.Root open onOpenChange={(open) => open || onClose()}>
      <Dialog.Portal>
        <Dialog.Popup className="fixed inset-0 flex flex-col gap-edge bg-accent pt-[calc(var(--edge)+var(--target)+var(--edge)+env(safe-area-inset-top))] pr-[calc(var(--edge)+env(safe-area-inset-right))] pb-[calc(var(--edge)+env(safe-area-inset-bottom))] pl-[calc(var(--edge)+env(safe-area-inset-left))] outline-none">
          <Dialog.Title className="sr-only">print</Dialog.Title>
          <Dialog.Close
            aria-label="close"
            className="fixed top-[calc(var(--edge)+env(safe-area-inset-top))] right-[calc(var(--edge)+env(safe-area-inset-right))] sl-button sl-glyph"
          >
            {'\u2715\uFE0E'}
          </Dialog.Close>
          <div className="flex min-h-0 flex-1 items-center justify-center">
            {encoding === 'loading' && (
              <p>
                LOADING<span className="ml-[0.2ch] inline-block h-[1.1em] w-[1ch] translate-y-[0.2em] animate-blink bg-black" />
              </p>
            )}
            {encoding === 'error' && <p role="alert">ERROR</p>}
            {ready && <img src={encoding.url} alt="your print" className="max-h-full max-w-full border-line border-black bg-black" />}
          </div>
          {ready && (
            <div className="mx-auto flex w-full max-w-80 gap-gap">
              <a href={encoding.url} download={FILE_NAME} className={BUTTON}>
                <span className="sl-label">save</span>
              </a>
              {shareable && (
                <button className={BUTTON} onClick={() => share(encoding.file)}>
                  <span className="sl-label">share</span>
                </button>
              )}
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
