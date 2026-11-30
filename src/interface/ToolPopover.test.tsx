import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { ToolPopover } from './ToolPopover'

test("a popover's trigger reports expanded while open and not after it closes", () => {
  render(
    <ToolPopover label="body" side="bottom">
      <p>panel</p>
    </ToolPopover>,
  )
  const trigger = screen.getByRole('button', { name: 'body' })

  expect(trigger.getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByText('panel')).toBeNull()

  fireEvent.click(trigger)

  expect(trigger.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByRole('dialog').textContent).toBe('panel')

  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })

  expect(trigger.getAttribute('aria-expanded')).toBe('false')
})
