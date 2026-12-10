import * as THREE from 'three/webgpu'
import { luminance, mix, output, texture as sample, toneMapping, toneMappingExposure, uniform, vec3, vec4 } from 'three/tsl'
import { wrap } from './wrap'
import type { Wrap } from './wrap'
import type { Body } from './body'
import { PLACED, UNFLIPPED } from './core'
import type { Point, Transform } from './core'
import type { Design, Flip, Ink } from '.'

/**
 * A material with the skin's values; Decals share them so the ink is lit as if it were in the skin.
 * Tone mapped here: the renderer's own tone mapping would also change the Background, which is to show as picked.
 */
export function skinMaterial(parameters?: THREE.MeshStandardNodeMaterialParameters) {
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.62, metalness: 0, ...parameters })
  material.outputNode = toneMapping(THREE.NeutralToneMapping, toneMappingExposure, output)
  return material
}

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

/** A point on the skin as a body triangle and barycentric weights, the same skin on every Body type of a Body set. */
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
  flip: Flip
  /** The Design's share of its padded texture, across and down. */
  inner: [number, number]
  /** The padded texture's alpha, top row first. */
  alpha: { data: Uint8Array; width: number; height: number }
  /** The last Wrap, kept while the Decal stays on its point and within its radius. */
  wrap: (Wrap & { radius: number }) | null
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardNodeMaterial>
  /** The Ink colour, in the working colour space, and 1 while one is picked, 0 for the Design's own colours. */
  ink: { color: THREE.UniformNode<'color', THREE.Color>; picked: THREE.UniformNode<'float', number> }
}

/**
 * The Design's colours, or with an Ink colour picked, its shading remapped: its Ink's black (or white) takes the picked
 * colour, the opposite white (or black) stays, and each pixel sits between them by its lightness. Mixed in linear light,
 * so picking the Ink's own black or white gives back a grey Design's pixels.
 */
