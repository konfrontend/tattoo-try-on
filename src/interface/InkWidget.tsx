import { Slider } from '@base-ui/react/slider'
import { MIN_OPACITY } from '../try-on'
import type { Color } from './color'
import { ColorPicker, ColorSample } from './ColorPicker'
import { ToolPopover } from './ToolPopover'

// A placeholder glyph, pending one written into Sleeve.
const OPACITY = '◐︎'

/**
 * The Selected Decal's Ink colour behind its sample, and beside it Opacity behind a glyph, on an upright slider.
 * `picked` is false while the Decal shows its Design's own colours; `color` is then its Ink's own black or white.
 */
export function InkWidget({
  color,
  picked,
  onColor,
  onReset,
  side,
  align,
  opacity,
  onOpacity,
}: {
  color: Color
  picked: boolean
  onColor: (color: Color) => void
  onReset: () => void
  /** Where both panels open from their buttons. */
  side: 'top' | 'bottom'
  align: 'start' | 'end'
  opacity: number
  onOpacity: (opacity: number) => void
}) {
  return (
    <div className="flex gap-gap">
      <ToolPopover label={<ColorSample color={color} />} name="ink color" side={side} align={align}>
        <div className="grid justify-items-start gap-gap">
          <ColorPicker color={color} onColor={onColor} />
          {picked && (
            <button className="sl-button" onClick={onReset}>
              reset
            </button>
          )}
        </div>
      </ToolPopover>
      <ToolPopover label={OPACITY} name="opacity" side={side} align={align} className="p-inset">
        <Slider.Root
          value={Math.round(opacity * 100)}
          min={MIN_OPACITY * 100}
          max={100}
          step={1}
          orientation="vertical"
          thumbAlignment="edge"
          onValueChange={(percent) => onOpacity(percent / 100)}
          className="h-40 w-target"
        >
          <Slider.Control className="sl-slider-control sl-slider-upright">
            <Slider.Track className="sl-slider-track">
              <Slider.Thumb aria-label="opacity" getAriaValueText={(_, percent) => `${percent}%`} className="sl-slider-thumb">
                <span className="sl-slider-face" />
              </Slider.Thumb>
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      </ToolPopover>
    </div>
  )
}
