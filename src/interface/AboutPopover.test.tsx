import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { AboutPopover } from './AboutPopover'

test('about lists who made the app, each credit linking out in a new tab', () => {
  render(<AboutPopover />)

  fireEvent.click(screen.getByRole('button', { name: 'about' }))
  const panel = screen.getByRole('dialog', { name: 'about' })

  expect(within(panel).getAllByRole('listitem').map((line) => line.textContent)).toEqual([
    'Design and code by Konstantin Dolbilov',
    'Tattoo designs provided by Nataliia Musikhina (instagram)',
    '3D models generated using MakeHuman',
  ])
  const links = within(panel).getAllByRole('link')
  expect(links.map((link) => link.getAttribute('href'))).toEqual([
    'https://github.com/konfrontend',
    'https://nataliiamusikhina.com',
    'https://www.instagram.com/hermit.tt/',
    'https://static.makehumancommunity.org',
  ])
  for (const link of links) {
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  }
})
