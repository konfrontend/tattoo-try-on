import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, test } from 'vitest'
import type { PaperDollDrawing } from '../body-set'
import type { TryOnSnapshot } from '../try-on'
import { PartPopover } from './PartPopover'

const DRAWING: PaperDollDrawing = {
  width: 10,
  height: 10,
  pieces: [
    { bodyPartId: 'head', outline: 'M0 0H10V5H0Z' },
    { bodyPartId: 'torso', outline: 'M0 5H10V10H0Z' },
  ],
  brads: [],
}

function Part() {
  const [bodyPart, setBodyPart] = useState<TryOnSnapshot['bodyPart']>({ id: 'head', side: 'front' })
  return <PartPopover paperDoll={{ front: DRAWING, back: DRAWING }} bodyPart={bodyPart} onBodyPart={setBodyPart} />
}

test('the part popover closes on a part pick and stays open on a side pick', () => {
  render(<Part />)
  const trigger = screen.getByRole('button', { name: 'part' })
  fireEvent.click(trigger)

  fireEvent.click(screen.getByText('back'))

  expect(trigger.getAttribute('aria-expanded')).toBe('true')

  fireEvent.click(screen.getByRole('button', { name: 'torso' }))

  expect(trigger.getAttribute('aria-expanded')).toBe('false')

  fireEvent.click(trigger)

  expect(screen.getByRole('button', { name: 'torso' }).getAttribute('aria-pressed')).toBe('true')
})
