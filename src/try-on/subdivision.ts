/**
 * One Catmull-Clark step over a quad mesh, as a sparse matrix from coarse to fine vertices. It depends only on
 * topology, so every Body type of a Doll set, and any later pose of one, reuses it.
 * Fine vertices: the moved coarse vertices, then one per edge, then one per face.
 */
export interface Subdivision {
  coarseCount: number
  vertexCount: number
  /** CSR rows: fine vertex r is the sum of `weights[i]` × coarse vertex `columns[i]` for i in `rows[r]..rows[r + 1]`. */
  rows: Uint32Array
  columns: Uint32Array
  weights: Float32Array
  /** The fine quads, split into triangles with the coarse winding. */
  triangles: Uint32Array
}

export function subdivide(quads: ArrayLike<number>, coarseCount: number): Subdivision {
  const faceCount = quads.length / 4
  const corner = (f: number, i: number) => quads[f * 4 + ((i + 4) % 4)]

  const edgeIds = new Map<number, number>()
  const edgeEnds: number[] = []
  const edgeFaces: number[][] = []
  const vertexEdges: number[][] = Array.from({ length: coarseCount }, () => [])
  const vertexFaces: number[][] = Array.from({ length: coarseCount }, () => [])
  const edgeKey = (a: number, b: number) => Math.min(a, b) * coarseCount + Math.max(a, b)
  const edgeOf = (a: number, b: number) => edgeIds.get(edgeKey(a, b))!

  for (let f = 0; f < faceCount; f++) {
    for (let i = 0; i < 4; i++) {
      const a = corner(f, i)
      const b = corner(f, i + 1)
      vertexFaces[a].push(f)
      const key = edgeKey(a, b)
      let edge = edgeIds.get(key)
      if (edge === undefined) {
        edge = edgeEnds.length / 2
        edgeIds.set(key, edge)
        edgeEnds.push(a, b)
        edgeFaces.push([])
        vertexEdges[a].push(edge)
        vertexEdges[b].push(edge)
      }
      edgeFaces[edge].push(f)
    }
  }
  const edgeCount = edgeEnds.length / 2
  const open = (edge: number) => edgeFaces[edge].length < 2

  const rows = new Uint32Array(coarseCount + edgeCount + faceCount + 1)
  const columns: number[] = []
  const weights: number[] = []
  let row = 0
  function emit(terms: Map<number, number>) {
    for (const [column, weight] of terms) {
      columns.push(column)
      weights.push(weight)
    }
    rows[++row] = columns.length
  }
  const add = (terms: Map<number, number>, v: number, weight: number) => terms.set(v, (terms.get(v) ?? 0) + weight)
  const addFace = (terms: Map<number, number>, f: number, weight: number) => {
    for (let i = 0; i < 4; i++) add(terms, corner(f, i), weight / 4)
  }

  for (let v = 0; v < coarseCount; v++) {
    const terms = new Map<number, number>()
    const edges = vertexEdges[v]
    const openEdges = edges.filter(open)
    const other = (edge: number) => edgeEnds[edge * 2] === v ? edgeEnds[edge * 2 + 1] : edgeEnds[edge * 2]
    if (openEdges.length === 2) {
      add(terms, v, 3 / 4)
      for (const edge of openEdges) add(terms, other(edge), 1 / 8)
    } else if (openEdges.length > 2 || edges.length === 0) {
      add(terms, v, 1)
    } else {
      // (F + 2R + (n - 3)P) / n: F averages the adjacent face points, R the adjacent edge midpoints.
      const n = edges.length
      add(terms, v, (n - 3) / n + 1 / n)
      for (const edge of edges) add(terms, other(edge), 1 / (n * n))
      for (const f of vertexFaces[v]) addFace(terms, f, 1 / (n * vertexFaces[v].length))
    }
    emit(terms)
  }

  for (let edge = 0; edge < edgeCount; edge++) {
    const terms = new Map<number, number>()
    const faces = edgeFaces[edge]
    const endWeight = open(edge) ? 1 / 2 : 1 / 4
    add(terms, edgeEnds[edge * 2], endWeight)
    add(terms, edgeEnds[edge * 2 + 1], endWeight)
    if (!open(edge)) for (const f of faces) addFace(terms, f, 1 / 4)
    emit(terms)
  }

  for (let f = 0; f < faceCount; f++) {
    const terms = new Map<number, number>()
    addFace(terms, f, 1)
    emit(terms)
  }

  const triangles = new Uint32Array(faceCount * 4 * 6)
  let t = 0
  for (let f = 0; f < faceCount; f++) {
    const centre = coarseCount + edgeCount + f
    for (let i = 0; i < 4; i++) {
      const v = corner(f, i)
      const after = coarseCount + edgeOf(v, corner(f, i + 1))
      const before = coarseCount + edgeOf(corner(f, i - 1), v)
      triangles.set([v, after, centre, v, centre, before], t)
      t += 6
    }
  }

  return {
    coarseCount,
    vertexCount: coarseCount + edgeCount + faceCount,
    rows,
    columns: new Uint32Array(columns),
    weights: new Float32Array(weights),
    triangles,
  }
}

export function applySubdivision({ vertexCount, rows, columns, weights }: Subdivision, coarse: Float32Array): Float32Array {
  const fine = new Float32Array(vertexCount * 3)
  for (let r = 0; r < vertexCount; r++) {
    let x = 0
    let y = 0
    let z = 0
    for (let i = rows[r]; i < rows[r + 1]; i++) {
      const c = columns[i] * 3
      x += weights[i] * coarse[c]
      y += weights[i] * coarse[c + 1]
      z += weights[i] * coarse[c + 2]
    }
    fine.set([x, y, z], r * 3)
  }
  return fine
}
