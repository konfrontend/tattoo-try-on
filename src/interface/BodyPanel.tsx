import type { BodyType } from '../try-on'
import { Pad } from './Pad'
import { SKIN_TONE_SWATCHES, skinTone } from './skinTone'
import type { SkinTone } from './skinTone'

// U+FE0E keeps iOS from drawing the signs as emoji.
const SIGNS: Record<string, string> = { female: '♀︎', male: '♂︎' }

const toneAt = (undertone: number, depth: number) => skinTone(depth, undertone).css

/** Body type signs beside the Skin tone pad and its swatches. */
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
      <div role="radiogroup" aria-label="body type" className="flex flex-col gap-gap">
        {bodyTypes.map(({ id }) => (
          <button
            key={id}
            role="radio"
            aria-label={id}
            aria-checked={id === bodyType}
            aria-pressed={id === bodyType}
            className="sl-button px-0 font-sign text-sign"
            onClick={() => onBodyType(id)}
          >
            {SIGNS[id]}
          </button>
        ))}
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
