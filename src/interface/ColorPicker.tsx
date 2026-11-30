import { Slider } from '@base-ui/react/slider'
import { useCallback } from 'react'
import type { CSSProperties } from 'react'
import { color } from './color'
import type { Color } from './color'
import { Pad } from './Pad'

const HUES = `linear-gradient(to right, ${Array.from({ length: 13 }, (_, i) => color(i * 30, 1, 1).hex).join(', ')})`

/** A sample of a picked colour, for the button that opens its picker. */
export function ColorSample({ color: sampled }: { color: Color }) {
  return <span className="block size-4 border-line border-current" style={{ background: sampled.hex }} />
}

/** Sleeve's Color picker: a pad of one hue, strength across and lightness up, over a hue line. */
export function ColorPicker({ color: picked, onColor }: { color: Color; onColor: (color: Color) => void }) {
  const { hue, strength, lightness } = picked
  const colorAt = useCallback((x: number, y: number) => color(hue, x, 1 - y).hex, [hue])

  return (
    <div className="sl-color-picker">
      <Pad label="color: arrows change strength and lightness" x={strength} y={1 - lightness} colorAt={colorAt} onPick={(x, y) => onColor(color(hue, x, 1 - y))} />
      <Slider.Root value={hue} min={0} max={359} step={1} thumbAlignment="edge" onValueChange={(next) => onColor(color(next, strength, lightness))}>
        <Slider.Control className="sl-slider-control sl-slider-filled">
          <Slider.Track className="sl-slider-track" style={{ background: HUES }}>
            <Slider.Thumb
              aria-label="hue"
              getAriaValueText={(_, value) => `${value}°`}
              className="sl-slider-thumb"
              style={{ '--fill': color(hue, 1, 1).hex } as CSSProperties}
            >
              <span className="sl-slider-face" />
            </Slider.Thumb>
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
    </div>
  )
}
