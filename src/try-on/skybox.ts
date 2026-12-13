import * as THREE from 'three/webgpu'
import { SKYBOX_FACES } from '.'
import type { Skybox } from '.'

/** Waits before each further try at a file that did not load, in milliseconds. */
const RETRY_WAITS = [1000, 2000, 4000]

export interface LoadedSkybox {
  texture: THREE.CubeTexture
  /** The mean colour above the horizon, in the working colour space. */
  sky: THREE.Color
  /** The mean colour below the horizon. */
  ground: THREE.Color
}

async function load(url: string) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`The Skybox image ${url} did not load: ${response.status}.`)
      return await createImageBitmap(await response.blob())
    } catch (error) {
      if (attempt === RETRY_WAITS.length) throw error
      await new Promise((resolve) => setTimeout(resolve, RETRY_WAITS[attempt]))
    }
  }
}

/**
 * Counts who holds each image and closes it when the last lets go. Disposing a texture frees its copy on the GPU,
 * not its images, and successive textures of one reveal share faces.
 */
function createHolds() {
  const holders = new Map<ImageBitmap, number>()
  return {
    hold(images: ImageBitmap[]) {
      for (const image of images) holders.set(image, (holders.get(image) ?? 0) + 1)
    },
    release(images: ImageBitmap[]) {
      for (const image of images) {
        const left = holders.get(image)! - 1
        if (left) holders.set(image, left)
        else {
          holders.delete(image)
          image.close()
        }
      }
    },
  }
}

/** `SKYBOX_FACES` is in three.js's cube face order. The texture holds its images until it is disposed. */
function cube(images: ImageBitmap[], { hold, release }: ReturnType<typeof createHolds>) {
  const texture = new THREE.CubeTexture(images)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  hold(images)
  texture.addEventListener('dispose', () => release(images))
  return texture
}

/**
 * Shows the Skybox blurred from its small faces, then again each time a full face has loaded, the rest still blurred.
 * Its light colours come from the small faces, so they are the same at every step. `show` owns each texture.
 * Rejects once every face has either loaded or failed, if any failed; with only the small faces failing, nothing was shown.
 */
export async function revealSkybox({ low, faces }: Skybox, show: (skybox: LoadedSkybox) => void) {
  const strip = await load(low)
  const size = strip.height
  const small = await Promise.all(SKYBOX_FACES.map((_, i) => createImageBitmap(strip, i * size, 0, size, size)))

  const canvas = new OffscreenCanvas(strip.width, size)
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.drawImage(strip, 0, 0)
  strip.close()
  const sky = new Mean()
  const ground = new Mean()
  SKYBOX_FACES.forEach((face, i) => {
    const { data } = context.getImageData(i * size, 0, size, size)
    for (let y = 0; y < size; y++) {
      // The horizon runs across the middle of the four sides.
      const into = face === 'up' || (face !== 'down' && y < size / 2) ? sky : ground
      for (let x = 0; x < size; x++) into.add(data, (y * size + x) * 4)
    }
  })
  const colours = { sky: sky.color(), ground: ground.color() }
  const holds = createHolds()
  // The reveal holds every image it may still build a texture from, until its last face has loaded or failed.
  const held = [...small]
  holds.hold(small)
  show({ texture: cube(small, holds), ...colours })

  // Every face of a cube texture is one size, so the small faces are scaled up to stand beside the full ones.
  let blurred: Promise<ImageBitmap[]> | undefined
  const full: ImageBitmap[] = []
  const loads = await Promise.allSettled(
    SKYBOX_FACES.map(async (face, i) => {
      const image = await load(faces[face])
      holds.hold([image])
      held.push(image)
      blurred ??= Promise.all(small.map((each) => createImageBitmap(each, { resizeWidth: image.width, resizeHeight: image.height, resizeQuality: 'high' }))).then((scaled) => {
        holds.hold(scaled)
        held.push(...scaled)
        return scaled
      })
      const rest = await blurred
      full[i] = image
      show({ texture: cube(rest.map((each, j) => full[j] ?? each), holds), ...colours })
    }),
  )
  holds.release(held)
  const failed = loads.find((each) => each.status === 'rejected')
  if (failed) throw failed.reason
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
