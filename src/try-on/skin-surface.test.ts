import { expect, test } from 'vitest'
import * as THREE from 'three/webgpu'
import { MeshBVH } from 'three-mesh-bvh'
import { createSkinSurface } from './skin-surface'
import type { Anchor } from './decals'

/** A limb: an open cylinder of radius 5 cm along y, through the origin. */
const RADIUS = 0.05

function limb() {
  const geometry = new THREE.CylinderGeometry(RADIUS, RADIUS, 0.4, 128, 40, true)
  geometry.boundsTree = new MeshBVH(geometry)
  return new THREE.Mesh(geometry)
}

const canvas = { clientWidth: 400, clientHeight: 400 }

function cameraAt(position: THREE.Vector3, target: THREE.Vector3) {
  const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 20)
  camera.position.copy(position)
  camera.lookAt(target)
  return camera
}

function pointOf(mesh: THREE.Mesh, { triangle, weights }: Anchor) {
  const position = mesh.geometry.getAttribute('position')
  const index = mesh.geometry.index!.array
  const point = new THREE.Vector3()
  for (let k = 0; k < 3; k++) point.addScaledVector(new THREE.Vector3().fromBufferAttribute(position, index[triangle * 3 + k]), weights.getComponent(k))
  return point
}

/** Front-on, the limb is about 30 px either side of the canvas centre. */
function front() {
  const mesh = limb()
  const surface = createSkinSurface(mesh, cameraAt(new THREE.Vector3(0, 0, 1), new THREE.Vector3()), canvas)
  return { mesh, surface }
}

test('a drag that leaves the silhouette carries the point on round the limb, to the side facing away', () => {
  const { mesh, surface } = front()
  const centre = { x: 200, y: 200 }
  surface.grab('a', surface.cast(centre)!.point, centre)

  // About 30 px past the right edge: some way round the back from the right side, short of its middle.
  const point = pointOf(mesh, surface.carry({ x: 260, y: 200 })!)

  expect(point.z).toBeLessThan(-RADIUS / 4)
  expect(point.x).toBeGreaterThan(RADIUS / 4)
  expect(point.y).toBeCloseTo(0, 2)
})

test('a point grabbed behind the limb slides along the skin the way the pointer moves, staying behind', () => {
  const { mesh, surface } = front()
  const behind = new THREE.Vector3(0, 0, -RADIUS)
  surface.grab('a', behind, { x: 200, y: 200 })

  const point = pointOf(mesh, surface.carry({ x: 200, y: 180 })!)

  expect(point.y).toBeGreaterThan(0.005)
  expect(point.z).toBeCloseTo(-RADIUS, 2)
})

test('a point carries nowhere once dropped, and dropping another id keeps it', () => {
  const { surface } = front()
  const centre = { x: 200, y: 200 }
  surface.grab('a', surface.cast(centre)!.point, centre)

  surface.drop('b')
  expect(surface.carry({ x: 205, y: 200 })).not.toBeNull()
  surface.drop('a')
  expect(surface.carry({ x: 210, y: 200 })).toBeNull()
})

test('aims at the skin in the centre of the view, else at the skin nearest the target', () => {
  const { mesh, surface } = front()
  expect(pointOf(mesh, surface.aim(new THREE.Vector3())).z).toBeCloseTo(RADIUS, 3)

  const aside = createSkinSurface(mesh, cameraAt(new THREE.Vector3(1, 0, 1), new THREE.Vector3(1, 0, 0)), canvas)
  const nearest = pointOf(mesh, aside.aim(new THREE.Vector3(1, 0, 0)))
  expect(nearest.x).toBeCloseTo(RADIUS, 3)
  expect(nearest.z).toBeCloseTo(0, 2)
})

test('measures from a target inside the limb out to the skin facing the camera', () => {
  const { surface } = front()
  expect(surface.gap(new THREE.Vector3())).toBeCloseTo(RADIUS, 3)
  expect(surface.gap(new THREE.Vector3(1, 0, 0))).toBe(0)
})