function inkNode(map: THREE.Texture, ink: Ink) {
  const color = uniform(new THREE.Color())
  const picked = uniform(0)
  const own = sample(map)
  const shade = luminance(own.rgb)
  const remapped = ink === 'black' ? mix(color, vec3(1), shade) : mix(vec3(0), color, shade)
  return { node: vec4(mix(own.rgb, remapped, picked), own.a), color, picked }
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

/** A rectangle on the canvas, in CSS pixels from its top left. */
export interface Box extends Point {
  width: number
  height: number
}

const span: [number, number] = [0, 1]

/** Liang-Barsky: the part of the segment from (u, v) by (du, dv) inside the unit square, as `span` along it; false when none is. */
function clip(u: number, v: number, du: number, dv: number) {
  let from = 0
  let to = 1
  for (let side = 0; side < 4; side++) {
    const p = side === 0 ? -du : side === 1 ? du : side === 2 ? -dv : dv
    const q = side === 0 ? u : side === 1 ? 1 - u : side === 2 ? v : 1 - v
    if (p === 0) {
      if (q < 0) return false
      continue
    }
    const t = q / p
    if (p < 0) from = Math.max(from, t)
    else to = Math.min(to, t)
    if (from > to) return false
  }
  span[0] = from
  span[1] = to
  return true
}

/** The Design's material, sizes as placed and ink lookup for a Decal. */
function drawing(design: Design) {
  const { texture, inner, alpha } = designTexture(design.image)
  const aspect = design.image.height / design.image.width
  const material = skinMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
  const ink = inkNode(texture, design.ink)
  material.colorNode = ink.node
  return {
    material,
    width: aspect > 1 ? LONG_EDGE / aspect : LONG_EDGE,
    height: aspect > 1 ? LONG_EDGE : LONG_EDGE * aspect,
    inner,
    alpha,
    ink: { color: ink.color, picked: ink.picked },
  }
}

/** Each Decal is its own overlay mesh on the body's vertices, alpha-blended over the skin in placement order. */
export function createDecals(scene: THREE.Scene) {
  /** In placement order. */
  const decals = new Map<string, Decal>()
  let body: Body | undefined
  let placed = 0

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
    const u = (s * cos + t * sin) / width
    const v = (t * cos - s * sin) / height
    return [0.5 + (decal.flip.x ? -u : u), 0.5 + (decal.flip.y ? -v : v)]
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
    /** Lays every Decal out again on the body, which shares the Body set's triangles. */
    show(next: Body) {
      body = next
      for (const decal of decals.values()) {
        disposeOverlay(decal.mesh.geometry)
        decal.mesh.geometry = overlayGeometry()
        decal.wrap = null
        lay(decal)
      }
    },
    add(id: string, design: Design, anchor: Anchor, up: THREE.Vector3) {
      const { material, ...drawn } = drawing(design)
      const mesh = new THREE.Mesh(overlayGeometry(), material)
      mesh.frustumCulled = false
      // After the body, then in placement order, so the newest is on top.
      mesh.renderOrder = ++placed
      const decal: Decal = { anchor, up: up.clone().normalize(), transform: PLACED, flip: UNFLIPPED, wrap: null, mesh, ...drawn }
      decals.set(id, decal)
      lay(decal)
      scene.add(mesh)
    },
    /** The new image keeps the Decal's long edge, so an image of another shape changes only its short one. */
    setDesign(id: string, design: Design) {
      const decal = decals.get(id)!
      const { material, ...drawn } = drawing(design)
      const old = decal.mesh.material
      material.opacity = old.opacity
      drawn.ink.color.value.copy(decal.ink.color.value)
      drawn.ink.picked.value = decal.ink.picked.value
      Object.assign(decal, drawn)
      decal.mesh.material = material
      old.map?.dispose()
      old.dispose()
      lay(decal)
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
    flip(id: string, flip: Flip) {
      const decal = decals.get(id)!
      decal.flip = flip
      lay(decal)
    },
    setOpacity(id: string, opacity: number) {
      decals.get(id)!.mesh.material.opacity = opacity
    },
    setInkColor(id: string, hex: string | null) {
      const { ink } = decals.get(id)!
      if (hex !== null) ink.color.value.set(hex)
      ink.picked.value = hex === null ? 0 : 1
    },
    remove(id: string) {
      const decal = decals.get(id)!
      if (decal === selected) this.select(null)
      decals.delete(id)
      scene.remove(decal.mesh)
      disposeOverlay(decal.mesh.geometry)
      const { material } = decal.mesh
      material.map?.dispose()
      material.dispose()
    },
    select(id: string | null) {
      selected = id === null ? undefined : decals.get(id)
    },
    /**
     * The box round the selected Decal's rectangle as `project` puts it on the canvas, hidden skin included; null with none selected.
     * Wrapped edges are clipped to the rectangle, as its corners fall between vertices.
     */
    selectionBox(project: (point: THREE.Vector3) => Point): Box | null {
      if (!selected) return null
      const overlay = selected.mesh.geometry
      const position = overlay.getAttribute('position')
      const uv = overlay.getAttribute('uv').array
      const index = overlay.index!.array
      const [innerU, innerV] = selected.inner
      const start = new THREE.Vector3()
      const end = new THREE.Vector3()
      const between = new THREE.Vector3()
      let left = Infinity
      let top = Infinity
      let right = -Infinity
      let bottom = -Infinity
      for (let i = 0; i < overlay.drawRange.count; i += 3) {
        for (let k = 0; k < 3; k++) {
          const a = index[i + k]
          const b = index[i + ((k + 1) % 3)]
          const u = 0.5 + (uv[a * 2] - 0.5) / innerU
          const v = 0.5 + (uv[a * 2 + 1] - 0.5) / innerV
          if (!clip(u, v, 0.5 + (uv[b * 2] - 0.5) / innerU - u, 0.5 + (uv[b * 2 + 1] - 0.5) / innerV - v)) continue
          start.fromBufferAttribute(position, a)
          end.fromBufferAttribute(position, b)
          for (const t of span) {
            const { x, y } = project(between.lerpVectors(start, end, t))
            left = Math.min(left, x)
            top = Math.min(top, y)
            right = Math.max(right, x)
            bottom = Math.max(bottom, y)
          }
        }
      }
      return left > right ? null : { x: left, y: top, width: right - left, height: bottom - top }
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
    },
  }
}
