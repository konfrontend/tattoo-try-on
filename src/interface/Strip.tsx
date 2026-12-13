import { Toolbar } from '@base-ui/react/toolbar'
import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'

const InStrip = createContext(false)

/** Whether a tool stands in a Strip, where it must be one of the toolbar's items to be reached by the arrow keys. */
export function useInStrip() {
  return useContext(InStrip)
}

/** A Strip of tools as a toolbar: one Tab stop, with the arrow keys along its axis moving between its tools. Its buttons are `Toolbar.Button`s. */
export function Strip({ label, vertical, className = '', children }: { label: string; vertical?: boolean; className?: string; children: ReactNode }) {
  return (
    <InStrip value>
      <Toolbar.Root aria-label={label} orientation={vertical ? 'vertical' : 'horizontal'} className={`sl-strip ${className}`}>
        {children}
      </Toolbar.Root>
    </InStrip>
  )
}
