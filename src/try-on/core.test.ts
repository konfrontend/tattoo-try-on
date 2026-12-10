import { expect, test } from 'vitest'
import { createCore } from './core'
import type { Core, DecalHit, Renderer, Transform } from './core'
import type { Design } from '.'

const start = { bodyType: 'female', skinTone: '#a27a56', skinTexture: false, bodyPart: { id: 'left-forearm', side: 'front' }, background: '#000000' } as const

function design(id: string): Design {
  return { id, image: {} as ImageBitmap, ink: 'black' }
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
    setSkinTexture: (on) => calls.push(['setSkinTexture', on]),
    setBodyPart: ({ id, side }) => calls.push(['setBodyPart', id, side]),
    setBackground: (hex) => calls.push(['setBackground', hex]),
    setSkybox: (id) => calls.push(['setSkybox', id]),
    addDecal: (id, { id: designId, ink }) => calls.push(['addDecal', id, designId, ...(ink === 'white' ? [ink] : [])]),
    setDecalDesign: (id, { id: designId, ink }) => calls.push(['setDecalDesign', id, designId, ink]),
    select: (id) => calls.push(['select', id]),
    grab: (id, at) => calls.push(['grab', id, at]),
    moveDecal: (id, anchor) => calls.push(['moveDecal', id, anchor]),
    transformDecal: (id, transform) => calls.push(['transformDecal', id, transform]),
    flipDecal: (id, flip) => calls.push(['flipDecal', id, flip]),
    setDecalOpacity: (id, opacity) => calls.push(['setDecalOpacity', id, opacity]),
    setInkColor: (id, hex) => calls.push(['setInkColor', id, hex]),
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

  expect(core.getSnapshot().skinTexture).toBe(false)
  core.setSkinTone('#f6e0cd')
  core.setSkinTexture(true)
  const first = core.addDecal(design('feet'))
  core.setBodyType('male')
  core.setBodyPart('torso', 'back')
  const second = core.addDecal(design('spirals'))
  core.setSkinTone('#372b21')
  expect(core.getSnapshot()).toMatchObject({ status: 'loading', nextBodyType: 'male', skinTone: '#372b21', skinTexture: true, bodyPart: { id: 'torso', side: 'back' } })

  core.ready(renderer)

  expect(core.getSnapshot().status).toBe('ready')
  expect(calls).toEqual([
    ['setSkinTexture', true],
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

test('a picked Skybox replaces the Background once the renderer shows it, and loads until it settles', () => {
  const core = createCore(start)
  const { renderer, calls } = recordingRenderer()
  core.ready(renderer)

  core.setSkybox('netherworld')
  expect(core.getSnapshot()).toMatchObject({ skybox: null, nextSkybox: 'netherworld' })
  expect(calls).toEqual([['setSkybox', 'netherworld']])

  core.showSkybox('netherworld')
  expect(core.getSnapshot()).toMatchObject({ skybox: 'netherworld', nextSkybox: 'netherworld' })

  core.settleSkybox('netherworld')
  expect(core.getSnapshot()).toMatchObject({ skybox: 'netherworld', nextSkybox: null })
})

test('a Skybox that settles without showing leaves the Background as it was', () => {
  const core = createCore(start)
  core.ready(recordingRenderer().renderer)
  core.setSkybox('netherworld')
  core.showSkybox('netherworld')
  core.settleSkybox('netherworld')

  core.setSkybox('empty-space')
  core.settleSkybox('empty-space')

  expect(core.getSnapshot()).toMatchObject({ skybox: 'netherworld', nextSkybox: null })
})

test('going back to the solid colour drops a Skybox, shown or still loading', () => {
  const core = createCore(start)
  const { renderer, calls } = recordingRenderer()
  core.ready(renderer)
  core.setSkybox('netherworld')
  core.showSkybox('netherworld')
  core.settleSkybox('netherworld')
  core.setSkybox('empty-space')

  core.setSkybox(null)

  expect(core.getSnapshot()).toMatchObject({ skybox: null, nextSkybox: null })
  expect(calls.at(-1)).toEqual(['setSkybox', null])
})

test('picking the Skybox that is loading again does not start it over', () => {
  const core = createCore(start)
  const { renderer, calls } = recordingRenderer()
  core.ready(renderer)
  core.setSkybox('netherworld')
  core.showSkybox('netherworld')

  core.setSkybox('netherworld')

  expect(calls).toEqual([['setSkybox', 'netherworld']])
})

test('a settled Skybox can be picked again, to retry one that is not complete', () => {
  const core = createCore(start)
  const { renderer, calls } = recordingRenderer()
  core.ready(renderer)
  core.setSkybox('netherworld')
  core.showSkybox('netherworld')
  core.settleSkybox('netherworld')

  core.setSkybox('netherworld')

  expect(calls).toEqual([['setSkybox', 'netherworld'], ['setSkybox', 'netherworld']])
  expect(core.getSnapshot().nextSkybox).toBe('netherworld')
})

function readyCore() {
  const core = createCore(start)
  const { renderer, calls } = recordingRenderer()
  core.ready(renderer)
  const [a, b, c] = ['feet', 'spirals', 'abstract'].map((id) => core.addDecal(design(id))!)
  const transformOf = (id: string) => core.getSnapshot().decals.find((decal) => decal.id === id)!.transform
  return { core, calls, a, b, c, transformOf }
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

test('a drag on the grip turns and scales the Decal round its box centre from where it was, until it ends', () => {
  const { core, a, transformOf } = readyCore()
  core.transformDecal(a, { scale: 1.5, angle: 0.5 })

  core.gripStart(a, { x: 100, y: 100 }, { x: 150, y: 100 })
  // A quarter turn clockwise on screen, twice as far from the centre.
  core.gripMove({ x: 100, y: 200 })
  expect(transformOf(a)).toEqual({ scale: 3, angle: 0.5 - Math.PI / 2 })

  core.gripEnd()
  core.gripMove({ x: 100, y: 300 })
  expect(transformOf(a)).toEqual({ scale: 3, angle: 0.5 - Math.PI / 2 })
})

test('with Gesture lock on the selected Decal owns every touch, even one on another Decal, and drags relative to the finger', () => {
  const { core, calls, a, b } = readyCore()
  const moves = () => calls.filter(([command]) => command === 'moveDecal').map(([, id, anchor]) => [id, anchor])
  tap(core, 100, [{ id: a, ink: true }])
  core.setGestureLock(true)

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

test('Gesture lock outlasts a deselect, and with nothing selected the camera owns the touch while a tap still selects', () => {
  const { core, calls, a, b } = readyCore()
  core.setGestureLock(true)
  tap(core, 100, [{ id: a, ink: true }])
  tap(core, 300, [], 1000)
  expect(core.getSnapshot()).toMatchObject({ gestureLock: true, selectedId: null })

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

  expect(core.wheel({ delta: -100, shift: false, pinch: false }, [{ id: a, ink: false }])).toBe(true)
  expect(core.getSnapshot().selectedId).toBe(a)
  expect(core.wheel({ delta: 100, shift: true, pinch: false }, [{ id: a, ink: false }])).toBe(true)
  expect(core.wheel({ delta: 100, shift: false, pinch: false }, [])).toBe(false)

  const [grown, turned] = transforms()
  expect(grown.scale).toBeGreaterThan(1)
  expect(grown.angle).toBe(0)
  expect(turned.scale).toBe(grown.scale)
  expect(turned.angle).toBeLessThan(0)
  expect(transforms()).toHaveLength(2)
})

test('with Gesture lock on the wheel scales the selected Decal wherever it is, and with nothing selected is left to the camera', () => {
  const { core, calls, a, b } = readyCore()
  core.setGestureLock(true)
  tap(core, 100, [{ id: a, ink: true }])

  expect(core.wheel({ delta: -100, shift: false, pinch: false }, [{ id: b, ink: true }])).toBe(true)
  expect(core.wheel({ delta: -100, shift: false, pinch: false }, [])).toBe(true)
  tap(core, 300, [], 1000)
  expect(core.wheel({ delta: -100, shift: false, pinch: false }, [{ id: b, ink: true }])).toBe(false)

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

test('a transform set on a Decal shows in the snapshot, with scale held in its range and the angle brought back within a half turn', () => {
  const { core, a, transformOf } = readyCore()
  const transform = () => transformOf(a)

  core.transformDecal(a, { scale: 2, angle: Math.PI })
  expect(transform()).toEqual({ scale: 2, angle: Math.PI })

  core.transformDecal(a, { scale: 50, angle: (3 * Math.PI) / 2 })
  const held = transform()
  core.transformDecal(a, { scale: 100, angle: -Math.PI })
  expect(transform().scale).toBe(held.scale)
  expect(held.angle).toBeCloseTo(-Math.PI / 2)
  expect(transform().angle).toBe(-Math.PI)
})

test('a trackpad pinch scales the Decal the wheel would, faster than scrolling the same distance, and never rotates it', () => {
  const { core, a, b, transformOf } = readyCore()

  core.wheel({ delta: -10, shift: false, pinch: false }, [{ id: a, ink: true }])
  expect(core.wheel({ delta: -10, shift: true, pinch: true }, [{ id: b, ink: true }])).toBe(true)
  expect(core.wheel({ delta: -10, shift: false, pinch: true }, [])).toBe(false)

  expect(transformOf(b).scale).toBeGreaterThan(transformOf(a).scale)
  expect(transformOf(b).angle).toBe(0)
})

test('a trackpad pinch that reports its own scale and turn (Safari) carries the Decal it began over from where it was; elsewhere it is left to the camera', () => {
  const { core, a, b, transformOf } = readyCore()
  core.transformDecal(b, { scale: 1.5, angle: 0.5 })

  expect(core.gestureStart([{ id: b, ink: true }])).toBe(true)
  expect(core.getSnapshot().selectedId).toBe(b)
  // A quarter turn clockwise on screen, then twice as far apart.
  core.gestureChange({ scale: 1, rotation: Math.PI / 2 })
  expect(core.gestureChange({ scale: 2, rotation: Math.PI / 2 })).toBe(true)
  core.gestureEnd()

  expect(transformOf(b)).toEqual({ scale: 3, angle: 0.5 - Math.PI / 2 })

  expect(core.gestureStart([])).toBe(false)
  expect(core.gestureChange({ scale: 2, rotation: 1 })).toBe(false)
  core.gestureEnd()
  expect(transformOf(a)).toEqual({ scale: 1, angle: 0 })
  expect(transformOf(b)).toEqual({ scale: 3, angle: 0.5 - Math.PI / 2 })
})

test('each Flip turns the Decal over on its own, and flipping twice restores it', () => {
  const { core, calls, a } = readyCore()
  const flipOf = () => core.getSnapshot().decals.find((decal) => decal.id === a)!.flip

  expect(flipOf()).toEqual({ x: false, y: false })
  core.flipDecal(a, 'x')
  expect(flipOf()).toEqual({ x: true, y: false })
  core.flipDecal(a, 'y')
  expect(flipOf()).toEqual({ x: true, y: true })
  expect(calls.at(-1)).toEqual(['flipDecal', a, { x: true, y: true }])
  core.flipDecal(a, 'x')
  core.flipDecal(a, 'y')
  expect(flipOf()).toEqual({ x: false, y: false })
})

test('Opacity is held from 10% to 100% and stays with its Decal when another is selected', () => {
  const { core, calls, a, b } = readyCore()
  const opacityOf = (id: string) => core.getSnapshot().decals.find((decal) => decal.id === id)!.opacity

  expect(opacityOf(a)).toBe(1)
  core.setDecalOpacity(a, 0.4)
  tap(core, 100, [{ id: b, ink: true }])
  expect(opacityOf(a)).toBe(0.4)
  expect(opacityOf(b)).toBe(1)

  core.setDecalOpacity(a, 0)
  expect(opacityOf(a)).toBe(0.1)
  expect(calls.at(-1)).toEqual(['setDecalOpacity', a, 0.1])
  core.setDecalOpacity(a, 2)
  expect(opacityOf(a)).toBe(1)
})

test('a Decal shows its Design’s own colours until an Ink colour is picked, and a reset brings them back', () => {
  const { core, calls, a } = readyCore()
  const inkOf = () => core.getSnapshot().decals.find((decal) => decal.id === a)!.inkColor

  expect(inkOf()).toBeNull()
  core.setInkColor(a, '#7f7f7f')
  expect(inkOf()).toBe('#7f7f7f')
  expect(calls.at(-1)).toEqual(['setInkColor', a, '#7f7f7f'])
  core.setInkColor(a, null)
  expect(inkOf()).toBeNull()
  expect(calls.at(-1)).toEqual(['setInkColor', a, null])
})

test('Flip, Opacity and Ink colour set before ready follow their Decal, and a Decal removed before ready takes them with it', () => {
  const core = createCore(start)
  const { renderer, calls } = recordingRenderer()
  const kept = core.addDecal(design('feet'))!
  const gone = core.addDecal(design('feet'))!
  for (const id of [kept, gone]) {
    core.flipDecal(id, 'y')
    core.setDecalOpacity(id, 0.5)
    core.setInkColor(id, '#ff0000')
  }
  core.removeDecal(gone)

  core.ready(renderer)

  expect(calls).toEqual([
    ['addDecal', kept, 'feet'],
    ['flipDecal', kept, { x: false, y: true }],
    ['setDecalOpacity', kept, 0.5],
    ['setInkColor', kept, '#ff0000'],
  ])
})

test('replacing a Design swaps it under each of its Decals, which keep their Transform, Flips, Opacity and Ink colour', () => {
  const core = createCore(start)
  const { renderer, calls } = recordingRenderer()
  core.ready(renderer)
  const a = core.addDecal(design('rose'))!
  const other = core.addDecal(design('feet'))!
  const b = core.addDecal(design('rose'))!
  core.transformDecal(a, { scale: 2, angle: 1 })
  core.flipDecal(a, 'x')
  core.setDecalOpacity(a, 0.4)
  core.setInkColor(a, '#ff0000')
  const before = core.getSnapshot().decals
  calls.length = 0

  core.replaceDesign({ id: 'rose', image: {} as ImageBitmap, ink: 'white' })

  expect(core.getSnapshot().decals).toEqual(before)
  expect(calls).toEqual([
    ['setDecalDesign', a, 'rose', 'white'],
    ['setDecalDesign', b, 'rose', 'white'],
  ])
  expect(calls.flat()).not.toContain(other)
})

test('a Design replaced before ready is the one its Decals are placed with, in their place in the queue', () => {
  const core = createCore(start)
  const { renderer, calls } = recordingRenderer()
  const a = core.addDecal(design('rose'))!
  core.flipDecal(a, 'y')

  core.replaceDesign({ id: 'rose', image: {} as ImageBitmap, ink: 'white' })
  core.ready(renderer)

  expect(calls).toEqual([
    ['addDecal', a, 'rose', 'white'],
    ['flipDecal', a, { x: false, y: true }],
  ])
})
