import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, test } from 'vitest'
import { OpacityPopover } from './OpacityPopover'

function Opacity() {
  const [opacity, setOpacity] = useState(0.6)
  return <OpacityPopover opacity={opacity} onOpacity={setOpacity} />
}

test('a click on Opacity opens its slider, whose arrow keys change it a percent at a time and leave it open', () => {
  render(<Opacity />)
  const trigger = screen.getByRole('button', { name: 'opacity' })
  fireEvent.click(trigger)
  // Base UI hides the thumb until it has measured the line, which has no size without layout.
  const slider = screen.getByRole('slider', { hidden: true })

  expect(slider.getAttribute('aria-valuetext')).toBe('60%')

  fireEvent.keyDown(slider, { key: 'ArrowUp' })

  expect(slider.getAttribute('aria-valuetext')).toBe('61%')
  expect(trigger.getAttribute('aria-expanded')).toBe('true')
})
