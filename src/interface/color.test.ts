import { expect, test } from 'vitest'
import { color } from './color'

const grid = Array.from({ length: 21 }, (_, i) => i / 20)

function bytes(hex: string) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

test('has white at the top left of every hue and black along the whole bottom', () => {
  for (const hue of [0, 90, 205, 359]) {
    expect(color(hue, 0, 1).hex).toBe('#ffffff')
    for (const strength of grid) expect(color(hue, strength, 0).hex).toBe('#000000')
  }
})

test('gives the greys of no hue down the left edge', () => {
  for (const lightness of grid) {
    const [r, g, b] = bytes(color(205, 0, lightness).hex)
    expect([g, b]).toEqual([r, r])
  }
})

test('gives the full colour of the hue at the top right', () => {
  // sRGB red and yellow sit at these OKLCH hues and are the most colourful sRGB colours of them.
  expect(bytes(color(29, 1, 1).hex)).toEqual([255, 0, 0].map((x) => expect.closeTo(x, -1.4)))
  expect(bytes(color(110, 1, 1).hex)).toEqual([255, 255, 0].map((x) => expect.closeTo(x, -1.4)))
})

test('grows more colourful across the pad and darker down it', () => {
  const spread = (hex: string) => Math.max(...bytes(hex)) - Math.min(...bytes(hex))
  const light = (hex: string) => bytes(hex).reduce((sum, x) => sum + x)
  for (const hue of [29, 142, 264]) {
    const across = grid.map((strength) => spread(color(hue, strength, 0.8).hex))
    const down = grid.map((lightness) => light(color(hue, 0.6, lightness).hex))
    expect(across).toEqual([...across].sort((a, b) => a - b))
    expect(down).toEqual([...down].sort((a, b) => a - b))
  }
})

test('clamps a pick beyond the pad to its edge and brings the hue within a turn', () => {
  expect(color(205, 1.4, -0.2)).toEqual(color(205, 1, 0))
  expect(color(365, 0.5, 0.5)).toEqual(color(5, 0.5, 0.5))
  expect(color(-90, 0.5, 0.5)).toEqual(color(270, 0.5, 0.5))
})
