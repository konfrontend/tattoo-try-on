import type { View } from './view'

export interface BodyType {
  id: string
  /** A mesh file from the Body build. */
  mesh: string
}

export interface DollSet {
  /** The quad index every Body type of the set shares. */
  quads: string
  /** Joint helper names, in the order the mesh files store them. */
  joints: string[]
  bodyTypes: BodyType[]
}

export interface TryOnOptions {
  dollSet: DollSet
  selectionColor: string
  background: string
}

export type TryOnStatus = 'loading' | 'ready' | 'unsupported' | 'error'

export interface TryOnSnapshot {
  status: TryOnStatus
}

export interface TryOn {
  getSnapshot(): TryOnSnapshot
  subscribe(listener: () => void): () => void
  dispose(): void
}

/** Mid-range, so no tone is presented as the default person. */
const SKIN_TONE = '#a27a56'

/** WebGPU, or the WebGL2 that three.js falls back to; probed on a spare canvas so the real one stays free. */
async function canRender(canvas: HTMLCanvasElement) {
  if (await navigator.gpu?.requestAdapter().catch(() => null)) return true
  const gl = canvas.ownerDocument.createElement('canvas').getContext('webgl2')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return gl !== null
}

export function createTryOn(canvas: HTMLCanvasElement, { dollSet, background }: TryOnOptions): TryOn {
  let snapshot: TryOnSnapshot = { status: 'loading' }
  const listeners = new Set<() => void>()
  let disposed = false
  let view: View | undefined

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
    const bodyLoading = loadSubdivision(dollSet).then((subdivision) => loadBody(dollSet, dollSet.bodyTypes[0].mesh, subdivision))
    // Awaited below; this keeps a failure from going unhandled when the view fails or is disposed first.
    bodyLoading.catch(() => {})
    const created = await createView(canvas, background, SKIN_TONE)
    if (disposed) return created.dispose()
    view = created
    const geometry = await bodyLoading
    if (disposed) return
    view.show(geometry)
    update({ status: 'ready' })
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
    dispose() {
      disposed = true
      listeners.clear()
      view?.dispose()
    },
  }
}
