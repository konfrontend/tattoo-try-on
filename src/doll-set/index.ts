import { BUILDS } from '../try-on'
import type { BodyPart, DollSet } from '../try-on'
import joints from './bodies/joints.json'
import quads from './bodies/quads.bin?url'
import { mirrorId } from './mirror'

export { paperDoll } from './paper-doll'
export type { PaperDollDrawing } from './paper-doll'

const meshes = import.meta.glob<string>('./bodies/*-*.bin', { query: '?url', import: 'default', eager: true })

const MIDDLE: BodyPart[] = [
  { id: 'head', joints: ['head', 'head-2'], azimuth: 0, elevation: 0, margin: 0.6 },
  { id: 'neck', joints: ['neck', 'head'], azimuth: 0, elevation: -10, margin: 0.5 },
  { id: 'torso', joints: ['neck', 'pelvis'], azimuth: 0, elevation: 0, margin: 0.2 },
]

/** MakeHuman names the Doll's right-side joints `r-…`; negative azimuths look from the Doll's right. */
const RIGHT: BodyPart[] = [
  { id: 'right-upper-arm', joints: ['r-shoulder', 'r-elbow'], azimuth: -60, elevation: 0, margin: 0.25 },
  { id: 'right-forearm', joints: ['r-elbow', 'r-hand'], azimuth: -60, elevation: 0, margin: 0.25 },
  { id: 'right-wrist', joints: ['r-elbow', 'r-hand'], azimuth: 50, elevation: 0, margin: 0, end: true },
  { id: 'right-thigh', joints: ['r-upper-leg', 'r-knee'], azimuth: -20, elevation: 0, margin: 0.15 },
  { id: 'right-lower-leg', joints: ['r-knee', 'r-ankle'], azimuth: -20, elevation: 0, margin: 0.15 },
  { id: 'right-ankle', joints: ['r-knee', 'r-ankle'], azimuth: -20, elevation: 0, margin: 0, end: true },
]

function mirrorToLeft(bodyPart: BodyPart): BodyPart {
  return {
    ...bodyPart,
    id: mirrorId(bodyPart.id),
    joints: bodyPart.joints.map((joint) => joint.replace(/^r-/, 'l-')) as [string, string],
    azimuth: -bodyPart.azimuth,
  }
}

/** Built by `pnpm bodies`. */
export const dollSet: DollSet = {
  quads,
  joints,
  bodyTypes: (['female', 'male'] as const).flatMap((sex) =>
    BUILDS.map((build) => ({ id: `${sex}-${build}`, sex, build, mesh: meshes[`./bodies/${sex}-${build}.bin`] })),
  ),
  bodyParts: [...MIDDLE, ...RIGHT.map(mirrorToLeft), ...RIGHT],
}
