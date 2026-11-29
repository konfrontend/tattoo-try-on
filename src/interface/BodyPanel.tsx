import { Slider } from '@base-ui/react/slider'
import { BUILDS } from '../try-on'
import type { BodyType } from '../try-on'
import { Pad } from './Pad'
import { SKIN_TONE_SWATCHES, skinTone } from './skinTone'
import type { SkinTone } from './skinTone'

// U+FE0E keeps iOS from drawing the signs as emoji.
const SIGNS: Record<BodyType['sex'], string> = { female: '♀︎', male: '♂︎' }
const TEXTURE = '\u2058\uFE0E'

const toneAt = (undertone: number, depth: number) => skinTone(depth, undertone).css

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

/** The Body type and the skin texture toggle beside the Skin tone pad and its swatches. */
export function BodyPanel({
  bodyTypes,
  bodyType,
  onBodyType,
  tone,
  onTone,
  skinTexture,
  onSkinTexture,
}: {
  bodyTypes: BodyType[]
  bodyType: string
  onBodyType: (id: string) => void
  tone: SkinTone
  onTone: (tone: SkinTone) => void
  skinTexture: boolean
  onSkinTexture: (on: boolean) => void
}) {
  return (
    <div className="flex gap-edge">
      <div className="flex flex-col items-start gap-gap">
        <BodyTypePicker bodyTypes={bodyTypes} bodyType={bodyType} onBodyType={onBodyType} />
        <button aria-label="skin texture" aria-pressed={skinTexture} className="sl-button px-0 font-sign text-sign" onClick={() => onSkinTexture(!skinTexture)}>
          {TEXTURE}
        </button>
      </div>
      <div className="grid justify-items-start gap-gap">
        <Pad
          label="skin tone: arrows change depth and undertone"
          x={tone.undertone}
          y={tone.depth}
          colorAt={toneAt}
          onPick={(undertone, depth) => onTone(skinTone(depth, undertone))}
        />
        <div className="flex gap-gap">
          {SKIN_TONE_SWATCHES.map((swatch) => (
            <button
              key={swatch.label}
              aria-label={swatch.label}
              aria-pressed={swatch.tone.hex === tone.hex}
              className="sl-swatch"
              style={{ background: swatch.tone.css }}
              onClick={() => onTone(swatch.tone)}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
