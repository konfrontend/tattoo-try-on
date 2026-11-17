import * as THREE from 'three/webgpu'
import { abs, float, fwidth, max, smoothstep, uniform, uv } from 'three/tsl'
import { wrap } from './wrap'
import type { Wrap } from './wrap'
import type { Body } from './body'
import type { Transform } from './core'
import type { Design } from '.'

/** The skin's material values; Decals share them so the ink is lit as if it were in the skin. */
export const SKIN = { roughness: 0.62, metalness: 0 }

/** A new Decal's longer edge on the skin, in metres. */
const LONG_EDGE = 0.08
/** The Wrap reaches this far past the Decal's corners, in metres along the skin. */
const WRAP_SLACK = 0.01
/** Longest texture edge, in pixels, padding included. */
const TEXTURE_SIZE = 1024
/** Transparent pixels around the Design, so clamped UVs past its edge repeat nothing; Designs are cropped to their ink. */
const PAD = 4
/** Alpha, of 255, above which a pixel counts as ink. */
const INK = 26
/** The selection outline's width, in CSS pixels, as wide as the interface's lines. */
const OUTLINE_WIDTH = 2
/** The selection outline's own layer, so a camera can leave it out. */
export const OUTLINE_LAYER = 1

/** A point on the skin as a body triangle and barycentric weights, the same skin on every Body type of a Doll set. */
export interface Anchor {
  triangle: number
  weights: THREE.Vector3
}

interface Decal {
  anchor: Anchor
  /** The direction the Design's up follows at its point, fixed when it is placed. */
  up: THREE.Vector3
  /** Metres, as placed; `transform` scales them. */
  width: number
  height: number
  transform: Transform
  /** The Design's share of its padded texture, across and down. */
  inner: [number, number]
  /** The padded texture's alpha, top row first. */
  alpha: { data: Uint8Array; width: number; height: number }
  /** The last Wrap, kept while the Decal stays on its point and within its radius. */
  wrap: (Wrap & { radius: number }) | null
  mesh: THREE.Mesh
}

function designTexture(image: ImageBitmap) {
  const scale = Math.min(1, (TEXTURE_SIZE - PAD * 2) / Math.max(image.width, image.height))
  const width = Math.round(image.width * scale)
  const height = Math.round(image.height * scale)
  const canvas = new OffscreenCanvas(width + PAD * 2, height + PAD * 2)
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.drawImage(image, PAD, PAD, width, height)
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
  const alpha = new Uint8Array(canvas.width * canvas.height)
  for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4 + 3]
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return {
    texture,
    inner: [width / canvas.width, height / canvas.height] as [number, number],
    alpha: { data: alpha, width: canvas.width, height: canvas.height },
  }
}

/** Ink anywhere on a 3 × 3 grid `slack` apart around (u, v), both across the Design from its bottom left. */
function inkNear({ inner, alpha }: Decal, u: number, v: number, slack: [number, number]) {
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const su = u + i * slack[0]
      const sv = v + j * slack[1]
      if (su < 0 || su > 1 || sv < 0 || sv > 1) continue
      // The texture's v runs up from its bottom row; the alpha runs down from its top row.
      const x = Math.round((0.5 + (su - 0.5) * inner[0]) * (alpha.width - 1))
      const y = Math.round((0.5 - (sv - 0.5) * inner[1]) * (alpha.height - 1))
      if (alpha.data[y * alpha.width + x] > INK) return true
    }
  }
  return false
}

/** A band just outside the Design's rectangle, in the selection colour. */
function outlineMaterial(color: string) {
  const colorNode = uniform(new THREE.Color(color))
  const inner = uniform(new THREE.Vector2(1, 1))
  // Device pixels outside the rectangle, by the larger of the two axes.
  const outside = abs(uv().sub(0.5)).sub(inner.mul(0.5)).div(fwidth(uv()))
  const distance = max(outside.x, outside.y)
  const width = float(OUTLINE_WIDTH * Math.min(devicePixelRatio, 2))
  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  })
  material.toneMapped = false
  material.colorNode = colorNode
  material.opacityNode = smoothstep(-0.5, 0.5, distance).mul(smoothstep(width.sub(0.5), width.add(0.5), distance).oneMinus())
  return { material, color: colorNode, inner }
}

