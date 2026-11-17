import { expect, test } from 'vitest'
import { createCore } from './core'
import type { Renderer } from './core'
import type { Design } from '.'

const start = { bodyType: 'female', skinTone: '#a27a56', bodyPart: { id: 'left-forearm', side: 'front' } } as const

function design(id: string): Design {
  return { id, image: {} as ImageBitmap }
}

test('lists Decals in placement order, newest last', () => {
  const core = createCore(start)

  core.addDecal(design('feet'))
  core.addDecal(design('spirals'))
  core.addDecal(design('feet'))

  expect(core.getSnapshot().decals.map(({ designId }) => designId)).toEqual(['feet', 'spirals', 'feet'])
})

test('refuses the 11th Decal and reports full from the 10th', () => {
  const core = createCore(start)
  for (let i = 0; i < 9; i++) core.addDecal(design('feet'))
  expect(core.getSnapshot().full).toBe(false)

  expect(core.addDecal(design('feet'))).not.toBeNull()
  expect(core.getSnapshot().full).toBe(true)

  expect(core.addDecal(design('spirals'))).toBeNull()
  expect(core.getSnapshot().decals).toHaveLength(10)
  expect(core.getSnapshot().decals.at(-1)?.designId).toBe('feet')
})

function recordingRenderer() {
  const calls: unknown[][] = []
  const renderer: Renderer = {
    setBodyType: (id) => calls.push(['setBodyType', id]),
    setSkinTone: (hex) => calls.push(['setSkinTone', hex]),
    setBodyPart: ({ id, side }) => calls.push(['setBodyPart', id, side]),
    addDecal: (id, { id: designId }) => calls.push(['addDecal', id, designId]),
  }
  return { renderer, calls }
}

test('queues commands before ready, then sends the last of each setting and every Decal in order', () => {
  const core = createCore(start)
  const { renderer, calls } = recordingRenderer()

  core.setSkinTone('#f6e0cd')
  const first = core.addDecal(design('feet'))
  core.setBodyType('male')
  core.setBodyPart('torso', 'back')
  const second = core.addDecal(design('spirals'))
  core.setSkinTone('#372b21')
  expect(core.getSnapshot()).toMatchObject({ status: 'loading', nextBodyType: 'male', skinTone: '#372b21', bodyPart: { id: 'torso', side: 'back' } })

  core.ready(renderer)

  expect(core.getSnapshot().status).toBe('ready')
  expect(calls).toEqual([
    ['addDecal', first, 'feet'],
    ['setBodyType', 'male'],
    ['setBodyPart', 'torso', 'back'],
    ['addDecal', second, 'spirals'],
    ['setSkinTone', '#372b21'],
  ])

  core.setSkinTone('#6d5036')
  expect(calls.at(-1)).toEqual(['setSkinTone', '#6d5036'])
})

test('drops a queued Body type change set back to the Body type on screen', () => {
  const core = createCore(start)
  const { renderer, calls } = recordingRenderer()

  core.setBodyType('male')
  core.setBodyType('female')
  core.ready(renderer)

  expect(core.getSnapshot().nextBodyType).toBeNull()
  expect(calls).toEqual([])
})
