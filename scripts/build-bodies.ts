// Builds each Body type from the MakeHuman base mesh plus fixed-weight macro targets (all CC0, from MPFB2).
// Writes to src/body-set/bodies/:
//   quads.bin    the body's quads as uint16 vertex indices, shared by every Body type
//   joints.json  joint names; joint i is the 8 vertices after the body's own, from bodyVertices + 8i
//   <id>.bin     float32 [origin xyz, step xyz] in metres, then uint16 xyz per vertex: origin + q * step
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'

// Pinned so a Body type cannot change under the Try-on.
const MPFB2 = 'https://raw.githubusercontent.com/makehumancommunity/mpfb2/9de0707fdc88438d7c53a1a2ac7937d9221e2431/src/mpfb/data'
const CACHE = 'node_modules/.cache/bodies'
const OUT = 'src/body-set/bodies'

/** The OBJ and targets are in decimetres; the Try-on is in metres. */
const SCALE = 0.1

/** Quantization step of the shipped positions, in metres: invisible after subdivision, and half the brotli size of spreading 16 bits over the body. */
const STEP = 0.0001

const RACES = ['african', 'asian', 'caucasian']

/**
 * MakeHuman's heaviest body reads as only a little heavier than its average one, so heavy adds its fat targets
 * for the belly, hips, limbs and head. Every weight stays within the range its target was sculpted for.
 */
const HEAVY_FAT: Record<string, number> = {
  'stomach/stomach-tone-decr': 1,
  'torso/measure-waist-circ-incr': 1,
  'torso/measure-hips-circ-incr': 0.5,
  'buttocks/buttocks-volume-incr': 0.5,
  'head/head-fat-incr': 0.5,
  'neck/neck-double-incr': 0.5,
  ...Object.fromEntries(
    ['l', 'r'].flatMap((side) => [
      [`arms/${side}-upperarm-fat-incr`, 1],
      [`arms/${side}-lowerarm-fat-incr`, 1],
      [`legs/${side}-upperleg-fat-incr`, 0.4],
      [`legs/${side}-lowerleg-fat-incr`, 1],
    ]),
  ),
}

/** The universal young target of each Build, at average muscle, and the detail targets added to it. */
const BUILDS: Record<string, { macro: string; details: Record<string, number> }> = {
  light: { macro: 'minweight', details: {} },
  medium: { macro: 'averageweight', details: {} },
  heavy: { macro: 'maxweight', details: HEAVY_FAT },
}

/** Target paths under MPFB2's `targets/`, without the extension, and their weights. */
const BODY_TYPES: Record<string, Record<string, number>> = Object.fromEntries(
  ['female', 'male'].flatMap((sex) =>
    Object.entries(BUILDS).map(([build, { macro, details }]) => [
      `${sex}-${build}`,
      {
        ...Object.fromEntries(RACES.map((race) => [`macrodetails/${race}-${sex}-young`, 1 / 3])),
        [`macrodetails/universal-${sex}-young-averagemuscle-${macro}`]: 1,
        ...details,
      },
    ]),
  ),
)

/**
 * Every Body type's nipples are replaced with smooth breast surface, so Prints of the public demo stay clear of
 * platform nudity rules, such as Meta's on visible female nipples. The vertices this target moves are 6 concentric
 * rings per breast around the nipple tip.
 */
const NIPPLES = 'targets/breast/nipple-size-decr.target.gz'

/** The outer rings of the target's region are plain breast, kept and fitted to; the inner ones are nipple and areola. */
const BREAST_RINGS = 3

/** Rings outside the target's region that the smooth surface is also fitted to. */
const OUTER_RINGS = 2

async function download(path: string): Promise<Buffer> {
  const cached = `${CACHE}/${path.replaceAll('/', '_')}`
  const hit = await readFile(cached).catch(() => null)
  if (hit) return hit
  const response = await fetch(`${MPFB2}/${path}`)
  if (!response.ok) throw new Error(`Download failed: ${response.status} ${path}`)
  const data = Buffer.from(await response.arrayBuffer())
  await mkdir(CACHE, { recursive: true })
  await writeFile(cached, data)
  return data
}