/** Each Decal is its own overlay mesh on the body's vertices, alpha-blended over the skin in placement order. */
export function createDecals(scene: THREE.Scene, selectionColor: string) {
  /** In placement order. */
  const decals = new Map<string, Decal>()
  let body: Body | undefined
  let placed = 0

  const outline = outlineMaterial(selectionColor)
  const outlineMesh = new THREE.Mesh(undefined, outline.material)
  outlineMesh.frustumCulled = false
  outlineMesh.renderOrder = Number.MAX_SAFE_INTEGER
  outlineMesh.visible = false
  outlineMesh.layers.set(OUTLINE_LAYER)
  scene.add(outlineMesh)
  let selected: Decal | undefined

  function point({ triangle, weights }: Anchor) {
    const position = body!.geometry.getAttribute('position')
    const index = body!.geometry.index!.array
    const vertex = new THREE.Vector3()
    const centre = new THREE.Vector3()
    for (let k = 0; k < 3; k++) centre.addScaledVector(vertex.fromBufferAttribute(position, index[triangle * 3 + k]), weights.getComponent(k))
    return centre
  }

  function size({ width, height, transform }: Decal) {
    return [width * transform.scale, height * transform.scale]
  }

  /** Wrap offsets (s, t) as a point across the Design from its bottom left, 0 to 1 inside it. */
  function across(decal: Decal, s: number, t: number) {
    const [width, height] = size(decal)
    const cos = Math.cos(decal.transform.angle)
    const sin = Math.sin(decal.transform.angle)
    return [0.5 + (s * cos + t * sin) / width, 0.5 + (t * cos - s * sin) / height]
  }

  /** Lays the Decal out from its anchor on the body shown; the Wrap is reused while it still covers the Decal. */
  function lay(decal: Decal) {
    const { geometry, adjacency } = body!
    const [width, height] = size(decal)
    const radius = Math.hypot(width, height) / 2 + WRAP_SLACK
    if (!decal.wrap || decal.wrap.radius < radius) {
      const index = geometry.index!.array
      const corner = (k: number) => index[decal.anchor.triangle * 3 + k]
      decal.wrap = { ...wrap(geometry, adjacency, point(decal.anchor), [corner(0), corner(1), corner(2)], decal.up, radius), radius }
    }

    const { st, reached, index } = decal.wrap
    const { inner } = decal
    const overlay = decal.mesh.geometry
    const uvAttribute = overlay.getAttribute('uv') as THREE.BufferAttribute
    const uv = uvAttribute.array
    for (let v = 0; v < reached.length; v++) {
      if (!reached[v]) continue
      const [u, w] = across(decal, st[v * 2], st[v * 2 + 1])
      uv[v * 2] = 0.5 + (u - 0.5) * inner[0]
      uv[v * 2 + 1] = 0.5 + (w - 0.5) * inner[1]
    }
    uvAttribute.needsUpdate = true
    const indexAttribute = overlay.index!
    indexAttribute.array.set(index)
    indexAttribute.clearUpdateRanges()
    indexAttribute.addUpdateRange(0, index.length)
    indexAttribute.needsUpdate = true
    overlay.setDrawRange(0, index.length)
  }

  /** Overlay geometry on the body's vertices; its own uv and index are rewritten in place as the Decal changes. */
  function overlayGeometry() {
    const { geometry } = body!
    const overlay = new THREE.BufferGeometry()
    overlay.setAttribute('position', geometry.getAttribute('position'))
    overlay.setAttribute('normal', geometry.getAttribute('normal'))
    overlay.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 2), 2))
    overlay.setIndex(new THREE.BufferAttribute(new Uint32Array(geometry.index!.count), 1))
    return overlay
  }

  /** Frees the overlay's own buffers; disposing it with the body's attributes on it would free those too. */
  function disposeOverlay(overlay: THREE.BufferGeometry) {
    overlay.deleteAttribute('position')
    overlay.deleteAttribute('normal')
    overlay.dispose()
  }

  return {
    /** Lays every Decal out again on the body, which shares the Doll set's triangles. */
    show(next: Body) {
      body = next
      for (const decal of decals.values()) {
        disposeOverlay(decal.mesh.geometry)
        decal.mesh.geometry = overlayGeometry()
        decal.wrap = null
        lay(decal)
      }
      if (selected) outlineMesh.geometry = selected.mesh.geometry
    },
    add(id: string, design: Design, anchor: Anchor, up: THREE.Vector3) {
      const { texture, inner, alpha } = designTexture(design.image)
      const aspect = design.image.height / design.image.width
      const material = new THREE.MeshStandardMaterial({
        ...SKIN,
        map: texture,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
      const mesh = new THREE.Mesh(overlayGeometry(), material)
      mesh.frustumCulled = false
      // After the body, then in placement order, so the newest is on top.
      mesh.renderOrder = ++placed
      const decal: Decal = {
        anchor,
        up: up.clone().normalize(),
        width: aspect > 1 ? LONG_EDGE / aspect : LONG_EDGE,
        height: aspect > 1 ? LONG_EDGE : LONG_EDGE * aspect,
        transform: { scale: 1, angle: 0 },
        inner,
        alpha,
        wrap: null,
        mesh,
      }
      decals.set(id, decal)
      lay(decal)
      scene.add(mesh)
    },
    move(id: string, anchor: Anchor) {
      const decal = decals.get(id)!
      decal.anchor = anchor
      decal.wrap = null
      lay(decal)
    },
    transform(id: string, transform: Transform) {
      const decal = decals.get(id)!
      decal.transform = transform
      lay(decal)
    },
    remove(id: string) {
      const decal = decals.get(id)!
      if (decal === selected) this.select(null)
      decals.delete(id)
      scene.remove(decal.mesh)
      disposeOverlay(decal.mesh.geometry)
      const material = decal.mesh.material as THREE.MeshStandardMaterial
      material.map?.dispose()
      material.dispose()
    },
    select(id: string | null) {
      selected = id === null ? undefined : decals.get(id)
      outlineMesh.visible = selected !== undefined
      if (!selected) return
      outlineMesh.geometry = selected.mesh.geometry
      outline.inner.value.set(...selected.inner)
    },
    /** An sRGB hex. */
    setSelectionColor(hex: string) {
      outline.color.value.set(hex)
    },
    /** The Decal's point on the skin. */
    point(id: string) {
      return point(decals.get(id)!.anchor)
    },
    /**
     * The Decals whose rectangle, grown by `slack` metres, covers the point, and whether ink is there; top first.
     */
    at({ triangle, weights }: Anchor, slack: number) {
      const index = body!.geometry.index!.array
      const corners = [0, 1, 2].map((k) => index[triangle * 3 + k])
      const found: { id: string; ink: boolean }[] = []
      for (const [id, decal] of [...decals].reverse()) {
        const reached = decal.wrap!.reached
        if (!corners.every((v) => reached[v])) continue
        const { st } = decal.wrap!
        let s = 0
        let t = 0
        corners.forEach((v, k) => {
          s += st[v * 2] * weights.getComponent(k)
          t += st[v * 2 + 1] * weights.getComponent(k)
        })
        const [width, height] = size(decal)
        const [u, v] = across(decal, s, t)
        const grown: [number, number] = [slack / width, slack / height]
        if (u < -grown[0] || u > 1 + grown[0] || v < -grown[1] || v > 1 + grown[1]) continue
        found.push({ id, ink: inkNear(decal, u, v, grown) })
      }
      return found
    },
    dispose() {
      for (const id of [...decals.keys()]) this.remove(id)
      outline.material.dispose()
    },
  }
}
