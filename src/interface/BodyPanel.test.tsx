import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { expect, test } from 'vitest'
import type { BodyType } from '../try-on'
import { BodyPanel } from './BodyPanel'
import { SKIN_TONE_SWATCHES } from './skinTone'

const BODY_TYPES: BodyType[] = (['female', 'male'] as const).flatMap((sex) =>
  (['slim', 'regular', 'stout'] as const).map((build) => ({ id: `${sex}-${build}`, sex, build, mesh: '' })),
)

function Panel() {
  const [bodyType, setBodyType] = useState('female-regular')
  return (
    <BodyPanel
      bodyTypes={BODY_TYPES}
      bodyType={bodyType}
      onBodyType={setBodyType}
      tone={SKIN_TONE_SWATCHES[0].tone}
      onTone={() => {}}
      skinTexture={false}
      onSkinTexture={() => {}}
    />
  )
}

test('the sex choice is a radio group with one checked option, and a pick moves the checked state', () => {
  render(<Panel />)
  const sex = within(screen.getByRole('radiogroup', { name: 'sex' }))
  const checked = () => sex.getAllByRole('radio', { checked: true }).map((option) => option.getAttribute('aria-label'))

  expect(sex.getAllByRole('radio')).toHaveLength(2)
  expect(checked()).toEqual(['female'])

  fireEvent.click(sex.getByRole('radio', { name: 'male' }))

  expect(checked()).toEqual(['male'])
})
