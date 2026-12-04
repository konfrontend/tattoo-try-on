import * as THREE from 'three/webgpu'
import { MeshBVH } from 'three-mesh-bvh'
import { applySubdivision, subdivide } from './subdivision'
import type { Subdivision } from './subdivision'
import { vertexAdjacency } from './wrap'
import type { Adjacency } from './wrap'
import type { BodySet } from '.'

/** Each joint helper is a cube. */
const JOINT_VERTICES = 8

async function fetchBuffer(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} ${url}`)
  return response.arrayBuffer()
}

export interface Topology {
  subdivision: Subdivision
  /** Of the subdivided vertices. */
  adjacency: Adjacency
}

/** Shared by every Body type of a Body set. */
export async function loadTopology(bodySet: BodySet): Promise<Topology> {
  const quads = new Uint16Array(await fetchBuffer(bodySet.quads))
  let coarseCount = 0
  for (const v of quads) coarseCount = Math.max(coarseCount, v + 1)
  const subdivision = subdivide(quads, coarseCount)
  return { subdivision, adjacency: vertexAdjacency(subdivision.triangles, subdivision.vertexCount) }
}

/**
 * A mesh file is float32 [origin xyz, step xyz] in metres, then uint16 xyz per vertex, decoded as origin + q × step.
 * The body's vertices come first, then those of each joint helper in the Body set's joint order.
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
  /** The Body set's, shared by every Body type. */
  adjacency: Adjacency
}

/** The subdivided body of one Body type. */
export async function loadBody(bodySet: BodySet, meshUrl: string, { subdivision, adjacency }: Topology): Promise<Body> {
  const { positions, bodyCount } = await decodeMesh(meshUrl, bodySet.joints.length)
  if (bodyCount !== subdivision.coarseCount) throw new Error(`${meshUrl} does not fit the Body set's quads`)
  const joints = new Map(
    bodySet.joints.map((name, j) => {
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
  // Indirect, so the BVH leaves the triangle order alone: Decal anchors name triangles, shared by every Body type.
  geometry.boundsTree = new MeshBVH(geometry, { indirect: true })
  return { geometry, joints, adjacency }
}
