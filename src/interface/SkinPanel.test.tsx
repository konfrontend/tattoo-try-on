import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { expect, test } from 'vitest'
import { SkinPanel } from './SkinPanel'
import { SKIN_TONE_SWATCHES } from './skinTone'
import { checkedOptions } from './test-support'

function Panel() {
  const [tone, setTone] = useState(SKIN_TONE_SWATCHES[0].tone)
  const [skinTexture, setSkinTexture] = useState(false)
  return <SkinPanel tone={tone} onTone={setTone} skinTexture={skinTexture} onSkinTexture={setSkinTexture} />
}

test('a pick of a Skin tone preset checks it', () => {
  render(<Panel />)
  const presets = screen.getByRole('radiogroup', { name: 'skin tone presets' })

  expect(checkedOptions(presets)).toEqual(['white'])

  fireEvent.click(within(presets).getByRole('radio', { name: 'black' }))

  expect(checkedOptions(presets)).toEqual(['black'])
})

test('Skin texture is a checkbox named by its visible label, and a click on the label toggles it', () => {
  render(<Panel />)
  const checkbox = screen.getByRole('checkbox', { name: 'skin texture' })

  expect(checkbox.getAttribute('aria-checked')).toBe('false')

  fireEvent.click(screen.getByText('skin texture'))

  expect(checkbox.getAttribute('aria-checked')).toBe('true')
})
