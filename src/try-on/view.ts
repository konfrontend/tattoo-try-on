import * as THREE from 'three/webgpu'
import { cubeTexture, screenSize, screenUV, uniform, vec3 } from 'three/tsl'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { acceleratedRaycast } from 'three-mesh-bvh'
import type { MeshBVH } from 'three-mesh-bvh'
import { animate } from 'motion'
import type { AnimationPlaybackControls } from 'motion'
import { createDecals, skinMaterial } from './decals'
import { print } from './print'
import { applySkinTexture } from './skin-texture'
import type { LoadedSkybox } from './skybox'
import type { Anchor, Box } from './decals'
import { frameBodyPart } from './framing'
import type { Body } from './body'
import type { DecalHit, Point, Pointer, Transform } from './core'
import type { BodyPart, Design, Flip, Side } from '.'

const FOV = 35
/** The vertical field of view a Skybox is drawn with, in degrees: about one face of its cube down the canvas. */
const SKY_FOV = 90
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
/** Halvings that find the silhouette's edge between a point on the skin and one off it. */
const EDGE_STEPS = 12
/** A walk along the skin snaps back to it this often, in metres. */
const WALK_STEP = 0.004
/** The longest walk along the skin, in metres: past halfway round the torso, so a drag reaches the far side of any limb without lapping it. */
const WALK_LIMIT = 0.5
/** A grabbed Decal's point is hidden when the skin seen at its place on screen is further from it than this, in metres. */
const HIDDEN = 0.01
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
  input: Input
}

