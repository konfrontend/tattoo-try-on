import type { KeyboardEvent } from 'react'
import './Tabs.css'

/** Tabs in a Strip. Arrows move along the tabs' axis, round the ends, and open the tab reached; only the open tab is a Tab stop. */
export function Tabs<T extends string>({
  label,
  tabs,
  open,
  onOpen,
  vertical,
  tabId,
  panelId,
}: {
  label: string
  tabs: readonly T[]
  open: T
  onOpen: (tab: T) => void
  vertical: boolean
  tabId: (tab: T) => string
  panelId: (tab: T) => string
}) {
  function step(event: KeyboardEvent) {
    const keys: Record<string, number> = vertical ? { ArrowUp: -1, ArrowDown: 1 } : { ArrowLeft: -1, ArrowRight: 1 }
    const last = tabs.length - 1
    const by = keys[event.key]
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? last : by ? (tabs.indexOf(open) + by + tabs.length) % tabs.length : null
    if (index === null) return
    event.preventDefault()
    const next = tabs[index]
    onOpen(next)
    document.getElementById(tabId(next))?.focus()
  }

  return (
    <div role="tablist" aria-label={label} aria-orientation={vertical ? 'vertical' : undefined} className="sl-strip tabs" onKeyDown={step}>
      {tabs.map((tab) => (
        <button
          key={tab}
          role="tab"
          id={tabId(tab)}
          aria-controls={panelId(tab)}
          aria-selected={open === tab}
          tabIndex={open === tab ? 0 : -1}
          className="sl-button"
          onClick={() => onOpen(tab)}
        >
          <span className="sl-label">{tab}</span>
        </button>
      ))}
    </div>
  )
}
