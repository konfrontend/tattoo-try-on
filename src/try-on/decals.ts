import * as THREE from 'three/webgpu'
import { wrap } from './wrap'
import type { Body } from './body'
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

/** A point on the skin as a body triangle and barycentric weights, the same skin on every Body type of a Doll set. */
export interface Anchor {
  triangle: number
  weights: THREE.Vector3
}

interface Decal {
  anchor: Anchor
  /** The direction the Design's up follows, fixed when it is placed. */
  up: THREE.Vector3
  /** Metres. */
  width: number
  height: number
  /** The Design's share of its padded texture, across and down. */
  inner: [number, number]
  mesh: THREE.Mesh
}

function designTexture(image: ImageBitmap) {
  const scale = Math.min(1, (TEXTURE_SIZE - PAD * 2) / Math.max(image.width, image.height))
  const width = Math.round(image.width * scale)
  const height = Math.round(image.height * scale)
  const canvas = new OffscreenCanvas(width + PAD * 2, height + PAD * 2)
  canvas.getContext('2d')!.drawImage(image, PAD, PAD, width, height)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return { texture, inner: [width / canvas.width, height / canvas.height] as [number, number] }
}

/** Each Decal is its own overlay mesh on the body's vertices, alpha-blended over the skin in placement order. */
export function createDecals(scene: THREE.Scene) {
  const decals: Decal[] = []
  let body: Body | undefined

  /** Lays the Decal out from its anchor on the body shown. */
  function lay(decal: Decal) {
    const { geometry, adjacency } = body!
    const index = geometry.index!.array
    const position = geometry.getAttribute('position')
    const corner = (k: number) => index[decal.anchor.triangle * 3 + k]
    const face: [number, number, number] = [corner(0), corner(1), corner(2)]
    const { x, y, z } = decal.anchor.weights
    const centre = new THREE.Vector3()
      .addScaledVector(new THREE.Vector3().fromBufferAttribute(position, face[0]), x)
      .addScaledVector(new THREE.Vector3().fromBufferAttribute(position, face[1]), y)
      .addScaledVector(new THREE.Vector3().fromBufferAttribute(position, face[2]), z)
    const { width, height, inner } = decal
    const { st, reached, index: reachedIndex } = wrap(geometry, adjacency, centre, face, decal.up, Math.hypot(width, height) / 2 + WRAP_SLACK)

    const uv = new Float32Array(position.count * 2)
    for (let v = 0; v < reached.length; v++) {
      if (!reached[v]) continue
      uv[v * 2] = 0.5 + (st[v * 2] / width) * inner[0]
      uv[v * 2 + 1] = 0.5 + (st[v * 2 + 1] / height) * inner[1]
    }
    const overlay = new THREE.BufferGeometry()
    overlay.setAttribute('position', position)
    overlay.setAttribute('normal', geometry.getAttribute('normal'))
    overlay.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    overlay.setIndex(new THREE.BufferAttribute(reachedIndex, 1))
    // Not disposed: disposing a geometry frees every attribute it holds on the GPU, the body's own among them.
    decal.mesh.geometry = overlay
  }

  return {
    /** Lays every Decal out again on the body, which shares the Doll set's triangles. */
    show(next: Body) {
      body = next
      decals.forEach(lay)
    },
    add(design: Design, anchor: Anchor, up: THREE.Vector3) {
      const { texture, inner } = designTexture(design.image)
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
      const mesh = new THREE.Mesh(undefined, material)
      mesh.frustumCulled = false
      // After the body, then in placement order, so the newest is on top.
      mesh.renderOrder = decals.length + 1
      const decal: Decal = {
        anchor,
        up: up.clone().normalize(),
        width: aspect > 1 ? LONG_EDGE / aspect : LONG_EDGE,
        height: aspect > 1 ? LONG_EDGE : LONG_EDGE * aspect,
        inner,
        mesh,
      }
      decals.push(decal)
      lay(decal)
      scene.add(mesh)
    },
    dispose() {
      for (const { mesh } of decals) {
        const material = mesh.material as THREE.MeshStandardMaterial
        material.map?.dispose()
        material.dispose()
      }
    },
  }
}
