// Builds each Body type from the MakeHuman base mesh plus fixed-weight macro targets (all CC0, from MPFB2).
// Writes to src/doll-set/bodies/:
//   quads.bin    the body's quads as uint16 vertex indices, shared by every Body type
//   joints.json  joint names; joint i is the 8 vertices after the body's own, from bodyVertices + 8i
//   <id>.bin     float32 [origin xyz, step xyz] in metres, then uint16 xyz per vertex: origin + q * step
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'

// Pinned so a Body type cannot change under the Try-on.
const MPFB2 = 'https://raw.githubusercontent.com/makehumancommunity/mpfb2/9de0707fdc88438d7c53a1a2ac7937d9221e2431/src/mpfb/data'
const CACHE = 'node_modules/.cache/bodies'
const OUT = 'src/doll-set/bodies'

/** The OBJ and targets are in decimetres; the Try-on is in metres. */
const SCALE = 0.1

/** Quantization step of the shipped positions, in metres: invisible after subdivision, and half the brotli size of spreading 16 bits over the body. */
const STEP = 0.0001

const RACES = ['african', 'asian', 'caucasian']

const BODY_TYPES: Record<string, Record<string, number>> = {
  female: {
    ...Object.fromEntries(RACES.map((race) => [`${race}-female-young`, 1 / 3])),
    'universal-female-young-averagemuscle-averageweight': 1,
  },
  male: {
    ...Object.fromEntries(RACES.map((race) => [`${race}-male-young`, 1 / 3])),
    'universal-male-young-averagemuscle-averageweight': 1,
  },
}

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

await mkdir(OUT, { recursive: true })
await writeFile(`${OUT}/quads.bin`, new Uint16Array(base.quads))
await writeFile(`${OUT}/joints.json`, JSON.stringify(jointNames) + '\n')

for (const [id, targets] of Object.entries(BODY_TYPES)) {
  const positions = base.positions.slice()
  for (const [name, weight] of Object.entries(targets)) {
    applyTarget(positions, gunzipSync(await download(`targets/macrodetails/${name}.target.gz`)).toString('utf8'), weight)
  }
  const shipped = [...Array(bodyVertices).keys(), ...jointNames.flatMap((name) => [...base.joints.get(name)!])]
  const metres = shipped.flatMap((v) => [0, 1, 2].map((k) => positions[v * 3 + k] * SCALE))
  await writeFile(`${OUT}/${id}.bin`, quantize(metres))
  console.log(`${id}: ${bodyVertices} vertices, ${base.quads.length / 4} quads, ${jointNames.length} joints`)
}
