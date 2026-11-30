import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, test } from 'vitest'
import { SliderPopover } from './SliderPopover'

function Strength() {
  const [value, setValue] = useState(60)
  return <SliderPopover label="s" name="strength" side="bottom" value={value} min={10} max={100} valueText={(percent) => `${percent}%`} onValueChange={setValue} />
}

const trigger = () => screen.getByRole('button', { name: 'strength' })
// Base UI hides the thumb until it has measured the line, which has no size without layout.
const slider = () => screen.getByRole('slider', { hidden: true })
const mouse = { pointerType: 'mouse', pointerId: 1, button: 0 }

test('a mouse press on the trigger, a drag and a release change the value within its range and leave the panel closed', () => {
  render(<Strength />)

  fireEvent.pointerDown(trigger(), { ...mouse, clientY: 500 })

  expect(trigger().getAttribute('aria-expanded')).toBe('true')
  expect(slider().getAttribute('aria-valuetext')).toBe('60%')

  fireEvent.pointerMove(trigger(), { ...mouse, clientY: 5000 })

  expect(slider().getAttribute('aria-valuetext')).toBe('10%')

  fireEvent.pointerUp(trigger(), { ...mouse, clientY: 5000 })
  fireEvent.click(trigger())

  expect(trigger().getAttribute('aria-expanded')).toBe('false')
})

test('a mouse press and release with no drag leaves the panel open', () => {
  render(<Strength />)

  fireEvent.pointerDown(trigger(), { ...mouse, clientY: 500 })
  fireEvent.pointerUp(trigger(), { ...mouse, clientY: 500 })
  fireEvent.click(trigger())

  expect(trigger().getAttribute('aria-expanded')).toBe('true')
  expect(slider().getAttribute('aria-valuetext')).toBe('60%')
})

test('the keyboard opens the panel, leaves it open and changes the value with the arrow keys', () => {
  render(<Strength />)

  fireEvent.click(trigger())

  expect(trigger().getAttribute('aria-expanded')).toBe('true')

  fireEvent.keyDown(slider(), { key: 'ArrowUp' })

  expect(slider().getAttribute('aria-valuetext')).toBe('61%')
})