function parseObj(text: string) {
  const positions: number[] = []
  const quads: number[] = []
  const joints = new Map<string, Set<number>>()
  let group = ''
  for (const line of text.split('\n')) {
    if (line.startsWith('v ')) {
      const [, x, y, z] = line.trim().split(/\s+/)
      positions.push(+x, +y, +z)
    } else if (line.startsWith('g ')) {
      group = line.slice(2).trim()
    } else if (line.startsWith('f ')) {
      const face = line.trim().split(/\s+/).slice(1).map((token) => parseInt(token, 10) - 1)
      if (group === 'body') {
        if (face.length !== 4) throw new Error(`Body face is not a quad: ${line}`)
        quads.push(...face)
      } else if (group.startsWith('joint-')) {
        const name = group.slice('joint-'.length)
        const set = joints.get(name) ?? new Set()
        face.forEach((v) => set.add(v))
        joints.set(name, set)
      }
    }
  }
  return { positions, quads, joints }
}

/** A target line is `<vertex index> <dx> <dy> <dz>`; `#` and `"` lines are comments. */
function applyTarget(positions: number[], text: string, weight: number) {
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#') || line.startsWith('"')) continue
    const [index, dx, dy, dz] = line.split(' ').map(Number)
    positions[index * 3] += dx * weight
    positions[index * 3 + 1] += dy * weight
    positions[index * 3 + 2] += dz * weight
  }
}

function targetVertices(text: string): Set<number> {
  const vertices = new Set<number>()
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#') || line.startsWith('"')) continue
    vertices.add(Number(line.split(' ')[0]))
  }
  return vertices
}

/** Solves the square system `a x = b` by Gauss-Jordan elimination with partial pivoting. */
function solve(a: number[][], b: number[]): number[] {
  const n = b.length
  const rows = a.map((row, i) => [...row, b[i]])
  for (let pivot = 0; pivot < n; pivot++) {
    let best = pivot
    for (let r = pivot + 1; r < n; r++) if (Math.abs(rows[r][pivot]) > Math.abs(rows[best][pivot])) best = r
    ;[rows[pivot], rows[best]] = [rows[best], rows[pivot]]
    for (let r = 0; r < n; r++) {
      if (r === pivot) continue
      const factor = rows[r][pivot] / rows[pivot][pivot]
      for (let c = pivot; c <= n; c++) rows[r][c] -= factor * rows[pivot][c]
    }
  }
  return rows.map((row, i) => row[n] / row[i])
}

/** Monomials of a cubic in x and y. */
const cubic = (x: number, y: number) => [1, x, y, x * x, x * y, y * y, x * x * x, x * x * y, x * y * y, y * y * y]

const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const normalize = (a: number[]) => a.map((x) => x / Math.hypot(...a))

/**
 * On each side of the body, replaces the inner rings of `region` (deeper than `breastRings` from its edge) with a
 * cubic height field fitted to the breast around them: the region's outer `breastRings` and `outerRings` more outside it.
 * Vertices move only along the fit's normal, which keeps the nipple's concentric layout from pinching into a cone as a
 * mesh-Laplacian fill does. The innermost breast ring moves halfway, so the fit meets the kept surface without a crease.
 */
