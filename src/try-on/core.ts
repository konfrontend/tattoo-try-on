import type { Design, Side, TryOnSnapshot } from '.'

type Start = Pick<TryOnSnapshot, 'bodyType' | 'skinTone' | 'bodyPart'>

const MAX_DECALS = 10

/** What the core asks of the renderer once it is `ready`. */
export interface Renderer {
  /** Starts loading the Body type; the handle reports back with `showBodyType` or `dropBodyType`. */
  setBodyType(id: string): void
  setSkinTone(hex: string): void
  setBodyPart(bodyPart: TryOnSnapshot['bodyPart']): void
  /** Places the Decal at the centre of the view. */
  addDecal(id: string, design: Design): void
}

/** The renderer-free rules of the Try-on: the snapshot, the Decal list and its limit, and the queue before `ready`. */
export function createCore({ bodyType, skinTone, bodyPart }: Start) {
  let snapshot: TryOnSnapshot = { status: 'loading', bodyType, nextBodyType: null, skinTone, bodyPart, decals: [], full: false }
  const listeners = new Set<() => void>()
  let disposed = false
  let renderer: Renderer | undefined
  /** Keyed by setting, or by Decal id; a later setting moves to the end and replaces the earlier one. */
  const queue = new Map<string, (to: Renderer) => void>()
  let nextId = 1

  function update(next: Partial<TryOnSnapshot>) {
    if (disposed) return
    snapshot = { ...snapshot, ...next }
    listeners.forEach((listener) => listener())
  }

  function send(key: string, command: (to: Renderer) => void) {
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
    /** The renderer shows the first body; queued commands go to it in the order they were sent. */
    ready(ready: Renderer) {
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
      listeners.clear()
    },
  }
}

export type Core = ReturnType<typeof createCore>
