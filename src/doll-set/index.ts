import type { DollSet } from '../try-on'
import female from './bodies/female.bin?url'
import joints from './bodies/joints.json'
import male from './bodies/male.bin?url'
import quads from './bodies/quads.bin?url'

/** Built by `pnpm bodies`. */
export const dollSet: DollSet = {
  quads,
  joints,
  bodyTypes: [
    { id: 'female', mesh: female },
    { id: 'male', mesh: male },
  ],
}
