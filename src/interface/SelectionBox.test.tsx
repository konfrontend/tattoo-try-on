import { act, render, screen } from '@testing-library/react'
import type { RefObject } from 'react'
import { expect, test } from 'vitest'
import type { Box } from '../try-on'
import { SelectionBox } from './SelectionBox'

function buttons(selected: boolean) {
  const place: RefObject<((box: Box | null) => void) | null> = { current: null }
  render(
    <div>
      <SelectionBox placeRef={place} selected={selected} grip={{ start() {}, move() {}, end() {} }} />
    </div>,
  )
  act(() => place.current?.(selected ? { x: 10, y: 10, width: 100, height: 100 } : null))
  return screen.queryAllByRole('button').map((button) => button.getAttribute('aria-label'))
}

test('with a Selected Decal the selection box offers the Transform grip and nothing else', () => {
  expect(buttons(true)).toEqual(['scale and turn the selected design'])
})

test('with no selection the selection box offers nothing', () => {
  expect(buttons(false)).toEqual([])
})
