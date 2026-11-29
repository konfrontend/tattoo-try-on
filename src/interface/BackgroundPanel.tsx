import type { SkyboxChoice } from '../skyboxes'
import type { Color } from './color'
import { ColorPicker } from './ColorPicker'

const PREVIEW = 'sl-swatch size-[50px]'

/** The Background choice: the solid colour, then each Skybox, as previews. The Color picker shows while the colour is chosen. */
export function BackgroundPanel({
  skyboxes,
  skybox,
  onSkybox,
  color,
  onColor,
}: {
  skyboxes: SkyboxChoice[]
  /** The chosen Skybox, by id; null for the solid colour. */
  skybox: string | null
  onSkybox: (id: string | null) => void
  color: Color
  onColor: (color: Color) => void
}) {
  return (
    <div className="grid gap-gap">
      <div role="radiogroup" aria-label="background" className="grid grid-cols-4 gap-gap">
        <button role="radio" title="color" aria-label="color" aria-checked={skybox === null} aria-pressed={skybox === null} className={PREVIEW} style={{ background: color.hex }} onClick={() => onSkybox(null)} />
        {skyboxes.map(({ id, preview }) => {
          const label = id.replaceAll('-', ' ')
          return (
            <button
              key={id}
              role="radio"
              title={label}
              aria-label={label}
              aria-checked={id === skybox}
              aria-pressed={id === skybox}
              className={PREVIEW}
              style={{ background: `url(${preview}) center / cover` }}
              onClick={() => onSkybox(id)}
            />
          )
        })}
      </div>
      {skybox === null && <ColorPicker color={color} onColor={onColor} />}
    </div>
  )
}
