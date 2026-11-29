import type { Skybox } from '../try-on'
import type { Color } from './color'
import { ColorPicker } from './ColorPicker'

/** The Background choice: the solid colour or one Skybox, by name, as a picture of a Skybox would fetch it. The Color picker shows while the colour is chosen. */
export function BackgroundPanel({
  skyboxes,
  skybox,
  onSkybox,
  color,
  onColor,
}: {
  skyboxes: Skybox[]
  /** The chosen Skybox, by id; null for the solid colour. */
  skybox: string | null
  onSkybox: (id: string | null) => void
  color: Color
  onColor: (color: Color) => void
}) {
  return (
    <div className="grid gap-edge">
      <div role="radiogroup" aria-label="background" className="grid gap-gap">
        {[null, ...skyboxes.map(({ id }) => id)].map((id) => (
          <button key={id ?? 'color'} role="radio" aria-checked={id === skybox} aria-pressed={id === skybox} className="sl-button justify-items-start" onClick={() => onSkybox(id)}>
            {id?.replaceAll('-', ' ') ?? 'color'}
          </button>
        ))}
      </div>
      {skybox === null && <ColorPicker color={color} onColor={onColor} />}
    </div>
  )
}
