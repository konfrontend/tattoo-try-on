import { Vector3 } from 'three'
import { expect, test } from 'vitest'
import { frameBodyPart } from './framing'
import type { BodyPart } from '.'

const joints = new Map([
  ['hip', new Vector3(0, 0, 0)],
  ['knee', new Vector3(0, 1, 0)],
])

/** A 90° field of view puts the screen edge one unit out per unit of distance. */
const square = { fov: 90, aspect: 1 }

const thigh: BodyPart = { id: 'thigh', joints: ['hip', 'knee'], azimuth: 0, elevation: 0, margin: 0.1 }

function expectClose(actual: Vector3, expected: [number, number, number]) {
  expect(actual.toArray().map((c) => +c.toFixed(6))).toEqual(expected)
}

test('frames a segment from the front with its length and margin filling the screen', () => {
  const { target, position } = frameBodyPart(thigh, 'front', joints, square)

  expectClose(target, [0, 0.5, 0])
  expectClose(position, [0, 0.5, 0.6])
})

test('frames the back from behind', () => {
  const { target, position } = frameBodyPart(thigh, 'back', joints, square)

  expectClose(target, [0, 0.5, 0])
  expectClose(position, [0, 0.5, -0.6])
})

test('frames from the left side of the Body, fitting a level segment to a wide canvas', () => {
  const level = new Map([
    ['shoulder', new Vector3(0, 0, 0)],
    ['elbow', new Vector3(0, 0, -1)],
  ])
  const upperArm: BodyPart = { id: 'upper-arm', joints: ['shoulder', 'elbow'], azimuth: 90, elevation: 0, margin: 0.1 }

  const { position } = frameBodyPart(upperArm, 'front', level, { fov: 90, aspect: 2 })

  expectClose(position, [0.3, 0, -0.5])
})

test('frames the end joint with the segment length across the shorter screen edge', () => {
  const wrist: BodyPart = { id: 'wrist', joints: ['hip', 'knee'], azimuth: 0, elevation: 0, margin: 0, end: true }

  const { target, position } = frameBodyPart(wrist, 'front', joints, { fov: 90, aspect: 2 })

  expectClose(target, [0, 1, 0])
  expectClose(position, [0, 1, 0.5])
})
