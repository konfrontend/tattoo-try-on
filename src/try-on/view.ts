import * as THREE from 'three/webgpu'
import { cubeTexture, screenSize, screenUV, uniform, vec3 } from 'three/tsl'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { animate } from 'motion'
import type { AnimationPlaybackControls } from 'motion'
import { createDecals, skinMaterial } from './decals'
import { createSkinSurface } from './skin-surface'
import { print } from './print'
import { applySkinTexture } from './skin-texture'
import { createAdaptiveResolution } from './adaptive-resolution'
import type { LoadedSkybox } from './skybox'
import type { Anchor, Box } from './decals'
import { frameBodyPart } from './framing'
import type { Body } from './body'
import type { DecalHit, Point, Pointer } from './core'
import type { BodyPart, Design, Side } from '.'

const FOV = 35
/** The vertical field of view a Skybox is drawn with, in degrees: about one face of its cube down the canvas. */
const SKY_FOV = 90
/** Pan keeps the orbit target within the body's bounding box grown by this much, in metres. */
const PAN_MARGIN = 0.1
/** The closest zoom shows this much skin across the shorter canvas edge, in metres. */
const CLOSEST_SPAN = 0.1
/** Vertical orbit stops this far short of straight up and straight down. */
const POLE_GAP = THREE.MathUtils.degToRad(10)
/** Seconds the camera takes to move to a picked Body part. */
const FRAMING_DURATION = 0.35
/** A finger reaches a Decal this far outside its rectangle, in CSS pixels; a mouse needs none. */
const FINGER_SLACK = 12
/** CSS pixels per wheel line, for browsers that report the wheel in lines. */
const WHEEL_LINE = 16
/** The fill light on a solid colour. */
const STUDIO_FILL = { sky: '#ffffff', ground: '#8d7b6d', intensity: 1.6 }
/** A Skybox's mean colours are far below white; this brings them up to the studio fill's strength. */
const SKYBOX_GAIN = 2.5
/** How far the fill light moves from the studio colours to the Skybox's own: 0 keeps the studio fill, 1 is the Skybox alone. */
const SKYBOX_SHARE = 0.5

/** Where the view sends pointers and the wheel, with the hits it has resolved; true takes them from the camera. */
export interface Input {
  pointerDown(pointer: Pointer, hits: DecalHit[]): boolean
  pointerMove(pointer: Pointer, skin: Anchor | null): boolean
  pointerUp(pointer: Pointer): boolean
  pointerCancel(pointer: Pointer): boolean
  wheel(wheel: { delta: number; shift: boolean; pinch: boolean }, hits: DecalHit[]): boolean
  gestureStart(hits: DecalHit[]): boolean
  gestureChange(gesture: { scale: number; rotation: number }): boolean
  gestureEnd(): void
}

/** WebKit's trackpad pinch, which only Safari sends; `rotation` is degrees clockwise since the start. */
interface GestureEvent extends UIEvent {
  clientX: number
  clientY: number
  scale: number
  rotation: number
}

export interface ViewOptions {
  /** An sRGB hex. */
  background: string
  /** The selected Decal's box on the canvas after each draw; null with none selected. */
  onSelectionBox?: (box: Box | null) => void
  /** The GPU device or WebGL context is lost, so nothing more can be drawn. */
  onDeviceLost?: () => void
  input: Input
}

