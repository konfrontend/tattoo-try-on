import { Slider } from '@base-ui/react/slider'
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'
import { BUILDS } from '../try-on'
import type { BodyType } from '../try-on'
import { skinTone } from './skinTone'
import type { SkinTone } from './skinTone'

// U+FE0E keeps iOS from drawing the signs as emoji.
const SIGNS: Record<BodyType['sex'], string> = { female: '♀︎', male: '♂︎' }

const SWATCHES = [0, 0.25, 0.5, 0.75, 1].map((depth) => skinTone(depth, 0.5))

/** Pad cells painted, across and down; the canvas is scaled up smoothly, as its colours change slowly. */
const PAD_CELLS = [44, 28]

const KEY_STEP = 0.05

function paintPad(canvas: HTMLCanvasElement | null) {
  const context = canvas?.getContext('2d')
  if (!context) return
  const [across, down] = PAD_CELLS
  for (let y = 0; y < down; y++) {
    for (let x = 0; x < across; x++) {
      context.fillStyle = skinTone((y + 0.5) / down, (x + 0.5) / across).css
      context.fillRect(x, y, 1, 1)
    }
  }
}

function Cursor({ style }: { style: CSSProperties }) {
  return <span className="pointer-events-none absolute size-3 -translate-1/2 border-line border-black outline outline-accent" style={style} />
}

/** Depth down, undertone across. */
function Pad({ tone, onTone }: { tone: SkinTone; onTone: (tone: SkinTone) => void }) {
  function pick(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    onTone(skinTone((event.clientY - rect.top) / rect.height, (event.clientX - rect.left) / rect.width))
  }

  function step(event: KeyboardEvent) {
    const [down, across] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[event.key] ?? []
    if (down === undefined) return
    event.preventDefault()
    onTone(skinTone(tone.depth + down * KEY_STEP, tone.undertone + across * KEY_STEP))
  }

  return (
    <div className="border-line border-black">
      <div
        role="application"
        aria-label="skin tone: arrows change depth and undertone"
        tabIndex={0}
        className="relative h-35 w-55 touch-none"
        // Captured, so a drag past the pad keeps picking, clamped to its edge.
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          pick(event)
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) pick(event)
        }}
        onKeyDown={step}
      >
        <canvas ref={paintPad} width={PAD_CELLS[0]} height={PAD_CELLS[1]} className="block size-full" />
        <Cursor style={{ left: `${tone.undertone * 100}%`, top: `${tone.depth * 100}%` }} />
      </div>
    </div>
  )
}

/** The signs over the Build slider: together they pick one Body type. */
function BodyTypePicker({ bodyTypes, bodyType, onBodyType }: { bodyTypes: BodyType[]; bodyType: string; onBodyType: (id: string) => void }) {
  const current = bodyTypes.find(({ id }) => id === bodyType)!
  const pick = (sex: BodyType['sex'], build: BodyType['build']) => onBodyType(bodyTypes.find((type) => type.sex === sex && type.build === build)!.id)
  return (
    <div role="group" aria-label="body type" className="grid content-start gap-gap">
      <div role="radiogroup" aria-label="sex" className="flex gap-gap">
        {[...new Set(bodyTypes.map(({ sex }) => sex))].map((sex) => (
          <button
            key={sex}
            role="radio"
            aria-label={sex}
            aria-checked={sex === current.sex}
            aria-pressed={sex === current.sex}
            className="sl-button px-0 font-sign text-sign"
            onClick={() => pick(sex, current.build)}
          >
            {SIGNS[sex]}
          </button>
        ))}
      </div>
      <Slider.Root
        value={BUILDS.indexOf(current.build)}
        min={0}
        max={BUILDS.length - 1}
        step={1}
        thumbAlignment="edge"
        onValueChange={(step) => pick(current.sex, BUILDS[step])}
        className="grid"
      >
        <Slider.Label>build</Slider.Label>
        <Slider.Control className="sl-slider-control flex h-target w-full items-center">
          <Slider.Track className="h-(--line) w-full bg-black">
            <Slider.Thumb getAriaValueText={(_, step) => BUILDS[step]} className="sl-slider-thumb">
              <span className="sl-slider-face" />
            </Slider.Thumb>
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
    </div>
  )
}

/** The Body type beside the Skin tone pad and its swatches. */
export function BodyPanel({
  bodyTypes,
  bodyType,
  onBodyType,
  tone,
  onTone,
}: {
  bodyTypes: BodyType[]
  bodyType: string
  onBodyType: (id: string) => void
  tone: SkinTone
  onTone: (tone: SkinTone) => void
}) {
  return (
    <div className="flex gap-edge">
      <BodyTypePicker bodyTypes={bodyTypes} bodyType={bodyType} onBodyType={onBodyType} />
      <div className="grid justify-items-start gap-gap">
        <Pad tone={tone} onTone={onTone} />
        <div className="flex gap-gap">
          {SWATCHES.map((swatch) => (
            <button
              key={swatch.hex}
              aria-label={`depth ${swatch.depth}`}
              aria-pressed={swatch.hex === tone.hex}
              className="sl-swatch"
              style={{ background: swatch.css }}
              onClick={() => onTone(swatch)}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
