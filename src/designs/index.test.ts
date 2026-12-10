import { expect, test, vi } from 'vitest'
import { createDesigns } from '.'
import type { DesignStore, StoredDesign } from '.'
import type { Design } from '../try-on'
import jpg from './fixtures/design.jpg?inline'
import png from './fixtures/design.png?inline'
import webp from './fixtures/design.webp?inline'
import edgeWebp from './fixtures/edge-extended.webp?inline'
import edgePng from './fixtures/edge.png?inline'
import tallExtended from './fixtures/tall-extended.webp?inline'
import tallLossless from './fixtures/tall-lossless.webp?inline'
import wideLossy from './fixtures/wide-lossy.webp?inline'
import widePng from './fixtures/wide.png?inline'

const demoSet = [{ id: 'feet', src: 'feet.png', ink: 'black' as const }]

/** The `wide`, `tall` and `edge` files are headers only, 8193 px or 8192 px on an edge. */
const fixtures: Record<string, string> = {
  'design.png': png,
  'design.webp': webp,
  'design.jpg': jpg,
  'wide.png': widePng,
  'edge.png': edgePng,
  'wide-lossy.webp': wideLossy,
  'tall-lossless.webp': tallLossless,
  'tall-extended.webp': tallExtended,
  'edge-extended.webp': edgeWebp,
}

/** `type` is what the browser claims, whatever the bytes are. */
async function fixture(name: string, type: string, as = name) {
  return new File([await (await fetch(fixtures[name])).blob()], as, { type })
}

function pngs(...names: string[]) {
  return Promise.all(names.map((name) => fixture('design.png', 'image/png', `${name}.png`)))
}

function memoryStore(): DesignStore {
  const stored = new Map<string, StoredDesign>()
  return {
    list: async () => [...stored.values()],
    put: async (design) => void stored.set(design.id, design),
    delete: async (id) => void stored.delete(id),
  }
}

/** Ink is white for a file whose name starts `white`, to tell decodes apart. */
async function decode(file: Blob) {
  const ink = file instanceof File && file.name.startsWith('white') ? ('white' as const) : ('black' as const)
  return { image: { close() {} } as ImageBitmap, blob: new Blob([file], { type: 'image/png' }), ink }
}

function designsWith(options: Parameters<typeof createDesigns>[0] = {}) {
  return createDesigns({ demoSet, decode, store: memoryStore(), ...options })
}

function userSetOf(designs: ReturnType<typeof createDesigns>) {
  return designs.getSnapshot().userSet.map(({ name }) => name)
}

test('the Demo set is the three final Designs, each with black Ink', () => {
  const designs = createDesigns({ store: memoryStore() })

  expect(designs.getSnapshot().demoSet.map(({ id, ink }) => [id, ink])).toEqual([
    ['asturias-horses', 'black'],
    ['ornaments', 'black'],
    ['spain-asturia', 'black'],
  ])
  expect(designs.getSnapshot().userSet).toEqual([])
})

test('a Demo set Design cannot be deleted', async () => {
  const designs = designsWith()
  const { tryOn, removed } = tryOnWith(['feet'])

  await designs.delete('feet', tryOn, async () => true)

  expect(removed).toEqual([])
  expect(designs.getSnapshot().demoSet.map(({ id }) => id)).toEqual(['feet'])
})

test.each([
  ['design.png', 'image/png', 'my rose.v2.png'],
  ['design.webp', 'image/webp', 'my rose.v2.webp'],
])('adds %s to the User set, named after the file without its extension', async (name, type, as) => {
  const designs = designsWith()

  expect(await designs.add([await fixture(name, type, as)])).toEqual({ refused: [], skipped: 0 })

  expect(designs.getSnapshot().userSet.map(({ name, ink, src }) => [name, ink, src.startsWith('blob:')])).toEqual([['my rose.v2', 'black', true]])
  expect(designs.getSnapshot().demoSet.map(({ id }) => id)).toEqual(['feet'])
})

