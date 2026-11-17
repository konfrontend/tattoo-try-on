import { Menu } from '@base-ui/react/menu'
import { Popover } from '@base-ui/react/popover'
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'
import type { BodyType } from '../try-on'
import { skinTone } from './skinTone'
import type { SkinTone } from './skinTone'

// U+FE0E keeps iOS from drawing the signs as emoji.
const SIGNS: Record<string, string> = { female: '♀︎', male: '♂︎' }

const SWATCHES = [0, 0.25, 0.5, 0.75, 1].map((depth) => skinTone(depth, 0.5))

/** Pad cells painted, across and down; the canvas is scaled up smoothly, as its colours change slowly. */
const PAD_CELLS = [44, 28]

const KEY_STEP = 0.05

function paintPad(canvas: HTMLCanvasElement | null) {
  const context = canvas?.getContext('2d')
  if (!context) return
  const [across, down] = PAD_CELLS
  for (let y = 0; y < down; y++) {
    for (let x = 0; x < across; x++) {
      context.fillStyle = skinTone((y + 0.5) / down, (x + 0.5) / across).css
      context.fillRect(x, y, 1, 1)
    }
  }
}

function Cursor({ style }: { style: CSSProperties }) {
  return <span className="pointer-events-none absolute size-3 -translate-1/2 border-line border-ink outline outline-ground" style={style} />
}

/** Depth down, undertone across. */
function Pad({ tone, onTone }: { tone: SkinTone; onTone: (tone: SkinTone) => void }) {
  function pick(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    onTone(skinTone((event.clientY - rect.top) / rect.height, (event.clientX - rect.left) / rect.width))
  }

  function step(event: KeyboardEvent) {
    const [down, across] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[event.key] ?? []
    if (down === undefined) return
    event.preventDefault()
    onTone(skinTone(tone.depth + down * KEY_STEP, tone.undertone + across * KEY_STEP))
  }

  return (
    <div className="border-line border-ink">
      <div
        role="application"
        aria-label="skin tone: arrows change depth and undertone"
        tabIndex={0}
        className="relative h-35 w-55 touch-none outline-none"
        // Captured, so a drag past the pad keeps picking, clamped to its edge.
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          pick(event)
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) pick(event)
        }}
        onKeyDown={step}
      >
        <canvas ref={paintPad} width={PAD_CELLS[0]} height={PAD_CELLS[1]} className="block size-full" />
        <Cursor style={{ left: `${tone.undertone * 100}%`, top: `${tone.depth * 100}%` }} />
      </div>
    </div>
  )
}

/** Body type and Skin tone are set once per session, so they are one joined pair of buttons. */
export function BodyTypeSkinTone({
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
    <div className="fixed right-[calc(var(--spacing-edge)+env(safe-area-inset-right))] bottom-[calc(var(--spacing-strip)+var(--spacing-gutter)+env(safe-area-inset-bottom))] flex shadow-raised">
      <Menu.Root orientation="horizontal">
        <Menu.Trigger
          aria-label={`body type: ${bodyType}`}
          className="grid size-target place-items-center border-line border-ink bg-ground font-sign text-sign data-popup-open:bg-accent data-popup-open:text-ground"
        >
          {SIGNS[bodyType]}
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner side="top" align="end" sideOffset={8}>
            <Menu.Popup className="border-line border-ink bg-ground shadow-raised outline-none">
              <Menu.RadioGroup value={bodyType} onValueChange={onBodyType} className="flex">
                {bodyTypes.map(({ id }) => (
                  <Menu.RadioItem
                    key={id}
                    value={id}
                    closeOnClick
                    aria-label={id}
                    className="grid size-tile cursor-pointer place-items-center border-l-line border-ink font-sign text-sign outline-none select-none first:border-l-0 data-checked:bg-accent data-checked:text-ground data-highlighted:underline"
                  >
                    {SIGNS[id]}
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <Popover.Root>
        <Popover.Trigger aria-label="skin tone" className="size-target border-line border-l-0 border-ink" style={{ background: tone.css }} />
        <Popover.Portal>
          <Popover.Positioner side="top" align="end" sideOffset={8}>
            <Popover.Popup className="flex flex-col gap-gutter border-line border-ink bg-ground p-gutter shadow-raised outline-none">
              <Pad tone={tone} onTone={onTone} />
              <div className="flex">
                {SWATCHES.map((swatch) => {
                  const picked = swatch.hex === tone.hex
                  return (
                    <button
                      key={swatch.hex}
                      aria-label={`depth ${swatch.depth}`}
                      aria-pressed={picked}
                      className="relative h-target flex-1 border-line border-ink not-first:border-l-0"
                      style={{ background: swatch.css }}
                      onClick={() => onTone(swatch)}
                    >
                      {picked && <Cursor style={{ left: '50%', top: '50%' }} />}
                    </button>
                  )
                })}
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
