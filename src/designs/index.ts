import type { Decal, Design, Ink, TryOn } from '../try-on'
import asturiasHorses from './catalogue/Asturias horses.png'
import ornaments from './catalogue/Ornaments.png'
import spainAsturia from './catalogue/Spain Asturia.png'
import { createIndexedDbStore } from './store'
import type { DesignStore } from './store'

export type { DesignStore, StoredDesign } from './store'

export interface DesignTile {
  id: string
  /** An image URL for the tile. */
  src: string
  ink: Ink
}

export interface UserTile extends DesignTile {
  /** The file name without its extension; shown only as text. */
  name: string
}

/** In strip order. Ids are kebab-case, as tile names are read from them. */
const DEMO_SET: DesignTile[] = [
  { id: 'asturias-horses', src: asturiasHorses, ink: 'black' },
  { id: 'ornaments', src: ornaments, ink: 'black' },
  { id: 'spain-asturia', src: spainAsturia, ink: 'black' },
]

/** A file decoded for placing. */
export interface Decoded {
  image: ImageBitmap
  /** The image re-encoded, which is kept on the device and shown in the tile. */
  blob: Blob
  ink: Ink
}

export interface DesignsOptions {
  demoSet?: DesignTile[]
  decode?: (file: Blob) => Promise<Decoded>
  store?: DesignStore
}

/** Why a file was refused: not a PNG or WebP, over `MAX_BYTES`, over `MAX_EDGE` on either edge, or unreadable. */
export type Refusal = 'type' | 'size' | 'pixels' | 'decode'

export interface AddResult {
  /** In pick order. */
  refused: { name: string; refusal: Refusal }[]
  /** Files left out once the User set was full. */
  skipped: number
}

export interface DesignsSnapshot {
  demoSet: DesignTile[]
  /** In the order added. */
  userSet: UserTile[]
  /** No room in the User set for another Design; nothing is evicted to make room. */
  full: boolean
}

const MAX_USER_SET = 10
const MAX_BYTES = 10 * 1024 * 1024
/** In pixels, read from the header before decoding, as a small file can decode to gigabytes. */
const MAX_EDGE = 8192
/** Files are downscaled to this longer edge, in pixels. */
const LONG_EDGE = 1024

/** File signatures, by byte offset; the picker's `accept` is only a hint on some platforms. */
const SIGNATURES = [
  [[0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]]],
  [
    [0, [0x52, 0x49, 0x46, 0x46]],
    [8, [0x57, 0x45, 0x42, 0x50]],
  ],
] as const

/** Bytes enough for the signature and the width and height that follow it in either format. */
const HEADER_BYTES = 30

function isPngOrWebp(head: Uint8Array) {
  return SIGNATURES.some((parts) => parts.every(([offset, bytes]) => bytes.every((byte, i) => head[offset + i] === byte)))
}

/** Width and height in pixels from a PNG or WebP header, or null for an unknown WebP kind; throws on a header cut short. */
function sizeOf(head: Uint8Array): [number, number] | null {
  const view = new DataView(head.buffer, head.byteOffset, head.byteLength)
  if (head[0] === 0x89) return [view.getUint32(16), view.getUint32(20)]
  const chunk = String.fromCharCode(...head.subarray(12, 16))
  const uint24 = (offset: number) => view.getUint16(offset, true) | (view.getUint8(offset + 2) << 16)
  switch (chunk) {
    case 'VP8 ':
      return [view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff]
    case 'VP8L': {
      const bits = view.getUint32(21, true)
      return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1]
    }
    case 'VP8X':
      return [uint24(24) + 1, uint24(27) + 1]
    default:
      return null
  }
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
async function decodeFile(file: Blob): Promise<Decoded> {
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
  const blob = await canvas.convertToBlob()
  return { image: canvas.transferToImageBitmap(), blob, ink }
}

async function fetchDesign(src: string) {
  const response = await fetch(src)
  if (!response.ok) throw new Error(`${response.status} ${src}`)
  return createImageBitmap(await response.blob())
}

function nameOf(file: Blob) {
  return file instanceof File ? file.name.replace(/\.[^.]*$/, '') : ''
}

interface UserDesign extends UserTile {
  blob: Blob
  /** Null until placed, for a Design read back from the store. */
  image: ImageBitmap | null
  order: number
}