test('adds several files in pick order, refusing each bad one with its reason and keeping the rest', async () => {
  let decoded = 0
  const designs = designsWith({ decode: async (file) => (decoded++, decode(file)) })
  const [rose, skull] = await pngs('rose', 'skull')
  const huge = new File([rose, new Uint8Array(10 * 1024 * 1024 + 1 - rose.size)], 'huge.png', { type: 'image/png' })

  const result = await designs.add([rose, await fixture('design.jpg', 'image/png', 'photo.png'), huge, skull])

  expect(result).toEqual({
    refused: [
      { name: 'photo.png', refusal: 'type' },
      { name: 'huge.png', refusal: 'size' },
    ],
    skipped: 0,
  })
  expect(decoded).toBe(2)
  expect(userSetOf(designs)).toEqual(['rose', 'skull'])
})

test('refuses a JPEG, even one that claims to be a PNG', async () => {
  const designs = designsWith()

  const result = await designs.add([await fixture('design.jpg', 'image/jpeg'), await fixture('design.jpg', 'image/png')])

  expect(result.refused.map(({ refusal }) => refusal)).toEqual(['type', 'type'])
  expect(designs.getSnapshot().userSet).toEqual([])
})

test('refuses a PNG or WebP over 8192 px on either edge without decoding it, and keeps the files after it', async () => {
  let decoded = 0
  const designs = designsWith({ decode: async (file) => (decoded++, decode(file)) })
  const [rose] = await pngs('rose')
  const over = await Promise.all(
    [
      ['wide.png', 'image/png'],
      ['wide-lossy.webp', 'image/webp'],
      ['tall-lossless.webp', 'image/webp'],
      ['tall-extended.webp', 'image/webp'],
    ].map(([name, type]) => fixture(name, type)),
  )

  const result = await designs.add([...over, rose])

  expect(result).toEqual({
    refused: [
      { name: 'wide.png', refusal: 'pixels' },
      { name: 'wide-lossy.webp', refusal: 'pixels' },
      { name: 'tall-lossless.webp', refusal: 'pixels' },
      { name: 'tall-extended.webp', refusal: 'pixels' },
    ],
    skipped: 0,
  })
  expect(decoded).toBe(1)
  expect(userSetOf(designs)).toEqual(['rose'])
})

test('adds a PNG or WebP 8192 px on each edge', async () => {
  const designs = designsWith()

  const result = await designs.add([await fixture('edge.png', 'image/png'), await fixture('edge-extended.webp', 'image/webp')])

  expect(result).toEqual({ refused: [], skipped: 0 })
  expect(userSetOf(designs)).toEqual(['edge', 'edge-extended'])
})

test('a replacement over 8192 px is refused and leaves the Design as it was', async () => {
  const { designs, rose } = await threeAdded()
  const { tryOn, replaced } = replacingTryOn()
  const before = designs.getSnapshot()

  expect(await designs.replace(rose.id, await fixture('wide.png', 'image/png'), tryOn)).toBe('pixels')

  expect(designs.getSnapshot()).toEqual(before)
  expect(replaced).toEqual([])
})

test('refuses a PNG that fails to decode', async () => {
  const designs = designsWith({
    decode: async () => {
      throw new Error('broken')
    },
  })

  expect(await designs.add(await pngs('broken'))).toEqual({ refused: [{ name: 'broken.png', refusal: 'decode' }], skipped: 0 })
  expect(designs.getSnapshot().userSet).toEqual([])
})

