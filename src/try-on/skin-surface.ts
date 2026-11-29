import * as THREE from 'three/webgpu'
import { acceleratedRaycast } from 'three-mesh-bvh'
import type { MeshBVH } from 'three-mesh-bvh'
import type { Anchor } from './decals'
import type { Point } from './core'

/** Vertices this close to the line of sight count as skin on it, in metres; wider than the subdivided edges. */
const SIGHT_LINE_RADIUS = 0.01
/** Halvings that find the silhouette's edge between a point on the skin and one off it. */
const EDGE_STEPS = 12
/** A walk along the skin snaps back to it this often, in metres. */
const WALK_STEP = 0.004
/** The longest walk along the skin, in metres: past halfway round the torso, so a drag reaches the far side of any limb without lapping it. */
const WALK_LIMIT = 0.5
/** A grabbed point is hidden when the skin seen at its place on screen is further from it than this, in metres. */
const HIDDEN = 0.01

export interface SkinHit {
  anchor: Anchor
  point: THREE.Vector3
  /** From the camera, in metres. */
  distance: number
}

/**
 * The skin of the body `mesh` shows, as `camera` sees it on the canvas: what lies under a point of the canvas, and where
 * a dragged point goes along the skin, round a limb past the silhouette and on while hidden behind the body.
 * The mesh's geometry carries a `MeshBVH` as its `boundsTree`, or has no position yet.
 */
