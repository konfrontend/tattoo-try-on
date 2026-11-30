import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { ToolPopover } from './ToolPopover'

test("a popover's panel is named by its trigger", () => {
  render(
    <ToolPopover label="◐" name="opacity" side="bottom">
      <p>panel</p>
    </ToolPopover>,
  )

  fireEvent.click(screen.getByRole('button', { name: 'opacity' }))

  expect(screen.getByRole('dialog', { name: 'opacity' }).textContent).toBe('panel')
})
