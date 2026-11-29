import { clamp, linearSrgb, toHex } from './oklch'

/** OKLCH (lightness, chroma) knots: skin chroma peaks at mid lightness and falls to none at pure black and pure white. */
const CHROMA: [number, number][] = [
  [0, 0],
  [0.3, 0.025],
  [0.45, 0.055],
  [0.62, 0.072],
  [0.8, 0.062],
  [0.92, 0.035],
  [1, 0],
]

function chromaAt(lightness: number) {
  const next = Math.max(1, CHROMA.findIndex(([l]) => l >= lightness))
  const [l0, c0] = CHROMA[next - 1]
  const [l1, c1] = CHROMA[next]
  return c0 + ((c1 - c0) * (lightness - l0)) / (l1 - l0)
}

/** A point on the Skin tone pad, clamped to it. `depth` runs 0 pure white to 1 pure black, `undertone` 0 rosy to 1 golden. */
export function skinTone(pickedDepth: number, pickedUndertone: number) {
  const depth = clamp(pickedDepth)
  const undertone = clamp(pickedUndertone)
  const L = 1 - depth
  const hue = 40 + 45 * undertone
  const C = chromaAt(L)
  return { depth, undertone, css: `oklch(${L.toFixed(4)} ${C.toFixed(4)} ${hue.toFixed(2)})`, hex: toHex(linearSrgb(L, C, hue)) }
}

export type SkinTone = ReturnType<typeof skinTone>

/** Real skin lies between these depths; past them the pad runs on to pure white and pure black. */
const SKIN_DEPTHS = [0.08, 0.7]

/** White, five skin tones evenly from light to deep along the middle undertone, black. */
export const SKIN_TONE_SWATCHES = [
  { label: 'white', tone: skinTone(0, 0.5) },
  ...[0, 0.25, 0.5, 0.75, 1].map((along, i, skins) => ({
    label: `skin ${i + 1} of ${skins.length}`,
    tone: skinTone(SKIN_DEPTHS[0] + (SKIN_DEPTHS[1] - SKIN_DEPTHS[0]) * along, 0.5),
  })),
  { label: 'black', tone: skinTone(1, 0.5) },
]
