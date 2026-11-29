import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Box } from '../try-on'
import { createDesigns } from '../designs'
import { dollSet, paperDoll } from '../doll-set'
import { skyboxes } from '../skyboxes'
import { BackgroundPanel } from './BackgroundPanel'
import { BodyPanel } from './BodyPanel'
import { color } from './color'
import type { Color } from './color'
import { ColorSample } from './ColorPicker'
import { DesignStrip } from './DesignStrip'
import { GestureModeToggle } from './GestureModeToggle'
import { InkWidget } from './InkWidget'
import { PartPanel } from './PartPanel'
import { AccentPicker, AccentSwatch } from './AccentPicker'
import type { Accent } from './AccentPicker'
import { PrintSheet } from './PrintSheet'
import { SKIN_TONE_SWATCHES } from './skinTone'
import { ToolPopover } from './ToolPopover'
import { SelectionBox } from './SelectionBox'
import { useTryOn } from './useTryOn'
import { useWide } from './useWide'
import './look.css'

/** The middle skin swatch, so no tone is presented as the default person. */
const START_SKIN_TONE = SKIN_TONE_SWATCHES[3].tone

const START_BACKGROUND = color(0, 0, 0)

/** What the Ink colour picker shows on a Decal with its Design's own colours: its Ink's own black or white. */
const OWN_INK = { black: color(0, 0, 0), white: color(0, 0, 1) }

const START_BODY_TYPE = 'female-regular'

const START_BODY_PART = { id: 'left-forearm', side: 'front' } as const

const designs = createDesigns()

function Cursor({ className = '' }: { className?: string }) {
  return <span className={`inline-block h-[1.1em] w-[1ch] animate-blink bg-accent ${className}`} />
}