export async function createView(canvas: HTMLCanvasElement, { background: backgroundHex, onSelectionBox, onDeviceLost, input }: ViewOptions) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true })
  await renderer.init()
  // three.js's own handler logs the loss and stops its renders; it is not told of a device destroyed by `dispose`.
  const logDeviceLost = renderer.onDeviceLost
  renderer.onDeviceLost = (info) => {
    logDeviceLost.call(renderer, info)
    onDeviceLost?.()
  }
  const resolution = createAdaptiveResolution(renderer, requestDraw)

  const scene = new THREE.Scene()
  const background = new THREE.Color(backgroundHex)
  scene.background = background
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.01, 20)
  scene.add(camera)
  const fill = new THREE.HemisphereLight(STUDIO_FILL.sky, STUDIO_FILL.ground, STUDIO_FILL.intensity)
  scene.add(fill)
  let skybox: THREE.CubeTexture | null = null
  // The key light rides with the camera, so whichever side is in view is lit.
  const key = new THREE.DirectionalLight('#fff4ea', 2.2)
  key.position.set(-0.6, 0.8, 0.3)
  camera.add(key)

  const skin = skinMaterial()
  const mesh = new THREE.Mesh(undefined, skin)
  scene.add(mesh)
  const decals = createDecals(scene)
  const surface = createSkinSurface(mesh, camera, canvas)

  function decalsAt(at: Point, slackPixels: number): DecalHit[] {
    const hit = surface.cast(at)
    return hit ? decals.at(hit.anchor, slackPixels * surface.metresPerPixel(hit.distance)) : []
  }

  function onCanvas(event: { clientX: number; clientY: number }): Point {
    const rect = canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function toPointer(event: PointerEvent): Pointer {
    return { id: event.pointerId, ...onCanvas(event), time: event.timeStamp }
  }

  const down = new Set<number>()
  /** A Safari trackpad pinch: whether a Decal owns it, and its last scale, which the camera zooms by when none does. */
  let gesture: { owned: boolean; scale: number } | null = null
  /** A ctrl wheel is a trackpad pinch unless the key is really held, as OrbitControls also tells them apart. */
  let ctrlHeld = false

  /** Keeps the event from OrbitControls, whose listeners on the canvas come after these. */
  function claim(event: Event) {
    // A Decal's gesture takes over from a framing move, as OrbitControls does, so the camera holds still under it.
    move?.stop()
    event.stopImmediatePropagation()
    event.preventDefault()
  }

  const listeners: { [K in keyof HTMLElementEventMap]?: (event: HTMLElementEventMap[K]) => void } & { [K in `gesture${'start' | 'change' | 'end'}`]: (event: GestureEvent) => void } = {
    pointerdown(event) {
      // Other mouse buttons pan the camera.
      if (event.pointerType === 'mouse' && event.button !== 0) return
      down.add(event.pointerId)
      const pointer = toPointer(event)
      if (!input.pointerDown(pointer, decalsAt(pointer, event.pointerType === 'mouse' ? 0 : FINGER_SLACK))) return
      claim(event)
      canvas.setPointerCapture(event.pointerId)
    },
    pointermove(event) {
      if (!down.has(event.pointerId)) return
      const pointer = toPointer(event)
      // A pinch carries no point along the skin.
      if (input.pointerMove(pointer, down.size === 1 ? surface.carry(pointer) : null)) claim(event)
    },
    pointerup(event) {
      if (lift(event)) input.pointerUp(toPointer(event))
    },
    pointercancel(event) {
      if (lift(event) && input.pointerCancel(toPointer(event))) claim(event)
    },
    wheel(event) {
      // During a Safari pinch the gesture events carry it; any ctrl wheel it also sends would count it twice.
      if (gesture && event.ctrlKey) return claim(event)
      // Shift turns the wheel sideways in some browsers.
      const delta = (event.deltaY || event.deltaX) * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE : 1)
      // Browsers other than Safari send a trackpad pinch as the wheel with ctrl held.
      if (input.wheel({ delta, shift: event.shiftKey, pinch: event.ctrlKey && !ctrlHeld }, decalsAt(onCanvas(event), 0))) claim(event)
    },
    // iOS Safari sends these for a two-finger touch too, which the pointers already carry; on a trackpad no pointer is down.
    // Claimed otherwise: left alone, Safari zooms the page.
    gesturestart(event: GestureEvent) {
      if (down.size) return
      claim(event)
      gesture = { owned: input.gestureStart(decalsAt(onCanvas(event), 0)), scale: 1 }
    },
    gesturechange(event: GestureEvent) {
      if (down.size || !gesture) return
      claim(event)
      if (gesture.owned) input.gestureChange({ scale: event.scale, rotation: THREE.MathUtils.degToRad(event.rotation) })
      else controls.dollyIn(gesture.scale / event.scale)
      gesture.scale = event.scale
    },
    gestureend(event: GestureEvent) {
      if (!gesture) return
      claim(event)
      if (gesture.owned) input.gestureEnd()
      gesture = null
    },
  }

  function onKey(event: KeyboardEvent) {
    ctrlHeld = event.ctrlKey
  }

  function lift(event: PointerEvent) {
    if (!down.delete(event.pointerId)) return false
    if (!down.size) surface.drop()
    return true
  }

  // Registered before OrbitControls, so a Decal's gesture can keep its pointers from the camera.
  for (const [type, listener] of Object.entries(listeners)) canvas.addEventListener(type, listener as EventListener, { passive: false })
  window.addEventListener('keydown', onKey)
  window.addEventListener('keyup', onKey)

  const controls = new OrbitControls(camera, canvas)
  controls.minPolarAngle = POLE_GAP
  controls.maxPolarAngle = Math.PI - POLE_GAP
  let move: AnimationPlaybackControls | undefined
  // Any touch, wheel or key on the canvas takes over from a move in progress.
  controls.addEventListener('start', () => move?.stop())
  /** Camera distance, beyond the skin, that shows the closest span across the shorter canvas edge. */
  let closest = 0

  const panLimit = new THREE.Box3()
  const panCorrection = new THREE.Vector3()
  controls.addEventListener('change', () => {
    panCorrection.copy(controls.target).clamp(panLimit.min, panLimit.max).sub(controls.target)
    controls.target.add(panCorrection)
    camera.position.add(panCorrection)
    limitZoomIn()
    requestDraw()
  })

  /** The skin gap moves with every orbit and pan, after OrbitControls has applied its own limit, so this one also pushes the camera out. */
  function limitZoomIn() {
    controls.minDistance = surface.gap(controls.target) + closest
    const offset = camera.position.clone().sub(controls.target)
    if (offset.length() < controls.minDistance) camera.position.copy(controls.target).add(offset.setLength(controls.minDistance))
  }

  const skyRotation = uniform(new THREE.Matrix3())
  /** Built for the first Skybox and given each later texture as its value: a new node would compile the background again. */
  let sky: ReturnType<typeof skyNode> | undefined

  /**
   * The Skybox as the camera's direction sees it, but through `SKY_FOV`, not the camera's own narrow view,
   * which would show a small patch of one face blown up.
   */
  function skyNode(texture: THREE.CubeTexture) {
    const tan = Math.tan(THREE.MathUtils.degToRad(SKY_FOV / 2))
    // screenUV starts at the top left.
    const ndc = screenUV.mul(2).sub(1)
    const direction = skyRotation.mul(vec3(ndc.x.mul(tan).mul(screenSize.x.div(screenSize.y)), ndc.y.negate().mul(tan), -1))
    return cubeTexture(texture, direction.normalize())
  }

  /** The animation frame a draw is waiting for, or 0. */
  let requested = 0

  /** Draws on the next animation frame, once for however many changes ask before it. */
  function requestDraw() {
    requested ||= requestAnimationFrame(draw)
  }

  /** Draws now, which a resize needs, as it clears the canvas; a change asks with `requestDraw`. */
  function draw() {
    cancelAnimationFrame(requested)
    requested = 0
    camera.updateMatrixWorld()
    skyRotation.value.setFromMatrix4(camera.matrixWorld)
    renderer.setPixelRatio(resolution.pixelRatio())
    renderer.render(scene, camera)
    resolution.drawn()
    onSelectionBox?.(decals.selectionBox(surface.toCanvas))
  }

  /** Zoom limits follow the canvas aspect: the shorter edge sets the closest view, the whole body the farthest. */
  function fitZoom() {
    const box = mesh.geometry.boundingBox
    if (!box) return
    const tanY = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    const tanX = tanY * camera.aspect
    const size = box.getSize(new THREE.Vector3())
    closest = CLOSEST_SPAN / 2 / Math.min(tanX, tanY)
    controls.maxDistance = Math.max(size.y / 2 / tanY, size.x / 2 / tanX) + size.z / 2
    controls.update()
    limitZoomIn()
  }

  function resize() {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    camera.aspect = canvas.clientWidth / canvas.clientHeight
    camera.updateProjectionMatrix()
    fitZoom()
  }

  const resizer = new ResizeObserver(() => {
    resize()
    draw()
  })
  resizer.observe(canvas)

  function redrawn<A extends unknown[]>(change: (...args: A) => void) {
    return (...args: A) => {
      change(...args)
      requestDraw()
    }
  }

  /** Places the camera at `position` looking at `target`, and orbits around `target`; the change listener draws. */
  function look(target: THREE.Vector3, position: THREE.Vector3) {
    controls.target.copy(target)
    camera.position.copy(position)
    controls.update()
  }

  return {
    /** Swaps the body, keeping its Decals, without moving the camera; `frame` it next. The caller owns the geometry. */
    show(body: Body) {
      const { geometry } = body
      mesh.geometry = geometry
      decals.show(body)
      panLimit.copy(geometry.boundingBox!).expandByScalar(PAN_MARGIN)
      // The observer may not have reported the canvas size yet, and framing needs its aspect.
      resize()
      draw()
    },
    /** Frames a Body part of the body shown, by `joints` centres: a cut, or an eased move that orbits around the body. */
    frame(bodyPart: BodyPart, side: Side, joints: ReadonlyMap<string, THREE.Vector3>, { cut }: { cut: boolean }) {
      move?.stop()
      const { target, position } = frameBodyPart(bodyPart, side, joints, camera)
      if (cut) return look(target, position)

      const fromTarget = controls.target.clone()
      const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(fromTarget))
      const to = new THREE.Spherical().setFromVector3(position.clone().sub(target))
      // The short way round.
      to.theta = from.theta + THREE.MathUtils.euclideanModulo(to.theta - from.theta + Math.PI, 2 * Math.PI) - Math.PI
      const between = new THREE.Spherical()
      move = animate(0, 1, {
        duration: FRAMING_DURATION,
        ease: 'easeOut',
        onUpdate(t) {
          between.set(
            THREE.MathUtils.lerp(from.radius, to.radius, t),
            THREE.MathUtils.lerp(from.phi, to.phi, t),
            THREE.MathUtils.lerp(from.theta, to.theta, t),
          )
          const at = fromTarget.clone().lerp(target, t)
          look(at, at.clone().add(new THREE.Vector3().setFromSpherical(between)))
        },
      })
    },
    /** An sRGB hex. */
    setSkinTone(hex: string) {
      skin.color.set(hex)
      requestDraw()
    },
    setSkinTexture(on: boolean) {
      applySkinTexture(skin, on)
      requestDraw()
    },
    setBackground(hex: string) {
      background.set(hex)
      requestDraw()
    },
    /** Shows the Skybox and moves the fill light towards its sky and ground colours; null goes back to the solid colour and its fill. Owns the texture. */
    setSkybox(next: LoadedSkybox | null) {
      skybox?.dispose()
      skybox = next?.texture ?? null
      if (skybox) {
        sky ??= skyNode(skybox)
        sky.value = skybox
      }
      scene.backgroundNode = skybox && sky!
      fill.color.set(STUDIO_FILL.sky)
      fill.groundColor.set(STUDIO_FILL.ground)
      if (next) {
        fill.color.lerp(next.sky.clone().multiplyScalar(SKYBOX_GAIN), SKYBOX_SHARE)
        fill.groundColor.lerp(next.ground.clone().multiplyScalar(SKYBOX_GAIN), SKYBOX_SHARE)
      }
      requestDraw()
    },
    /** At the centre of the view, its up along screen up; on top of the Decals before it. */
    addDecal(id: string, design: Design) {
      decals.add(id, design, surface.aim(controls.target), new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion))
      requestDraw()
    },
    select(id: string | null) {
      decals.select(id)
      requestDraw()
    },
    grab(id: string, at: Point) {
      surface.grab(id, decals.point(id), at)
    },
    setDecalDesign: redrawn(decals.setDesign),
    moveDecal: redrawn(decals.move),
    transformDecal: redrawn(decals.transform),
    flipDecal: redrawn(decals.flip),
    setDecalOpacity: redrawn(decals.setOpacity),
    setInkColor: redrawn(decals.setInkColor),
    removeDecal(id: string) {
      surface.drop(id)
      decals.remove(id)
      requestDraw()
    },
    print: () => print(renderer, scene, camera),
    dispose() {
      cancelAnimationFrame(requested)
      move?.stop()
      resolution.dispose()
      for (const [type, listener] of Object.entries(listeners)) canvas.removeEventListener(type, listener as EventListener)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
      resizer.disconnect()
      controls.dispose()
      decals.dispose()
      skybox?.dispose()
      skin.dispose()
      renderer.dispose().catch(console.error)
    },
  }
}

export type View = Awaited<ReturnType<typeof createView>>
