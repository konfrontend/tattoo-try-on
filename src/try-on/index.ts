import type { Body } from './body'
import { createCore } from './core'
import type { Transform } from './core'
import type { Anchor, Box } from './decals'
import type { View } from './view'

export const BUILDS = ['slim', 'regular', 'stout'] as const
export type Build = (typeof BUILDS)[number]

export interface BodyType {
  id: string
  sex: 'female' | 'male'
  build: Build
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

export const SKYBOX_FACES = ['right', 'left', 'up', 'down', 'front', 'back'] as const
export type SkyboxFace = (typeof SKYBOX_FACES)[number]

export interface Skybox {
  id: string
  /** An image URL per face of a cube seen from inside; each is square, with the horizon across the middle of the four sides. */
  faces: Record<SkyboxFace, string>
  /** The URL of one small image of all six faces, side by side in `SKYBOX_FACES` order; it shows blurred while the faces load. */
  low: string
}

export type { Box } from './decals'
export type { Transform } from './core'
export { MAX_SCALE, MIN_OPACITY, MIN_SCALE } from './core'

export interface TryOnOptions {
  dollSet: DollSet
  /** The first Body type, by id. */
  bodyType: string
  /** An sRGB hex. */
  skinTone: string
  /** The first view. */
  bodyPart: TryOnSnapshot['bodyPart']
  /**
   * The box round the selected Decal on the canvas, in CSS pixels from its top left, after each draw; null with none selected.
   * Apart from the snapshot, so a drag never notifies its subscribers.
   */
  onSelectionBox?: (box: Box | null) => void
  /** An sRGB hex. */
  background: string
  /** The Skyboxes the customer can pick from; none is fetched until it is picked. */
  skyboxes: Skybox[]
}

export type TryOnStatus = 'loading' | 'ready' | 'unsupported' | 'error'

/** `free`: a gesture belongs to the Decal under the first finger, else the camera. `locked`: every gesture belongs to the selected Decal, if any. */
export type GestureMode = 'free' | 'locked'

/** Along the Decal's own axes: `x` turns it over left to right, `y` top to bottom. */
export interface Flip {
  x: boolean
  y: boolean
}

export interface Decal {
  id: string
  designId: string
  transform: Transform
  flip: Flip
  /** How strongly the Ink covers the skin, from `MIN_OPACITY` to 1. */
  opacity: number
  /**
   * An sRGB hex that replaces the black of a black-ink Design, or the white of a white-ink one; the opposite end stays
   * and shading between follows in proportion. Null shows the Design's own colours.
   */
  inkColor: string | null
}

export interface TryOnSnapshot {
  status: TryOnStatus
  /** The Body type on screen. */
  bodyType: string
  /** The Body type set to replace `bodyType` once it has loaded; null again if it fails to load. */
  nextBodyType: string | null
  /** An sRGB hex. */
  skinTone: string
  /** Pores, fine lines and slight variation in shine and lightness on the skin, at a fixed strength; Decals stay smooth. */
  skinTexture: boolean
  /** The Body part the camera frames, from the Doll set. */
  bodyPart: { id: string; side: Side }
  /** The solid colour of the Background, an sRGB hex; kept while a Skybox shows instead. */
  background: string
  /** The Skybox on screen, by id; null shows the solid colour. */
  skybox: string | null
  /** The Skybox that is loading: not yet on screen, or on screen blurred and sharpening face by face. Null once it stops, complete or not. */
  nextSkybox: string | null
  /** In placement order, which is render order: the last is on top. */
  decals: Decal[]
  /** No room for another Decal. */
  full: boolean
  /** The Decal a gesture or a tap last picked. */
  selectedId: string | null
  /** A setting, kept across selections. */
  mode: GestureMode
}

/** Whether a Design's Ink is nearer black or white. */
export type Ink = 'black' | 'white'

/** A Design as the Try-on sees it; the Designs module owns the rest. */
export interface Design {
  id: string
  image: ImageBitmap
  ink: Ink
}

/** Commands sent before `ready` are queued; only the last of each setting applies, and every Decal. */
export interface TryOn {
  getSnapshot(): TryOnSnapshot
  subscribe(listener: () => void): () => void
  setBodyType(id: string): void
  setSkinTone(hex: string): void
  /** Starts off. */
  setSkinTexture(on: boolean): void
  /** Moves the camera to the Body part, dropping any orbit. */
  setBodyPart(id: string, side: Side): void
  /** The solid colour, which shows while no Skybox does. */
  setBackground(hex: string): void
  /** Null goes back to the solid colour at once; a Skybox shows blurred as soon as it can, then sharpens as its faces load. */
  setSkybox(id: string | null): void
  /** Places the Design as a Decal at the centre of the view, on top; the Decal's id, or null when full. */
  addDecal(design: Design): string | null
  /** Scale is held to its range and the angle brought within a half turn. */
  transformDecal(id: string, transform: Transform): void
  /** Turns the Decal over along its own axis: `x` left to right, `y` top to bottom. */
  flipDecal(id: string, axis: keyof Flip): void
  /** Held from `MIN_OPACITY` to 1. */
  setDecalOpacity(id: string, opacity: number): void
  /** An sRGB hex, or null for the Design's own colours. */
  setInkColor(id: string, hex: string | null): void
  removeDecal(id: string): void
  removeDecalsOf(designId: string): void
  setMode(mode: GestureMode): void
  /** The view as a 4:5 portrait PNG on the Background; rejects until `ready`. */
  print(): Promise<Blob>
  dispose(): void
}

/** WebGPU, or the WebGL2 that three.js falls back to; probed on a spare canvas so the real one stays free. */
async function canRender(canvas: HTMLCanvasElement) {
  if (await navigator.gpu?.requestAdapter().catch(() => null)) return true
  const gl = canvas.ownerDocument.createElement('canvas').getContext('webgl2')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return gl !== null
}

export function createTryOn(canvas: HTMLCanvasElement, { dollSet, bodyType, skinTone, bodyPart, onSelectionBox, background, skyboxes }: TryOnOptions): TryOn {
  const core = createCore<Anchor>({ bodyType, skinTone, bodyPart, background })
  let disposed = false
  let view: View | undefined
  /** One load per Body type, kept so switching back is instant. */
  const bodies = new Map<string, Promise<Body>>()
  let loadBodyType: ((id: string) => Promise<Body>) | undefined
  let shown: Body | undefined
  /** Counts Background swaps, so a Skybox still loading can tell that another pick has replaced it. */
  let skyboxTurn = 0
  /** The Skybox on screen with every face loaded, by id; picking it again has nothing to load. */
  let complete: string | null = null

  async function start() {
    if (!(await canRender(canvas))) return core.fail('unsupported')
    // three.js loads apart from the page, so the interface shows before it.
    const [{ loadBody, loadTopology }, { createView }] = await Promise.all([import('./body'), import('./view')])
    // React StrictMode disposes the first Try-on at once; it should not build a renderer.
    if (disposed) return
    const topology = loadTopology(dollSet)
    loadBodyType = (id) => {
      let body = bodies.get(id)
      if (!body) {
        const { mesh } = dollSet.bodyTypes.find((bodyType) => bodyType.id === id)!
        body = topology.then((loaded) => loadBody(dollSet, mesh, loaded))
        // Awaited where it is shown; this keeps a failure from going unhandled when the Try-on is disposed first.
        body.catch(() => {})
        bodies.set(id, body)
      }
      return body
    }
    const bodyLoading = loadBodyType(core.getSnapshot().bodyType)
    const created = await createView(canvas, { background, onSelectionBox, input: core })
    if (disposed) return created.dispose()
    view = created
    const loaded = await bodyLoading
    if (disposed) return
    // The first body shows as the Try-on was created; commands sent while it loaded follow from the queue.
    view.setSkinTone(skinTone)
    showBody(loaded)
    core.ready({
      setBodyType: swapBody,
      setSkinTone: (hex) => view!.setSkinTone(hex),
      setSkinTexture: (on) => view!.setSkinTexture(on),
      setBodyPart: () => frame({ cut: false }),
      setBackground: (hex) => view!.setBackground(hex),
      setSkybox: swapSkybox,
      addDecal: (id, design) => view!.addDecal(id, design),
      select: (id) => view!.select(id),
      grab: (id, at) => view!.grab(id, at),
      moveDecal: (id, anchor) => view!.moveDecal(id, anchor),
      transformDecal: (id, transform) => view!.transformDecal(id, transform),
      flipDecal: (id, flip) => view!.flipDecal(id, flip),
      setDecalOpacity: (id, opacity) => view!.setDecalOpacity(id, opacity),
      setInkColor: (id, hex) => view!.setInkColor(id, hex),
      removeDecal: (id) => view!.removeDecal(id),
      print: () => view!.print(),
    })
  }

  function showBody(next: Body) {
    shown = next
    view!.show(next)
    frame({ cut: true })
  }

  function frame({ cut }: { cut: boolean }) {
    const { id, side } = core.getSnapshot().bodyPart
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
      core.dropBodyType(id)
      return
    }
    if (disposed || core.getSnapshot().nextBodyType !== id) return
    showBody(loaded)
    core.showBodyType(id)
  }

