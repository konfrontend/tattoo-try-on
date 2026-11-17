import * as THREE from 'three/webgpu'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const FOV = 35
/** Pan keeps the orbit target within the body's bounding box grown by this much, in metres. */
const PAN_MARGIN = 0.1
/** The closest zoom shows this much skin across the shorter canvas edge, in metres. */
const CLOSEST_SPAN = 0.1
/** Vertical orbit stops this far short of straight up and straight down. */
const POLE_GAP = THREE.MathUtils.degToRad(10)
/** Vertices this close to the line of sight count as skin on it, in metres; wider than the subdivided edges. */
const SIGHT_LINE_RADIUS = 0.01

export async function createView(canvas: HTMLCanvasElement, background: string) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true })
  await renderer.init()
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = THREE.NeutralToneMapping

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(background)
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.01, 20)
  scene.add(camera)
  scene.add(new THREE.HemisphereLight('#ffffff', '#8d7b6d', 1.6))
  // The key light rides with the camera, so whichever side is in view is lit.
  const key = new THREE.DirectionalLight('#fff4ea', 2.2)
  key.position.set(-0.6, 0.8, 0.3)
  camera.add(key)

  const skin = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 })
  const mesh = new THREE.Mesh(undefined, skin)
  scene.add(mesh)

  const controls = new OrbitControls(camera, canvas)
  controls.minPolarAngle = POLE_GAP
  controls.maxPolarAngle = Math.PI - POLE_GAP
  /** Camera distance, beyond the skin, that shows the closest span across the shorter canvas edge. */
  let closest = 0

  const panLimit = new THREE.Box3()
  const panCorrection = new THREE.Vector3()
  controls.addEventListener('change', () => {
    panCorrection.copy(controls.target).clamp(panLimit.min, panLimit.max).sub(controls.target)
    controls.target.add(panCorrection)
    camera.position.add(panCorrection)
    limitZoomIn()
    draw()
  })

  /** The skin gap moves with every orbit and pan, after OrbitControls has applied its own limit, so this one also pushes the camera out. */
  function limitZoomIn() {
    controls.minDistance = skinGap() + closest
    const offset = camera.position.clone().sub(controls.target)
    if (offset.length() < controls.minDistance) camera.position.copy(controls.target).add(offset.setLength(controls.minDistance))
  }

  const toCamera = new THREE.Vector3()

  /** Distance from the orbit target, which sits inside the body, out to the skin facing the camera. */
  function skinGap() {
    const position = mesh.geometry.getAttribute('position')
    if (!position) return 0
    toCamera.subVectors(camera.position, controls.target).normalize()
    const { x, y, z } = controls.target
    const array = position.array
    let gap = 0
    for (let i = 0; i < array.length; i += 3) {
      const dx = array[i] - x
      const dy = array[i + 1] - y
      const dz = array[i + 2] - z
      const along = dx * toCamera.x + dy * toCamera.y + dz * toCamera.z
      if (along > gap && dx * dx + dy * dy + dz * dz - along * along < SIGHT_LINE_RADIUS ** 2) gap = along
    }
    return gap
  }

  function draw() {
    renderer.render(scene, camera)
  }

  /** Zoom limits follow the canvas aspect: the shorter edge sets the closest view, the whole body the farthest. */
  function fitZoom() {
    const box = mesh.geometry.boundingBox
    if (!box) return
    const tanY = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    const tanX = tanY * camera.aspect
    const size = box.getSize(new THREE.Vector3())
    closest = CLOSEST_SPAN / 2 / Math.min(tanX, tanY)
    controls.maxDistance = Math.max(size.y / 2 / tanY, size.x / 2 / tanX) + size.z / 2
    controls.update()
    limitZoomIn()
  }

  function resize() {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    camera.aspect = canvas.clientWidth / canvas.clientHeight
    camera.updateProjectionMatrix()
    fitZoom()
  }

  const resizer = new ResizeObserver(() => {
    resize()
    draw()
  })
  resizer.observe(canvas)

  return {
    /** Shows a body whole, from the front. The caller owns the geometry. */
    show(geometry: THREE.BufferGeometry) {
      mesh.geometry = geometry
      const box = geometry.boundingBox!
      panLimit.copy(box).expandByScalar(PAN_MARGIN)
      box.getCenter(controls.target)
      // The observer may not have reported the canvas size yet, and the framing needs its aspect.
      resize()
      camera.position.copy(controls.target).add(new THREE.Vector3(0, 0, controls.maxDistance))
      controls.update()
      draw()
    },
    /** An sRGB hex. */
    setSkinTone(hex: string) {
      skin.color.set(hex)
      draw()
    },
    dispose() {
      resizer.disconnect()
      controls.dispose()
      skin.dispose()
      renderer.dispose()
    },
  }
}

export type View = Awaited<ReturnType<typeof createView>>
