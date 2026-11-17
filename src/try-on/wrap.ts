// The Wrap lays a Design out on the skin with a discrete exponential map
// (Schmidt, Grimm, Wyvill 2006, "Interactive decal compositing with discrete exponential maps").
// Each vertex near the Decal gets (s, t): geodesic offsets in metres from the Decal's point, in a tangent frame
// carried from the point along shortest paths. On a cylinder this is an exact unrolling.
import { Quaternion, Vector3 } from 'three'
import type { BufferGeometry } from 'three'

/** CSR: the neighbours of vertex i are `neighbours[offsets[i]..offsets[i + 1]]`. */
export interface Adjacency {
  offsets: Uint32Array
  neighbours: Uint32Array
}

export function vertexAdjacency(triangles: ArrayLike<number>, vertexCount: number): Adjacency {
  const sets = Array.from({ length: vertexCount }, () => new Set<number>())
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i]
    const b = triangles[i + 1]
    const c = triangles[i + 2]
    sets[a].add(b).add(c)
    sets[b].add(a).add(c)
    sets[c].add(a).add(b)
  }
  const offsets = new Uint32Array(vertexCount + 1)
  sets.forEach((set, i) => (offsets[i + 1] = offsets[i] + set.size))
  const neighbours = new Uint32Array(offsets[vertexCount])
  sets.forEach((set, i) => neighbours.set([...set], offsets[i]))
  return { offsets, neighbours }
}

export interface Wrap {
  /** Per vertex: s across, t along `up`, in metres. Valid only where `reached` is 1. */
  st: Float32Array
  reached: Uint8Array
  /** The triangles whose three vertices were all reached. */
  index: Uint32Array
}

/** A binary min-heap of (key, value) pairs. */
class Heap {
  keys: number[] = []
  values: number[] = []
  push(key: number, value: number) {
    const { keys, values } = this
    let i = keys.length
    keys.push(key)
    values.push(value)
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (keys[parent] <= key) break
      keys[i] = keys[parent]
      values[i] = values[parent]
      i = parent
    }
    keys[i] = key
    values[i] = value
  }
  pop(): [number, number] {
    const { keys, values } = this
    const top: [number, number] = [keys[0], values[0]]
    const lastKey = keys.pop()!
    const lastValue = values.pop()!
    if (keys.length) {
      let i = 0
      for (;;) {
        let child = i * 2 + 1
        if (child >= keys.length) break
        if (child + 1 < keys.length && keys[child + 1] < keys[child]) child++
        if (keys[child] >= lastKey) break
        keys[i] = keys[child]
        values[i] = values[child]
        i = child
      }
      keys[i] = lastKey
      values[i] = lastValue
    }
    return top
  }
  get size() {
    return this.keys.length
  }
}

/**
 * @param geometry an indexed mesh with vertex normals
 * @param face the three vertices of the triangle `centre` lies on
 * @param up a direction the Design's +t should follow
 * @param radius how far, in metres along the surface, to lay out
 */
