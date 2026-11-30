import type { SkyboxChoice } from '../skyboxes'
import type { Color } from './color'
import { ColorPicker } from './ColorPicker'

const TILE = 'sl-tile sl-tile-small'

/** The Background choice: the solid colour, then each Skybox, as small Tiles. The Color picker shows while the colour is chosen. */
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
        <button role="radio" title="color" aria-label="color" aria-checked={skybox === null} className={TILE} onClick={() => onSkybox(null)}>
          <span className="size-full" style={{ background: color.hex }} />
        </button>
        {skyboxes.map(({ id, preview }) => {
          const label = id.replaceAll('-', ' ')
          return (
            <button
              key={id}
              role="radio"
              title={label}
              aria-label={label}
              aria-checked={id === skybox}
              className={TILE}
              onClick={() => onSkybox(id)}
            >
              <img src={preview} alt="" draggable={false} />
            </button>
          )
        })}
      </div>
      {skybox === null && <ColorPicker color={color} onColor={onColor} />}
    </div>
  )
}
