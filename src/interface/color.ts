import { clamp, linearSrgb, toHex } from './oklch'

/** Rounding slack, so the sRGB primaries count as inside. */
const SLACK = 1e-4

function inGamut(L: number, C: number, hue: number) {
  return linearSrgb(L, C, hue).every((x) => x >= -SLACK && x <= 1 + SLACK)
}

/** The chroma, lowered until the colour is in sRGB. */
function fit(L: number, C: number, hue: number) {
  if (inGamut(L, C, hue)) return C
  let low = 0
  let high = C
  for (let i = 0; i < 16; i++) {
    const mid = (low + high) / 2
    if (inGamut(L, mid, hue)) low = mid
    else high = mid
  }
  return low
}

/** More than any sRGB colour has. */
const CHROMA_BEYOND = 0.4

const cusps = new Map<number, [number, number]>()

/** The lightness and chroma of the most colourful sRGB colour of a whole-degree hue. */
function cusp(hue: number) {
  let found = cusps.get(hue)
  if (!found) {
    found = [0, 0]
    for (let L = 0.3; L <= 0.98; L += 0.005) {
      const C = fit(L, CHROMA_BEYOND, hue)
      if (C > found[1]) found = [L, C]
    }
    cusps.set(hue, found)
  }
  return found
}

/**
 * A place on the Color picker's pad, clamped to it, shaped like an HSV picker but built from OKLCH.
 * `hue` is whole degrees, 0 to 359; `strength` runs 0 grey to 1 full across the pad, `lightness` 0 black to 1 up it.
 * The top right corner is the hue's most colourful sRGB colour, and every place is inside sRGB.
 */
export function color(pickedHue: number, pickedStrength: number, pickedLightness: number) {
  const hue = ((Math.round(pickedHue) % 360) + 360) % 360
  const strength = clamp(pickedStrength)
  const lightness = clamp(pickedLightness)
  const [cuspL, cuspC] = cusp(hue)
  const L = lightness * (1 - strength + strength * cuspL)
  return { hue, strength, lightness, hex: toHex(linearSrgb(L, fit(L, lightness * strength * cuspC, hue), hue)) }
}

export type Color = ReturnType<typeof color>
