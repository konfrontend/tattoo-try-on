import type { Design, Side, TryOnSnapshot } from '.'

type Start = Pick<TryOnSnapshot, 'bodyType' | 'skinTone' | 'bodyPart'>

const MAX_DECALS = 10
/** A press that moves further than this, in CSS pixels, is not a tap. */
const TAP_DISTANCE = 8
/** A press held longer than this, in milliseconds, is not a tap. */
const TAP_TIME = 350
/** A drag step whose skin is further than this from the last one in depth, in metres, would jump to another limb. */
const JUMP = 0.05
/** Of the Decal's size when it was placed. */
const MIN_SCALE = 0.25
const MAX_SCALE = 5
/** Scale per wheel pixel, as an exponent. */
const WHEEL_SCALE = 0.002
/** Radians per wheel pixel. */
const WHEEL_TURN = 0.004

/** Radians are counter-clockwise as seen from outside the skin. */
export interface Transform {
  scale: number
  angle: number
}

export interface Point {
  /** CSS pixels from the canvas's top left. */
  x: number
  y: number
}

export interface Pointer extends Point {
  id: number
  /** Milliseconds. */
  time: number
}

/** A Decal whose rectangle, with the finger's slack, is under a pointer. */
export interface DecalHit {
  id: string
  /** Ink is under the pointer, not only an empty part of the rectangle. */
  ink: boolean
  /** Metres from the camera to the Decal's point on the skin. */
  depth: number
}

/** Skin the renderer found under a dragged Decal's point. */
export interface SkinHit<Anchor> {
  anchor: Anchor
  /** Metres from the camera. */
  depth: number
}

interface Touch {
  pointers: Map<number, Pointer>
  /** The Decal the first pointer landed on, or null for the camera. */
  owner: string | null
  /** The first pointer, as it went down. */
  start: Pointer
  /** Under the first pointer, best first. */
  hits: DecalHit[]
  /** The selection before the first pointer went down. */
  before: string | null
  /** The most pointers down at once. */
  most: number
  /** The first pointer has gone further than a tap allows. */
  moved: boolean
  /** Metres from the camera to the owner's point at its last step. */
  depth: number
  /** Two pointers and the owner as they were when the pinch began. */
  pinch: { ids: [number, number]; distance: number; angle: number; from: Transform } | null
}

const PLACED: Transform = { scale: 1, angle: 0 }

function clampScale(scale: number) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale))
}

function span(p: Point, q: Point) {
  return { distance: Math.hypot(q.x - p.x, q.y - p.y), angle: Math.atan2(q.y - p.y, q.x - p.x) }
}

/** What the core asks of the renderer once it is `ready`. */
export interface Renderer<Anchor = unknown> {
  /** Starts loading the Body type; the handle reports back with `showBodyType` or `dropBodyType`. */
  setBodyType(id: string): void
  setSkinTone(hex: string): void
  /** An sRGB hex, for the selected Decal's outline. */
  setSelectionColor(hex: string): void
  setBodyPart(bodyPart: TryOnSnapshot['bodyPart']): void
  /** Places the Decal at the centre of the view. */
  addDecal(id: string, design: Design): void
  /** Outlines the Decal, or none. */
  select(id: string | null): void
  /** The Decal's point keeps its screen offset from `at`; pointer moves then carry the skin under `at` plus that offset. */
  grab(id: string, at: Point): void
  moveDecal(id: string, anchor: Anchor): void
  transformDecal(id: string, transform: Transform): void
  removeDecal(id: string): void
}

/**
 * The renderer-free rules of the Try-on: the snapshot, the Decal list and its limit, the queue before `ready`,
 * and the gestures and taps that select and edit Decals, fed with hits the renderer has resolved.
 */
