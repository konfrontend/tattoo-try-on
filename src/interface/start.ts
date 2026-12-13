import { BUILDS } from '../try-on'
import type { BodySet } from '../try-on'
import { ACCENTS } from './AccentPicker'
import type { Accent } from './AccentPicker'

export interface Start {
  bodyType: string
  skybox: string | null
  accent: Accent
}

/**
 * What the page starts with: the defaults, overridden by `?body=female|male`, `?shape=light|medium|heavy`, `?sky=<Skybox id>` and
 * `?theme=<Accent id>`. A value that names nothing keeps the default.
 */
export function readStart(search: string, bodySet: BodySet, skyboxIds: string[], defaults: Start): Start {
  const params = new URLSearchParams(search)
  const fallback = bodySet.bodyTypes.find((bodyType) => bodyType.id === defaults.bodyType)!
  const sex = params.get('body') ?? fallback.sex
  const build = BUILDS.find((id) => id === params.get('shape')) ?? fallback.build
  const sky = params.get('sky')
  const theme = params.get('theme')
  return {
    bodyType: bodySet.bodyTypes.find((bodyType) => bodyType.sex === sex && bodyType.build === build)?.id ?? defaults.bodyType,
    skybox: sky !== null && skyboxIds.includes(sky) ? sky : defaults.skybox,
    accent: ACCENTS.find((accent) => accent.id === theme)?.id ?? defaults.accent,
  }
}

/** `search` with the params of what the user picked set, so that `readStart` gives it back; the other params stay. */
export function writeStart(search: string, picked: Partial<Start>, bodySet: BodySet): string {
  const params = new URLSearchParams(search)
  const bodyType = bodySet.bodyTypes.find(({ id }) => id === picked.bodyType)
  if (bodyType) {
    params.set('body', bodyType.sex)
    params.set('shape', bodyType.build)
  }
  if (picked.skybox) params.set('sky', picked.skybox)
  if (picked.skybox === null) params.delete('sky')
  if (picked.accent) params.set('theme', picked.accent)
  return params.toString()
}
