import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { expect, test } from 'vitest'
import type { PaperDollDrawing } from '../doll-set'
import type { Side } from '../try-on'
import { PartPanel } from './PartPanel'

const DRAWING: PaperDollDrawing = { width: 10, height: 10, pieces: [{ bodyPartId: 'torso', outline: 'M0,0 L10,0 L10,10 Z' }], brads: [] }

function Panel() {
  const [side, setSide] = useState<Side>('front')
  return <PartPanel paperDoll={{ front: DRAWING, back: DRAWING }} bodyPart={{ id: 'torso', side }} onBodyPart={() => {}} onSide={setSide} />
}

test('the body side choice is a radio group with one checked option, and a pick moves the checked state', () => {
  render(<Panel />)
  const sides = within(screen.getByRole('radiogroup', { name: 'body side' }))
  const checked = () => sides.getAllByRole('radio', { checked: true }).map((option) => option.textContent)

  expect(sides.getAllByRole('radio')).toHaveLength(2)
  expect(checked()).toEqual(['front'])

  fireEvent.click(sides.getByRole('radio', { name: 'back' }))

  expect(checked()).toEqual(['back'])
})
