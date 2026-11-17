import { expect, test } from 'vitest'
import { createCore } from './core'
import type { Core, DecalHit, Renderer, Transform } from './core'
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
    setSelectionColor: (hex) => calls.push(['setSelectionColor', hex]),
    setBodyPart: ({ id, side }) => calls.push(['setBodyPart', id, side]),
    addDecal: (id, { id: designId }) => calls.push(['addDecal', id, designId]),
    select: (id) => calls.push(['select', id]),
    grab: (id, at) => calls.push(['grab', id, at]),
    moveDecal: (id, anchor) => calls.push(['moveDecal', id, anchor]),
    transformDecal: (id, transform) => calls.push(['transformDecal', id, transform]),
    removeDecal: (id) => calls.push(['removeDecal', id]),
    print: async () => png,
  }
  return { renderer, calls }
}

const png = new Blob([], { type: 'image/png' })

test('Print is refused until ready, then gives the PNG', async () => {
  const core = createCore(start)
  const { renderer } = recordingRenderer()

  await expect(core.print()).rejects.toThrow()

  core.ready(renderer)

  expect(await core.print()).toBe(png)
})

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

function readyCore() {
  const core = createCore(start)
  const { renderer, calls } = recordingRenderer()
  core.ready(renderer)
  const [a, b, c] = ['feet', 'spirals', 'abstract'].map((id) => core.addDecal(design(id))!)
  return { core, calls, a, b, c }
}

function tap(core: Core, x: number, hits: DecalHit[], time = 0) {
  core.pointerDown({ id: 1, x, y: 100, time }, hits)
  core.pointerUp({ id: 1, x, y: 100, time: time + 100 })
}

test('a tap on a Decal selects it, and a tap on bare skin or the background deselects', () => {
  const { core, a } = readyCore()

  tap(core, 100, [{ id: a, ink: true }])
  expect(core.getSnapshot().selectedId).toBe(a)

  tap(core, 300, [])
  expect(core.getSnapshot().selectedId).toBeNull()
})

test('a tap picks ink over an empty part of a rectangle, then the Decal on top', () => {
  const { core, a, b, c } = readyCore()

  tap(core, 100, [{ id: c, ink: false }, { id: a, ink: true }])
  expect(core.getSnapshot().selectedId).toBe(a)

  tap(core, 300, [])
  tap(core, 100, [{ id: a, ink: true }, { id: b, ink: true }, { id: c, ink: false }])
  expect(core.getSnapshot().selectedId).toBe(b)
})

test('repeated taps on the selected Decal reach every Decal under the finger, top first, then around again', () => {
  const { core, a, b, c } = readyCore()
  const overlap = [{ id: a, ink: true }, { id: b, ink: false }, { id: c, ink: true }]

  const picked = [0, 1, 2, 3].map((i) => {
    tap(core, 100, overlap, i * 1000)
    return core.getSnapshot().selectedId
  })

  expect(picked).toEqual([c, b, a, c])
})

test('the first finger decides who owns the touch: a Decal under it, else the camera', () => {
  const { core, a } = readyCore()
  const onA = [{ id: a, ink: true }]

  expect(core.pointerDown({ id: 1, x: 100, y: 100, time: 0 }, onA)).toBe(true)
  expect(core.pointerDown({ id: 2, x: 300, y: 100, time: 10 }, [])).toBe(true)
  expect(core.pointerUp({ id: 2, x: 300, y: 100, time: 20 })).toBe(true)
  expect(core.pointerUp({ id: 1, x: 100, y: 100, time: 30 })).toBe(true)

  expect(core.pointerDown({ id: 3, x: 300, y: 100, time: 1000 }, [])).toBe(false)
  expect(core.pointerDown({ id: 4, x: 100, y: 100, time: 1010 }, onA)).toBe(false)
  expect(core.pointerMove({ id: 4, x: 150, y: 100, time: 1020 }, 'forearm')).toBe(false)
  expect(core.pointerUp({ id: 4, x: 150, y: 100, time: 1030 })).toBe(false)
  expect(core.pointerUp({ id: 3, x: 300, y: 100, time: 1040 })).toBe(false)
  expect(core.getSnapshot().selectedId).toBe(a)
})

