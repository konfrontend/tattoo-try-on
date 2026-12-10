import { expect, test } from 'vitest'
import { createDesigns } from '.'
import jpg from './fixtures/design.jpg?inline'
import png from './fixtures/design.png?inline'
import webp from './fixtures/design.webp?inline'

const demoSet = [{ id: 'feet', src: 'feet.png', ink: 'black' as const }]

const fixtures: Record<string, string> = { 'design.png': png, 'design.webp': webp, 'design.jpg': jpg }

/** `type` is what the browser claims, whatever the bytes are. */
async function fixture(name: string, type: string) {
  return new File([await (await fetch(fixtures[name])).blob()], name, { type })
}

function decodeTo(src: string) {
  return async () => ({ image: { close() {} } as ImageBitmap, src, ink: 'black' as const })
}

test('the Demo set is the three final Designs, each with black Ink', () => {
  const designs = createDesigns()

  expect(designs.getSnapshot().tiles.map(({ id, ink, upload }) => [id, ink, upload])).toEqual([
    ['asturias-horses', 'black', false],
    ['ornaments', 'black', false],
    ['spain-asturia', 'black', false],
  ])
})

test('a Demo set Design cannot be removed', async () => {
  const designs = createDesigns()
  const { tryOn, removed } = tryOnWith(['ornaments'])

  await designs.remove('ornaments', tryOn, async () => true)

  expect(removed).toEqual([])
  expect(designs.getSnapshot().tiles.map(({ id }) => id)).toContain('ornaments')
})

test.each([
  ['design.png', 'image/png'],
  ['design.webp', 'image/webp'],
])('lists an uploaded %s before the Demo set', async (name, type) => {
  const designs = createDesigns({ demoSet, decode: decodeTo('blob:upload') })

  expect(await designs.upload(await fixture(name, type))).toBeNull()

  expect(designs.getSnapshot().tiles.map(({ src, upload }) => [src, upload])).toEqual([
    ['blob:upload', true],
    ['feet.png', false],
  ])
})

test('refuses a JPEG without decoding it, even when it claims to be a PNG', async () => {
  let decoded = 0
  const designs = createDesigns({ demoSet, decode: async () => (decoded++, decodeTo('blob:upload')()) })

  expect(await designs.upload(await fixture('design.jpg', 'image/jpeg'))).toBe('type')
  expect(await designs.upload(await fixture('design.jpg', 'image/png'))).toBe('type')

  expect(decoded).toBe(0)
  expect(designs.getSnapshot().tiles.filter(({ upload }) => upload)).toEqual([])
})

test('refuses a PNG over 20 MB without decoding it', async () => {
  let decoded = 0
  const designs = createDesigns({ demoSet, decode: async () => (decoded++, decodeTo('blob:upload')()) })
  const png = await fixture('design.png', 'image/png')
  const padding = new Uint8Array(20 * 1024 * 1024 + 1 - png.size)

  expect(await designs.upload(new File([png, padding], 'huge.png', { type: 'image/png' }))).toBe('size')

  expect(decoded).toBe(0)
})

test('refuses a PNG that fails to decode', async () => {
  const designs = createDesigns({
    demoSet,
    decode: async () => {
      throw new Error('broken')
    },
  })
  const png = await fixture('design.png', 'image/png')

  expect(await designs.upload(png)).toBe('decode')
  expect(designs.getSnapshot().tiles.filter(({ upload }) => upload)).toEqual([])
})

test('lists uploads newest first, then the Demo set', async () => {
  let n = 0
  const designs = createDesigns({ demoSet, decode: async () => decodeTo(`blob:${++n}`)() })
  const png = await fixture('design.png', 'image/png')

  for (let i = 0; i < 3; i++) await designs.upload(png)

  expect(designs.getSnapshot().tiles.map(({ src }) => src)).toEqual(['blob:3', 'blob:2', 'blob:1', 'feet.png'])
})

test('is full at 5 uploads and ignores a sixth, evicting nothing', async () => {
  let n = 0
  const designs = createDesigns({ demoSet, decode: async () => decodeTo(`blob:${++n}`)() })
  const png = await fixture('design.png', 'image/png')

  for (let i = 0; i < 4; i++) await designs.upload(png)
  expect(designs.getSnapshot().full).toBe(false)
  await designs.upload(png)
  expect(designs.getSnapshot().full).toBe(true)

  expect(await designs.upload(png)).toBeNull()

  expect(n).toBe(5)
  expect(designs.getSnapshot().tiles.filter(({ upload }) => upload).map(({ src }) => src)).toContain('blob:1')
})

function tryOnWith(designIds: string[]) {
  const removed: string[] = []
  const tryOn = {
    getSnapshot: () => ({ decals: designIds.map((designId, i) => ({ id: String(i + 1), designId })) }),
    removeDecalsOf: (designId: string) => removed.push(designId),
  }
  return { tryOn, removed }
}

async function fiveUploads() {
  let n = 0
  const designs = createDesigns({ demoSet, decode: async () => decodeTo(`blob:${++n}`)() })
  const png = await fixture('design.png', 'image/png')
  for (let i = 0; i < 5; i++) await designs.upload(png)
  const [newest] = designs.getSnapshot().tiles
  return { designs, newest }
}

test('removes an upload with no Decals without asking', async () => {
  const { designs, newest } = await fiveUploads()
  const { tryOn, removed } = tryOnWith(['feet'])
  let asked = 0

  await designs.remove(newest.id, tryOn, async () => (asked++, true))

  expect(asked).toBe(0)
  expect(removed).toEqual([])
  expect(designs.getSnapshot().tiles.map(({ src }) => src)).toEqual(['blob:4', 'blob:3', 'blob:2', 'blob:1', 'feet.png'])
  expect(designs.getSnapshot().full).toBe(false)
})

test('asks before removing an upload with Decals, then removes its Decals with it', async () => {
  const { designs, newest } = await fiveUploads()
  const { tryOn, removed } = tryOnWith(['feet', newest.id])

  await designs.remove(newest.id, tryOn, async () => true)

  expect(removed).toEqual([newest.id])
  expect(designs.getSnapshot().tiles.map(({ src }) => src)).toEqual(['blob:4', 'blob:3', 'blob:2', 'blob:1', 'feet.png'])
})

test('keeps an upload and its Decals when removal is declined', async () => {
  const { designs, newest } = await fiveUploads()
  const { tryOn, removed } = tryOnWith([newest.id])

  await designs.remove(newest.id, tryOn, async () => false)

  expect(removed).toEqual([])
  expect(designs.getSnapshot().tiles).toHaveLength(6)
  expect(designs.getSnapshot().full).toBe(true)
})
