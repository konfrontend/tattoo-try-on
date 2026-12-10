import type { Decal, Design, Flip, Side, TryOnSnapshot } from '.'

type Start = Pick<TryOnSnapshot, 'bodyType' | 'skinTone' | 'skinTexture' | 'bodyPart' | 'background'>

const MAX_DECALS = 10
/** A press that moves further than this, in CSS pixels, is not a tap. */
const TAP_DISTANCE = 8
/** A press held longer than this, in milliseconds, is not a tap. */
const TAP_TIME = 350
/** Of the Decal's size when it was placed. */
const MIN_SCALE = 0.25
const MAX_SCALE = 5
/** A Decal never fades out entirely, so it cannot vanish while still on the Body. */
export const MIN_OPACITY = 0.1
/** Scale per wheel pixel, as an exponent. */
const WHEEL_SCALE = 0.002
/** Radians per wheel pixel. */
const WHEEL_TURN = 0.004
/** A trackpad pinch reports about a tenth of the wheel's pixels for the same felt distance, as OrbitControls also assumes. */
const PINCH_SCALE = WHEEL_SCALE * 10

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
}

interface Touch {
  pointers: Map<number, Pointer>
  /** The Decal the touch moves, or null for the camera. */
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
  /** Two pointers and the owner as they were when the pinch began. */
  pinch: { ids: [number, number]; start: Span; from: Transform } | null
}

export const PLACED: Transform = { scale: 1, angle: 0 }
export const UNFLIPPED: Flip = { x: false, y: false }

function clampScale(scale: number) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale))
}

/** Within a half turn either way; both ends stay as they are, so a control set to one end keeps it. */
function wrapAngle(angle: number) {
  if (Math.abs(angle) <= Math.PI) return angle
  return angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI))
}

interface Span {
  distance: number
  angle: number
}

function span(p: Point, q: Point): Span {
  return { distance: Math.hypot(q.x - p.x, q.y - p.y), angle: Math.atan2(q.y - p.y, q.x - p.x) }
}

/** A Transform carried from `from` by the change from one span to another, as a pinch carries it. */
function carried(from: Transform, start: Span, now: Span): Transform {
  return {
    scale: (from.scale * now.distance) / Math.max(1, start.distance),
    // Screen angles grow clockwise, as y points down; the Transform's grow counter-clockwise.
    angle: from.angle - (now.angle - start.angle),
  }
}

/** What the core asks of the renderer once it is `ready`. */
export interface Renderer<Anchor = unknown> {
  /** Starts loading the Body type; the handle reports back with `showBodyType` or `dropBodyType`. */
  setBodyType(id: string): void
  setSkinTone(hex: string): void
  setSkinTexture(on: boolean): void
  setBodyPart(bodyPart: TryOnSnapshot['bodyPart']): void
  setBackground(hex: string): void
  /** Null shows the solid colour at once; an id starts loading the Skybox, and the handle reports back with `showSkybox` and `settleSkybox`. */
  setSkybox(id: string | null): void
  /** Places the Decal at the centre of the view. */
  addDecal(id: string, design: Design): void
  /** Draws the Decal with another image and Ink, where it is and as it is set. */
  setDecalDesign(id: string, design: Design): void
  /** The Decal whose box is reported, or none. */
  select(id: string | null): void
  /**
   * The Decal's point keeps its screen offset from `at`; pointer moves then carry the skin under `at` plus that offset,
   * and past the body's edge, on along the skin round the limb.
   */
  grab(id: string, at: Point): void
  moveDecal(id: string, anchor: Anchor): void
  transformDecal(id: string, transform: Transform): void
  flipDecal(id: string, flip: Flip): void
  setDecalOpacity(id: string, opacity: number): void
  setInkColor(id: string, hex: string | null): void
  removeDecal(id: string): void
  /** A PNG of the view. */
  print(): Promise<Blob>
}

/**
 * The renderer-free rules of the Try-on: the snapshot, the Decal list and its limit, the queue before `ready`,
 * and the gestures and taps that select and edit Decals, fed with hits the renderer has resolved.
 */