/** The Demo set, and the User set, which is kept on the device in `store` and never leaves it. */
export function createDesigns({ demoSet = DEMO_SET, decode = decodeFile, store = createIndexedDbStore() }: DesignsOptions = {}) {
  const listeners = new Set<() => void>()
  const userSet: UserDesign[] = []
  /** Decodes under way; they count towards the cap so a quick second pick cannot pass it. */
  let decoding = 0
  let nextId = 1
  let snapshot!: DesignsSnapshot
  /** One decode per Design in the Demo set, the first time it is placed. */
  const fetched = new Map<string, Promise<Design>>()

  function update() {
    snapshot = {
      demoSet,
      userSet: userSet.map(({ id, src, ink, name }) => ({ id, src, ink, name })),
      full: userSet.length + decoding >= MAX_USER_SET,
    }
    listeners.forEach((listener) => listener())
  }
  update()

  /** Settles once the User set kept on the device is read back; a browser that cannot read it starts with an empty one. */
  const restored = store.list().then(
    (stored) => {
      for (const { id, name, image, ink, order } of stored.sort((a, b) => a.order - b.order)) {
        userSet.push({ id, name, ink, order, blob: image, image: null, src: URL.createObjectURL(image) })
        nextId = Math.max(nextId, Number(id.replace('user-', '')) + 1 || 0)
      }
      update()
    },
    (error: unknown) => console.warn(error),
  )

  /** The file decoded, or why it was refused. */
  async function check(file: Blob): Promise<Decoded | Refusal> {
    try {
      if (file.size > MAX_BYTES) return 'size'
      const head = new Uint8Array(await file.slice(0, HEADER_BYTES).arrayBuffer())
      if (!isPngOrWebp(head)) return 'type'
      const size = sizeOf(head)
      if (!size) return 'decode'
      if (Math.max(...size) > MAX_EDGE) return 'pixels'
      return await decode(file)
    } catch {
      return 'decode'
    }
  }

  /** A browser that refuses to store, in private mode or over quota, still keeps the Design for the visit. */
  async function keep(design: UserDesign) {
    await store.put({ id: design.id, name: design.name, image: design.blob, ink: design.ink, order: design.order }).catch(console.warn)
  }

  return {
    restored,
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    /** Checked and decoded one by one, in pick order. */
    async add(files: Blob[]): Promise<AddResult> {
      await restored
      const result: AddResult = { refused: [], skipped: 0 }
      for (const file of files) {
        if (snapshot.full) {
          result.skipped++
          continue
        }
        decoding++
        update()
        const checked = await check(file)
        decoding--
        if (typeof checked === 'string') {
          result.refused.push({ name: file instanceof File ? file.name : '', refusal: checked })
          update()
          continue
        }
        const design: UserDesign = {
          id: `user-${nextId++}`,
          name: nameOf(file),
          src: URL.createObjectURL(checked.blob),
          ...checked,
          order: (userSet.at(-1)?.order ?? 0) + 1,
        }
        userSet.push(design)
        update()
        await keep(design)
      }
      return result
    },
    /**
     * Runs the file through the same checks as adding; once it passes, the User set Design keeps its id, name and place,
     * takes the new image and Ink, and its Decals swap to it. Why the file was refused, or null.
     */
    async replace(id: string, file: Blob, tryOn: Pick<TryOn, 'replaceDesign'>): Promise<Refusal | null> {
      await restored
      if (!userSet.some((design) => design.id === id)) return null
      const checked = await check(file)
      if (typeof checked === 'string') return checked
      const design = userSet.find((design) => design.id === id)
      // Deleted while the file was decoded.
      if (!design) {
        checked.image.close()
        return null
      }
      design.image?.close()
      URL.revokeObjectURL(design.src)
      Object.assign(design, checked, { src: URL.createObjectURL(checked.blob) })
      update()
      tryOn.replaceDesign({ id, image: checked.image, ink: checked.ink })
      await keep(design)
      return null
    },
    /** Deletes a User set Design; when it has Decals, only once `confirm` resolves true, and its Decals with it. */
    async delete(
      id: string,
      tryOn: Pick<TryOn, 'removeDecalsOf'> & { getSnapshot(): { decals: Pick<Decal, 'designId'>[] } },
      confirm: () => Promise<boolean>,
    ) {
      await restored
      if (!userSet.some((design) => design.id === id)) return
      if (tryOn.getSnapshot().decals.some(({ designId }) => designId === id)) {
        if (!(await confirm())) return
        tryOn.removeDecalsOf(id)
      }
      const index = userSet.findIndex((design) => design.id === id)
      if (index < 0) return
      const [{ image, src }] = userSet.splice(index, 1)
      image?.close()
      URL.revokeObjectURL(src)
      update()
      await store.delete(id).catch(console.warn)
    },
    load(id: string): Promise<Design> {
      const user = userSet.find((design) => design.id === id)
      if (user) {
        if (user.image) return Promise.resolve({ id, image: user.image, ink: user.ink })
        const { blob } = user
        return createImageBitmap(blob).then((image) => {
          // Another load, or a replace, got there first.
          if (user.image || user.blob !== blob) image.close()
          else user.image = image
          return { id, image: user.image!, ink: user.ink }
        })
      }
      let design = fetched.get(id)
      if (!design) {
        const { src, ink } = demoSet.find((tile) => tile.id === id)!
        design = fetchDesign(src).then((image) => ({ id, image, ink }))
        // Picking it again retries.
        design.catch(() => fetched.delete(id))
        fetched.set(id, design)
      }
      return design
    },
  }
}

export type Designs = ReturnType<typeof createDesigns>
