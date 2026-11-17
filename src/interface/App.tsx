import { useEffect, useState } from 'react'
import { dollSet } from '../doll-set'
import { Menu } from './Menu'
import type { Accent } from './Menu'
import { useTryOn } from './useTryOn'
import './look.css'

export function App() {
  const [accent, setAccent] = useState<Accent>('teal-blue')
  const { ref, snapshot } = useTryOn({
    dollSet,
    selectionColor: getComputedStyle(document.documentElement).getPropertyValue('--accent'),
    background: '#000',
  })
  const unsupported = snapshot.status === 'unsupported'

  useEffect(() => {
    document.documentElement.dataset.accent = accent
  }, [accent])

  return (
    <>
      <main className="fixed inset-0" hidden={unsupported}>
        <div className="absolute inset-inset border-line border-ink">
          <canvas ref={ref} className="block size-full" />
          {snapshot.status === 'loading' && (
            <p className="pointer-events-none absolute inset-0 grid place-items-center">
              <span>
                LOADING<span className="ml-[0.2ch] inline-block h-[1.1em] w-[1ch] translate-y-[0.2em] animate-blink bg-ink" />
              </span>
            </p>
          )}
          {snapshot.status === 'error' && (
            <p role="alert" className="pointer-events-none absolute inset-0 grid place-items-center">
              ERROR
            </p>
          )}
        </div>
        <Menu accent={accent} onAccent={setAccent} />
      </main>
      {unsupported && (
        <div role="alert" className="fixed inset-inset grid place-items-center border-line border-ink p-edge text-center">
          <p>
            this browser can't show the 3D view.
            <br />
            try Safari on iOS 26 or a recent Chrome.
          </p>
        </div>
      )}
    </>
  )
}
