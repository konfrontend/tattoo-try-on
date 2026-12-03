import { Slider } from '@base-ui/react/slider'
import { BUILDS } from '../try-on'
import type { BodyType } from '../try-on'
import { RadioGroup } from './RadioGroup'

// U+FE0E keeps iOS from drawing the signs as emoji.
const SIGNS: Record<BodyType['sex'], string> = { female: '♀︎', male: '♂︎' }

/** The signs over the Build slider: together they pick one Body type. */
export function BodyPanel({ bodyTypes, bodyType, onBodyType }: { bodyTypes: BodyType[]; bodyType: string; onBodyType: (id: string) => void }) {
  const current = bodyTypes.find(({ id }) => id === bodyType)!
  const pick = (sex: BodyType['sex'], build: BodyType['build']) => onBodyType(bodyTypes.find((type) => type.sex === sex && type.build === build)!.id)
  return (
    <div role="group" aria-label="body type" className="grid w-skin max-w-full gap-gap">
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
        <Slider.Label className="sl-label">build</Slider.Label>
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
