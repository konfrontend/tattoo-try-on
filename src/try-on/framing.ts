import { MathUtils, Vector3 } from 'three'
import type { BodyPart, Side } from '.'

const UP = new Vector3(0, 1, 0)

/** Where the camera stands to show a Body part; `joints` are joint centres by name. */
export function frameBodyPart(
  { joints: [from, to], azimuth, elevation, margin, end }: BodyPart,
  side: Side,
  joints: ReadonlyMap<string, Vector3>,
  { fov, aspect }: { fov: number; aspect: number },
) {
  const a = joints.get(from)!
  const b = joints.get(to)!
  const segment = b.clone().sub(a)
  const length = segment.length()
  const target = end ? b.clone() : a.clone().lerp(b, 0.5)

  const toCamera = new Vector3().setFromSphericalCoords(
    1,
    MathUtils.degToRad(90 - elevation),
    MathUtils.degToRad(azimuth + (side === 'back' ? 180 : 0)),
  )
  const across = UP.clone().cross(toCamera).normalize()
  const down = toCamera.clone().cross(across)
  const room = 2 * margin * length
  const width = end ? length + room : Math.abs(segment.dot(across)) + room
  const height = end ? length + room : Math.abs(segment.dot(down)) + room

  const tanY = Math.tan(MathUtils.degToRad(fov / 2))
  const distance = Math.max(width / 2 / (tanY * aspect), height / 2 / tanY)
  return { target, position: target.clone().addScaledVector(toCamera, distance) }
}