test('adds what fits up to 10 Designs, skips the rest and says how many, evicting nothing', async () => {
  const designs = designsWith()
  await designs.add(await pngs('1', '2', '3', '4', '5', '6', '7', '8'))
  expect(designs.getSnapshot().full).toBe(false)

  expect(await designs.add(await pngs('9', '10', '11', '12', '13'))).toEqual({ refused: [], skipped: 3 })

  expect(designs.getSnapshot().full).toBe(true)
  expect(userSetOf(designs)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'])
  expect(await designs.add(await pngs('14'))).toEqual({ refused: [], skipped: 1 })
})

test('a decode under way counts towards the 10, so a quick second pick cannot pass it', async () => {
  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  const designs = designsWith({
    async decode(file) {
      if (file instanceof File && file.name === '10.png') await held
      return decode(file)
    },
  })
  await designs.add(await pngs('1', '2', '3', '4', '5', '6', '7', '8', '9'))
  const [ten, eleven] = await pngs('10', '11')

  const first = designs.add([ten])
  await vi.waitFor(() => expect(designs.getSnapshot().full).toBe(true))
  const second = await designs.add([eleven])
  release()
  await first

  expect(second).toEqual({ refused: [], skipped: 1 })
  expect(userSetOf(designs)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'])
})

function tryOnWith(designIds: string[]) {
  const removed: string[] = []
  const tryOn = {
    getSnapshot: () => ({ decals: designIds.map((designId, i) => ({ id: String(i + 1), designId })) }),
    removeDecalsOf: (designId: string) => removed.push(designId),
  }
  return { tryOn, removed }
}

async function threeAdded(store = memoryStore()) {
  const designs = designsWith({ store })
  await designs.add(await pngs('rose', 'skull', 'anchor'))
  const [rose] = designs.getSnapshot().userSet
  return { designs, rose }
}

test('deletes a User set Design with no Decals without asking', async () => {
  const { designs, rose } = await threeAdded()
  const { tryOn, removed } = tryOnWith(['feet'])
  let asked = 0

  await designs.delete(rose.id, tryOn, async () => (asked++, true))

  expect(asked).toBe(0)
  expect(removed).toEqual([])
  expect(userSetOf(designs)).toEqual(['skull', 'anchor'])
})

test('asks before deleting a User set Design with Decals, then removes its Decals with it', async () => {
  const { designs, rose } = await threeAdded()
  const { tryOn, removed } = tryOnWith(['feet', rose.id])

  await designs.delete(rose.id, tryOn, async () => true)

  expect(removed).toEqual([rose.id])
  expect(userSetOf(designs)).toEqual(['skull', 'anchor'])
})

test('keeps a User set Design and its Decals when deleting is declined', async () => {
  const { designs, rose } = await threeAdded()
  const { tryOn, removed } = tryOnWith([rose.id])

  await designs.delete(rose.id, tryOn, async () => false)

  expect(removed).toEqual([])
  expect(userSetOf(designs)).toEqual(['rose', 'skull', 'anchor'])
})

test('a deleted Design makes room in a full User set', async () => {
  const designs = designsWith()
  await designs.add(await pngs('1', '2', '3', '4', '5', '6', '7', '8', '9', '10'))
  const [first] = designs.getSnapshot().userSet

  await designs.delete(first.id, tryOnWith([]).tryOn, async () => true)

  expect(designs.getSnapshot().full).toBe(false)
})

function replacingTryOn() {
  const replaced: Design[] = []
  return { tryOn: { replaceDesign: (design: Design) => void replaced.push(design) }, replaced }
}

test('replacing a User set Design keeps its id and place, takes the new image, Ink and name, and swaps it under its Decals', async () => {
  const store = memoryStore()
  const { designs, rose } = await threeAdded(store)
  const { tryOn, replaced } = replacingTryOn()
  const [white] = await pngs('white rose')

  expect(await designs.replace(rose.id, white, tryOn)).toBeNull()

  const [after] = designs.getSnapshot().userSet
  expect([after.id, after.name, after.ink]).toEqual([rose.id, 'white rose', 'white'])
  expect(after.src).not.toBe(rose.src)
  expect(userSetOf(designs)).toEqual(['white rose', 'skull', 'anchor'])
  expect(replaced.map(({ id, ink }) => [id, ink])).toEqual([[rose.id, 'white']])
  expect(await designs.load(rose.id)).toMatchObject({ id: rose.id, ink: 'white' })

  const later = designsWith({ store })
  await later.restored
  expect(later.getSnapshot().userSet.map(({ id, name, ink }) => [id, name, ink])).toEqual([
    [rose.id, 'white rose', 'white'],
    ...designs.getSnapshot().userSet.slice(1).map(({ id, name, ink }) => [id, name, ink]),
  ])
})

test('a refused replacement leaves the Design and its Decals as they were', async () => {
  const { designs, rose } = await threeAdded()
  const { tryOn, replaced } = replacingTryOn()
  const before = designs.getSnapshot()

  expect(await designs.replace(rose.id, await fixture('design.jpg', 'image/png', 'white.png'), tryOn)).toBe('type')

  expect(designs.getSnapshot()).toEqual(before)
  expect(replaced).toEqual([])
})

test('a Demo set Design cannot be replaced', async () => {
  const designs = designsWith()
  const { tryOn, replaced } = replacingTryOn()

  await designs.replace('feet', (await pngs('white feet'))[0], tryOn)

  expect(replaced).toEqual([])
  expect(designs.getSnapshot().userSet).toEqual([])
})

test('a new designs module reads back the User set an earlier one kept, in order, and adds after it', async () => {
  const store = memoryStore()
  const earlier = designsWith({ store })
  await earlier.add(await pngs('rose', 'white skull', 'anchor'))
  await earlier.delete(earlier.getSnapshot().userSet[0].id, tryOnWith([]).tryOn, async () => true)

  const later = designsWith({ store })
  await later.restored
  await later.add(await pngs('heart'))

  expect(later.getSnapshot().userSet.map(({ name, ink, src }) => [name, ink, src.startsWith('blob:')])).toEqual([
    ['white skull', 'white', true],
    ['anchor', 'black', true],
    ['heart', 'black', true],
  ])
  expect(new Set(later.getSnapshot().userSet.map(({ id }) => id)).size).toBe(3)
  const again = designsWith({ store })
  await again.restored
  expect(userSetOf(again)).toEqual(['white skull', 'anchor', 'heart'])
})

test('a full User set read back is full', async () => {
  const store = memoryStore()
  await designsWith({ store }).add(await pngs('1', '2', '3', '4', '5', '6', '7', '8', '9', '10'))

  const later = designsWith({ store })
  await later.restored

  expect(later.getSnapshot().full).toBe(true)
  expect(await later.add(await pngs('11'))).toEqual({ refused: [], skipped: 1 })
})

test('a Design the browser refuses to store still works for the visit', async () => {
  const refusing: DesignStore = {
    list: async () => [],
    put: () => Promise.reject(new DOMException('quota', 'QuotaExceededError')),
    delete: () => Promise.reject(new DOMException('quota', 'QuotaExceededError')),
  }
  const designs = designsWith({ store: refusing })

  expect(await designs.add(await pngs('rose', 'skull'))).toEqual({ refused: [], skipped: 0 })
  expect(userSetOf(designs)).toEqual(['rose', 'skull'])
  await designs.delete(designs.getSnapshot().userSet[0].id, tryOnWith([]).tryOn, async () => true)
  expect(userSetOf(designs)).toEqual(['skull'])
})

test('a stored record it cannot read is skipped and dropped, and the rest of the User set is read back', async () => {
  const store = memoryStore()
  await designsWith({ store }).add(await pngs('rose'))
  await store.put({ id: 'user-7', name: 'old', image: new Blob(), ink: 'black', order: 7 } as unknown as StoredDesign)

  const later = designsWith({ store })
  await later.restored

  expect(userSetOf(later)).toEqual(['rose'])
  expect(await later.add(await pngs('heart'))).toEqual({ refused: [], skipped: 0 })
  expect(userSetOf(later)).toEqual(['rose', 'heart'])
  expect((await store.list()).map(({ name }) => name)).toEqual(['rose', 'heart'])
})

test('a browser that cannot read the store starts with an empty User set', async () => {
  const designs = designsWith({ store: { ...memoryStore(), list: () => Promise.reject(new Error('no IndexedDB')) } })
  await designs.restored

  expect(await designs.add(await pngs('rose'))).toEqual({ refused: [], skipped: 0 })
  expect(userSetOf(designs)).toEqual(['rose'])
})
