import * as THREE from 'three/webgpu'
import { OUTLINE_LAYER } from './decals'

/**
 * A fixed 4:5 portrait. One pass fits every device: WebGL2 guarantees textures 2048 across,
 * WebGPU 8192 (4096 in compatibility mode), and the rule is never above 4096.
 */
const WIDTH = 1638
const HEIGHT = 2048

/**
 * The scene as `camera` frames it vertically, widened or cropped to the portrait, without the selection outline; a PNG.
 * Rendered off-screen at the Print's own size, with the canvas's tone mapping and sRGB output.
 */
export async function print(renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  // The target keeps its default colour space: the output pass already encodes sRGB, and an sRGB target would encode again.
  const target = new THREE.RenderTarget(WIDTH, HEIGHT, { depthBuffer: false })
  try {
    const aspect = camera.aspect
    const outline = camera.layers.isEnabled(OUTLINE_LAYER)
    try {
      camera.aspect = WIDTH / HEIGHT
      camera.updateProjectionMatrix()
      camera.layers.disable(OUTLINE_LAYER)
      // An output target, unlike `setRenderTarget`, gets the tone mapping and colour space conversion the canvas gets.
      renderer.setOutputRenderTarget(target)
      renderer.render(scene, camera)
    } finally {
      renderer.setOutputRenderTarget(null)
      // three.js r187 leaves the output target as the render target after its output pass; the canvas's next draws would go into it.
      renderer.setRenderTarget(null)
      if (outline) camera.layers.enable(OUTLINE_LAYER)
      camera.aspect = aspect
      camera.updateProjectionMatrix()
    }
    // An RGBA8 target reads back as bytes.
    const pixels = (await renderer.readRenderTargetPixelsAsync(target, 0, 0, WIDTH, HEIGHT)) as Uint8Array
    // WebGL's readPixels gives the bottom row first, WebGPU the top.
    return await encode(pixels, (renderer.backend as Partial<THREE.WebGLBackend>).isWebGLBackend === true)
  } finally {
    // Also frees the full-size buffers the renderer keeps for this target.
    target.dispose()
  }
}

async function encode(pixels: Uint8Array, bottomFirst: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')!
  const image = context.createImageData(WIDTH, HEIGHT)
  const row = WIDTH * 4
  for (let y = 0; y < HEIGHT; y++) {
    const from = (bottomFirst ? HEIGHT - 1 - y : y) * row
    image.data.set(pixels.subarray(from, from + row), y * row)
  }
  context.putImageData(image, 0, 0)
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  // Frees the backing store now rather than at garbage collection.
  canvas.width = 0
  if (!png) throw new Error('The Print could not be encoded as a PNG.')
  return png
}
