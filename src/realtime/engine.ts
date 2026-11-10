// PROTOTYPE (GEM-431). Throwaway: a landmark tracker anchors a rigid cone on a limb,
// the design is a UV-mapped patch of that cone, multiplied over the live camera feed.
//
// Two trackers:
// - pose: Pose Landmarker gives both joints of the limb. Needs a wide shot with the head in frame.
// - hand: Hand Landmarker gives the wrist only; the forearm is extrapolated from the hand.
import { FilesetResolver, HandLandmarker, PoseLandmarker } from '@mediapipe/tasks-vision'
import type { Landmark, NormalizedLandmark } from '@mediapipe/tasks-vision'
import * as THREE from 'three/webgpu'

/**
 * A limb segment between two Pose Landmarker joints. The cone starts at `from` and runs to `to`.
 * Radii are fractions of the segment length. `index` and `pinky` exist on forearms only.
 */
interface Limb {
  from: number
  to: number
  fromRadius: number
  toRadius: number
  index?: number
  pinky?: number
  left: boolean
}

export const LIMBS = {
  'forearm L': { from: 15, to: 13, fromRadius: 0.11, toRadius: 0.17, index: 19, pinky: 17, left: true },
  'forearm R': { from: 16, to: 14, fromRadius: 0.11, toRadius: 0.17, index: 20, pinky: 18, left: false },
  'upper arm L': { from: 13, to: 11, fromRadius: 0.15, toRadius: 0.18, left: true },
  'upper arm R': { from: 14, to: 12, fromRadius: 0.15, toRadius: 0.18, left: false },
  'calf L': { from: 27, to: 25, fromRadius: 0.09, toRadius: 0.15, left: true },
  'calf R': { from: 28, to: 26, fromRadius: 0.09, toRadius: 0.15, left: false },
  'thigh L': { from: 25, to: 23, fromRadius: 0.14, toRadius: 0.2, left: true },
  'thigh R': { from: 26, to: 24, fromRadius: 0.14, toRadius: 0.2, left: false },
} satisfies Record<string, Limb>

export type LimbName = keyof typeof LIMBS

export interface Params {
  tracker: 'pose' | 'hand'
  limb: LimbName
  /** Forearm with the pose tracker: turn the design with the hand instead of facing the camera. */
  followTwist: boolean
  /** Design width, as a fraction of the limb length. */
  size: number
  /** Distance from the `from` joint to the near edge of the design, as a fraction of the limb length. */
  offset: number
  /** Rotation of the design around the limb axis, in degrees. */
  twist: number
  /** Multiplier on the assumed limb radius. */
  radius: number
  debug: boolean
}

export interface Stats {
  backend: string
  video: string
  track: string
  inferMs: number
  frameMs: number
  lengthPx: number
}

export interface Engine {
  stop(): void
  capture(): Promise<Blob>
  setDesign(source: string): Promise<void>
}

// Hand tracker: assumed adult forearm length in meters, and the forearm radii from LIMBS.
const HAND_FOREARM_LENGTH = 0.25
const HAND_LIMB: Limb = { ...LIMBS['forearm R'] }

const WRIST = 0
const INDEX_MCP = 5
const MIDDLE_MCP = 9
const PINKY_MCP = 17
const SCALE_PAIRS = [
  [WRIST, INDEX_MCP],
  [WRIST, MIDDLE_MCP],
  [WRIST, PINKY_MCP],
  [INDEX_MCP, PINKY_MCP],
]
const MIN_VISIBILITY = 0.5

/** MediaPipe space (x right, y down, z away from the camera) to three space (y up, z towards the camera). */
const toThree = (p: Landmark, target: THREE.Vector3) => target.set(p.x, -p.y, -p.z)

/** Low-pass factor for a cutoff frequency in Hz over a step of `dt` seconds. */
const lowPass = (cutoff: number, dt: number) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt))

