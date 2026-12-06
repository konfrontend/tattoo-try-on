import type { ReactNode } from 'react'
import { ToolPopover } from './ToolPopover'

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline">
      {children}
    </a>
  )
}

/** Opens from its button in the page Strip. */
export function AboutPopover() {
  return (
    <ToolPopover label={<span className="sl-label">about</span>} side="bottom" align="start">
      <ul className="grid gap-gap">
        <li>
          Design and code by <ExternalLink href="https://github.com/konfrontend">Konstantin Dolbilov</ExternalLink>
        </li>
        <li>
          Tattoo designs provided by <ExternalLink href="https://nataliiamusikhina.com">Nataliia Musikhina</ExternalLink> (
          <ExternalLink href="https://www.instagram.com/hermit.tt/">instagram</ExternalLink>)
        </li>
        <li>
          3D models generated using <ExternalLink href="https://static.makehumancommunity.org">MakeHuman</ExternalLink>
        </li>
      </ul>
    </ToolPopover>
  )
}
