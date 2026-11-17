import { useEffect, useState, useSyncExternalStore } from 'react'
import { createDesigns } from '../designs'
import { dollSet, paperDoll } from '../doll-set'
import { BodyPartPicker } from './BodyPartPicker'
import { BodyTypeSkinTone } from './BodyTypeSkinTone'
import { DesignStrip } from './DesignStrip'
import { GestureModeToggle } from './GestureModeToggle'
import { Menu } from './Menu'
import type { Accent } from './Menu'
import { PrintSheet } from './PrintSheet'
import { skinTone } from './skinTone'
import { useTryOn } from './useTryOn'
import './look.css'

/** Mid-range, so no tone is presented as the default person. */
const START_SKIN_TONE = skinTone(0.5, 0.5)

const START_BODY_PART = { id: 'left-forearm', side: 'front' } as const

const designs = createDesigns()

/** The Accent on <html>, as the hex look.css gives it. */
function accentColor() {
  return getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()
}

export function App() {
  const [accent, setAccent] = useState<Accent>('teal-blue')
  const [tone, setTone] = useState(START_SKIN_TONE)
  const [print, setPrint] = useState<Promise<Blob> | null>(null)
  const { ref, snapshot, tryOn } = useTryOn({
    dollSet,
    skinTone: START_SKIN_TONE.hex,
    bodyPart: START_BODY_PART,
    selectionColor: accentColor(),
    background: '#000',
  })
  const unsupported = snapshot.status === 'unsupported'
  const strip = useSyncExternalStore(designs.subscribe, designs.getSnapshot)

  useEffect(() => {
    document.documentElement.dataset.accent = accent
    tryOn?.setSelectionColor(accentColor())
  }, [accent, tryOn])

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
          {snapshot.status === 'ready' && snapshot.nextBodyType && (
            <span role="status" aria-label="loading" className="pointer-events-none absolute top-gutter left-gutter h-[1.1em] w-[1ch] animate-blink bg-ink" />
          )}
          {snapshot.status === 'error' && (
            <p role="alert" className="pointer-events-none absolute inset-0 grid place-items-center">
              ERROR
            </p>
          )}
        </div>
        <GestureModeToggle mode={snapshot.mode} onMode={(mode) => tryOn?.setMode(mode)} />
        <Menu accent={accent} onAccent={setAccent} canPrint={snapshot.status === 'ready'} onPrint={() => tryOn && setPrint(tryOn.print())} />
        {snapshot.selectedId && (
          <button
            className="fixed bottom-(--controls-top) left-[calc(var(--spacing-edge)+env(safe-area-inset-left))] h-target border-line border-ink bg-ground px-gutter shadow-raised pressable"
            onClick={() => tryOn?.removeDecal(snapshot.selectedId!)}
          >
            delete
          </button>
        )}
        <div className="pointer-events-none fixed right-[calc(var(--spacing-edge)+env(safe-area-inset-right))] bottom-(--controls-bottom) left-[calc(var(--spacing-edge)+env(safe-area-inset-left))] flex justify-between gap-gutter *:pointer-events-auto *:shrink-0 dock:justify-center">
          <BodyPartPicker paperDoll={paperDoll} bodyPart={snapshot.bodyPart} onBodyPart={(id, side) => tryOn?.setBodyPart(id, side)} />
          <BodyTypeSkinTone
            bodyTypes={dollSet.bodyTypes}
            bodyType={snapshot.nextBodyType ?? snapshot.bodyType}
            onBodyType={(id) => tryOn?.setBodyType(id)}
            tone={tone}
            onTone={(next) => {
              setTone(next)
              tryOn?.setSkinTone(next.hex)
            }}
          />
        </div>
        <DesignStrip
          designs={strip}
          tone={tone.css}
          disabled={snapshot.status !== 'ready'}
          full={snapshot.full}
          onDesign={(id) => designs.load(id).then((design) => tryOn?.addDecal(design), console.error)}
          onUpload={designs.upload}
          onRemove={(id, confirm) => tryOn && designs.remove(id, tryOn, confirm)}
        />
        {print && <PrintSheet print={print} onClose={() => setPrint(null)} />}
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
