// Imports one Skybox: node scripts/build-skybox.ts <source> [id]
// <source> is a cubemap cross image, 4 faces wide and 3 high, or a folder with one image per face, each named for its face.
// Writes to src/skyboxes/<id>/:
//   <face>.webp   the six faces, lossless
//   low.webp      the six faces at LOW pixels, side by side in FACES order: what shows while the faces load
//   preview.webp  the front face at PREVIEW pixels, for the Background choice
import { mkdir, readdir, stat } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import sharp from 'sharp'

const OUT = 'src/skyboxes'

/** The order of `low.webp`, which the Try-on reads as three.js's cube face order. */
const FACES = ['right', 'left', 'up', 'down', 'front', 'back'] as const
type Face = (typeof FACES)[number]

/** Column and row of each face in a cross, the up face above the front one. */
const CROSS: Record<Face, [number, number]> = { up: [1, 0], left: [0, 1], front: [1, 1], right: [2, 1], back: [3, 1], down: [1, 2] }

const LOW = 16
const PREVIEW = 100

async function fromCross(path: string): Promise<Record<Face, Buffer>> {
  const { width, height } = await sharp(path).metadata()
  const size = width / 4
  if (!Number.isInteger(size) || height !== size * 3) throw new Error(`${path} is ${width}×${height}, not a cross 4 faces wide and 3 high.`)
  const faces = await Promise.all(
    FACES.map((face) => {
      const [column, row] = CROSS[face]
      return sharp(path).extract({ left: column * size, top: row * size, width: size, height: size }).png().toBuffer()
    }),
  )
  return Object.fromEntries(FACES.map((face, i) => [face, faces[i]])) as Record<Face, Buffer>
}

async function fromFolder(path: string): Promise<Record<Face, Buffer>> {
  const files = await readdir(path)
  const faces = await Promise.all(
    FACES.map((face) => {
      const file = files.find((name) => new RegExp(`(^|[_-])${face}\\.(png|webp|jpe?g)$`, 'i').test(name))
      if (!file) throw new Error(`${path} has no image for the ${face} face.`)
      return sharp(join(path, file)).png().toBuffer()
    }),
  )
  return Object.fromEntries(FACES.map((face, i) => [face, faces[i]])) as Record<Face, Buffer>
}

/** `Cubemap_Lava_01-512x512.png` gives `lava-1`. */
function idOf(source: string) {
  return basename(source, extname(source))
    .replace(/^cubemap[_-]/i, '')
    .replace(/[_-]\d+x\d+$/, '')
    .replace(/(^|[^\d])0+(\d)/g, '$1$2')
    .replace(/[^a-z\d]+/gi, '-')
    .toLowerCase()
}

const [source, id = source && idOf(source)] = process.argv.slice(2)
if (!source) throw new Error('Usage: node scripts/build-skybox.ts <source> [id]')

const faces = (await stat(source)).isDirectory() ? await fromFolder(source) : await fromCross(source)
const out = join(OUT, id)
await mkdir(out, { recursive: true })

await Promise.all(FACES.map((face) => sharp(faces[face]).webp({ lossless: true, effort: 6 }).toFile(join(out, `${face}.webp`))))

const low = await Promise.all(FACES.map((face) => sharp(faces[face]).resize(LOW, LOW).png().toBuffer()))
await sharp({ create: { width: LOW * FACES.length, height: LOW, channels: 3, background: '#000' } })
  .composite(low.map((input, i) => ({ input, left: i * LOW, top: 0 })))
  .webp({ lossless: true })
  .toFile(join(out, 'low.webp'))

await sharp(faces.front).resize(PREVIEW, PREVIEW).webp({ quality: 80 }).toFile(join(out, 'preview.webp'))

console.log(`${id}: ${out}`)