async function rasterize(source: string): Promise<HTMLCanvasElement> {
  const image = new Image()
  image.src = source
  await image.decode()
  const scale = 1024 / Math.max(image.naturalWidth, image.naturalHeight)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.naturalWidth * scale)
  canvas.height = Math.round(image.naturalHeight * scale)
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas
}

function fakeFeed(): MediaStream {
  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = 1280
  const context = canvas.getContext('2d')!
  const draw = () => {
    const gradient = context.createLinearGradient(0, 0, 720, 1280)
    gradient.addColorStop(0, '#d9a88a')
    gradient.addColorStop(1, '#8a5a44')
    context.fillStyle = gradient
    context.fillRect(0, 0, 720, 1280)
    context.fillStyle = '#000'
    context.font = '64px sans-serif'
    context.fillText('TOP LEFT', 24, 420)
    requestAnimationFrame(draw)
  }
  draw()
  return canvas.captureStream(30)
}

type Points = Record<number, readonly [number, number, number]>

/** Synthetic landmarks: a segment hanging from (0.5, 0.3), swinging in the image plane and rolling about its axis. */
function fakeLandmarks(now: number, width: number, height: number, points: Points, count: number) {
  const t = now / 1000
  const euler = new THREE.Euler(Math.sin(t * 0.5) * 0.5, Math.sin(t * 0.7) * 1.2, Math.sin(t * 0.4) * 0.5, 'ZYX')
  const world: Landmark[] = []
  const image: NormalizedLandmark[] = []
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3(...(points[i] ?? [0, 0, 0])).applyEuler(euler)
    world.push({ x: v.x, y: v.y, z: v.z, visibility: 1 })
    image.push({ x: 0.5 + (v.x * 2500) / width, y: 0.3 + (v.y * 2500) / height, z: v.z, visibility: 1 })
  }
  return { landmarks: [image], worldLandmarks: [world] }
}

const FAKE_HAND: Points = { [INDEX_MCP]: [0.03, -0.085, 0], [MIDDLE_MCP]: [0, -0.09, 0], [PINKY_MCP]: [-0.035, -0.075, 0] }
const fakePose = (limb: Limb): Points => ({
  [limb.to]: [0, 0.26, 0],
  ...(limb.index && limb.pinky ? { [limb.index]: [0.03, -0.085, 0], [limb.pinky]: [-0.035, -0.075, 0] } : {}),
})

