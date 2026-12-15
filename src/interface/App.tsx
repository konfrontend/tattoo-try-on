import { Toolbar } from '@base-ui/react/toolbar'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import type { Box } from '../try-on'
import { createDesigns } from '../designs'
import { bodySet, paperDoll } from '../body-set'
import { skyboxes } from '../skyboxes'
import { SourceLink } from './SourceLink'
import { Strip } from './Strip'
import { BackgroundPanel } from './BackgroundPanel'
import { BodyPanel } from './BodyPanel'
import { color } from './color'
import type { Color } from './color'
import { DecalMenu } from './DecalMenu'
import { DecalTools } from './DecalTools'
import { DesignStrip } from './DesignStrip'
import { InkPopover } from './InkPopover'
import { OpacityPopover } from './OpacityPopover'
import { PartPopover } from './PartPopover'
import { AccentSelect } from './AccentPicker'
import type { Accent } from './AccentPicker'
import { PrintSheet } from './PrintSheet'
import { SkinPanel } from './SkinPanel'
import { SKIN_TONE_SWATCHES } from './skinTone'
import { ToolPopover } from './ToolPopover'
import { SelectionBox } from './SelectionBox'
import { readStart, writeStart } from './start'
import type { Start } from './start'
import { useTryOn } from './useTryOn'
import { useWide } from './useWide'
import './look.css'

/** The middle skin swatch, so no tone is presented as the default person. */
const START_SKIN_TONE = SKIN_TONE_SWATCHES[3].tone

const START_BACKGROUND = color(0, 0, 0)

/** What the Ink colour picker shows on a Decal with its Design's own colours: its Ink's own black or white. */
const OWN_INK = { black: color(0, 0, 0), white: color(0, 0, 1) }

const START = readStart(
  location.search,
  bodySet,
  skyboxes.map((skybox) => skybox.id),
  { bodyType: 'female-medium', skybox: null, accent: 'teal-blue' },
)

/** Replaces the history entry, so Back leaves the page instead of stepping through picks. */
function syncAddress(picked: Partial<Start>) {
  const url = new URL(location.href)
  url.search = writeStart(url.search, picked, bodySet)
  history.replaceState(history.state, '', url)
}

const START_BODY_PART = { id: 'left-forearm', side: 'front' } as const

const designs = createDesigns()

/** Where a Strip's hit areas grow to a target: over the canvas. */
const REACH = {
  down: '[--reach:0_0_calc(var(--band)-var(--target))]',
  up: '[--reach:calc(var(--band)-var(--target))_0_0]',
  left: '[--reach:0_0_0_calc(var(--band)-var(--target))]',
}

function Cursor({ className = '' }: { className?: string }) {
  return <span className={`inline-block h-[1.1em] w-[1ch] animate-blink bg-accent ${className}`} />
}

