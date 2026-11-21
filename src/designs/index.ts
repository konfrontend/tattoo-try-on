import type { Decal, Design, TryOn } from '../try-on'
import abstractWhite from './available/abstract-white.png'
import abstract from './available/abstract.png'
import feet from './available/feet.png'
import spirals from './available/spirals.png'

/** Whether a Design's ink is nearer black or white, so its tile can lay the other under it. */
export type Ink = 'black' | 'white'

export interface DesignTile {
  id: string
  /** An image URL for the tile. */
  src: string
  ink: Ink
}

/** Available Designs in the order the strip shows them. Placeholders until the 12 drawn Designs land (GEM-497). */
const availableDesigns: DesignTile[] = [
  { id: 'feet', src: feet, ink: 'black' },
  { id: 'abstract', src: abstract, ink: 'black' },
  { id: 'spirals', src: spirals, ink: 'black' },
  { id: 'abstract-white', src: abstractWhite, ink: 'white' },
]

/** An upload decoded for placing. */
export interface Decoded {
  image: ImageBitmap
  /** An image URL for its tile. */
  src: string
  ink: Ink
}

export interface DesignsOptions {
  available?: DesignTile[]
  decode?: (file: Blob) => Promise<Decoded>
}

/** Why an upload was refused: not a PNG or WebP, over `MAX_BYTES`, or unreadable. */
export type Refusal = 'type' | 'size' | 'decode'

export interface DesignsSnapshot {
  /** In strip order: uploads newest first, then Available Designs. */
  tiles: (DesignTile & { upload: boolean })[]
  /** No room for another upload; nothing is evicted to make room. */
  full: boolean
}

const MAX_UPLOADS = 5
const MAX_BYTES = 20 * 1024 * 1024
/** Uploads are downscaled to this longer edge, in pixels. */
const LONG_EDGE = 1024

/** File signatures, by byte offset; the picker's `accept` is only a hint on some platforms. */
const SIGNATURES = [
  [[0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]]],
  [
    [0, [0x52, 0x49, 0x46, 0x46]],
    [8, [0x57, 0x45, 0x42, 0x50]],
  ],
] as const

async function isPngOrWebp(file: Blob) {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  return SIGNATURES.some((parts) => parts.every(([offset, bytes]) => bytes.every((byte, i) => head[offset + i] === byte)))
}

/** Alpha-weighted mean lightness of the pixels, as sRGB luma; an image with no ink counts as black. */
function inkOf({ data }: ImageData): Ink {
  let luma = 0
  let alpha = 0
  for (let i = 0; i < data.length; i += 4) {
    luma += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) * data[i + 3]
    alpha += data[i + 3]
  }
  return luma > alpha * 127.5 ? 'white' : 'black'
}

/** The first frame of an animated WebP; the tile shows the same still. */
async function decodeUpload(file: Blob): Promise<Decoded> {
  const full = await createImageBitmap(file)
  const scale = Math.min(1, LONG_EDGE / Math.max(full.width, full.height))
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(full.width * scale)), Math.max(1, Math.round(full.height * scale)))
  let ink: Ink
  try {
    const context = canvas.getContext('2d', { willReadFrequently: true })!
    context.imageSmoothingQuality = 'high'
    context.drawImage(full, 0, 0, canvas.width, canvas.height)
    ink = inkOf(context.getImageData(0, 0, canvas.width, canvas.height))
  } finally {
    full.close()
  }
  const tile = await canvas.convertToBlob()
  return { image: canvas.transferToImageBitmap(), src: URL.createObjectURL(tile), ink }
}

async function fetchDesign(src: string) {
  const response = await fetch(src)
  if (!response.ok) throw new Error(`${response.status} ${src}`)
  return createImageBitmap(await response.blob())
}

/** Available Designs and the customer's uploads, which stay in memory on the device. */
export function createDesigns({ available = availableDesigns, decode = decodeUpload }: DesignsOptions = {}) {
  const listeners = new Set<() => void>()
  /** Newest first. */
  const uploads: (DesignTile & Decoded)[] = []
  /** Decodes under way; they count towards the cap so a quick second pick cannot pass it. */
  let decoding = 0
  let nextId = 1
  let snapshot!: DesignsSnapshot
  /** One decode per Available Design, the first time it is placed. */
  const fetched = new Map<string, Promise<Design>>()

  function update() {
    snapshot = {
      tiles: [...uploads.map(({ id, src, ink }) => ({ id, src, ink, upload: true })), ...available.map((tile) => ({ ...tile, upload: false }))],
      full: uploads.length + decoding >= MAX_UPLOADS,
    }
    listeners.forEach((listener) => listener())
  }
  update()

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    /** Why the file was refused, or null once it is in the strip or while full. */
    async upload(file: Blob): Promise<Refusal | null> {
      if (snapshot.full) return null
      decoding++
      update()
      let refused: Refusal | null
      let decoded: Decoded | undefined
      try {
        refused = file.size > MAX_BYTES ? 'size' : (await isPngOrWebp(file)) ? null : 'type'
        if (!refused) decoded = await decode(file)
      } catch {
        refused = 'decode'
      }
      decoding--
      if (decoded) uploads.unshift({ id: `upload-${nextId++}`, ...decoded })
      update()
      return refused
    },
    /** Removes an upload; when it has Decals, only once `confirm` resolves true, and its Decals with it. */
    async remove(
      id: string,
      tryOn: Pick<TryOn, 'removeDecalsOf'> & { getSnapshot(): { decals: Pick<Decal, 'designId'>[] } },
      confirm: () => Promise<boolean>,
    ) {
      if (tryOn.getSnapshot().decals.some(({ designId }) => designId === id)) {
        if (!(await confirm())) return
        tryOn.removeDecalsOf(id)
      }
      const index = uploads.findIndex((upload) => upload.id === id)
      if (index < 0) return
      const [{ image, src }] = uploads.splice(index, 1)
      image.close()
      URL.revokeObjectURL(src)
      update()
    },
    load(id: string): Promise<Design> {
      const upload = uploads.find((tile) => tile.id === id)
      if (upload) return Promise.resolve({ id, image: upload.image })
      let design = fetched.get(id)
      if (!design) {
        design = fetchDesign(available.find((tile) => tile.id === id)!.src).then((image) => ({ id, image }))
        // Picking it again retries.
        design.catch(() => fetched.delete(id))
        fetched.set(id, design)
      }
      return design
    },
  }
}

export type Designs = ReturnType<typeof createDesigns>
