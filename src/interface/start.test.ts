import { expect, test } from 'vitest'
import type { BodySet } from '../try-on'
import { readStart } from './start'
import type { Start } from './start'

const bodySet: BodySet = {
  quads: 'quads.bin',
  joints: [],
  bodyTypes: (['female', 'male'] as const).flatMap((sex) =>
    (['slim', 'regular', 'stout'] as const).map((build) => ({ id: `${sex}-${build}`, sex, build, mesh: `${sex}-${build}.bin` })),
  ),
  bodyParts: [],
}
const defaults: Start = { bodyType: 'female-regular', skybox: null, accent: 'teal-blue' }
const read = (search: string) => readStart(search, bodySet, ['clear-ocean', 'netherworld'], defaults)

test('keeps the defaults without params', () => {
  expect(read('')).toEqual(defaults)
})

test('reads every param', () => {
  expect(read('?body=male&shape=3&bg=clear-ocean&theme=hot-pink')).toEqual({ bodyType: 'male-stout', skybox: 'clear-ocean', accent: 'hot-pink' })
})

test('keeps the default Build with only the body, and the default body with only the shape', () => {
  expect(read('?body=male').bodyType).toBe('male-regular')
  expect(read('?shape=1').bodyType).toBe('female-slim')
})

test('ignores values that name nothing', () => {
  expect(read('?body=robot&shape=7&bg=mars&theme=plaid')).toEqual(defaults)
})