export function App() {
  const [accent, setAccent] = useState<Accent>('teal-blue')
  const [tone, setTone] = useState(START_SKIN_TONE)
  const [background, setBackground] = useState(START_BACKGROUND)
  const [print, setPrint] = useState<Promise<Blob> | null>(null)
  const [partOpen, setPartOpen] = useState(false)
  /** The Ink colour last picked for each Decal, by id; the snapshot keeps only its hex, which loses the hue of a grey. */
  const [inks, setInks] = useState<Record<string, Color>>({})
  const placeSelection = useRef<((box: Box | null) => void) | null>(null)
  const { ref, snapshot, tryOn } = useTryOn({
    dollSet,
    bodyType: START_BODY_TYPE,
    skinTone: START_SKIN_TONE.hex,
    bodyPart: START_BODY_PART,
    background: START_BACKGROUND.hex,
    skyboxes,
    onSelectionBox: (box) => placeSelection.current?.(box),
  })
  const unsupported = snapshot.status === 'unsupported'
  const ready = snapshot.status === 'ready'
  const shown = useSyncExternalStore(designs.subscribe, designs.getSnapshot)
  const wide = useWide()

  useEffect(() => {
    document.documentElement.dataset.accent = accent
  }, [accent])

  const selectedId = snapshot.selectedId
  const selected = snapshot.decals.find((decal) => decal.id === selectedId)
  useEffect(() => {
    if (!selectedId) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Delete' && event.key !== 'Backspace') return
      if ((event.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return
      event.preventDefault()
      tryOn?.removeDecal(selectedId)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId, tryOn])

  const inkWidget = selected && (
    <InkWidget
      color={selected.inkColor === null ? OWN_INK[shown.tiles.find((tile) => tile.id === selected.designId)?.ink ?? 'black'] : inks[selected.id]}
      picked={selected.inkColor !== null}
      onColor={(next) => {
        setInks((picked) => ({ ...picked, [selected.id]: next }))
        tryOn?.setInkColor(selected.id, next.hex)
      }}
      onReset={() => tryOn?.setInkColor(selected.id, null)}
      opacity={selected.opacity}
      onOpacity={(opacity) => tryOn?.setDecalOpacity(selected.id, opacity)}
    />
  )

  const printButton = (
    <button className="sl-button" disabled={!ready} onClick={() => tryOn && setPrint(tryOn.print())}>
      print
    </button>
  )

  const accentPicker = <AccentPicker accent={accent} onAccent={setAccent} />

  const body = (
    <ToolPopover label="body" side="top" align={wide ? 'start' : 'end'}>
      <BodyPanel
        bodyTypes={dollSet.bodyTypes}
        bodyType={snapshot.nextBodyType ?? snapshot.bodyType}
        onBodyType={(id) => tryOn?.setBodyType(id)}
        tone={tone}
        onTone={(next) => {
          setTone(next)
          tryOn?.setSkinTone(next.hex)
        }}
        skinTexture={snapshot.skinTexture}
        onSkinTexture={(on) => tryOn?.setSkinTexture(on)}
      />
    </ToolPopover>
  )

  return (
    <>
      <main
        hidden={unsupported}
        className="fixed inset-0 grid grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] wide:grid-cols-[var(--spacing-spine)_minmax(0,1fr)_var(--spacing-column)] wide:grid-rows-[minmax(0,1fr)]"
      >
        {wide && (
          <div className="grid grid-rows-[auto_minmax(0,1fr)] border-r-line border-black">
            <div className="grid justify-items-start gap-gap border-b-line border-black p-edge">
              {printButton}
              <ToolPopover label={<AccentSwatch accent={accent} />} name="accent" side="bottom" align="start" inverse>
                {accentPicker}
              </ToolPopover>
            </div>
            <div className="grain" />
          </div>
        )}
        {/* Full-bleed until wide, then a framed window. */}
        <div className="relative min-h-0 overflow-hidden border-black bg-black wide:m-edge wide:border-line">
          <canvas ref={ref} className="block size-full" />
          <SelectionBox
            placeRef={placeSelection}
            decal={selected}
            onFlip={(axis) => selected && tryOn?.flipDecal(selected.id, axis)}
            onDelete={() => selected && tryOn?.removeDecal(selected.id)}
            grip={{
              start: (centre, at) => selected && tryOn?.gripStart(selected.id, centre, at),
              move: (at) => tryOn?.gripMove(at),
              end: () => tryOn?.gripEnd(),
            }}
          />
          {/* A Body type swap shows it too, over the body still on screen, and a Skybox until its last face has loaded. */}
          {(snapshot.status === 'loading' || snapshot.nextBodyType || snapshot.nextSkybox) && (
            <p role="status" className="pointer-events-none absolute inset-0 grid place-items-center text-accent">
              {/* On black, as the Background behind it may be as light as the Accent. */}
              <span className="bg-black p-inset">
                LOADING
                <Cursor className="ml-[0.2ch] translate-y-[0.2em]" />
              </span>
            </p>
          )}
          {snapshot.status === 'error' && (
            <p role="alert" className="pointer-events-none absolute inset-0 grid place-items-center text-accent">
              ERROR
            </p>
          )}
          <div className="absolute top-[calc(var(--spacing-edge)+env(safe-area-inset-top))] left-edge flex gap-gap">
            <ToolPopover label={<ColorSample color={background} />} name="background" side="bottom" align="start">
              <BackgroundPanel
                skyboxes={skyboxes}
                skybox={snapshot.nextSkybox ?? snapshot.skybox}
                onSkybox={(id) => tryOn?.setSkybox(id)}
                color={background}
                onColor={(next) => {
                  setBackground(next)
                  tryOn?.setBackground(next.hex)
                }}
              />
            </ToolPopover>
            {/* When wide, print and the Accent are in the spine. */}
            {!wide && (
              <ToolPopover label="more" side="bottom" align="start">
                <div className="grid justify-items-stretch gap-edge">
                  {printButton}
                  {accentPicker}
                </div>
              </ToolPopover>
            )}
          </div>
          <div className="absolute top-[calc(var(--spacing-edge)+env(safe-area-inset-top))] right-edge flex gap-gap">
            <GestureModeToggle mode={snapshot.mode} disabled={!snapshot.selectedId} onMode={(mode) => tryOn?.setMode(mode)} />
            <ToolPopover label="part" side="bottom" disabled={!ready} open={partOpen} onOpenChange={setPartOpen} className="h-72 w-72">
              <PartPanel
                paperDoll={paperDoll}
                bodyPart={snapshot.bodyPart}
                onBodyPart={(id) => {
                  tryOn?.setBodyPart(id, snapshot.bodyPart.side)
                  setPartOpen(false)
                }}
                // Keeps the popover open, to pick from the other drawing.
                onSide={(side) => tryOn?.setBodyPart(snapshot.bodyPart.id, side)}
              />
            </ToolPopover>
          </div>
          {/* Body sits on the side away from the Ink widget, which heads the Design column when wide. */}
          <div className="absolute bottom-edge left-edge">{wide ? body : inkWidget}</div>
          {!wide && <div className="absolute right-edge bottom-edge">{body}</div>}
        </div>
        <div className="flex min-h-0 min-w-0 flex-col *:last:min-h-0 *:last:flex-1">
          {wide && inkWidget && <div className="border-b-line border-l-line border-black bg-accent p-edge">{inkWidget}</div>}
          <DesignStrip
            designs={shown}
            disabled={!ready}
            full={snapshot.full}
            onDesign={(id) => designs.load(id).then((design) => tryOn?.addDecal(design), console.error)}
            onUpload={designs.upload}
            onRemove={(id, confirm) => tryOn && designs.remove(id, tryOn, confirm)}
          />
        </div>
        {print && <PrintSheet print={print} onClose={() => setPrint(null)} />}
      </main>
      {unsupported && (
        <div role="alert" className="fixed inset-inset grid place-items-center border-line border-black p-edge text-center">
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