function flatten(positions: number[], quads: number[], region: Set<number>, breastRings: number, outerRings: number) {
  const neighbours = new Map<number, Set<number>>()
  for (let q = 0; q < quads.length; q += 4) {
    for (let i = 0; i < 4; i++) {
      const a = quads[q + i]
      const b = quads[q + ((i + 1) % 4)]
      neighbours.set(a, (neighbours.get(a) ?? new Set()).add(b))
      neighbours.set(b, (neighbours.get(b) ?? new Set()).add(a))
    }
  }
  const at = (v: number) => [0, 1, 2].map((k) => positions[v * 3 + k])
  for (const side of [-1, 1]) {
    const inside = new Set([...region].filter((v) => Math.sign(positions[v * 3]) === side))

    // Rings counted from the region's edge: 1 is its outermost ring, 0 and below are outside it.
    const ring = new Map<number, number>()
    let edge = [...inside].filter((v) => [...neighbours.get(v)!].some((n) => !inside.has(n)))
    edge.forEach((v) => ring.set(v, 1))
    for (let depth = 2; edge.length; depth++) {
      edge = [...new Set(edge.flatMap((v) => [...neighbours.get(v)!]))].filter((n) => inside.has(n) && !ring.has(n))
      edge.forEach((v) => ring.set(v, depth))
    }
    let reached = new Set(inside)
    for (let depth = 0; depth > -outerRings; depth--) {
      const next = [...new Set([...reached].flatMap((v) => [...neighbours.get(v)!]))].filter((n) => !reached.has(n))
      next.forEach((v) => ring.set(v, depth))
      reached = new Set([...reached, ...next])
    }

    const fitted = [...ring].filter(([, depth]) => depth <= breastRings).map(([v]) => v)
    const origin = [0, 1, 2].map((k) => fitted.reduce((sum, v) => sum + positions[v * 3 + k], 0) / fitted.length)
    const sum = [0, 0, 0]
    for (let q = 0; q < quads.length; q += 4) {
      if (!ring.has(quads[q])) continue
      const [a, b, c, d] = [0, 1, 2, 3].map((i) => at(quads[q + i]))
      cross([0, 1, 2].map((k) => c[k] - a[k]), [0, 1, 2].map((k) => d[k] - b[k])).forEach((x, k) => (sum[k] += x))
    }
    const normal = normalize(sum)
    const u = normalize(cross([0, 1, 0], normal))
    const w = cross(normal, u)
    const local = (v: number) => {
      const offset = at(v).map((x, k) => x - origin[k])
      return [dot(offset, u), dot(offset, w), dot(offset, normal)]
    }

    const terms = (v: number) => cubic(local(v)[0], local(v)[1])
    const products = cubic(0, 0).map((_, i) => cubic(0, 0).map((_, j) => fitted.reduce((total, v) => total + terms(v)[i] * terms(v)[j], 0)))
    const heights = cubic(0, 0).map((_, i) => fitted.reduce((total, v) => total + terms(v)[i] * local(v)[2], 0))
    const coefficients = solve(products, heights)

    for (const v of inside) {
      const weight = ring.get(v)! > breastRings ? 1 : ring.get(v) === breastRings ? 0.5 : 0
      const lift = weight * (terms(v).reduce((total, t, i) => total + t * coefficients[i], 0) - local(v)[2])
      for (let k = 0; k < 3; k++) positions[v * 3 + k] += lift * normal[k]
    }
  }
}

function quantize(positions: number[]): Buffer {
  const count = positions.length / 3
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  for (let v = 0; v < count; v++) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], positions[v * 3 + k])
      max[k] = Math.max(max[k], positions[v * 3 + k])
    }
  }
  if (max.some((high, k) => high - min[k] > STEP * 0xffff)) throw new Error('Body too large for the quantization step')
  const header = new Float32Array([...min, STEP, STEP, STEP])
  const body = new Uint16Array(positions.length)
  for (let i = 0; i < positions.length; i++) body[i] = Math.round((positions[i] - min[i % 3]) / STEP)
  return Buffer.concat([Buffer.from(header.buffer), Buffer.from(body.buffer)])
}

const base = parseObj((await download('3dobjs/base.obj')).toString('utf8'))

// The body's vertices are a prefix of the OBJ's, so cutting to the body keeps every index.
const bodyVertices = Math.max(...base.quads) + 1
if (new Set(base.quads).size !== bodyVertices) throw new Error('Body vertices are not a prefix of the OBJ')
if (bodyVertices > 0x10000) throw new Error('Body does not fit uint16 indices')

const jointNames = [...base.joints.keys()]
for (const [name, set] of base.joints) if (set.size !== 8) throw new Error(`joint-${name} has ${set.size} vertices, not 8`)

const nipples = targetVertices(gunzipSync(await download(NIPPLES)).toString('utf8'))

await mkdir(OUT, { recursive: true })
await writeFile(`${OUT}/quads.bin`, new Uint16Array(base.quads))
await writeFile(`${OUT}/joints.json`, JSON.stringify(jointNames) + '\n')

for (const [id, targets] of Object.entries(BODY_TYPES)) {
  const positions = base.positions.slice()
  for (const [name, weight] of Object.entries(targets)) {
    applyTarget(positions, gunzipSync(await download(`targets/${name}.target.gz`)).toString('utf8'), weight)
  }
  flatten(positions, base.quads, nipples, BREAST_RINGS, OUTER_RINGS)
  const shipped = [...Array(bodyVertices).keys(), ...jointNames.flatMap((name) => [...base.joints.get(name)!])]
  const metres = shipped.flatMap((v) => [0, 1, 2].map((k) => positions[v * 3 + k] * SCALE))
  await writeFile(`${OUT}/${id}.bin`, quantize(metres))
  console.log(`${id}: ${bodyVertices} vertices, ${base.quads.length / 4} quads, ${jointNames.length} joints`)
}
