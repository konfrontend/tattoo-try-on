import { SKYBOX_FACES } from '../try-on'
import type { Skybox } from '../try-on'

const faces = import.meta.glob<string>('./*/*.webp', { query: '?url', import: 'default', eager: true })

/** In the order the Background choice lists them, light to dark. Licence: see LICENSE.md. */
const IDS = ['clear-ocean', 'classic-land', 'apocalypse-ocean', 'sinister-ocean', 'netherworld', 'empty-space']

export const skyboxes: Skybox[] = IDS.map((id) => ({
  id,
  faces: Object.fromEntries(SKYBOX_FACES.map((face) => [face, faces[`./${id}/${face}.webp`]])) as Skybox['faces'],
}))