test('a drag moves the Decal along the skin and onto another limb, and holds it where no skin is found', () => {
  const { core, calls, a } = readyCore()
  const moves = () => calls.filter(([command]) => command === 'moveDecal').map(([, id, anchor]) => [id, anchor])
  core.pointerDown({ id: 1, x: 100, y: 100, time: 0 }, [{ id: a, ink: true }])
  expect(calls.at(-1)).toEqual(['grab', a, { x: 100, y: 100 }])

  core.pointerMove({ id: 1, x: 104, y: 100, time: 10 }, 'within a tap')
  core.pointerMove({ id: 1, x: 120, y: 100, time: 20 }, 'forearm')
  core.pointerMove({ id: 1, x: 140, y: 100, time: 30 }, null)
  core.pointerMove({ id: 1, x: 160, y: 100, time: 40 }, 'thigh')
  core.pointerUp({ id: 1, x: 160, y: 100, time: 50 })

  expect(moves()).toEqual([
    [a, 'forearm'],
    [a, 'thigh'],
  ])
})

test('a second finger turns a drag into a pinch that scales and rotates, and lifting one goes back to a drag', () => {
  const { core, calls, a } = readyCore()
  core.pointerDown({ id: 1, x: 100, y: 100, time: 0 }, [{ id: a, ink: true }])
  core.pointerDown({ id: 2, x: 200, y: 100, time: 10 }, [])

  // A quarter turn clockwise on screen, then twice as far apart.
  core.pointerMove({ id: 2, x: 100, y: 200, time: 20 }, 'pinched')
  core.pointerMove({ id: 2, x: 100, y: 300, time: 30 }, 'pinched')
  expect(calls.at(-1)).toEqual(['transformDecal', a, { scale: 2, angle: -Math.PI / 2 }])

  core.pointerUp({ id: 1, x: 100, y: 100, time: 40 })
  expect(calls.at(-1)).toEqual(['grab', a, { x: 100, y: 300 }])
  core.pointerMove({ id: 2, x: 100, y: 320, time: 50 }, 'dragged')
  expect(calls.at(-1)).toEqual(['moveDecal', a, 'dragged'])
  expect(calls.some(([, , anchor]) => anchor === 'pinched')).toBe(false)
})

test('in the locked mode the selected Decal owns every touch, even one on another Decal, and drags relative to the finger', () => {
  const { core, calls, a, b } = readyCore()
  const moves = () => calls.filter(([command]) => command === 'moveDecal').map(([, id, anchor]) => [id, anchor])
  tap(core, 100, [{ id: a, ink: true }])
  core.setMode('locked')

  expect(core.pointerDown({ id: 1, x: 300, y: 100, time: 1000 }, [])).toBe(true)
  expect(calls.at(-1)).toEqual(['grab', a, { x: 300, y: 100 }])
  core.pointerMove({ id: 1, x: 320, y: 100, time: 1010 }, 'forearm')
  core.pointerUp({ id: 1, x: 320, y: 100, time: 1020 })
  expect(core.pointerDown({ id: 1, x: 200, y: 100, time: 2000 }, [{ id: b, ink: true }])).toBe(true)
  core.pointerMove({ id: 1, x: 220, y: 100, time: 2010 }, 'wrist')
  core.pointerUp({ id: 1, x: 220, y: 100, time: 2020 })

  expect(moves()).toEqual([
    [a, 'forearm'],
    [a, 'wrist'],
  ])
  expect(core.getSnapshot().selectedId).toBe(a)
})