export function App() {
  const [accent, setAccent] = useState<Accent>(START.accent)
  const [tone, setTone] = useState(START_SKIN_TONE)
  const [background, setBackground] = useState(START_BACKGROUND)
  const [print, setPrint] = useState<Promise<Blob> | null>(null)
  /** The Ink colour last picked for each Decal, by id; the snapshot keeps only its hex, which loses the hue of a grey. */
  const [inks, setInks] = useState<Record<string, Color>>({})
  const placeSelection = useRef<((box: Box | null) => void) | null>(null)
  /** The Try-on's last selection box. */
  const selectionBox = useRef<Box | null>(null)
  const canvasFrame = useRef<HTMLDivElement>(null)
  const { ref, snapshot, tryOn } = useTryOn({
    bodySet,
    bodyType: START.bodyType,
    skinTone: START_SKIN_TONE.hex,
    skinTexture: true,
    bodyPart: START_BODY_PART,
    background: START_BACKGROUND.hex,
    skyboxes,
    skybox: START.skybox,
    onSelectionBox: (box) => {
      selectionBox.current = box
      placeSelection.current?.(box)
    },
  })
  const unsupported = snapshot.status === 'unsupported'
  const ready = snapshot.status === 'ready'
  const shown = useSyncExternalStore(designs.subscribe, designs.getSnapshot)
  const wide = useWide()

  useEffect(() => {
    // Sleeve's tokens read the Accent from `data-theme`.
    document.documentElement.dataset.theme = accent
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

  const deleteSelected = () => selected && tryOn?.removeDecal(selected.id)

  return (
    <>
      {/* Not `fixed`: Safari tints its toolbar with the first colour it samples from a viewport-sized fixed element, and keeps it when the Accent changes. */}
      {/* The static shell in index.html repeats the classes of this main, its spine and DesignStrip's outer boxes; change them together. */}
      <main
        hidden={unsupported}
        className="grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] wide:grid-cols-[var(--spacing-spine)_minmax(0,1fr)_var(--spacing-column)] wide:grid-rows-[minmax(0,1fr)]"
      >
        {wide && <div className="grain border-r-line border-black" />}
        {/* The canvas is full-bleed until wide, then framed by the Strips' thickness. */}
        <div className="relative min-h-0 min-w-0 wide:bg-accent wide:p-(--swatch) wide:pointer-coarse:p-target">
          <div ref={canvasFrame} className="relative size-full overflow-hidden border-black bg-black wide:border-line">
            <DecalMenu boxRef={selectionBox} onDelete={deleteSelected}>
              <canvas ref={ref} className="block size-full" />
            </DecalMenu>
            <SelectionBox
              placeRef={placeSelection}
              selected={selected !== undefined}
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
          </div>
          <Strip label="page" className={`absolute top-[env(safe-area-inset-top)] left-0 ${REACH.down}`}>
            <AccentSelect
              accent={accent}
              onAccent={(next) => {
                setAccent(next)
                syncAddress({ accent: next })
              }}
            />
            <Toolbar.Button className="sl-button" disabled={!ready} onClick={() => tryOn && setPrint(tryOn.print())}>
              <span className="sl-label">print</span>
            </Toolbar.Button>
            <SourceLink />
          </Strip>
          <Strip label="scene" className={`absolute top-[env(safe-area-inset-top)] right-0 ${REACH.down}`}>
            <ToolPopover
              label={
                <>
                  <span className="sl-label">background</span>
                  <span className="sl-sample" style={{ background: background.hex }} />
                </>
              }
              side="bottom"
            >
              <BackgroundPanel
                skyboxes={skyboxes}
                skybox={snapshot.nextSkybox ?? snapshot.skybox}
                onSkybox={(id) => {
                  tryOn?.setSkybox(id)
                  syncAddress({ skybox: id })
                }}
                color={background}
                onColor={(next) => {
                  setBackground(next)
                  tryOn?.setBackground(next.hex)
                }}
              />
            </ToolPopover>
          </Strip>
          <Strip label="body" className={`absolute bottom-0 left-0 ${REACH.up}`}>
            <ToolPopover
              label={
                <>
                  <span className="sl-sample" style={{ background: tone.css }} />
                  <span className="sl-label">skin</span>
                </>
              }
              name="skin tone"
              side="top"
              align="start"
            >
              <SkinPanel
                tone={tone}
                onTone={(next) => {
                  setTone(next)
                  tryOn?.setSkinTone(next.hex)
                }}
                skinTexture={snapshot.skinTexture}
                onSkinTexture={(on) => tryOn?.setSkinTexture(on)}
              />
            </ToolPopover>
            <ToolPopover
              label={<span className="sl-label">body</span>}
              side="top"
              align="start"
            >
              <BodyPanel
                bodyTypes={bodySet.bodyTypes}
                bodyType={snapshot.nextBodyType ?? snapshot.bodyType}
                onBodyType={(id) => {
                  tryOn?.setBodyType(id)
                  syncAddress({ bodyType: id })
                }}
              />
            </ToolPopover>
            <PartPopover
              paperDoll={paperDoll}
              bodyPart={snapshot.bodyPart}
              onBodyPart={({ id, side }) => tryOn?.setBodyPart(id, side)}
              disabled={!ready}
            />
          </Strip>
          {selected && (
            <>
              {/* Up from the ink Strip, whose top line is this one's bottom line, and over it, as its hit area reaches up. */}
              <Strip label="selected design" vertical className={`absolute right-0 bottom-[calc(var(--band)+var(--line))] z-1 ${REACH.left}`}>
                <DecalTools
                  flip={selected.flip}
                  onFlip={(axis) => tryOn?.flipDecal(selected.id, axis)}
                  gestureLock={snapshot.gestureLock}
                  onGestureLock={(on) => tryOn?.setGestureLock(on)}
                />
                <OpacityPopover opacity={selected.opacity} onOpacity={(opacity) => tryOn?.setDecalOpacity(selected.id, opacity)} />
              </Strip>
              <Strip label="ink" className={`absolute right-0 bottom-0 ${REACH.up}`}>
                <InkPopover
                  color={selected.inkColor === null ? OWN_INK[designs.ink(selected.designId) ?? 'black'] : inks[selected.id]}
                  picked={selected.inkColor !== null}
                  onColor={(next) => {
                    setInks((picked) => ({ ...picked, [selected.id]: next }))
                    tryOn?.setInkColor(selected.id, next.hex)
                  }}
                  onReset={() => tryOn?.setInkColor(selected.id, null)}
                />
              </Strip>
            </>
          )}
        </div>
        <DesignStrip
          designs={shown}
          disabled={!ready}
          full={snapshot.full}
          onDesign={(id) => designs.load(id).then((design) => tryOn?.addDecal(design), console.error)}
          onAdd={designs.add}
          // Without a Try-on there are no Decals to swap.
          onReplace={(id, file) => designs.replace(id, file, tryOn ?? { replaceDesign() {} })}
          onDeleteDesign={(id, confirm) => tryOn && designs.delete(id, tryOn, confirm)}
          restored={designs.restored}
          dropOn={canvasFrame}
          selected={selected !== undefined}
          onDelete={wide ? deleteSelected : undefined}
        />
        {print && <PrintSheet print={print} onClose={() => setPrint(null)} />}
      </main>
      {unsupported && (
        <div role="alert" className="fixed inset-inset grid place-items-center border-line border-black bg-accent p-edge text-center">
          <p>
            this browser can't show the 3D view.
            <br />
            try Safari on iOS 26 or a recent Chrome.
          </p>
        </div>
      )}
      <SpeedInsights />
    </>
  )
}
