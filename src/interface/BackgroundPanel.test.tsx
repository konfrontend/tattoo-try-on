import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { expect, test } from 'vitest'
import type { SkyboxChoice } from '../skyboxes'
import { BackgroundPanel } from './BackgroundPanel'
import { color } from './color'
import { checkedOptions } from './test-support'

const SKYBOXES = ['clear-ocean', 'classic-land'].map((id) => ({ id, preview: `${id}.webp` }) as SkyboxChoice)

function Panel() {
  const [skybox, setSkybox] = useState<string | null>(null)
  return <BackgroundPanel skyboxes={SKYBOXES} skybox={skybox} onSkybox={setSkybox} color={color(200, 1, 1)} onColor={() => {}} />
}

function background() {
  return within(screen.getByRole('radiogroup', { name: 'background' }))
}

const checked = () => checkedOptions(screen.getByRole('radiogroup', { name: 'background' }))

test('a pick of a Skybox checks it, and a pick of the colour checks the colour again', () => {
  render(<Panel />)

  expect(checked()).toEqual(['color'])

  fireEvent.click(background().getByRole('radio', { name: 'classic land' }))
  expect(checked()).toEqual(['classic land'])

  fireEvent.click(background().getByRole('radio', { name: 'color' }))
  expect(checked()).toEqual(['color'])
})

test('a radio group has one tab stop, on its checked option, and an arrow key moves focus and the pick together, round the ends', () => {
  render(<Panel />)
  const tabStops = () =>
    background()
      .getAllByRole('radio')
      .filter((option) => option.tabIndex === 0)
      .map((option) => option.getAttribute('aria-label'))
  const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key })

  expect(tabStops()).toEqual(['color'])

  background().getByRole('radio', { name: 'color' }).focus()
  press('ArrowLeft')

  expect(document.activeElement).toBe(background().getByRole('radio', { name: 'classic land' }))
  expect(checked()).toEqual(['classic land'])
  expect(tabStops()).toEqual(['classic land'])

  press('ArrowRight')

  expect(document.activeElement).toBe(background().getByRole('radio', { name: 'color' }))
  expect(checked()).toEqual(['color'])

  press('ArrowDown')

  expect(checked()).toEqual(['clear ocean'])

  press('ArrowUp')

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