export async function startEngine(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  getParams: () => Params,
  onStats: (stats: Stats) => void,
): Promise<Engine> {
  const query = new URLSearchParams(location.search)

  // ?fake: no camera and no model. A flat feed plus synthetic landmarks, to check the math on desktop.
  const fake = query.has('fake')
  const stream = fake
    ? fakeFeed()
    : await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: query.has('front') ? 'user' : 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      })
  video.srcObject = stream
  await video.play()
  const width = video.videoWidth
  const height = video.videoHeight

  const fileset = await FilesetResolver.forVisionTasks('/mediapipe/wasm')
  const delegate = query.has('cpu') ? 'CPU' : 'GPU'
  const handLandmarker = await HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: '/models/hand_landmarker.task', delegate },
    runningMode: 'VIDEO',
    numHands: 1,
  })
  const poseLandmarker = await PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: '/models/pose_landmarker_full.task', delegate },
    runningMode: 'VIDEO',
    numPoses: 1,
  })

  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: query.has('webgl') })
  await renderer.init()
  renderer.setPixelRatio(1)
  renderer.setSize(width, height, false)
  const facing = stream.getVideoTracks()[0]?.getSettings().facingMode ?? 'unknown'
  const backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL2'

  // Scene units are video pixels: x in [0, width], y in [-height, 0].
  const camera = new THREE.OrthographicCamera(0, width, 0, -height, 0.1, 10000)
  camera.position.z = 5000

  const scene = new THREE.Scene()

  // One 2D canvas is the single source of pixels for both the model and the renderer, so the
  // two can never disagree about orientation. flipY is off and the quad's UVs are flipped by
  // hand, so nothing depends on how a backend uploads video.
  const frameCanvas = document.createElement('canvas')
  frameCanvas.width = width
  frameCanvas.height = height
  const frameContext = frameCanvas.getContext('2d')!
  const feed = new THREE.CanvasTexture(frameCanvas)
  feed.colorSpace = THREE.SRGBColorSpace
  feed.flipY = false
  feed.generateMipmaps = false
  feed.minFilter = THREE.LinearFilter
  const feedGeometry = new THREE.PlaneGeometry(width, height)
  const feedUv = feedGeometry.attributes.uv
  for (let i = 0; i < feedUv.count; i++) feedUv.setY(i, 1 - feedUv.getY(i))
  const feedQuad = new THREE.Mesh(feedGeometry, new THREE.MeshBasicMaterial({ map: feed, depthTest: false, depthWrite: false }))
  feedQuad.position.set(width / 2, -height / 2, -4000)
  feedQuad.renderOrder = -1
  scene.add(feedQuad)

  // The arm group sits on the limb's `from` joint, +Y runs to the `to` joint, scale is the limb length in pixels.
  const arm = new THREE.Group()
  arm.visible = false
  scene.add(arm)

  const inkMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.85,
    blending: THREE.MultiplyBlending,
    premultipliedAlpha: true,
    depthWrite: false,
    side: THREE.FrontSide,
  })
  const patch = new THREE.Mesh(new THREE.BufferGeometry(), inkMaterial)
  arm.add(patch)

  const proxy = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({ color: 0x00ff88, wireframe: true, transparent: true, opacity: 0.5 }),
  )
  arm.add(proxy)

  const dotPositions = new Float32Array(33 * 3)
  const dotGeometry = new THREE.BufferGeometry()
  dotGeometry.setAttribute('position', new THREE.BufferAttribute(dotPositions, 3))
  const dots = new THREE.Points(dotGeometry, new THREE.PointsMaterial({ color: 0xff3366, size: 8, sizeAttenuation: false }))
  dots.frustumCulled = false
  scene.add(dots)

  function showDots(image: NormalizedLandmark[]) {
    for (let i = 0; i < image.length; i++) {
      dotPositions[i * 3] = image[i].x * width
      dotPositions[i * 3 + 1] = -image[i].y * height
      dotPositions[i * 3 + 2] = 1000
    }
    dotGeometry.setDrawRange(0, image.length)
    dotGeometry.attributes.position.needsUpdate = true
  }

  let designAspect = 1.5
  let geometryKey = ''

  // Geometry is in limb lengths: the cone runs from y = 0 to y = 1.
  function rebuildGeometry(params: Params, limb: Limb) {
    const key = [params.size, params.offset, params.twist, params.radius, designAspect, limb.fromRadius, limb.toRadius].join()
    if (key === geometryKey) return
    geometryKey = key

    const radiusAt = (y: number) =>
      params.radius * THREE.MathUtils.lerp(limb.fromRadius, limb.toRadius, THREE.MathUtils.clamp(y, 0, 1))

    const patchHeight = params.size * designAspect
    const near = params.offset
    const far = params.offset + patchHeight
    const arc = Math.min(params.size / radiusAt((near + far) / 2), Math.PI * 1.9)

    patch.geometry.dispose()
    // CylinderGeometry: radiusTop is the +Y end. U runs around the arc, V along the axis.
    patch.geometry = new THREE.CylinderGeometry(radiusAt(far), radiusAt(near), patchHeight, 32, 8, true, -arc / 2, arc)
    patch.position.y = near + patchHeight / 2
    patch.rotation.y = THREE.MathUtils.degToRad(params.twist)

    proxy.geometry.dispose()
    proxy.geometry = new THREE.CylinderGeometry(radiusAt(1), radiusAt(0), 1, 16, 4, true)
    proxy.position.y = 0.5
  }

  async function setDesign(source: string) {
    const design = await rasterize(source)
    const texture = new THREE.CanvasTexture(design)
    texture.colorSpace = THREE.SRGBColorSpace
    inkMaterial.map?.dispose()
    inkMaterial.map = texture
    inkMaterial.needsUpdate = true
    designAspect = design.height / design.width
  }
  await setDesign('/designs/placeholder.svg')

  const targetPosition = new THREE.Vector3()
  const targetQuaternion = new THREE.Quaternion()
  let targetLength = 1

  const axis = new THREE.Vector3()
  const side = new THREE.Vector3()
  const normal = new THREE.Vector3()
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const basis = new THREE.Matrix4()
  const towardsCamera = new THREE.Vector3(0, 0, 1)

  /** Sets the target rotation from `axis` and a rough `normal`; the normal is made perpendicular to the axis. */
  function setRotation() {
    normal.addScaledVector(axis, -normal.dot(axis)).normalize()
    side.crossVectors(axis, normal)
    basis.makeBasis(side, axis, normal)
    targetQuaternion.setFromRotationMatrix(basis)
  }

  function solvePose(params: Params, limb: Limb, now: number): string | null {
    const result = fake
      ? fakeLandmarks(now, width, height, fakePose(limb), 33)
      : poseLandmarker.detectForVideo(frameCanvas, now)
    const image = result.landmarks[0]
    const world = result.worldLandmarks[0]
    if (!image || !world) return null
    showDots(image)
    if (image[limb.from].visibility < MIN_VISIBILITY || image[limb.to].visibility < MIN_VISIBILITY) return null

    // In the image plane the axis is exactly the line between the two joints. Its tilt towards
    // or away from the camera comes from the world landmarks.
    const dx = (image[limb.to].x - image[limb.from].x) * width
    const dy = -(image[limb.to].y - image[limb.from].y) * height
    toThree(world[limb.to], a).sub(toThree(world[limb.from], b))
    const tilt = THREE.MathUtils.clamp(a.z / Math.max(Math.hypot(a.x, a.y), 1e-4), -2, 2)
    axis.set(dx, dy, Math.hypot(dx, dy) * tilt)
    targetLength = axis.length()
    axis.normalize()

    normal.copy(towardsCamera)
    const handVisible =
      limb.index !== undefined &&
      limb.pinky !== undefined &&
      image[limb.index].visibility >= MIN_VISIBILITY &&
      image[limb.pinky].visibility >= MIN_VISIBILITY
    if (params.followTwist && handVisible) {
      side.subVectors(toThree(world[limb.index!], a), toThree(world[limb.pinky!], b))
      normal.crossVectors(axis, side)
      if (limb.left) normal.negate()
    }
    setRotation()

    targetPosition.set(image[limb.from].x * width, -image[limb.from].y * height, 0)
    return params.followTwist && handVisible ? 'pose + hand twist' : 'pose'
  }

  // The handedness label flickers frame to frame. A running score flips it only on sustained evidence.
  let handednessScore = 0

  function solveHand(now: number): string | null {
    const result = fake
      ? { ...fakeLandmarks(now, width, height, FAKE_HAND, 21), handedness: [[{ categoryName: 'Right' }]] }
      : handLandmarker.detectForVideo(frameCanvas, now)
    const image = result.landmarks[0]
    const world = result.worldLandmarks[0]
    if (!image || !world) return null
    showDots(image)

    handednessScore += ((result.handedness[0]?.[0]?.categoryName === 'Left' ? 1 : -1) - handednessScore) * 0.1
    const left = handednessScore > 0

    // The forearm is assumed to continue the line from the middle knuckle through the wrist: a straight wrist.
    axis.subVectors(toThree(world[WRIST], a), toThree(world[MIDDLE_MCP], b)).normalize()
    side.subVectors(toThree(world[INDEX_MCP], a), toThree(world[PINKY_MCP], b))
    normal.crossVectors(axis, side)
    if (left) normal.negate()
    setRotation()

    // Pixels per meter: image-space bone lengths against the same bones in world space (weak perspective).
    let imageLength = 0
    let worldLength = 0
    for (const [from, to] of SCALE_PAIRS) {
      imageLength += Math.hypot((image[from].x - image[to].x) * width, (image[from].y - image[to].y) * height)
      worldLength += Math.hypot(world[from].x - world[to].x, world[from].y - world[to].y)
    }
    targetLength = (imageLength / Math.max(worldLength, 1e-4)) * HAND_FOREARM_LENGTH

    targetPosition.set(image[WRIST].x * width, -image[WRIST].y * height, 0)
    return left ? 'hand L' : 'hand R'
  }

  let running = true
  let lastVideoTime = -1
  let lastFrame = performance.now()
  let lastSolve = 0
  let inferMs = 0
  let frameMs = 0
  let frames = 0
  let hasPose = false
  let misses = 0
  let trackLabel = 'none'
  let sourceKey = ''
  let pendingCapture: ((blob: Blob) => void) | null = null

  /**
   * Adaptive low-pass, in the spirit of the One Euro filter: a low cutoff when the limb is
   * still (kills jitter), a higher one when it moves (keeps lag down).
   */
  function follow(dt: number) {
    const minCutoff = 1
    const speed = arm.position.distanceTo(targetPosition) / arm.scale.x / dt
    arm.position.lerp(targetPosition, lowPass(minCutoff + 2 * speed, dt))
    const turn = arm.quaternion.angleTo(targetQuaternion) / dt
    arm.quaternion.slerp(targetQuaternion, lowPass(minCutoff + turn, dt))
    const stretch = Math.abs(targetLength - arm.scale.x) / arm.scale.x / dt
    arm.scale.setScalar(THREE.MathUtils.lerp(arm.scale.x, targetLength, lowPass(minCutoff + 2 * stretch, dt)))
  }

  function frame(now: number) {
    if (!running) return
    requestAnimationFrame(frame)
    const params = getParams()
    const limb = params.tracker === 'hand' ? HAND_LIMB : LIMBS[params.limb]

    if (video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime
      frameContext.drawImage(video, 0, 0, width, height)
      feed.needsUpdate = true

      const key = `${params.tracker} ${params.limb}`
      if (key !== sourceKey) {
        sourceKey = key
        hasPose = false
      }

      const start = performance.now()
      const label = params.tracker === 'hand' ? solveHand(now) : solvePose(params, limb, now)
      inferMs += (performance.now() - start - inferMs) * 0.1

      if (label) {
        trackLabel = label
        if (hasPose) {
          follow(Math.max((now - lastSolve) / 1000, 1e-3))
        } else {
          arm.position.copy(targetPosition)
          arm.quaternion.copy(targetQuaternion)
          arm.scale.setScalar(targetLength)
        }
        lastSolve = now
        hasPose = true
        misses = 0
      } else if (++misses > 15) {
        // Keep the last pose through short dropouts, so the design does not blink.
        hasPose = false
        trackLabel = 'none'
      }
    }

    rebuildGeometry(params, limb)
    const capturing = pendingCapture !== null
    arm.visible = hasPose
    proxy.visible = params.debug && !capturing
    dots.visible = params.debug && !capturing

    renderer.render(scene, camera)

    if (pendingCapture) {
      // Same task as the render: the drawing buffer is still intact.
      const resolve = pendingCapture
      pendingCapture = null
      canvas.toBlob((blob) => blob && resolve(blob), 'image/jpeg', 0.92)
    }

    frameMs += (now - lastFrame - frameMs) * 0.1
    lastFrame = now
    if (++frames % 15 === 0) {
      onStats({
        backend,
        video: `${width}x${height} ${facing}`,
        track: trackLabel,
        inferMs,
        frameMs,
        lengthPx: arm.scale.x,
      })
    }
  }
  requestAnimationFrame(frame)

  return {
    stop() {
      running = false
      stream.getTracks().forEach((track) => track.stop())
      handLandmarker.close()
      poseLandmarker.close()
      renderer.dispose()
    },
    capture: () => new Promise((resolve) => (pendingCapture = resolve)),
    setDesign,
  }
}
