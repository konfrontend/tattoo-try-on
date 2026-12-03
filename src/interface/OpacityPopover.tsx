import { Slider } from '@base-ui/react/slider'
import { MIN_OPACITY } from '../try-on'
import { Popover } from './ToolPopover'

/** The Selected Decal's Opacity on an upright slider, in whole percent. */
export function OpacityPopover({ opacity, onOpacity }: { opacity: number; onOpacity: (opacity: number) => void }) {
  return (
    <Popover label={<span className="sl-label">{'◐︎'}</span>} name="opacity" glyph side="left" className="sl-popover-slider">
      <div className="sl-popover-body h-50">
        <Slider.Root
          value={Math.round(opacity * 100)}
          min={MIN_OPACITY * 100}
          max={100}
          step={1}
          orientation="vertical"
          thumbAlignment="edge"
          onValueChange={(percent) => onOpacity(percent / 100)}
          className="size-full"
        >
          <Slider.Control className="sl-slider-control sl-slider-upright">
            <Slider.Track className="sl-slider-track">
              <Slider.Thumb aria-label="opacity" getAriaValueText={(_, percent) => `${percent}%`} className="sl-slider-thumb">
                <span className="sl-slider-face" />
              </Slider.Thumb>
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      </div>
    </Popover>
  )
}
