import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, test } from 'vitest'
import { AccentSelect } from './AccentPicker'
import type { Accent } from './AccentPicker'
import { checkedOptions } from './test-support'

function Select() {
  const [accent, setAccent] = useState<Accent>('teal-blue')
  return <AccentSelect accent={accent} onAccent={setAccent} />
}

const trigger = () => screen.getByRole('button', { name: 'theme' })

test('the Accent Select closes on a pick, and its list marks the picked Accent when opened again', () => {
  render(<Select />)

  fireEvent.click(trigger())
  fireEvent.click(screen.getByRole('radio', { name: 'hot pink' }))

  expect(trigger().getAttribute('aria-expanded')).toBe('false')

  fireEvent.click(trigger())

  expect(checkedOptions(screen.getByRole('radiogroup', { name: 'accent' }))).toEqual(['hot pink'])
})

test('an arrow key in the Accent Select picks the next Accent and leaves the list open', () => {
  render(<Select />)

  fireEvent.click(trigger())
  fireEvent.keyDown(screen.getByRole('radio', { name: 'teal blue' }), { key: 'ArrowDown' })

  expect(checkedOptions(screen.getByRole('radiogroup', { name: 'accent' }))).toEqual(['yellow iris'])
  expect(trigger().getAttribute('aria-expanded')).toBe('true')
})
