import * as THREE from 'three/webgpu'
import type { Skybox, SkyboxFace } from '.'

/** three.js's cube face order: +x, -x, +y, -y, +z, -z. */
const ORDER: SkyboxFace[] = ['right', 'left', 'up', 'down', 'front', 'back']
/** Each face is read at this edge, in pixels, for the light colours. */
const SAMPLE = 32

export interface LoadedSkybox {
  texture: THREE.CubeTexture
  /** The mean colour above the horizon, in the working colour space. */
  sky: THREE.Color
  /** The mean colour below the horizon. */
  ground: THREE.Color
}

async function loadFace(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`The Skybox face ${url} did not load: ${response.status}.`)
  return createImageBitmap(await response.blob())
}

/** The caller disposes the texture. */
export async function loadSkybox({ faces }: Skybox): Promise<LoadedSkybox> {
  const images = await Promise.all(ORDER.map((face) => loadFace(faces[face])))
  const texture = new THREE.CubeTexture(images)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true

  const canvas = new OffscreenCanvas(SAMPLE, SAMPLE)
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  const sky = new Mean()
  const ground = new Mean()
  ORDER.forEach((face, i) => {
    context.drawImage(images[i], 0, 0, SAMPLE, SAMPLE)
    const { data } = context.getImageData(0, 0, SAMPLE, SAMPLE)
    for (let y = 0; y < SAMPLE; y++) {
      // The horizon runs across the middle of the four sides.
      const into = face === 'up' || (face !== 'down' && y < SAMPLE / 2) ? sky : ground
      for (let x = 0; x < SAMPLE; x++) into.add(data, (y * SAMPLE + x) * 4)
    }
  })
  return { texture, sky: sky.color(), ground: ground.color() }
}

/** Averaged in linear light, as light adds up. */
class Mean {
  private sum = new THREE.Color(0, 0, 0)
  private count = 0
  private pixel = new THREE.Color()

  /** Adds the sRGB pixel at `offset` of RGBA bytes. */
  add(data: Uint8ClampedArray, offset: number) {
    this.sum.add(this.pixel.setRGB(data[offset] / 255, data[offset + 1] / 255, data[offset + 2] / 255, THREE.SRGBColorSpace))
    this.count++
  }

  color() {
    return this.sum.clone().multiplyScalar(1 / this.count)
  }
}
