import { expect, test } from 'vitest'
import { SKIN_TONE_SWATCHES, skinTone } from './skinTone'

/** sRGB hex to OKLab, with Björn Ottosson's matrices. */
function hexToOklab(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const encoded = parseInt(hex.slice(i, i + 2), 16) / 255
    return encoded <= 0.04045 ? encoded / 12.92 : ((encoded + 0.055) / 1.055) ** 2.4
  })
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function cssToOklab(css: string) {
  const [L, C, hue] = css.match(/^oklch\((\S+) (\S+) (\S+)\)$/)!.slice(1).map(Number)
  return [L, C * Math.cos((hue * Math.PI) / 180), C * Math.sin((hue * Math.PI) / 180)]
}

const grid = Array.from({ length: 41 }, (_, i) => i / 40)

test('gives white, the five skin swatches and black', () => {
  // The five were computed in docs/research/tattoo-try-on-skin-tone-picker.md (branch research/skin-tone-picker).
  expect(SKIN_TONE_SWATCHES.map(({ tone }) => tone.hex)).toEqual(['#ffffff', '#f6e0cd', '#d1aa89', '#a27a56', '#6d5036', '#372b21', '#000000'])
})

test('keeps every pad position inside sRGB, so the hex is the colour the pad shows', () => {
  for (const depth of grid) {
    for (const undertone of grid) {
      const { hex, css } = skinTone(depth, undertone)
      const shown = cssToOklab(css)
      // More than 8-bit rounding: the hex was clipped to sRGB. Near black one 8-bit step is far wider in OKLab.
      const distance = Math.hypot(...hexToOklab(hex).map((x, i) => x - shown[i]))
      expect(distance, `${css} as ${hex}`).toBeLessThan(shown[0] < 0.15 ? 0.04 : 0.004)
    }
  }
})

test('clamps a pick beyond the pad to its edge', () => {
  expect(skinTone(-0.3, 1.7)).toEqual(skinTone(0, 1))
  expect(skinTone(1.2, -0.5)).toEqual(skinTone(1, 0))
})
