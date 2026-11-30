import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { SliderPopover } from './SliderPopover'
import { pressEnter } from './test-support'

function Strength() {
  const [value, setValue] = useState(60)
  return (
    <>
      <SliderPopover label="s" name="strength" side="bottom" value={value} min={10} max={100} valueText={(percent) => `${percent}%`} onValueChange={setValue} />
      <output>{value}</output>
    </>
  )
}

const trigger = () => screen.getByRole('button', { name: 'strength' })
// Base UI hides the thumb until it has measured the line, which has no size without layout.
const slider = () => screen.getByRole('slider', { hidden: true })
const strength = () => screen.getByRole('status').textContent
const mouse = { pointerType: 'mouse', pointerId: 1, button: 0 }
/** The click a mouse makes when it lets go of the trigger. */
const mouseClick = () => fireEvent.click(trigger(), { detail: 1 })

// happy-dom lays nothing out. A thumb 20px tall on a line 200px tall travels 180px over the 90 steps from 10 to 100: 2px a step.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.querySelector(':scope > input[type="range"]') ? 20 : 200
  })
  return () => vi.restoreAllMocks()
})

test('a mouse press on the trigger, a drag and a release change the value by the distance dragged and leave the panel closed', () => {
  render(<Strength />)

  fireEvent.pointerDown(trigger(), { ...mouse, clientY: 500 })

  expect(trigger().getAttribute('aria-expanded')).toBe('true')
  expect(slider().getAttribute('aria-valuetext')).toBe('60%')

  fireEvent.pointerMove(trigger(), { ...mouse, clientY: 460 })

  expect(slider().getAttribute('aria-valuetext')).toBe('80%')

  fireEvent.pointerUp(trigger(), { ...mouse, clientY: 460 })
  mouseClick()

  expect(trigger().getAttribute('aria-expanded')).toBe('false')
  expect(strength()).toBe('80')
})

test('a mouse press and release with no drag leaves the panel open', () => {
  render(<Strength />)

  fireEvent.pointerDown(trigger(), { ...mouse, clientY: 500 })
  fireEvent.pointerUp(trigger(), { ...mouse, clientY: 500 })
  mouseClick()

  expect(trigger().getAttribute('aria-expanded')).toBe('true')
  expect(slider().getAttribute('aria-valuetext')).toBe('60%')
})

test('Escape during a Scrub ends it: the pointer is let go, a later move changes nothing and the release leaves the panel closed', () => {
  render(<Strength />)

  fireEvent.pointerDown(trigger(), { ...mouse, clientY: 500 })
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })

  expect(trigger().getAttribute('aria-expanded')).toBe('false')
  expect(trigger().hasPointerCapture(mouse.pointerId)).toBe(false)

  fireEvent.pointerMove(trigger(), { ...mouse, clientY: 460 })
  fireEvent.pointerUp(trigger(), { ...mouse, clientY: 460 })
  mouseClick()

  expect(strength()).toBe('60')
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
})

test('a key press on the trigger closes a panel left open by a mouse press whose click never came', () => {
  render(<Strength />)

  fireEvent.pointerDown(trigger(), { ...mouse, clientY: 500 })
  fireEvent.pointerUp(trigger(), { ...mouse, clientY: 500 })
  pressEnter(trigger())

  expect(trigger().getAttribute('aria-expanded')).toBe('false')
})

test('the keyboard opens the panel, leaves it open and changes the value with the arrow keys', () => {
  render(<Strength />)

  pressEnter(trigger())

  expect(trigger().getAttribute('aria-expanded')).toBe('true')

  fireEvent.keyDown(slider(), { key: 'ArrowUp' })

  expect(slider().getAttribute('aria-valuetext')).toBe('61%')
})
