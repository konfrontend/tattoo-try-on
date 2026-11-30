import { fireEvent } from '@testing-library/react'

/** Enter on a button as a browser handles it: happy-dom dispatches the key and leaves out the click that the key makes. */
export function pressEnter(button: HTMLElement) {
  button.focus()
  fireEvent.keyDown(button, { key: 'Enter' })
  fireEvent.click(button, { detail: 0 })
  fireEvent.keyUp(button, { key: 'Enter' })
}

/** The names of a radio group's checked options. */
export function checkedOptions(group: HTMLElement) {
  return [...group.querySelectorAll('[role="radio"][aria-checked="true"]')].map((option) => option.getAttribute('aria-label') ?? option.textContent)
}
