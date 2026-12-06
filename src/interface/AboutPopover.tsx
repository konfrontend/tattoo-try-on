import type { ReactNode } from 'react'
import { ToolPopover } from './ToolPopover'

function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline">
      {children}
    </a>
  )
}

/** Who made the app, behind its button in the page Strip. */
export function AboutPopover() {
  return (
    <ToolPopover label={<span className="sl-label">about</span>} side="bottom" align="start">
      <ul className="grid gap-gap">
        <li>
          Design and code by <Out href="https://github.com/konfrontend">Konstantin Dolbilov</Out>
        </li>
        <li>
          <Out href="https://www.instagram.com/hermit.tt/">Tattoo designs</Out> provided by <Out href="https://nataliiamusikhina.com">Nataliia Musikhina</Out>
        </li>
        <li>
          3D models generated using <Out href="https://static.makehumancommunity.org">MakeHuman</Out>
        </li>
      </ul>
    </ToolPopover>
  )
}
