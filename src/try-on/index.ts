import type { Body } from './body'
import type { View } from './view'

export interface BodyType {
  id: string
  /** A mesh file from the Body build. */
  mesh: string
}

/** Doll space: metres, y up, the Doll facing +z, its left towards +x. */
export interface BodyPart {
  id: string
  /** Joint helper names; the framed segment runs from the first joint's centre to the second's. */
  joints: [string, string]
  /** Degrees about the vertical, from the Doll's front towards its left; the back adds 180. */
  azimuth: number
  /** Degrees above the horizontal. */
  elevation: number
  /** Screen space kept around the segment on each side, as a fraction of the segment length. */
  margin: number
  /** Frames a square as wide as the segment, centred on the second joint, instead of the segment. */
  end?: boolean
}

export type Side = 'front' | 'back'

export interface DollSet {
  /** The quad index every Body type of the set shares. */
  quads: string
  /** Joint helper names, in the order the mesh files store them. */
  joints: string[]
  bodyTypes: BodyType[]
  bodyParts: BodyPart[]
}

export interface TryOnOptions {
  dollSet: DollSet
  /** An sRGB hex. */
  skinTone: string
  /** The first view. */
  bodyPart: TryOnSnapshot['bodyPart']
  selectionColor: string
  background: string
}

export type TryOnStatus = 'loading' | 'ready' | 'unsupported' | 'error'

export interface TryOnSnapshot {
  status: TryOnStatus
  /** The Body type on screen. */
  bodyType: string
  /** The Body type set to replace `bodyType` once it has loaded; null again if it fails to load. */
  nextBodyType: string | null
  /** An sRGB hex. */
  skinTone: string
  /** The Body part the camera frames, from the Doll set. */
  bodyPart: { id: string; side: Side }
}

/** Commands sent before `ready` are queued; only the last of each kind applies. */
export interface TryOn {
  getSnapshot(): TryOnSnapshot
  subscribe(listener: () => void): () => void
  setBodyType(id: string): void
  setSkinTone(hex: string): void
  /** Moves the camera to the Body part, dropping any orbit. */
  setBodyPart(id: string, side: Side): void
  dispose(): void
}

/** WebGPU, or the WebGL2 that three.js falls back to; probed on a spare canvas so the real one stays free. */
async function canRender(canvas: HTMLCanvasElement) {
  if (await navigator.gpu?.requestAdapter().catch(() => null)) return true
  const gl = canvas.ownerDocument.createElement('canvas').getContext('webgl2')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return gl !== null
}

export function createTryOn(canvas: HTMLCanvasElement, { dollSet, skinTone, bodyPart, background }: TryOnOptions): TryOn {
  let snapshot: TryOnSnapshot = { status: 'loading', bodyType: dollSet.bodyTypes[0].id, nextBodyType: null, skinTone, bodyPart }
  const listeners = new Set<() => void>()
  let disposed = false
  let view: View | undefined
  /** One load per Body type, kept so switching back is instant. */
  const bodies = new Map<string, Promise<Body>>()
  let loadBodyType: ((id: string) => Promise<Body>) | undefined
  let shown: Body | undefined

  function update(next: Partial<TryOnSnapshot>) {
    if (disposed) return
    snapshot = { ...snapshot, ...next }
    listeners.forEach((listener) => listener())
  }

  async function start() {
    if (!(await canRender(canvas))) return update({ status: 'unsupported' })
    // three.js loads apart from the page, so the interface shows before it.
    const [{ loadBody, loadSubdivision }, { createView }] = await Promise.all([import('./body'), import('./view')])
    // React StrictMode disposes the first Try-on at once; it should not build a renderer.
    if (disposed) return
    const subdivision = loadSubdivision(dollSet)
    loadBodyType = (id) => {
      let body = bodies.get(id)
      if (!body) {
        const { mesh } = dollSet.bodyTypes.find((bodyType) => bodyType.id === id)!
        body = subdivision.then((loaded) => loadBody(dollSet, mesh, loaded))
        // Awaited where it is shown; this keeps a failure from going unhandled when the Try-on is disposed first.
        body.catch(() => {})
        bodies.set(id, body)
      }
      return body
    }
    const bodyLoading = loadBodyType(snapshot.bodyType)
    const created = await createView(canvas, background)
    if (disposed) return created.dispose()
    view = created
    const loaded = await bodyLoading
    if (disposed) return
    view.setSkinTone(snapshot.skinTone)
    showBody(loaded)
    update({ status: 'ready' })
    if (snapshot.nextBodyType) swapBody(snapshot.nextBodyType)
  }

  function showBody(next: Body) {
    shown = next
    view!.show(next.geometry)
    frame({ cut: true })
  }

  function frame({ cut }: { cut: boolean }) {
    const { id, side } = snapshot.bodyPart
    view!.frame(dollSet.bodyParts.find((bodyPart) => bodyPart.id === id)!, side, shown!.joints, { cut })
  }

  /** The body on screen stays until the next one has loaded, and stays if it fails, so the canvas is never blank. */
  async function swapBody(id: string) {
    let loaded: Body
    try {
      loaded = await loadBodyType!(id)
    } catch (error) {
      console.error(error)
      // Picking it again retries.
      bodies.delete(id)
      if (snapshot.nextBodyType === id) update({ nextBodyType: null })
      return
    }
    if (disposed || snapshot.nextBodyType !== id) return
    showBody(loaded)
    update({ bodyType: id, nextBodyType: null })
  }

  start().catch((error) => {
    console.error(error)
    update({ status: 'error' })
  })

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    setBodyType(id) {
      if (disposed) return
      update({ nextBodyType: id === snapshot.bodyType ? null : id })
      if (snapshot.status === 'ready' && snapshot.nextBodyType) swapBody(id)
    },
    setSkinTone(hex) {
      if (disposed) return
      update({ skinTone: hex })
      if (snapshot.status === 'ready') view!.setSkinTone(hex)
    },
    setBodyPart(id, side) {
      if (disposed) return
      update({ bodyPart: { id, side } })
      if (snapshot.status === 'ready') frame({ cut: false })
    },
    dispose() {
      disposed = true
      listeners.clear()
      view?.dispose()
      bodies.forEach((loading) => loading.then(({ geometry }) => geometry.dispose(), () => {}))
    },
  }
}
