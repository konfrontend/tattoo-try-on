import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, test } from 'vitest'
import type { Flip } from '../try-on'
import { DecalTools } from './DecalTools'

function Tools() {
  const [flip, setFlip] = useState<Flip>({ x: false, y: false })
  const [gestureLock, setGestureLock] = useState(false)
  return <DecalTools flip={flip} onFlip={(axis) => setFlip((now) => ({ ...now, [axis]: !now[axis] }))} gestureLock={gestureLock} onGestureLock={setGestureLock} />
}

test.each(['flip left to right', 'flip top to bottom', 'gesture lock'])('%s alone reports pressed after use, and not pressed after a second use', (name) => {
  render(<Tools />)

  fireEvent.click(screen.getByRole('button', { name }))
  expect(screen.getAllByRole('button', { pressed: true })).toEqual([screen.getByRole('button', { name })])

  fireEvent.click(screen.getByRole('button', { name }))
  expect(screen.queryAllByRole('button', { pressed: true })).toEqual([])
})
