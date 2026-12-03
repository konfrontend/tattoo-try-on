import type { Color } from './color'
import { ColorPicker } from './ColorPicker'
import { ToolPopover } from './ToolPopover'

/** The Selected Decal's Ink colour behind its sample. `picked` is false while the Decal shows its Design's own colours; `color` is then its Ink's own black or white. */
export function InkPopover({ color, picked, onColor, onReset }: { color: Color; picked: boolean; onColor: (color: Color) => void; onReset: () => void }) {
  return (
    <ToolPopover
      label={
        <>
          <span className="sl-label">ink</span>
          <span className="sl-sample" style={{ background: color.hex }} />
        </>
      }
      name="ink color"
      side="top"
    >
      <div className="grid justify-items-start gap-gap">
        <ColorPicker color={color} onColor={onColor} />
        {picked && (
          <button className="sl-button" onClick={onReset}>
            reset
          </button>
        )}
      </div>
    </ToolPopover>
  )
}