test('the locked mode outlasts a deselect, and with nothing selected the camera owns the touch while a tap still selects', () => {
  const { core, calls, a, b } = readyCore()
  core.setMode('locked')
  tap(core, 100, [{ id: a, ink: true }])
  tap(core, 300, [], 1000)
  expect(core.getSnapshot()).toMatchObject({ mode: 'locked', selectedId: null })

  expect(core.pointerDown({ id: 1, x: 200, y: 100, time: 2000 }, [{ id: b, ink: true }])).toBe(false)
  expect(core.pointerMove({ id: 1, x: 220, y: 100, time: 2010 }, 'forearm')).toBe(false)
  core.pointerUp({ id: 1, x: 220, y: 100, time: 2020 })
  expect(calls.some(([command]) => command === 'moveDecal')).toBe(false)

  tap(core, 200, [{ id: b, ink: true }], 3000)
  expect(core.getSnapshot().selectedId).toBe(b)
})

test('the wheel over a Decal selects it, scales it, and with shift rotates it; elsewhere it is left to the camera', () => {
  const { core, calls, a } = readyCore()
  const transforms = () => calls.filter(([command]) => command === 'transformDecal').map(([, , transform]) => transform as Transform)

  expect(core.wheel({ delta: -100, shift: false }, [{ id: a, ink: false }])).toBe(true)
  expect(core.getSnapshot().selectedId).toBe(a)
  expect(core.wheel({ delta: 100, shift: true }, [{ id: a, ink: false }])).toBe(true)
  expect(core.wheel({ delta: 100, shift: false }, [])).toBe(false)

  const [grown, turned] = transforms()
  expect(grown.scale).toBeGreaterThan(1)
  expect(grown.angle).toBe(0)
  expect(turned.scale).toBe(grown.scale)
  expect(turned.angle).toBeLessThan(0)
  expect(transforms()).toHaveLength(2)
})

test('in the locked mode the wheel scales the selected Decal wherever it is, and with nothing selected is left to the camera', () => {
  const { core, calls, a, b } = readyCore()
  core.setMode('locked')
  tap(core, 100, [{ id: a, ink: true }])

  expect(core.wheel({ delta: -100, shift: false }, [{ id: b, ink: true }])).toBe(true)
  expect(core.wheel({ delta: -100, shift: false }, [])).toBe(true)
  tap(core, 300, [], 1000)
  expect(core.wheel({ delta: -100, shift: false }, [{ id: b, ink: true }])).toBe(false)

  expect(calls.filter(([command]) => command === 'transformDecal').map(([, id]) => id)).toEqual([a, a])
})

test('removing the selected Decal deselects it and makes room for another', () => {
  const { core, calls, a, b } = readyCore()
  for (let i = 3; i < 10; i++) core.addDecal(design('feet'))
  tap(core, 100, [{ id: b, ink: true }])

  core.removeDecal(b)

  expect(core.getSnapshot()).toMatchObject({ selectedId: null, full: false })
  expect(core.getSnapshot().decals.map(({ id }) => id)).not.toContain(b)
  expect(core.getSnapshot().decals[0].id).toBe(a)
  expect(calls.at(-1)).toEqual(['removeDecal', b])
})

test('a Decal removed before ready is never sent', () => {
  const core = createCore(start)
  const { renderer, calls } = recordingRenderer()
  const kept = core.addDecal(design('feet'))
  core.removeDecal(core.addDecal(design('spirals'))!)

  core.ready(renderer)

  expect(calls).toEqual([['addDecal', kept, 'feet']])
})

test('a cancelled press is not a tap', () => {
  const { core, a } = readyCore()

  core.pointerDown({ id: 1, x: 100, y: 100, time: 0 }, [])
  core.pointerCancel({ id: 1, x: 100, y: 100, time: 50 })
  tap(core, 100, [{ id: a, ink: true }], 100)
  core.pointerDown({ id: 1, x: 300, y: 100, time: 1000 }, [])
  core.pointerCancel({ id: 1, x: 300, y: 100, time: 1050 })

  expect(core.getSnapshot().selectedId).toBe(a)
})
