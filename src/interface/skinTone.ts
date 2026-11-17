/** OKLCH (lightness, chroma) knots: skin chroma peaks at mid lightness and falls toward both ends. */
const CHROMA: [number, number][] = [
  [0.3, 0.025],
  [0.45, 0.055],
  [0.62, 0.072],
  [0.8, 0.062],
  [0.92, 0.035],
]

function chromaAt(lightness: number) {
  const next = Math.max(1, CHROMA.findIndex(([l]) => l >= lightness))
  const [l0, c0] = CHROMA[next - 1]
  const [l1, c1] = CHROMA[next]
  return c0 + ((c1 - c0) * (lightness - l0)) / (l1 - l0)
}

/** OKLCH to OKLab to linear sRGB, with Björn Ottosson's matrices, then sRGB-encoded bytes. */
function srgbBytes(L: number, C: number, hue: number) {
  const a = C * Math.cos((hue * Math.PI) / 180)
  const b = C * Math.sin((hue * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  return linear.map((x) => {
    const encoded = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055
    return Math.round(Math.min(1, Math.max(0, encoded)) * 255)
  })
}

const clamp = (x: number) => Math.min(1, Math.max(0, x))

/** A point on the Skin tone pad, clamped to it. `depth` runs 0 light to 1 deep, `undertone` 0 rosy to 1 golden. */
export function skinTone(pickedDepth: number, pickedUndertone: number) {
  const depth = clamp(pickedDepth)
  const undertone = clamp(pickedUndertone)
  const L = 0.92 - 0.62 * depth
  const hue = 40 + 45 * undertone
  const C = chromaAt(L)
  const hex = `#${srgbBytes(L, C, hue)
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('')}`
  return { depth, undertone, css: `oklch(${L.toFixed(4)} ${C.toFixed(4)} ${hue.toFixed(2)})`, hex }
}

export type SkinTone = ReturnType<typeof skinTone>
