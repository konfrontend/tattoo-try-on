import { Slider } from '@base-ui/react/slider'
import { MAX_SCALE, MIN_SCALE } from '../try-on'
import type { Transform } from '../try-on'

/** The slider spans the scale range logarithmically, so every step multiplies the size alike. */
const toScale = (position: number) => MIN_SCALE * (MAX_SCALE / MIN_SCALE) ** position
const toPosition = (scale: number) => Math.log(scale / MIN_SCALE) / Math.log(MAX_SCALE / MIN_SCALE)

/** Degrees clockwise on screen, as a slider reads left to right; the Transform's radians are counter-clockwise. */
const toDegrees = (angle: number) => Math.round((-angle * 180) / Math.PI)
const toAngle = (degrees: number) => (-degrees * Math.PI) / 180

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  reset,
  valueText,
  onValue,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  reset: number
  valueText: (value: number) => string
  onValue: (value: number) => void
}) {
  return (
    <Slider.Root
      value={value}
      min={min}
      max={max}
      step={step}
      thumbAlignment="edge"
      onValueChange={onValue}
      className="col-span-2 grid grid-cols-subgrid items-center"
    >
      <Slider.Label>{label}</Slider.Label>
      <Slider.Control className="sl-slider-control flex h-target w-full items-center">
        <Slider.Track className="h-(--line) w-full bg-black">
          <Slider.Thumb getAriaValueText={(_, thumbValue) => valueText(thumbValue)} onDoubleClick={() => onValue(reset)} className="sl-slider-thumb">
            <span className="sl-slider-face" />
          </Slider.Thumb>
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  )
}

/** Scale and rotation sliders for the Selected Decal, for a mouse or trackpad; a double click on a square resets it. */
export function TransformPanel({ transform, onTransform }: { transform: Transform; onTransform: (transform: Transform) => void }) {
  return (
    // The rows are a target tall; the padding is what is left of an edge around the squares.
    <div className="grid grid-cols-[auto_var(--spacing-column)] gap-x-gap border-line border-black bg-accent px-edge py-[calc(var(--spacing-edge)-(var(--spacing-target)-var(--spacing-swatch))/2)] shadow-raised">
      <SliderRow
        label="scale"
        value={toPosition(transform.scale)}
        min={0}
        max={1}
        step={0.001}
        reset={toPosition(1)}
        valueText={(position) => `${Math.round(toScale(position) * 100)}%`}
        onValue={(position) => onTransform({ ...transform, scale: toScale(position) })}
      />
      <SliderRow
        label="rotation"
        value={toDegrees(transform.angle)}
        min={-180}
        max={180}
        step={1}
        reset={0}
        valueText={(degrees) => `${degrees}°`}
        onValue={(degrees) => onTransform({ ...transform, angle: toAngle(degrees) })}
      />
    </div>
  )
}
