import { MIN_OPACITY } from '../try-on'
import type { Color } from './color'
import { ColorPicker, ColorSample } from './ColorPicker'
import { SliderPopover } from './SliderPopover'
import { ToolPopover } from './ToolPopover'
import type { PopoverProps } from './ToolPopover'

// A placeholder glyph, pending one written into Sleeve.
const OPACITY = '◐︎'

/**
 * The Selected Decal's Ink colour behind its sample, and beside it Opacity behind a glyph, on a slider that scrubs.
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
  side: PopoverProps['side']
  align: NonNullable<PopoverProps['align']>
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
      <SliderPopover
        label={OPACITY}
        name="opacity"
        side={side}
        align={align}
        value={Math.round(opacity * 100)}
        min={MIN_OPACITY * 100}
        max={100}
        valueText={(percent) => `${percent}%`}
        onValueChange={(percent) => onOpacity(percent / 100)}
      />
    </div>
  )
}