export function createCore<Anchor = unknown>({ bodyType, skinTone, bodyPart }: Start) {
  let snapshot: TryOnSnapshot = { status: 'loading', bodyType, nextBodyType: null, skinTone, bodyPart, decals: [], full: false, selectedId: null }
  const listeners = new Set<() => void>()
  let disposed = false
  let renderer: Renderer<Anchor> | undefined
  /** Keyed by setting, or by Decal id; a later setting moves to the end and replaces the earlier one. */
  const queue = new Map<string, (to: Renderer<Anchor>) => void>()
  let nextId = 1
  const transforms = new Map<string, Transform>()
  /** From the first pointer down on the canvas until the last one is up. */
  let touch: Touch | null = null

  function update(next: Partial<TryOnSnapshot>) {
    if (disposed) return
    snapshot = { ...snapshot, ...next }
    listeners.forEach((listener) => listener())
  }

  function select(id: string | null) {
    if (id === snapshot.selectedId) return
    update({ selectedId: id })
    renderer!.select(id)
  }

  function transformTo(id: string, transform: Transform) {
    transforms.set(id, transform)
    renderer!.transformDecal(id, transform)
  }

  function placement(id: string) {
    return snapshot.decals.findIndex((decal) => decal.id === id)
  }

  /** Best first: the selected Decal, then Decals with ink under the pointer, then the rest, each top first. */
  function order(hits: DecalHit[]) {
    const rank = (hit: DecalHit) => (hit.id === snapshot.selectedId ? 0 : hit.ink ? 1 : 2)
    return [...hits].sort((p, q) => rank(p) - rank(q) || placement(q.id) - placement(p.id))
  }

  function lift(pointer: Pointer, canTap: boolean) {
    if (!touch?.pointers.has(pointer.id)) return false
    const ended = touch
    ended.pointers.delete(pointer.id)
    if (ended.pointers.size) {
      regrip(ended)
      return ended.owner !== null
    }
    touch = null
    if (canTap && ended.most === 1 && !ended.moved && pointer.time - ended.start.time <= TAP_TIME) onTap(ended)
    return ended.owner !== null
  }

  /** One pointer drags the owner, two pinch it; called whenever a pointer goes down or up. */
  function regrip(of: Touch) {
    if (!of.owner || placement(of.owner) < 0) return
    const [first, second] = of.pointers.values()
    if (second) {
      of.moved = true
      of.pinch = { ids: [first.id, second.id], ...span(first, second), from: transforms.get(of.owner) ?? PLACED }
    } else {
      of.pinch = null
      renderer!.grab(of.owner, { x: first.x, y: first.y })
    }
  }

  function onTap({ hits, before }: Touch) {
    if (before !== null && hits[0]?.id === before && hits.length > 1) {
      const stack = hits.map(({ id }) => id).sort((p, q) => placement(q) - placement(p))
      select(stack[(stack.indexOf(before) + 1) % stack.length])
    } else select(hits[0]?.id ?? null)
  }

  function removeDecal(id: string) {
    if (disposed || placement(id) < 0) return
    if (id === snapshot.selectedId) select(null)
    if (touch) {
      // The touch goes on without it: the camera still ignores its pointers, and a tap cannot pick it.
      touch.hits = touch.hits.filter((hit) => hit.id !== id)
    }
    transforms.delete(id)
    update({ decals: snapshot.decals.filter((decal) => decal.id !== id), full: false })
    if (renderer) renderer.removeDecal(id)
    else queue.delete(`decal ${id}`)
  }

  function send(key: string, command: (to: Renderer<Anchor>) => void) {
    if (renderer) return command(renderer)
    queue.delete(key)
    queue.set(key, command)
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    setBodyType(id: string) {
      if (disposed) return
      const next = id === snapshot.bodyType ? null : id
      update({ nextBodyType: next })
      if (next) send('bodyType', (to) => to.setBodyType(next))
      else queue.delete('bodyType')
    },
    setSkinTone(hex: string) {
      if (disposed) return
      update({ skinTone: hex })
      send('skinTone', (to) => to.setSkinTone(hex))
    },
    setSelectionColor(hex: string) {
      if (disposed) return
      send('selectionColor', (to) => to.setSelectionColor(hex))
    },
    setBodyPart(id: string, side: Side) {
      if (disposed) return
      const next = { id, side }
      update({ bodyPart: next })
      send('bodyPart', (to) => to.setBodyPart(next))
    },
    /** The new Decal's id, or null when full. */
    addDecal(design: Design) {
      if (disposed || snapshot.full) return null
      const id = String(nextId++)
      const decals = [...snapshot.decals, { id, designId: design.id }]
      update({ decals, full: decals.length >= MAX_DECALS })
      send(`decal ${id}`, (to) => to.addDecal(id, design))
      return id
    },
    removeDecal,
    removeDecalsOf(designId: string) {
      for (const { id } of snapshot.decals.filter((decal) => decal.designId === designId)) removeDecal(id)
    },
    /** A pointer goes down on the canvas; true when its touch belongs to a Decal, so the camera ignores it. */
    pointerDown(pointer: Pointer, hits: DecalHit[]) {
      if (disposed || !renderer) return false
      if (!touch) {
        const ordered = order(hits)
        const [first] = ordered
        const owner = first?.id ?? null
        touch = {
          pointers: new Map(),
          owner,
          start: pointer,
          hits: ordered,
          before: snapshot.selectedId,
          most: 0,
          moved: false,
          depth: first?.depth ?? 0,
          pinch: null,
        }
        if (owner) select(owner)
      }
      touch.pointers.set(pointer.id, pointer)
      touch.most = Math.max(touch.most, touch.pointers.size)
      regrip(touch)
      return touch.owner !== null
    },
    pointerMove(pointer: Pointer, skin: SkinHit<Anchor> | null) {
      if (!touch?.pointers.has(pointer.id)) return false
      touch.pointers.set(pointer.id, pointer)
      const { start } = touch
      if (pointer.id === start.id && Math.hypot(pointer.x - start.x, pointer.y - start.y) > TAP_DISTANCE) touch.moved = true
      if (!touch.owner) return false
      if (placement(touch.owner) < 0) return true
      const { pinch } = touch
      if (pinch?.ids.includes(pointer.id)) {
        const now = span(touch.pointers.get(pinch.ids[0])!, touch.pointers.get(pinch.ids[1])!)
        const transform = {
          scale: clampScale(pinch.from.scale * (now.distance / pinch.distance)),
          // Screen angles grow clockwise, as y points down.
          angle: pinch.from.angle - (now.angle - pinch.angle),
        }
        transformTo(touch.owner, transform)
        return true
      }
      // Off the skin, or onto another limb, the Decal stays at the last point it reached.
      if (touch.moved && touch.pointers.size === 1 && skin && Math.abs(skin.depth - touch.depth) <= JUMP) {
        touch.depth = skin.depth
        renderer!.moveDecal(touch.owner, skin.anchor)
      }
      return true
    },
    pointerUp: (pointer: Pointer) => lift(pointer, true),
    /** The browser took the pointer away; it ends the touch like a lift that is never a tap. */
    pointerCancel: (pointer: Pointer) => lift(pointer, false),
    /** True when the wheel is over a Decal, so the camera ignores it. `delta` is in pixels; scrolling down is positive and shrinks. */
    wheel({ delta, shift }: { delta: number; shift: boolean }, hits: DecalHit[]) {
      const [first] = order(hits)
      if (disposed || !renderer || !first) return false
      select(first.id)
      const { scale, angle } = transforms.get(first.id) ?? PLACED
      transformTo(first.id, shift ? { scale, angle: angle - delta * WHEEL_TURN } : { scale: clampScale(scale * Math.exp(-delta * WHEEL_SCALE)), angle })
      return true
    },
    /** The renderer shows the first body; queued commands go to it in the order they were sent. */
    ready(ready: Renderer<Anchor>) {
      if (disposed) return
      renderer = ready
      update({ status: 'ready' })
      queue.forEach((command) => command(ready))
      queue.clear()
    },
    fail(status: 'unsupported' | 'error') {
      update({ status })
    },
    /** The Body type the renderer swapped in. */
    showBodyType(id: string) {
      update({ bodyType: id, nextBodyType: null })
    },
    /** The Body type failed to load; picking it again retries. */
    dropBodyType(id: string) {
      if (snapshot.nextBodyType === id) update({ nextBodyType: null })
    },
    dispose() {
      disposed = true
      touch = null
      listeners.clear()
    },
  }
}

export type Core<Anchor = unknown> = ReturnType<typeof createCore<Anchor>>