export function createCore<Anchor = unknown>({ bodyType, skinTone, skinTexture, bodyPart, background }: Start) {
  let snapshot: TryOnSnapshot = { status: 'loading', bodyType, nextBodyType: null, skinTone, skinTexture, bodyPart, background, skybox: null, nextSkybox: null, decals: [], full: false, selectedId: null, gestureLock: false }
  const listeners = new Set<() => void>()
  let disposed = false
  let renderer: Renderer<Anchor> | undefined
  /** Keyed by setting, or by Decal id; a later setting moves to the end and replaces the earlier one. */
  const queue = new Map<string, (to: Renderer<Anchor>) => void>()
  let nextId = 1
  /** From the first pointer down on the canvas until the last one is up. */
  let touch: Touch | null = null
  /** A Safari trackpad pinch, which reports its own scale and turn, and the Decal it carries as it was when the pinch began. */
  let gesture: { owner: string; from: Transform } | null = null
  /** A drag on the selection box's grip, round the box's centre, and the Decal it carries as it was when the drag began. */
  let grip: { owner: string; centre: Point; start: Span; from: Transform } | null = null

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

  function change(id: string, next: Partial<Decal>) {
    update({ decals: snapshot.decals.map((decal) => (decal.id === id ? { ...decal, ...next } : decal)) })
  }

  function transformTo(id: string, { scale, angle }: Transform) {
    const transform = { scale: clampScale(scale), angle: wrapAngle(angle) }
    change(id, { transform })
    send(`transform ${id}`, (to) => to.transformDecal(id, transform))
  }

  function placement(id: string) {
    return snapshot.decals.findIndex((decal) => decal.id === id)
  }

  function transformOf(id: string) {
    return snapshot.decals[placement(id)].transform
  }

  /** The Decal the wheel or a trackpad pinch acts on, selected; null for the camera. */
  function claimFor(hits: DecalHit[]) {
    const id = ownerOf(hits)
    if (disposed || !renderer || !id) return null
    select(id)
    return id
  }

  /** The Decal a touch or the wheel acts on, or null for the camera. */
  function ownerOf(hits: DecalHit[]) {
    return snapshot.gestureLock ? snapshot.selectedId : (order(hits)[0]?.id ?? null)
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
      of.pinch = { ids: [first.id, second.id], start: span(first, second), from: transformOf(of.owner) }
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
    update({ decals: snapshot.decals.filter((decal) => decal.id !== id), full: false })
    if (renderer) renderer.removeDecal(id)
    // A Decal's commands are keyed `<command> <id>`.
    else for (const key of queue.keys()) if (key.endsWith(` ${id}`)) queue.delete(key)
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
    setSkinTexture(on: boolean) {
      if (disposed) return
      update({ skinTexture: on })
      send('skinTexture', (to) => to.setSkinTexture(on))
    },
    setBackground(hex: string) {
      if (disposed) return
      update({ background: hex })
      send('background', (to) => to.setBackground(hex))
    },
    setSkybox(id: string | null) {
      if (disposed || (id !== null && id === snapshot.nextSkybox)) return
      update(id === null ? { skybox: null, nextSkybox: null } : { nextSkybox: id })
      send('skybox', (to) => to.setSkybox(id))
    },
    setGestureLock(on: boolean) {
      if (disposed) return
      update({ gestureLock: on })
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
      const decals = [...snapshot.decals, { id, designId: design.id, transform: PLACED, flip: UNFLIPPED, opacity: 1, inkColor: null }]
      update({ decals, full: decals.length >= MAX_DECALS })
      send(`decal ${id}`, (to) => to.addDecal(id, design))
      return id
    },
    removeDecal,
    transformDecal(id: string, transform: Transform) {
      if (disposed || placement(id) < 0) return
      transformTo(id, transform)
    },
    flipDecal(id: string, axis: keyof Flip) {
      if (disposed || placement(id) < 0) return
      const { flip: from } = snapshot.decals[placement(id)]
      const flip = { ...from, [axis]: !from[axis] }
      change(id, { flip })
      send(`flip ${id}`, (to) => to.flipDecal(id, flip))
    },
    setDecalOpacity(id: string, opacity: number) {
      if (disposed || placement(id) < 0) return
      const held = Math.min(1, Math.max(MIN_OPACITY, opacity))
      change(id, { opacity: held })
      send(`opacity ${id}`, (to) => to.setDecalOpacity(id, held))
    },
    setInkColor(id: string, hex: string | null) {
      if (disposed || placement(id) < 0) return
      change(id, { inkColor: hex })
      send(`ink ${id}`, (to) => to.setInkColor(id, hex))
    },
    removeDecalsOf(designId: string) {
      for (const { id } of snapshot.decals.filter((decal) => decal.designId === designId)) removeDecal(id)
    },
    /** Every Decal of `design.id` takes its new image and Ink, and keeps all else. */
    replaceDesign(design: Design) {
      if (disposed) return
      for (const { id } of snapshot.decals.filter((decal) => decal.designId === design.id)) {
        if (renderer) renderer.setDecalDesign(id, design)
        // Setting a key the Map holds keeps its place, so the Decal is still added before the commands queued after it.
        else queue.set(`decal ${id}`, (to) => to.addDecal(id, design))
      }
    },
    /** Not queued: until `ready` there is no view to Print. */
    print() {
      if (disposed || !renderer) return Promise.reject(new Error('The Try-on is not ready to Print.'))
      return renderer.print()
    },
    /** A pointer goes down on the canvas; true when its touch belongs to a Decal, so the camera ignores it. */
    pointerDown(pointer: Pointer, hits: DecalHit[]) {
      if (disposed || !renderer) return false
      if (!touch) {
        const owner = ownerOf(hits)
        touch = {
          pointers: new Map(),
          owner,
          start: pointer,
          hits: order(hits),
          before: snapshot.selectedId,
          most: 0,
          moved: false,
          pinch: null,
        }
        if (owner) select(owner)
      }
      touch.pointers.set(pointer.id, pointer)
      touch.most = Math.max(touch.most, touch.pointers.size)
      regrip(touch)
      return touch.owner !== null
    },
    /** `skin` is where the renderer puts a dragged Decal's point, or null where it finds none. */
    pointerMove(pointer: Pointer, skin: Anchor | null) {
      if (!touch?.pointers.has(pointer.id)) return false
      touch.pointers.set(pointer.id, pointer)
      const { start } = touch
      if (pointer.id === start.id && Math.hypot(pointer.x - start.x, pointer.y - start.y) > TAP_DISTANCE) touch.moved = true
      if (!touch.owner) return false
      if (placement(touch.owner) < 0) return true
      const { pinch } = touch
      if (pinch?.ids.includes(pointer.id)) {
        const now = span(touch.pointers.get(pinch.ids[0])!, touch.pointers.get(pinch.ids[1])!)
        transformTo(touch.owner, carried(pinch.from, pinch.start, now))
        return true
      }
      if (touch.moved && touch.pointers.size === 1 && skin) renderer!.moveDecal(touch.owner, skin)
      return true
    },
    pointerUp: (pointer: Pointer) => lift(pointer, true),
    /** The browser took the pointer away; it ends the touch like a lift that is never a tap. */
    pointerCancel: (pointer: Pointer) => lift(pointer, false),
    /**
     * True when the wheel acts on a Decal, so the camera ignores it. `delta` is in pixels; scrolling down is positive and shrinks.
     * `pinch` is a trackpad pinch, which browsers other than Safari send as the wheel; Safari sends `gesture` events.
     */
    wheel({ delta, shift, pinch }: { delta: number; shift: boolean; pinch: boolean }, hits: DecalHit[]) {
      const id = claimFor(hits)
      if (!id) return false
      const { scale, angle } = transformOf(id)
      if (pinch) transformTo(id, { scale: scale * Math.exp(-delta * PINCH_SCALE), angle })
      else transformTo(id, shift ? { scale, angle: angle - delta * WHEEL_TURN } : { scale: scale * Math.exp(-delta * WHEEL_SCALE), angle })
      return true
    },
    /** A Safari trackpad pinch begins; true when it acts on a Decal, so the camera ignores it. */
    gestureStart(hits: DecalHit[]) {
      const id = claimFor(hits)
      gesture = id ? { owner: id, from: transformOf(id) } : null
      return gesture !== null
    },
    /** `scale` is the ratio to the start; `rotation` is radians clockwise on screen since the start. */
    gestureChange({ scale, rotation }: { scale: number; rotation: number }) {
      if (!gesture) return false
      const { owner, from } = gesture
      if (placement(owner) >= 0) transformTo(owner, { scale: from.scale * scale, angle: from.angle - rotation })
      return true
    },
    gestureEnd() {
      gesture = null
    },
    /** A drag from `at` round `centre` scales and turns the Decal as a pinch would with one finger held at `centre`. */
    gripStart(id: string, centre: Point, at: Point) {
      if (disposed || placement(id) < 0) return
      grip = { owner: id, centre, start: span(centre, at), from: transformOf(id) }
    },
    gripMove(at: Point) {
      if (disposed || !grip || placement(grip.owner) < 0) return
      transformTo(grip.owner, carried(grip.from, grip.start, span(grip.centre, at)))
    },
    gripEnd() {
      grip = null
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
    /** The Skybox the renderer swapped in, which may still be loading its faces. */
    showSkybox(id: string) {
      update({ skybox: id })
    },
    /** The Skybox has stopped loading, complete or not; picking one that is not complete again retries. */
    settleSkybox(id: string) {
      if (snapshot.nextSkybox === id) update({ nextSkybox: null })
    },
    dispose() {
      disposed = true
      touch = null
      listeners.clear()
    },
  }
}

export type Core<Anchor = unknown> = ReturnType<typeof createCore<Anchor>>
