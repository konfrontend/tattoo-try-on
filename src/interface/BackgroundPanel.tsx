import type { SkyboxChoice } from '../skyboxes'
import type { Color } from './color'
import { ColorPicker } from './ColorPicker'
import { RadioGroup } from './RadioGroup'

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
      <RadioGroup
        label="background"
        className="grid grid-cols-4 gap-gap"
        options={[null, ...skyboxes.map(({ id }) => id)]}
        value={skybox}
        onValueChange={onSkybox}
        option={(id) => {
          const label = id?.replaceAll('-', ' ') ?? 'color'
          const preview = skyboxes.find((choice) => choice.id === id)?.preview
          return {
            title: label,
            'aria-label': label,
            className: 'sl-tile sl-tile-small sl-tile-full',
            children: preview ? <img src={preview} alt="" draggable={false} /> : <span className="size-full" style={{ background: color.hex }} />,
          }
        }}
      />
      {skybox === null && <ColorPicker color={color} onColor={onColor} />}
    </div>
  )
}
