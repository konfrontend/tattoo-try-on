import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { expect, test } from 'vitest'
import type { SkyboxChoice } from '../skyboxes'
import { BackgroundPanel } from './BackgroundPanel'
import { color } from './color'

const SKYBOXES = ['clear-ocean', 'classic-land'].map((id) => ({ id, preview: `${id}.webp` }) as SkyboxChoice)

function Panel() {
  const [skybox, setSkybox] = useState<string | null>(null)
  return <BackgroundPanel skyboxes={SKYBOXES} skybox={skybox} onSkybox={setSkybox} color={color(200, 1, 1)} onColor={() => {}} />
}

function background() {
  return within(screen.getByRole('radiogroup', { name: 'background' }))
}

test('the Background choice is a radio group with one checked option, and a pick moves the checked state', () => {
  render(<Panel />)
  const checked = () =>
    background()
      .getAllByRole('radio', { checked: true })
      .map((option) => option.getAttribute('aria-label'))

  expect(background().getAllByRole('radio')).toHaveLength(3)
  expect(checked()).toEqual(['color'])

  fireEvent.click(background().getByRole('radio', { name: 'classic land' }))
  expect(checked()).toEqual(['classic land'])

  fireEvent.click(background().getByRole('radio', { name: 'color' }))
  expect(checked()).toEqual(['color'])
})

test('each Background choice shows its name as a tooltip', () => {
  render(<Panel />)

  expect(background().getByTitle('color')).toBe(background().getByRole('radio', { name: 'color' }))
  expect(background().getByTitle('clear ocean')).toBe(background().getByRole('radio', { name: 'clear ocean' }))
})

test('the Color picker shows only while the colour choice is picked', () => {
  render(<Panel />)
  expect(screen.queryByLabelText('hue')).not.toBeNull()

  fireEvent.click(background().getByRole('radio', { name: 'clear ocean' }))
  expect(screen.queryByLabelText('hue')).toBeNull()
})
