import type { Body } from './body'
import { createCore } from './core'
import type { Point, Transform } from './core'
import type { Anchor, Box } from './decals'
import type { View } from './view'

export const BUILDS = ['light', 'medium', 'heavy'] as const
export type Build = (typeof BUILDS)[number]

export interface BodyType {
  id: string
  sex: 'female' | 'male'
  build: Build
  /** A mesh file from the Body build. */
  mesh: string
}

/** Body space: metres, y up, the Body facing +z, its left towards +x. */
export interface BodyPart {
  id: string
  /** Joint helper names; the framed segment runs from the first joint's centre to the second's. */
  joints: [string, string]
  /** Degrees about the vertical, from the Body's front towards its left; the back adds 180. */
  azimuth: number
  /** Degrees above the horizontal. */
  elevation: number
  /** Screen space kept around the segment on each side, as a fraction of the segment length. */
  margin: number
  /** Frames a square as wide as the segment, centred on the second joint, instead of the segment. */
  end?: boolean
}

export type Side = 'front' | 'back'

export interface BodySet {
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
export type { Point, Transform } from './core'
export { MIN_OPACITY } from './core'

export interface TryOnOptions {
  bodySet: BodySet
  /** The first Body type, by id. */
  bodyType: string
  /** An sRGB hex. */
  skinTone: string
  /** Whether the Skin texture starts on. */
  skinTexture: boolean
  /** The first view. */
  bodyPart: TryOnSnapshot['bodyPart']
  /**
   * The box round the selected Decal on the canvas, in CSS pixels from its top left, after each draw; null with none selected.
   * Apart from the snapshot, so a drag never notifies its subscribers.
   */
  onSelectionBox?: (box: Box | null) => void
  /** An sRGB hex. */
  background: string
  /** The Skyboxes the user can pick from; none is fetched until it is picked or is `skybox`. */
  skyboxes: Skybox[]
  /** The Skybox to start loading at once, by id; the solid colour shows until it can. */
  skybox?: string | null
}

export type TryOnStatus = 'loading' | 'ready' | 'unsupported' | 'error'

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
  /** The Body part the camera frames, from the Body set. */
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
  /**
   * Gesture lock. On, every gesture belongs to the Selected Decal, if any; off, to the Decal under the first finger, else
   * the camera. A setting, kept across selections.
   */
  gestureLock: boolean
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
  /** A drag on the selection box's grip from `at` round `centre`, in canvas pixels, scales and turns the Decal as a pinch would. */
  gripStart(id: string, centre: Point, at: Point): void
  gripMove(at: Point): void
  gripEnd(): void
  /** Turns the Decal over along its own axis: `x` left to right, `y` top to bottom. */
  flipDecal(id: string, axis: keyof Flip): void
  /** Held from `MIN_OPACITY` to 1. */
  setDecalOpacity(id: string, opacity: number): void
  /** An sRGB hex, or null for the Design's own colours. */
  setInkColor(id: string, hex: string | null): void
  removeDecal(id: string): void
  removeDecalsOf(designId: string): void
  /** Every Decal of `design.id` takes its new image and Ink, and keeps its place on the Body, Transform, Flips, Opacity and Ink colour. */
  replaceDesign(design: Design): void
  setGestureLock(on: boolean): void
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

export function createTryOn(canvas: HTMLCanvasElement, { bodySet, bodyType, skinTone, skinTexture, bodyPart, onSelectionBox, background, skyboxes, skybox }: TryOnOptions): TryOn {
  const core = createCore<Anchor>({ bodyType, skinTone, skinTexture, bodyPart, background })
  if (skybox) core.setSkybox(skybox)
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
    const topology = loadTopology(bodySet)
    loadBodyType = (id) => {
      let body = bodies.get(id)
      if (!body) {
        const { mesh } = bodySet.bodyTypes.find((bodyType) => bodyType.id === id)!
        body = topology.then((loaded) => loadBody(bodySet, mesh, loaded))
        // Awaited where it is shown; this keeps a failure from going unhandled when the Try-on is disposed first.
        body.catch(() => {})
        bodies.set(id, body)
      }
      return body
    }
    const bodyLoading = loadBodyType(core.getSnapshot().bodyType)
    const created = await createView(canvas, { background, onSelectionBox, onDeviceLost: () => core.fail('error'), input: core })
    if (disposed) return created.dispose()
    view = created
    const loaded = await bodyLoading
    if (disposed) return
    // The first body shows as the Try-on was created; commands sent while it loaded follow from the queue.
    view.setSkinTone(skinTone)
    view.setSkinTexture(skinTexture)
    showBody(loaded)
    // The view takes every command but those that load or need the Body set.
    core.ready({ ...view, setBodyType: swapBody, setBodyPart: () => frame({ cut: false }), setSkybox: swapSkybox })
  }

  function showBody(next: Body) {
    shown = next
    view!.show(next)
    frame({ cut: true })
  }

  function frame({ cut }: { cut: boolean }) {
    const { id, side } = core.getSnapshot().bodyPart
    view!.frame(bodySet.bodyParts.find((bodyPart) => bodyPart.id === id)!, side, shown!.joints, { cut })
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
    gripStart: core.gripStart,
    gripMove: core.gripMove,
    gripEnd: core.gripEnd,
    flipDecal: core.flipDecal,
    setDecalOpacity: core.setDecalOpacity,
    setInkColor: core.setInkColor,
    removeDecal: core.removeDecal,
    removeDecalsOf: core.removeDecalsOf,
    replaceDesign: core.replaceDesign,
    setGestureLock: core.setGestureLock,
    print: core.print,
    dispose() {
      disposed = true
      core.dispose()
      view?.dispose()
      bodies.forEach((loading) => loading.then(({ geometry }) => geometry.dispose(), () => {}))
    },
  }
}
