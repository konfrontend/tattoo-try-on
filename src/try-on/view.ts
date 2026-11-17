import * as THREE from 'three/webgpu'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { acceleratedRaycast } from 'three-mesh-bvh'
import { animate } from 'motion'
import type { AnimationPlaybackControls } from 'motion'
import { createDecals, SKIN } from './decals'
import type { Anchor } from './decals'
import { frameBodyPart } from './framing'
import type { Body } from './body'
import type { DecalHit, Point, Pointer, SkinHit, Transform } from './core'
import type { BodyPart, Design, Side } from '.'

const FOV = 35
/** Pan keeps the orbit target within the body's bounding box grown by this much, in metres. */
const PAN_MARGIN = 0.1
/** The closest zoom shows this much skin across the shorter canvas edge, in metres. */
const CLOSEST_SPAN = 0.1
/** Vertical orbit stops this far short of straight up and straight down. */
const POLE_GAP = THREE.MathUtils.degToRad(10)
/** Vertices this close to the line of sight count as skin on it, in metres; wider than the subdivided edges. */
const SIGHT_LINE_RADIUS = 0.01
/** Seconds the camera takes to move to a picked Body part. */
const FRAMING_DURATION = 0.35
/** A finger reaches a Decal this far outside its rectangle, in CSS pixels; a mouse needs none. */
const FINGER_SLACK = 12
/** CSS pixels per wheel line, for browsers that report the wheel in lines. */
const WHEEL_LINE = 16

/** Where the view sends pointers and the wheel, with the hits it has resolved; true takes them from the camera. */
export interface Input {
  pointerDown(pointer: Pointer, hits: DecalHit[]): boolean
  pointerMove(pointer: Pointer, skin: SkinHit<Anchor> | null): boolean
  pointerUp(pointer: Pointer): boolean
  pointerCancel(pointer: Pointer): boolean
  wheel(wheel: { delta: number; shift: boolean }, hits: DecalHit[]): boolean
}

export interface ViewOptions {
  background: string
  /** An sRGB hex. */
  selectionColor: string
  input: Input
}

