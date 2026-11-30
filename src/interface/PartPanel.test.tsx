import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { expect, test } from 'vitest'
import type { PaperDollDrawing } from '../doll-set'
import type { Side } from '../try-on'
import { PartPanel } from './PartPanel'
import { checkedOptions } from './test-support'

const DRAWING: PaperDollDrawing = { width: 10, height: 10, pieces: [{ bodyPartId: 'torso', outline: 'M0,0 L10,0 L10,10 Z' }], brads: [] }

function Panel() {
  const [side, setSide] = useState<Side>('front')
  return <PartPanel paperDoll={{ front: DRAWING, back: DRAWING }} bodyPart={{ id: 'torso', side }} onBodyPart={() => {}} onSide={setSide} />
}

test('a pick of a body side checks it', () => {
  render(<Panel />)
  const sides = screen.getByRole('radiogroup', { name: 'body side' })

  expect(checkedOptions(sides)).toEqual(['front'])

  fireEvent.click(within(sides).getByRole('radio', { name: 'back' }))

  expect(checkedOptions(sides)).toEqual(['back'])
})
