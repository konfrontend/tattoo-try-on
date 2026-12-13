import { expect, test } from 'vitest'
import type { BodySet } from '../try-on'
import { readStart, writeStart } from './start'
import type { Start } from './start'

const bodySet: BodySet = {
  quads: 'quads.bin',
  joints: [],
  bodyTypes: (['female', 'male'] as const).flatMap((sex) =>
    (['light', 'medium', 'heavy'] as const).map((build) => ({ id: `${sex}-${build}`, sex, build, mesh: `${sex}-${build}.bin` })),
  ),
  bodyParts: [],
}
const defaults: Start = { bodyType: 'female-medium', skybox: null, accent: 'teal-blue' }
const read = (search: string) => readStart(search, bodySet, ['clear-ocean', 'netherworld'], defaults)

test('keeps the defaults without params', () => {
  expect(read('')).toEqual(defaults)
})

test('reads every param', () => {
  expect(read('?body=male&shape=heavy&sky=clear-ocean&theme=hot-pink')).toEqual({ bodyType: 'male-heavy', skybox: 'clear-ocean', accent: 'hot-pink' })
})

test('keeps the default Build with only the body, and the default body with only the shape', () => {
  expect(read('?body=male').bodyType).toBe('male-medium')
  expect(read('?shape=light').bodyType).toBe('female-light')
})

test('ignores values that name nothing', () => {
  expect(read('?body=robot&shape=huge&sky=mars&theme=plaid')).toEqual(defaults)
})

test('a pick sets its own params and keeps the rest', () => {
  expect(writeStart('?theme=hot-pink&ref=x', { bodyType: 'male-heavy' }, bodySet)).toBe('theme=hot-pink&ref=x&body=male&shape=heavy')
})

test('going back to the solid colour drops the Skybox', () => {
  expect(writeStart('?body=male&sky=netherworld', { skybox: null }, bodySet)).toBe('body=male')
})

test('reads back what it wrote', () => {
  const picked: Start = { bodyType: 'female-light', skybox: 'netherworld', accent: 'yellow-iris' }
  expect(read(writeStart('?body=male&sky=clear-ocean', picked, bodySet))).toEqual(picked)
})
