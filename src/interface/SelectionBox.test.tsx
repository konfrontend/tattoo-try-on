import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import type { RefObject } from 'react'
import { expect, test } from 'vitest'
import type { Box, Decal, Flip } from '../try-on'
import { SelectionBox } from './SelectionBox'

const DECAL: Omit<Decal, 'flip'> = {
  id: 'decal',
  designId: 'design',
  transform: { scale: 1, angle: 0 },
  opacity: 1,
  inkColor: null,
}

const NAMES = ['flip left to right', 'flip top to bottom', 'gesture lock', 'delete the selected design']

type Place = RefObject<((box: Box | null) => void) | null>

function Selection({ selected, place }: { selected: boolean; place: Place }) {
  const [flip, setFlip] = useState<Flip>({ x: false, y: false })
  const [gestureLock, setGestureLock] = useState(false)
  return (
    <div>
      <SelectionBox
        placeRef={place}
        decal={selected ? { ...DECAL, flip } : undefined}
        onFlip={(axis) => setFlip((now) => ({ ...now, [axis]: !now[axis] }))}
        gestureLock={gestureLock}
        onGestureLock={setGestureLock}
        onDelete={() => {}}
        grip={{ start() {}, move() {}, end() {} }}
      />
    </div>
  )
}

function renderSelection(selected: boolean) {
  const place: Place = { current: null }
  render(<Selection selected={selected} place={place} />)
  act(() => place.current?.(selected ? { x: 10, y: 10, width: 100, height: 100 } : null))
}

test('with a Selected Decal the selection box offers both Flips, Gesture lock and Delete', () => {
  renderSelection(true)

  for (const name of NAMES) expect(screen.getByRole('button', { name })).toBeTruthy()
})

test('with no selection the selection box offers none of its controls', () => {
  renderSelection(false)

  expect(screen.queryAllByRole('button', { hidden: true })).toEqual([])
})

test.each(['flip left to right', 'flip top to bottom', 'gesture lock'])('%s reports pressed after use, and not pressed after a second use', (name) => {
  renderSelection(true)
  const pressed = () => screen.getByRole('button', { name }).getAttribute('aria-pressed')

  expect(pressed()).toBe('false')

  fireEvent.click(screen.getByRole('button', { name }))
  expect(pressed()).toBe('true')

  fireEvent.click(screen.getByRole('button', { name }))
  expect(pressed()).toBe('false')
})
