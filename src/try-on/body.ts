import * as THREE from 'three/webgpu'
import { applySubdivision, subdivide } from './subdivision'
import type { Subdivision } from './subdivision'
import type { DollSet } from '.'

/** Each joint helper is a cube. */
const JOINT_VERTICES = 8

async function fetchBuffer(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} ${url}`)
  return response.arrayBuffer()
}

/** Shared by every Body type of a Doll set. */
export async function loadSubdivision(dollSet: DollSet): Promise<Subdivision> {
  const quads = new Uint16Array(await fetchBuffer(dollSet.quads))
  let coarseCount = 0
  for (const v of quads) coarseCount = Math.max(coarseCount, v + 1)
  return subdivide(quads, coarseCount)
}

/**
 * A mesh file is float32 [origin xyz, step xyz] in metres, then uint16 xyz per vertex, decoded as origin + q × step.
 * The body's vertices come first, then those of each joint helper in the Doll set's joint order.
 */
async function decodeMesh(url: string, jointCount: number) {
  const buffer = await fetchBuffer(url)
  const [ox, oy, oz, sx, sy, sz] = new Float32Array(buffer, 0, 6)
  const quantized = new Uint16Array(buffer, 24)
  const positions = new Float32Array(quantized.length)
  for (let i = 0; i < quantized.length; i += 3) {
    positions[i] = ox + quantized[i] * sx
    positions[i + 1] = oy + quantized[i + 1] * sy
    positions[i + 2] = oz + quantized[i + 2] * sz
  }
  return { positions, bodyCount: positions.length / 3 - jointCount * JOINT_VERTICES }
}

export interface Body {
  geometry: THREE.BufferGeometry
  /** Joint helper centres by name. */
  joints: Map<string, THREE.Vector3>
}

/** The subdivided body of one Body type. */
export async function loadBody(dollSet: DollSet, meshUrl: string, subdivision: Subdivision): Promise<Body> {
  const { positions, bodyCount } = await decodeMesh(meshUrl, dollSet.joints.length)
  if (bodyCount !== subdivision.coarseCount) throw new Error(`${meshUrl} does not fit the Doll set's quads`)
  const joints = new Map(
    dollSet.joints.map((name, j) => {
      const centre = new THREE.Vector3()
      const first = bodyCount + j * JOINT_VERTICES
      for (let v = first; v < first + JOINT_VERTICES; v++) centre.add(new THREE.Vector3().fromArray(positions, v * 3))
      return [name, centre.divideScalar(JOINT_VERTICES)]
    }),
  )
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(applySubdivision(subdivision, positions.subarray(0, bodyCount * 3)), 3))
  geometry.setIndex(new THREE.BufferAttribute(subdivision.triangles, 1))
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return { geometry, joints }
}
