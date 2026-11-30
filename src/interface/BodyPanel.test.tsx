import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { expect, test } from 'vitest'
import type { BodyType } from '../try-on'
import { BodyPanel } from './BodyPanel'
import { SKIN_TONE_SWATCHES } from './skinTone'
import { checkedOptions } from './test-support'

const BODY_TYPES: BodyType[] = (['female', 'male'] as const).flatMap((sex) =>
  (['slim', 'regular', 'stout'] as const).map((build) => ({ id: `${sex}-${build}`, sex, build, mesh: '' })),
)

function Panel() {
  const [bodyType, setBodyType] = useState('female-regular')
  const [tone, setTone] = useState(SKIN_TONE_SWATCHES[0].tone)
  const [skinTexture, setSkinTexture] = useState(false)
  return (
    <BodyPanel
      bodyTypes={BODY_TYPES}
      bodyType={bodyType}
      onBodyType={setBodyType}
      tone={tone}
      onTone={setTone}
      skinTexture={skinTexture}
      onSkinTexture={setSkinTexture}
    />
  )
}

test('a pick of a sex checks it', () => {
  render(<Panel />)
  const sex = screen.getByRole('radiogroup', { name: 'sex' })

  expect(checkedOptions(sex)).toEqual(['female'])

  fireEvent.click(within(sex).getByRole('radio', { name: 'male' }))

  expect(checkedOptions(sex)).toEqual(['male'])
})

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
