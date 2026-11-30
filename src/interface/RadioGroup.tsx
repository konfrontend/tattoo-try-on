import type { ComponentProps, KeyboardEvent } from 'react'

const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

/**
 * A radio group with its keyboard: Tab stops once, on the checked option, or on the first when none is checked,
 * and an arrow key moves focus to the next or the previous option, round the ends, and picks it.
 */
export function RadioGroup<T>({
  label,
  vertical,
  className,
  options,
  value,
  onValueChange,
  onClick,
  option,
}: {
  label: string
  /** The options stack, as in the list of a Select. */
  vertical?: boolean
  className: string
  options: readonly T[]
  /** `undefined` while no option is checked. */
  value: T | undefined
  onValueChange: (value: T) => void
  /** A click on an option, or Enter or Space on it. A pick by an arrow key is not one. */
  onClick?: () => void
  /** What one option's button shows and how it is named. */
  option: (value: T) => Omit<ComponentProps<'button'>, 'role' | 'aria-checked' | 'tabIndex' | 'onClick'>
}) {
  const checked = options.indexOf(value as T)

  function step(event: KeyboardEvent<HTMLDivElement>) {
    const by = STEPS[event.key]
    const radios = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')]
    const from = radios.indexOf(event.target as HTMLElement)
    if (!by || from < 0) return
    event.preventDefault()
    const to = (from + by + radios.length) % radios.length
    radios[to].focus()
    onValueChange(options[to])
  }

  return (
    <div role="radiogroup" aria-label={label} aria-orientation={vertical ? 'vertical' : undefined} className={className} onKeyDown={step} onClick={onClick}>
      {options.map((each, index) => (
        <button
          key={index}
          {...option(each)}
          role="radio"
          aria-checked={index === checked}
          tabIndex={index === Math.max(checked, 0) ? 0 : -1}
          onClick={() => onValueChange(each)}
        />
      ))}
    </div>
  )
}