export async function createView(canvas: HTMLCanvasElement, { background: backgroundHex, onSelectionBox, input }: ViewOptions) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true })
  await renderer.init()
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))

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
  mesh.raycast = acceleratedRaycast
  scene.add(mesh)
  const decals = createDecals(scene)

  const raycaster = new THREE.Raycaster()
  raycaster.firstHitOnly = true
  const ndc = new THREE.Vector2()

  /** The skin under a point of the canvas. */
  function cast({ x, y }: Point) {
    if (!mesh.geometry.boundsTree) return undefined
    camera.updateMatrixWorld()
    raycaster.setFromCamera(ndc.set((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2), camera)
    const hit = raycaster.intersectObject(mesh)[0]
    return hit?.faceIndex != null && hit.barycoord
      ? { anchor: { triangle: hit.faceIndex, weights: hit.barycoord }, point: hit.point, distance: hit.distance }
      : undefined
  }

  /** At `distance` metres from the camera. */
  function metresPerPixel(distance: number) {
    return (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * distance) / canvas.clientHeight
  }

  function decalsAt(at: Point, slackPixels: number): DecalHit[] {
    const hit = cast(at)
    return hit ? decals.at(hit.anchor, slackPixels * metresPerPixel(hit.distance)) : []
  }

  const triangle = new THREE.Triangle()

  function setTriangle(index: number) {
    const position = mesh.geometry.getAttribute('position')
    const vertices = mesh.geometry.index!.array
    triangle.a.fromBufferAttribute(position, vertices[index * 3])
    triangle.b.fromBufferAttribute(position, vertices[index * 3 + 1])
    triangle.c.fromBufferAttribute(position, vertices[index * 3 + 2])
    return triangle
  }

  /**
   * Where a dragged point that left the silhouette lands: past the edge, its distance from the edge on screen
   * carries on along the skin, round the limb to the side facing away. `from` is on the skin, `to` is off it.
   */
  function beyond(from: Point, to: Point): Anchor | null {
    let inside = from
    let outside = to
    let edge = cast(from)
    if (!edge) return null
    for (let i = 0; i < EDGE_STEPS; i++) {
      const middle = { x: (inside.x + outside.x) / 2, y: (inside.y + outside.y) / 2 }
      const hit = cast(middle)
      if (hit) [inside, edge] = [middle, hit]
      else outside = middle
    }
    const along = { x: to.x - inside.x, y: to.y - inside.y }
    const pixels = Math.hypot(along.x, along.y)
    if (!pixels) return edge.anchor

    const start = edge.point
    const normal = setTriangle(edge.anchor.triangle).getNormal(new THREE.Vector3())
    const screen = toWorld(along)
    const away = start.clone().sub(camera.position)
    away.addScaledVector(normal, -away.dot(normal)).normalize()
    // Its part along the normal, which points off the body at the edge, turns to point away from the camera, over the edge.
    const out = screen.dot(normal)
    const direction = screen.addScaledVector(normal, -out).addScaledVector(away, Math.max(out, 0)).normalize()
    return walk(start, direction, Math.min(pixels * metresPerPixel(edge.distance), WALK_LIMIT))
  }

  /** A screen direction as a unit vector in the world; y points down on screen. */
  function toWorld({ x, y }: Point) {
    return new THREE.Vector3(x, -y, 0).applyQuaternion(camera.quaternion).normalize()
  }

  /** Where a hidden point lands when the pointer moves `by` on screen: that far along the skin, the way the screen move points. */
  function slide(start: THREE.Vector3, by: Point): Anchor | null {
    const pixels = Math.hypot(by.x, by.y)
    const face = (mesh.geometry.boundsTree as MeshBVH).closestPointToPoint(start)
    if (!face) return null
    const normal = setTriangle(face.faceIndex).getNormal(new THREE.Vector3())
    const direction = toWorld(by)
    direction.addScaledVector(normal, -direction.dot(normal)).normalize()
    const metres = pixels * metresPerPixel(start.distanceTo(camera.position))
    return walk(face.point, direction, Math.min(metres, WALK_LIMIT))
  }

  /** Walks `distance` metres along the skin from `start`, heading in `direction`, which lies along the skin there. */
  function walk(start: THREE.Vector3, direction: THREE.Vector3, distance: number): Anchor {
    // body.ts builds a MeshBVH.
    const bvh = mesh.geometry.boundsTree as MeshBVH
    const at = start.clone()
    const heading = direction.clone()
    const step = new THREE.Vector3()
    const normal = new THREE.Vector3()
    let face = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 }
    const steps = Math.max(1, Math.ceil(distance / WALK_STEP))
    for (let i = 0; i < steps; i++) {
      face = bvh.closestPointToPoint(at.clone().addScaledVector(heading, distance / steps), face) ?? face
      step.subVectors(face.point, at)
      setTriangle(face.faceIndex).getNormal(normal)
      step.addScaledVector(normal, -step.dot(normal))
      if (step.lengthSq() > 0) heading.copy(step).normalize()
      at.copy(face.point)
    }
    const weights = setTriangle(face.faceIndex).getBarycoord(at, new THREE.Vector3())!
    return { triangle: face.faceIndex, weights }
  }

  function toCanvas(point: THREE.Vector3): Point {
    const { x, y } = point.clone().project(camera)
    return { x: ((x + 1) / 2) * canvas.clientWidth, y: ((1 - y) / 2) * canvas.clientHeight }
  }

  function onCanvas(event: { clientX: number; clientY: number }): Point {
    const rect = canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function toPointer(event: PointerEvent): Pointer {
    return { id: event.pointerId, ...onCanvas(event), time: event.timeStamp }
  }

  /**
   * The Decal a single pointer drags and the offset from the pointer to its point. While that point is in sight, `onSkin` is
   * where on screen it was last on the skin; while it is hidden, behind the body or another limb, it slides from `start`.
   */
  let grabbed: { id: string; offset: Point; onSkin: Point | null; start: { point: THREE.Vector3; at: Point } } | null = null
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
      let skin: Anchor | null = null
      if (grabbed && down.size === 1) {
        const { offset, onSkin, start } = grabbed
        const at = { x: pointer.x + offset.x, y: pointer.y + offset.y }
        const hit = onSkin && cast(at)
        if (hit) grabbed.onSkin = at
        if (!onSkin) skin = slide(start.point, { x: pointer.x - start.at.x, y: pointer.y - start.at.y })
        else skin = hit ? hit.anchor : beyond(onSkin, at)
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
    if (!down.size) grabbed = null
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

  const skyRotation = uniform(new THREE.Matrix3())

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

  function draw() {
    camera.updateMatrixWorld()
    skyRotation.value.setFromMatrix4(camera.matrixWorld)
    renderer.render(scene, camera)
    onSelectionBox?.(decals.selectionBox(toCanvas))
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
    setSkinTexture(on: boolean) {
      applySkinTexture(skin, on)
      draw()
    },
    setBackground(hex: string) {
      background.set(hex)
      draw()
    },
    /** Shows the Skybox and moves the fill light towards its sky and ground colours; null goes back to the solid colour and its fill. Owns the texture. */
    setSkybox(next: LoadedSkybox | null) {
      skybox?.dispose()
      skybox = next?.texture ?? null
      scene.backgroundNode = skybox && skyNode(skybox)
      fill.color.set(STUDIO_FILL.sky)
      fill.groundColor.set(STUDIO_FILL.ground)
      if (next) {
        fill.color.lerp(next.sky.clone().multiplyScalar(SKYBOX_GAIN), SKYBOX_SHARE)
        fill.groundColor.lerp(next.ground.clone().multiplyScalar(SKYBOX_GAIN), SKYBOX_SHARE)
      }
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
    grab(id: string, at: Point) {
      const real = decals.point(id)
      const point = toCanvas(real)
      const seen = cast(point)
      grabbed = {
        id,
        offset: { x: point.x - at.x, y: point.y - at.y },
        onSkin: seen && seen.point.distanceTo(real) <= HIDDEN ? point : null,
        start: { point: real, at },
      }
    },
    moveDecal(id: string, anchor: Anchor) {
      decals.move(id, anchor)
      draw()
    },
    transformDecal(id: string, transform: Transform) {
      decals.transform(id, transform)
      draw()
    },
    flipDecal(id: string, flip: Flip) {
      decals.flip(id, flip)
      draw()
    },
    setDecalOpacity(id: string, opacity: number) {
      decals.setOpacity(id, opacity)
      draw()
    },
    setInkColor(id: string, hex: string | null) {
      decals.setInkColor(id, hex)
      draw()
    },
    removeDecal(id: string) {
      if (grabbed?.id === id) grabbed = null
      decals.remove(id)
      draw()
    },
    print: () => print(renderer, scene, camera),
    dispose() {
      move?.stop()
      for (const [type, listener] of Object.entries(listeners)) canvas.removeEventListener(type, listener as EventListener)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
      resizer.disconnect()
      controls.dispose()
      decals.dispose()
      skybox?.dispose()
      skin.dispose()
      renderer.dispose()
    },
  }
}

export type View = Awaited<ReturnType<typeof createView>>
