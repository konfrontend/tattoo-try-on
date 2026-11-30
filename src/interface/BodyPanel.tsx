import { Slider } from '@base-ui/react/slider'
import { BUILDS } from '../try-on'
import type { BodyType } from '../try-on'
import { Pad } from './Pad'
import { RadioGroup } from './RadioGroup'
import { SKIN_TONE_SWATCHES, skinTone } from './skinTone'
import type { SkinTone } from './skinTone'

// U+FE0E keeps iOS from drawing the signs as emoji.
const SIGNS: Record<BodyType['sex'], string> = { female: '♀︎', male: '♂︎' }

const toneAt = (undertone: number, depth: number) => skinTone(depth, undertone).css

/** The signs over the Build slider: together they pick one Body type. */
function BodyTypePicker({ bodyTypes, bodyType, onBodyType }: { bodyTypes: BodyType[]; bodyType: string; onBodyType: (id: string) => void }) {
  const current = bodyTypes.find(({ id }) => id === bodyType)!
  const pick = (sex: BodyType['sex'], build: BodyType['build']) => onBodyType(bodyTypes.find((type) => type.sex === sex && type.build === build)!.id)
  return (
    <div role="group" aria-label="body type" className="grid content-start gap-gap">
      <RadioGroup
        label="sex"
        className="sl-radio justify-self-start"
        options={[...new Set(bodyTypes.map(({ sex }) => sex))]}
        value={current.sex}
        onValueChange={(sex) => pick(sex, current.build)}
        option={(sex) => ({ 'aria-label': sex, className: 'sl-radio-option sl-glyph', children: SIGNS[sex] })}
      />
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
        <Slider.Control className="sl-slider-control">
          <Slider.Track className="sl-slider-track">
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
        <label className="sl-checkbox">
          <button role="checkbox" aria-checked={skinTexture} className="sl-checkbox-box" onClick={() => onSkinTexture(!skinTexture)} />
          skin texture
        </label>
      </div>
      <div className="sl-color-picker">
        <Pad
          label="skin tone: arrows change depth and undertone"
          x={tone.undertone}
          y={tone.depth}
          colorAt={toneAt}
          onPick={(undertone, depth) => onTone(skinTone(depth, undertone))}
        />
        <RadioGroup
          label="skin tone presets"
          className="sl-swatches"
          options={SKIN_TONE_SWATCHES}
          value={SKIN_TONE_SWATCHES.find((swatch) => swatch.tone.hex === tone.hex)}
          onValueChange={(swatch) => onTone(swatch.tone)}
          option={(swatch) => ({ 'aria-label': swatch.label, className: 'sl-swatch', style: { background: swatch.tone.css } })}
        />
      </div>
    </div>
  )
}
