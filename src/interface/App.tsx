import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createDesigns } from '../designs'
import { dollSet, paperDoll } from '../doll-set'
import { BodyPanel } from './BodyPanel'
import { color } from './color'
import type { Color } from './color'
import { ColorPicker, ColorSample } from './ColorPicker'
import { DesignStrip } from './DesignStrip'
import { FlipButtons } from './FlipButtons'
import { GestureModeToggle } from './GestureModeToggle'
import { InkWidget } from './InkWidget'
import { PartPanel } from './PartPanel'
import { AccentPicker, AccentSwatch } from './AccentPicker'
import type { Accent } from './AccentPicker'
import { PrintSheet } from './PrintSheet'
import { SKIN_TONE_SWATCHES } from './skinTone'
import { ToolPopover } from './ToolPopover'
import { TransformPanel } from './TransformPanel'
import { useTryOn } from './useTryOn'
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
  const selection = useRef<HTMLDivElement>(null)
  const { ref, snapshot, tryOn } = useTryOn({
    dollSet,
    bodyType: START_BODY_TYPE,
    skinTone: START_SKIN_TONE.hex,
    bodyPart: START_BODY_PART,
    background: START_BACKGROUND.hex,
    // Written to the element, not to state: the box changes on every frame of a drag or an orbit.
    onSelectionBox(box) {
      const frame = selection.current
      if (!frame) return
      frame.hidden = box === null
      if (box) Object.assign(frame.style, { translate: `${box.x}px ${box.y}px`, width: `${box.width}px`, height: `${box.height}px` })
    },
  })
  const unsupported = snapshot.status === 'unsupported'
  const ready = snapshot.status === 'ready'
  const shown = useSyncExternalStore(designs.subscribe, designs.getSnapshot)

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

  return (
    <>
      <main
        hidden={unsupported}
        className="fixed inset-0 grid grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] wide:grid-cols-[var(--spacing-spine)_minmax(0,1fr)_var(--spacing-column)] wide:grid-rows-[minmax(0,1fr)]"
      >
        <div className="hidden grid-rows-[auto_minmax(0,1fr)] border-r-line border-black wide:grid">
          <div className="grid justify-items-start border-b-line border-black p-edge">{printButton}</div>
          <div className="grain" />
        </div>
        {/* Full-bleed until wide, then a framed window. */}
        <div className="relative min-h-0 overflow-hidden border-black bg-black wide:m-edge wide:border-line">
          <canvas ref={ref} className="block size-full" />
          {/* The box is the Decal's rectangle; the line is drawn outside it. */}
          <div ref={selection} hidden className="pointer-events-none absolute top-0 left-0 -m-(--line) box-content border-line border-accent">
            {selected && (
              <div className="pointer-events-auto absolute bottom-full left-0 mb-gap flex gap-gap">
                <FlipButtons flip={selected.flip} onFlip={(axis) => tryOn?.flipDecal(selected.id, axis)} />
              </div>
            )}
          </div>
          {/* A Body type swap shows it too; the body on screen stays under it until the next one has loaded. */}
          {(snapshot.status === 'loading' || snapshot.nextBodyType) && (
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
          <div className="absolute top-[calc(var(--spacing-edge)+env(safe-area-inset-top))] right-edge flex flex-col gap-gap">
            <GestureModeToggle mode={snapshot.mode} disabled={!snapshot.selectedId} onMode={(mode) => tryOn?.setMode(mode)} />
            {snapshot.selectedId && (
              <button aria-label="delete the selected design" className="sl-button px-0 font-sign text-sign" onClick={() => tryOn?.removeDecal(snapshot.selectedId!)}>
                {'\u2715\uFE0E'}
              </button>
            )}
          </div>
          <div className="absolute top-[calc(var(--spacing-edge)+env(safe-area-inset-top))] left-edge">
            <ToolPopover label={<AccentSwatch accent={accent} />} name="accent" side="bottom" align="start" inverse>
              <AccentPicker accent={accent} onAccent={setAccent} />
            </ToolPopover>
          </div>
          {selected && (
            <div className="absolute bottom-edge left-edge flex flex-col items-start gap-gap">
              {/* When wide, it heads the Design column. */}
              <div className="wide:hidden">{inkWidget}</div>
              {/* Touch scales and turns a Decal with two fingers; a mouse or trackpad gets the sliders. */}
              <div className="hidden pointer-fine:block">
                <TransformPanel transform={selected.transform} onTransform={(transform) => tryOn?.transformDecal(selected.id, transform)} />
              </div>
            </div>
          )}
          <div className="absolute right-edge bottom-edge flex flex-col items-stretch gap-gap">
            {/* When wide, print is in the left column. */}
            <div className="grid wide:hidden">{printButton}</div>
            <ToolPopover label={<ColorSample color={background} />} name="background" side="top">
              <ColorPicker
                color={background}
                onColor={(next) => {
                  setBackground(next)
                  tryOn?.setBackground(next.hex)
                }}
              />
            </ToolPopover>
            <ToolPopover label="body" side="top">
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
            <ToolPopover label="part" side="top" disabled={!ready} open={partOpen} onOpenChange={setPartOpen} className="h-72 w-72">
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
        </div>
        <div className="flex min-h-0 min-w-0 flex-col *:last:min-h-0 *:last:flex-1">
          {inkWidget && <div className="hidden border-b-line border-l-line border-black bg-accent p-edge wide:block">{inkWidget}</div>}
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
