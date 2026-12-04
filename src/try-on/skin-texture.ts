import type { MeshStandardNodeMaterial, Node } from 'three/webgpu'
import {
  Fn,
  abs,
  faceDirection,
  float,
  fwidth,
  length,
  materialColor,
  materialRoughness,
  mx_cell_noise_vec3,
  mx_fractal_noise_float,
  mx_noise_float,
  normalView,
  positionLocal,
  positionView,
  smoothstep,
  vec3,
  vertexStage,
} from 'three/tsl'

/** In metres. */
const PORE_SPACING = 0.0009
/** Of the spacing. */
const PORE_RADIUS = 0.22
/** In metres. */
const PORE_DEPTH = 0.00003
/** In metres. */
const LINE_SPACING = 0.003
/** Of the noise's range, either side of its zero crossing. */
const LINE_WIDTH = 0.12
/** In metres. */
const LINE_DEPTH = 0.00002
/** In metres. */
const SHINE_SPAN = 0.015
/** Roughness either way of the skin's, as the noise's amplitude: two octaves reach about 1.5 times it. */
const SHINE_RANGE = 0.04
/** In metres. */
const LIGHTNESS_SPAN = 0.03
/** Multiplies the Skin tone by 1 ± this, as the noise's amplitude: two octaves reach about 1.5 times it. */
const LIGHTNESS_RANGE = 0.03

/** Metres per pixel on the skin here. */
const footprint = length(fwidth(positionView))

/** 1 while a feature is at least this many pixels wide, fading to 0 by half that, before it would shimmer. */
const SHARP = 1.25

const resolved = (pixels: Node<'float'>) => smoothstep(SHARP / 2, SHARP, pixels)

/** Octaves of the shine and lightness noises. */
const OCTAVES = 2

/** Distance, in cells, to the one pore in this cell; its centre stays a radius inside the cell, so no neighbour's pore can be nearer. */
const cellPore = (q: Node<'vec3'>) => {
  const jitter = mx_cell_noise_vec3(q).sub(0.5).mul(1 - 2 * PORE_RADIUS)
  return length(q.fract().sub(0.5).sub(jitter))
}

/** In metres, 0 or below; from Body-space position, so the skin needs no texture coordinates. */
const height = Fn(() => {
  const p = positionLocal
  const pores = smoothstep(0, PORE_RADIUS, cellPore(p.div(PORE_SPACING)))
    .sub(1)
    .mul(PORE_DEPTH)
    .mul(resolved(float(2 * PORE_RADIUS * PORE_SPACING).div(footprint)))
  // Grooves along the zero crossings of two noises, stretched across each other, cross into the skin's fine network.
  // A groove's width on screen is measured from the noise's own change per pixel, which the stretch and the view angle both set.
  const groove = (q: Node<'vec3'>) => {
    const n = mx_noise_float(q)
    return smoothstep(0, LINE_WIDTH, abs(n))
      .sub(1)
      .mul(resolved(float(2 * LINE_WIDTH).div(fwidth(n))))
  }
  // The offset keeps the two noises from lining up.
  const lines = groove(p.mul(vec3(1, 2.2, 1)).div(LINE_SPACING))
    .add(groove(p.mul(vec3(2.2, 1, 1.6)).div(LINE_SPACING).add(17.3)))
    .mul(LINE_DEPTH / 2)
  return pores.add(lines)
})

/** Mikkelsen's surface gradient bump, unnormalised, so the height is in metres; three's bumpMap only takes textures. */
const relief = Fn(() => {
  const h = height()
  const dpdx = positionView.dFdx()
  const dpdy = positionView.dFdy()
  const r1 = dpdy.cross(normalView)
  const r2 = normalView.cross(dpdx)
  const det = dpdx.dot(r1).mul(faceDirection)
  const gradient = det.sign().mul(h.dFdx().mul(r1).add(h.dFdy().mul(r2)))
  return det.abs().mul(normalView).sub(gradient).normalize()
})()

// Shine and lightness span centimetres, so the vertices sample them often enough and each pixel only interpolates.
const roughness = materialRoughness.add(vertexStage(mx_fractal_noise_float(positionLocal.div(SHINE_SPAN), OCTAVES)).mul(SHINE_RANGE)).clamp(0.05, 1)

// The offset keeps the lightness noise from lining up with the shine noise.
const tinted = materialColor.mul(float(1).add(vertexStage(mx_fractal_noise_float(positionLocal.div(LIGHTNESS_SPAN).add(41.7), OCTAVES)).mul(LIGHTNESS_RANGE)))

/** For the skin only: Decals stay smooth. The material's colour stays the Skin tone, which the texture multiplies. */
export function applySkinTexture(material: MeshStandardNodeMaterial, on: boolean) {
  material.normalNode = on ? relief : null
  material.roughnessNode = on ? roughness : null
  material.colorNode = on ? tinted : null
  material.needsUpdate = true
}