export async function createView(canvas: HTMLCanvasElement, { background, selectionColor, input }: ViewOptions) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true })
  await renderer.init()
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = THREE.NeutralToneMapping

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(background)
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.01, 20)
  scene.add(camera)
  scene.add(new THREE.HemisphereLight('#ffffff', '#8d7b6d', 1.6))
  // The key light rides with the camera, so whichever side is in view is lit.
  const key = new THREE.DirectionalLight('#fff4ea', 2.2)
  key.position.set(-0.6, 0.8, 0.3)
  camera.add(key)

  const skin = new THREE.MeshStandardMaterial(SKIN)
  const mesh = new THREE.Mesh(undefined, skin)
  mesh.raycast = acceleratedRaycast
  scene.add(mesh)
  const decals = createDecals(scene, selectionColor)

  const raycaster = new THREE.Raycaster()
  raycaster.firstHitOnly = true
  const ndc = new THREE.Vector2()

  /** The skin under a point of the canvas. */
  function cast({ x, y }: Point) {
    if (!mesh.geometry.boundsTree) return undefined
    camera.updateMatrixWorld()
    raycaster.setFromCamera(ndc.set((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2), camera)
    const hit = raycaster.intersectObject(mesh)[0]
    return hit?.faceIndex != null && hit.barycoord ? { anchor: { triangle: hit.faceIndex, weights: hit.barycoord }, distance: hit.distance } : undefined
  }

  function decalsAt(at: Point, slackPixels: number): DecalHit[] {
    const hit = cast(at)
    if (!hit) return []
    const metresPerPixel = (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * hit.distance) / canvas.clientHeight
    return decals
      .at(hit.anchor, slackPixels * metresPerPixel)
      .map(({ id, ink }) => ({ id, ink, depth: decals.point(id).distanceTo(camera.position) }))
  }

  function toCanvas(point: THREE.Vector3): Point {
    const { x, y } = point.clone().project(camera)
    return { x: ((x + 1) / 2) * canvas.clientWidth, y: ((1 - y) / 2) * canvas.clientHeight }
  }

  function onCanvas(event: MouseEvent): Point {
    const rect = canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function toPointer(event: PointerEvent): Pointer {
    return { id: event.pointerId, ...onCanvas(event), time: event.timeStamp }
  }

  /** The Decal a single pointer drags, and the offset from the pointer to its point. */
  let grabbed: { id: string; offset: Point } | null = null
  const down = new Set<number>()

  /** Keeps the event from OrbitControls, whose listeners on the canvas come after these. */
  function claim(event: Event) {
    // A Decal's gesture takes over from a framing move, as OrbitControls does, so the camera holds still under it.
    move?.stop()
    event.stopImmediatePropagation()
    event.preventDefault()
  }

  const listeners: { [K in keyof HTMLElementEventMap]?: (event: HTMLElementEventMap[K]) => void } = {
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
      let skin: SkinHit<Anchor> | null = null
      if (grabbed && down.size === 1) {
        const hit = cast({ x: pointer.x + grabbed.offset.x, y: pointer.y + grabbed.offset.y })
        if (hit) skin = { anchor: hit.anchor, depth: hit.distance }
      }
      if (input.pointerMove(pointer, skin)) claim(event)
    },
    pointerup(event) {
      if (lift(event)) input.pointerUp(toPointer(event))
    },
    pointercancel(event) {
      if (lift(event) && input.pointerCancel(toPointer(event))) claim(event)
    },
    wheel(event) {
      // Shift turns the wheel sideways in some browsers.
      const delta = (event.deltaY || event.deltaX) * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE : 1)
      if (input.wheel({ delta, shift: event.shiftKey }, decalsAt(onCanvas(event), 0))) claim(event)
    },
  }

  function lift(event: PointerEvent) {
    if (!down.delete(event.pointerId)) return false
    if (!down.size) grabbed = null
    return true
  }

  // Registered before OrbitControls, so a Decal's gesture can keep its pointers from the camera.
  for (const [type, listener] of Object.entries(listeners)) canvas.addEventListener(type, listener as EventListener, { passive: false })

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
    draw()
  })

  /** The skin gap moves with every orbit and pan, after OrbitControls has applied its own limit, so this one also pushes the camera out. */
  function limitZoomIn() {
    controls.minDistance = skinGap() + closest
    const offset = camera.position.clone().sub(controls.target)
    if (offset.length() < controls.minDistance) camera.position.copy(controls.target).add(offset.setLength(controls.minDistance))
  }

  const toCamera = new THREE.Vector3()

  /** Distance from the orbit target, which sits inside the body, out to the skin facing the camera. */
  function skinGap() {
    const position = mesh.geometry.getAttribute('position')
    if (!position) return 0
    toCamera.subVectors(camera.position, controls.target).normalize()
    const { x, y, z } = controls.target
    const array = position.array
    let gap = 0
    for (let i = 0; i < array.length; i += 3) {
      const dx = array[i] - x
      const dy = array[i + 1] - y
      const dz = array[i + 2] - z
      const along = dx * toCamera.x + dy * toCamera.y + dz * toCamera.z
      if (along > gap && dx * dx + dy * dy + dz * dz - along * along < SIGHT_LINE_RADIUS ** 2) gap = along
    }
    return gap
  }

  function draw() {
    renderer.render(scene, camera)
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

  const centreOfView = new THREE.Vector2(0, 0)

  /** Where a ray from the centre of the view hits the skin, else the skin nearest the orbit target. */
  function aim(): Anchor {
    camera.updateMatrixWorld()
    raycaster.setFromCamera(centreOfView, camera)
    const hit = raycaster.intersectObject(mesh)[0]
    if (hit?.faceIndex != null && hit.barycoord) return { triangle: hit.faceIndex, weights: hit.barycoord.clone() }

    const position = mesh.geometry.getAttribute('position')
    const vertex = new THREE.Vector3()
    let nearest = 0
    let least = Infinity
    for (let v = 0; v < position.count; v++) {
      const distance = vertex.fromBufferAttribute(position, v).distanceToSquared(controls.target)
      if (distance < least) [nearest, least] = [v, distance]
    }
    const index = mesh.geometry.index!.array
    const corner = Array.prototype.indexOf.call(index, nearest)
    const weights = new THREE.Vector3()
    weights.setComponent(corner % 3, 1)
    return { triangle: Math.floor(corner / 3), weights }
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
      draw()
    },
    /** At the centre of the view, its up along screen up; on top of the Decals before it. */
    addDecal(id: string, design: Design) {
      decals.add(id, design, aim(), new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion))
      draw()
    },
    select(id: string | null) {
      decals.select(id)
      draw()
    },
    /** An sRGB hex. */
    setSelectionColor(hex: string) {
      decals.setSelectionColor(hex)
      draw()
    },
    grab(id: string, at: Point) {
      const point = toCanvas(decals.point(id))
      grabbed = { id, offset: { x: point.x - at.x, y: point.y - at.y } }
    },
    moveDecal(id: string, anchor: Anchor) {
      decals.move(id, anchor)
      draw()
    },
    transformDecal(id: string, transform: Transform) {
      decals.transform(id, transform)
      draw()
    },
    removeDecal(id: string) {
      if (grabbed?.id === id) grabbed = null
      decals.remove(id)
      draw()
    },
    dispose() {
      move?.stop()
      for (const [type, listener] of Object.entries(listeners)) canvas.removeEventListener(type, listener as EventListener)
      resizer.disconnect()
      controls.dispose()
      decals.dispose()
      skin.dispose()
      renderer.dispose()
    },
  }
}

export type View = Awaited<ReturnType<typeof createView>>
