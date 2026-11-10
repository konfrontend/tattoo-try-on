// Copies the MediaPipe wasm runtime out of node_modules and downloads the Hand Landmarker model,
// so the phone loads everything from the dev server.
import { cp, mkdir, stat, writeFile } from 'node:fs/promises'

const MODELS = {
  'hand_landmarker.task':
    'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task',
  'pose_landmarker_full.task':
    'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task',
}

await mkdir('public/mediapipe', { recursive: true })
await cp('node_modules/@mediapipe/tasks-vision/wasm', 'public/mediapipe/wasm', { recursive: true })

await mkdir('public/models', { recursive: true })
for (const [name, url] of Object.entries(MODELS)) {
  const path = `public/models/${name}`
  if (await stat(path).then(() => true, () => false)) continue
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Model download failed: ${response.status} ${url}`)
  await writeFile(path, Buffer.from(await response.arrayBuffer()))
}
console.log('assets ready')