  /**
   * The Background on screen stays until the Skybox's small faces have loaded, and stays if they fail.
   * The Skybox then shows blurred and sharpens face by face; a face that fails stays blurred.
   */
  async function swapSkybox(id: string | null) {
    const turn = ++skyboxTurn
    if (id === null) {
      complete = null
      return view!.setSkybox(null)
    }
    if (id !== complete) {
      try {
        const { revealSkybox } = await import('./skybox')
        await revealSkybox(skyboxes.find((skybox) => skybox.id === id)!, (loaded) => {
          if (disposed || turn !== skyboxTurn) return loaded.texture.dispose()
          complete = null
          view!.setSkybox(loaded)
          core.showSkybox(id)
        })
      } catch (error) {
        console.error(error)
        if (turn === skyboxTurn) core.settleSkybox(id)
        return
      }
      if (disposed || turn !== skyboxTurn) return
      complete = id
    }
    core.showSkybox(id)
    core.settleSkybox(id)
  }

  start().catch((error) => {
    console.error(error)
    core.fail('error')
  })

  return {
    getSnapshot: core.getSnapshot,
    subscribe: core.subscribe,
    setBodyType: core.setBodyType,
    setSkinTone: core.setSkinTone,
    setSkinTexture: core.setSkinTexture,
    setBodyPart: core.setBodyPart,
    setBackground: core.setBackground,
    setSkybox: core.setSkybox,
    addDecal: core.addDecal,
    transformDecal: core.transformDecal,
    flipDecal: core.flipDecal,
    setDecalOpacity: core.setDecalOpacity,
    setInkColor: core.setInkColor,
    removeDecal: core.removeDecal,
    removeDecalsOf: core.removeDecalsOf,
    setMode: core.setMode,
    print: core.print,
    dispose() {
      disposed = true
      core.dispose()
      view?.dispose()
      bodies.forEach((loading) => loading.then(({ geometry }) => geometry.dispose(), () => {}))
    },
  }
}
