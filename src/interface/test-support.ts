/** The names of a radio group's checked options. */
export function checkedOptions(group: HTMLElement) {
  return [...group.querySelectorAll('[role="radio"][aria-checked="true"]')].map((option) => option.getAttribute('aria-label') ?? option.textContent)
}
