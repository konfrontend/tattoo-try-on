import type { BodySet } from '../try-on'
import { ACCENTS } from './AccentPicker'
import type { Accent } from './AccentPicker'

/** `shape` counts Builds from the slimmest. */
const BUILDS = ['slim', 'regular', 'stout'] as const

export interface Start {
  bodyType: string
  skybox: string | null
  accent: Accent
}

/**
 * What the page starts with: the defaults, overridden by `?body=female|male`, `?shape=1|2|3`, `?bg=<Skybox id>` and
 * `?theme=<Accent id>`. A value that names nothing keeps the default.
 */
export function readStart(search: string, bodySet: BodySet, skyboxIds: string[], defaults: Start): Start {
  const params = new URLSearchParams(search)
  const fallback = bodySet.bodyTypes.find((bodyType) => bodyType.id === defaults.bodyType)!
  const sex = params.get('body') ?? fallback.sex
  const build = BUILDS[Number(params.get('shape')) - 1] ?? fallback.build
  const bg = params.get('bg')
  const theme = params.get('theme')
  return {
    bodyType: bodySet.bodyTypes.find((bodyType) => bodyType.sex === sex && bodyType.build === build)?.id ?? defaults.bodyType,
    skybox: bg !== null && skyboxIds.includes(bg) ? bg : defaults.skybox,
    accent: ACCENTS.find((accent) => accent.id === theme)?.id ?? defaults.accent,
  }
}
