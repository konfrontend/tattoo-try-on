import { Pad } from './Pad'
import { RadioGroup } from './RadioGroup'
import { SKIN_TONE_SWATCHES, skinTone } from './skinTone'
import type { SkinTone } from './skinTone'

const toneAt = (undertone: number, depth: number) => skinTone(depth, undertone).css

/** The Skin tone pad and its swatches over the skin texture toggle. */
export function SkinPanel({
  tone,
  onTone,
  skinTexture,
  onSkinTexture,
}: {
  tone: SkinTone
  onTone: (tone: SkinTone) => void
  skinTexture: boolean
  onSkinTexture: (on: boolean) => void
}) {
  return (
    <div className="grid justify-items-start gap-gap">
      <div className="sl-color-picker w-skin">
        <Pad
          label="skin tone: arrows change depth and undertone"
          x={tone.undertone}
          y={tone.depth}
          colorAt={toneAt}
          onPick={(undertone, depth) => onTone(skinTone(depth, undertone))}
        />
        <RadioGroup
          label="skin tone presets"
          className="sl-swatches flex-nowrap"
          options={SKIN_TONE_SWATCHES}
          value={SKIN_TONE_SWATCHES.find((swatch) => swatch.tone.hex === tone.hex)}
          onValueChange={(swatch) => onTone(swatch.tone)}
          option={(swatch) => ({ 'aria-label': swatch.label, className: 'sl-swatch', style: { background: swatch.tone.css } })}
        />
      </div>
      <label className="sl-checkbox">
        <button role="checkbox" aria-checked={skinTexture} className="sl-checkbox-box" onClick={() => onSkinTexture(!skinTexture)} />
        <span className="sl-label">skin texture</span>
      </label>
    </div>
  )
}
