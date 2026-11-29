import { SKYBOX_FACES } from '../try-on'
import type { Skybox } from '../try-on'

/** A Skybox with a small picture of it for the Background choice, which shows before any Skybox is fetched. */
export interface SkyboxChoice extends Skybox {
  preview: string
}

const images = import.meta.glob<string>('./*/*.webp', { query: '?url', import: 'default', eager: true })

/** In the order the Background choice lists them. Licence: see LICENSE.md. */
const IDS = [
  'clear-ocean',
  'classic-land',
  'apocalypse-ocean',
  'sinister-ocean',
  'netherworld',
  'empty-space',
  'pale-crater',
  'desert-sunset',
  'hazy-peaks',
  'dusk-island',
  'green-ridge',
  'methane-rocks',
  'methane-lake',
  'pink-plains',
  'red-lake',
  'blood-sky',
  'highland',
  'mountain-lake',
  'turquoise-bay',
]

export const skyboxes: SkyboxChoice[] = IDS.map((id) => ({
  id,
  preview: images[`./${id}/preview.webp`],
  low: images[`./${id}/low.webp`],
  faces: Object.fromEntries(SKYBOX_FACES.map((face) => [face, images[`./${id}/${face}.webp`]])) as Skybox['faces'],
}))
