import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, test } from 'vitest'
import { AccentSelect } from './AccentPicker'
import type { Accent } from './AccentPicker'

function Select() {
  const [accent, setAccent] = useState<Accent>('teal-blue')
  return <AccentSelect accent={accent} onAccent={setAccent} />
}

test('the Accent Select closes on a pick, its trigger then names the picked Accent, and the list marks it when opened again', () => {
  render(<Select />)

  fireEvent.click(screen.getByRole('button', { name: 'teal blue' }))
  fireEvent.click(screen.getByRole('radio', { name: 'hot pink' }))

  const trigger = screen.getByRole('button', { name: 'hot pink' })
  expect(trigger.getAttribute('aria-expanded')).toBe('false')

  fireEvent.click(trigger)

  expect(screen.getAllByRole('radio', { checked: true }).map((option) => option.textContent)).toEqual(['hot pink'])
})