export function createSkinSurface(mesh: THREE.Mesh, camera: THREE.PerspectiveCamera, canvas: { clientWidth: number; clientHeight: number }) {
  mesh.raycast = acceleratedRaycast
  const raycaster = new THREE.Raycaster()
  raycaster.firstHitOnly = true
  const ndc = new THREE.Vector2()
  const triangle = new THREE.Triangle()

  /**
   * The point a single pointer drags and the offset from the pointer to it. While the point is in sight, `onSkin` is
   * where on screen it was last on the skin; while it is hidden, behind the body or another limb, it slides from `start`.
   */
  let grabbed: { id: string; offset: Point; onSkin: Point | null; start: { point: THREE.Vector3; at: Point } } | null = null

  function bvh() {
    return mesh.geometry.boundsTree as MeshBVH
  }

  function cast({ x, y }: Point): SkinHit | undefined {
    if (!mesh.geometry.boundsTree) return undefined
    camera.updateMatrixWorld()
    raycaster.setFromCamera(ndc.set((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2), camera)
    const hit = raycaster.intersectObject(mesh)[0]
    return hit?.faceIndex != null && hit.barycoord
      ? { anchor: { triangle: hit.faceIndex, weights: hit.barycoord }, point: hit.point, distance: hit.distance }
      : undefined
  }

  function metresPerPixel(distance: number) {
    return (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * distance) / canvas.clientHeight
  }

  function setTriangle(index: number) {
    const position = mesh.geometry.getAttribute('position')
    const vertices = mesh.geometry.index!.array
    triangle.a.fromBufferAttribute(position, vertices[index * 3])
    triangle.b.fromBufferAttribute(position, vertices[index * 3 + 1])
    triangle.c.fromBufferAttribute(position, vertices[index * 3 + 2])
    return triangle
  }

  /** A screen direction as a unit vector in the world; y points down on screen. */
  function toWorld({ x, y }: Point) {
    return new THREE.Vector3(x, -y, 0).applyQuaternion(camera.quaternion).normalize()
  }

  function toCanvas(point: THREE.Vector3): Point {
    const { x, y } = point.clone().project(camera)
    return { x: ((x + 1) / 2) * canvas.clientWidth, y: ((1 - y) / 2) * canvas.clientHeight }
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

  /** Where a hidden point lands when the pointer moves `by` on screen: that far along the skin, the way the screen move points. */
  function slide(start: THREE.Vector3, by: Point): Anchor | null {
    const pixels = Math.hypot(by.x, by.y)
    const face = bvh().closestPointToPoint(start)
    if (!face) return null
    const normal = setTriangle(face.faceIndex).getNormal(new THREE.Vector3())
    const direction = toWorld(by)
    direction.addScaledVector(normal, -direction.dot(normal)).normalize()
    const metres = pixels * metresPerPixel(start.distanceTo(camera.position))
    return walk(face.point, direction, Math.min(metres, WALK_LIMIT))
  }

  /** Walks `distance` metres along the skin from `start`, heading in `direction`, which lies along the skin there. */
  function walk(start: THREE.Vector3, direction: THREE.Vector3, distance: number): Anchor {
    const at = start.clone()
    const heading = direction.clone()
    const step = new THREE.Vector3()
    const normal = new THREE.Vector3()
    let face = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 }
    const steps = Math.max(1, Math.ceil(distance / WALK_STEP))
    for (let i = 0; i < steps; i++) {
      face = bvh().closestPointToPoint(at.clone().addScaledVector(heading, distance / steps), face) ?? face
      step.subVectors(face.point, at)
      setTriangle(face.faceIndex).getNormal(normal)
      step.addScaledVector(normal, -step.dot(normal))
      if (step.lengthSq() > 0) heading.copy(step).normalize()
      at.copy(face.point)
    }
    const weights = setTriangle(face.faceIndex).getBarycoord(at, new THREE.Vector3())!
    return { triangle: face.faceIndex, weights }
  }

  const centreOfView = new THREE.Vector2(0, 0)
  const toCamera = new THREE.Vector3()

  return {
    /** The skin under a point of the canvas. */
    cast,
    /** At `distance` metres from the camera. */
    metresPerPixel,
    toCanvas,
    /** Where a ray from the centre of the view hits the skin, else the skin nearest `target`. */
    aim(target: THREE.Vector3): Anchor {
      camera.updateMatrixWorld()
      raycaster.setFromCamera(centreOfView, camera)
      const hit = raycaster.intersectObject(mesh)[0]
      if (hit?.faceIndex != null && hit.barycoord) return { triangle: hit.faceIndex, weights: hit.barycoord.clone() }

      const position = mesh.geometry.getAttribute('position')
      const vertex = new THREE.Vector3()
      let nearest = 0
      let least = Infinity
      for (let v = 0; v < position.count; v++) {
        const distance = vertex.fromBufferAttribute(position, v).distanceToSquared(target)
        if (distance < least) [nearest, least] = [v, distance]
      }
      const index = mesh.geometry.index!.array
      const corner = Array.prototype.indexOf.call(index, nearest)
      const weights = new THREE.Vector3()
      weights.setComponent(corner % 3, 1)
      return { triangle: Math.floor(corner / 3), weights }
    },
    /** Distance from `target`, inside the body, out to the skin on the line from it to the camera; 0 with no skin there. */
    gap(target: THREE.Vector3) {
      const position = mesh.geometry.getAttribute('position')
      if (!position) return 0
      toCamera.subVectors(camera.position, target).normalize()
      const { x, y, z } = target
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
    },
    /** The point keeps its screen offset from `at`; `carry` then moves it with the pointer. */
    grab(id: string, point: THREE.Vector3, at: Point) {
      const onScreen = toCanvas(point)
      const seen = cast(onScreen)
      grabbed = {
        id,
        offset: { x: onScreen.x - at.x, y: onScreen.y - at.y },
        onSkin: seen && seen.point.distanceTo(point) <= HIDDEN ? onScreen : null,
        start: { point, at },
      }
    },
    /** Where the grabbed point goes with the pointer at `at`: the skin there, else on round the limb, else none; null with nothing grabbed. */
    carry(at: Point): Anchor | null {
      if (!grabbed) return null
      const { offset, onSkin, start } = grabbed
      const to = { x: at.x + offset.x, y: at.y + offset.y }
      if (!onSkin) return slide(start.point, { x: at.x - start.at.x, y: at.y - start.at.y })
      const hit = cast(to)
      if (!hit) return beyond(onSkin, to)
      grabbed.onSkin = to
      return hit.anchor
    },
    /** Lets go of the grabbed point, or only of the one grabbed for `id`. */
    drop(id?: string) {
      if (id === undefined || grabbed?.id === id) grabbed = null
    },
  }
}