export function wrap(
  geometry: BufferGeometry,
  { offsets, neighbours }: Adjacency,
  centre: Vector3,
  face: [number, number, number],
  up: Vector3,
  radius: number,
): Wrap {
  const position = geometry.getAttribute('position').array as Float32Array
  const normal = geometry.getAttribute('normal').array as Float32Array
  const count = position.length / 3

  const st = new Float32Array(count * 2)
  const reached = new Uint8Array(count)
  const distance = new Float64Array(count).fill(Infinity)
  const parent = new Int32Array(count).fill(-1)
  // Tangent frame per reached vertex: right (+s) then up (+t).
  const frames = new Float32Array(count * 6)

  const p = new Vector3()
  const q = new Vector3()
  const n = new Vector3()
  const m = new Vector3()
  const w = new Vector3()
  const right = new Vector3()
  const upward = new Vector3()
  const rotation = new Quaternion()

  const seedNormal = new Vector3()
  face.forEach((v) => seedNormal.add(n.fromArray(normal, v * 3)))
  seedNormal.normalize()
  const seedUp = up.clone().addScaledVector(seedNormal, -up.dot(seedNormal))
  // Along the normal, `up` names no direction on the skin; any tangent keeps the layout finite.
  if (seedUp.lengthSq() < 1e-6) seedUp.set(1, 0, 0).addScaledVector(seedNormal, -seedNormal.x)
  if (seedUp.lengthSq() < 1e-6) seedUp.set(0, 0, 1).addScaledVector(seedNormal, -seedNormal.z)
  seedUp.normalize()
  const seedRight = new Vector3().crossVectors(seedUp, seedNormal)

  /** Carries a frame from normal `from` to normal `to` by the smallest rotation, then re-orthogonalises. */
  function transport(fromRight: Vector3, from: Vector3, to: Vector3, into: number) {
    rotation.setFromUnitVectors(from, to)
    right.copy(fromRight).applyQuaternion(rotation)
    right.addScaledVector(to, -right.dot(to)).normalize()
    upward.crossVectors(to, right)
    right.toArray(frames, into * 6)
    upward.toArray(frames, into * 6 + 3)
  }

  /** The offset `w`, from a point with normal `n`, flattened into the frame of vertex `frameOf` with its length kept. */
  function flatten(frameOf: number, out: [number, number]) {
    const length = w.length()
    w.addScaledVector(n, -w.dot(n))
    const flat = w.length()
    if (flat > 1e-9) w.multiplyScalar(length / flat)
    right.fromArray(frames, frameOf * 6)
    upward.fromArray(frames, frameOf * 6 + 3)
    out[0] = w.dot(right)
    out[1] = w.dot(upward)
  }

  const heap = new Heap()
  const step: [number, number] = [0, 0]

  function relax(v: number) {
    p.fromArray(position, v * 3)
    for (let k = offsets[v]; k < offsets[v + 1]; k++) {
      const u = neighbours[k]
      if (reached[u]) continue
      const d = distance[v] + p.distanceTo(q.fromArray(position, u * 3))
      if (d < distance[u] && d <= radius) {
        distance[u] = d
        parent[u] = v
        heap.push(d, u)
      }
    }
  }

  // The seed triangle's vertices are laid out straight from the centre.
  for (const v of face) {
    p.fromArray(position, v * 3)
    w.subVectors(p, centre)
    const length = w.length()
    w.addScaledVector(seedNormal, -w.dot(seedNormal))
    if (w.length() > 1e-9) w.multiplyScalar(length / w.length())
    st[v * 2] = w.dot(seedRight)
    st[v * 2 + 1] = w.dot(seedUp)
    m.fromArray(normal, v * 3)
    transport(seedRight, seedNormal, m, v)
    distance[v] = length
    reached[v] = 1
  }
  for (const v of face) relax(v)

  while (heap.size) {
    const [d, v] = heap.pop()
    if (reached[v] || d > distance[v]) continue

    // Average the estimates from every already-reached neighbour, weighted by closeness.
    p.fromArray(position, v * 3)
    let s = 0
    let t = 0
    let weights = 0
    for (let k = offsets[v]; k < offsets[v + 1]; k++) {
      const u = neighbours[k]
      if (!reached[u]) continue
      q.fromArray(position, u * 3)
      n.fromArray(normal, u * 3)
      w.subVectors(p, q)
      const weight = 1 / (w.length() + 1e-6)
      flatten(u, step)
      s += (st[u * 2] + step[0]) * weight
      t += (st[u * 2 + 1] + step[1]) * weight
      weights += weight
    }
    st[v * 2] = s / weights
    st[v * 2 + 1] = t / weights

    const from = parent[v]
    right.fromArray(frames, from * 6)
    transport(right.clone(), n.fromArray(normal, from * 3), m.fromArray(normal, v * 3), v)
    reached[v] = 1
    relax(v)
  }

  const triangles = geometry.index!.array
  const index: number[] = []
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i]
    const b = triangles[i + 1]
    const c = triangles[i + 2]
    if (reached[a] && reached[b] && reached[c]) index.push(a, b, c)
  }

  return { st, reached, index: new Uint32Array(index) }
}
