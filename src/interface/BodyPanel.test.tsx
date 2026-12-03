import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { expect, test } from 'vitest'
import type { BodyType } from '../try-on'
import { BodyPanel } from './BodyPanel'
import { checkedOptions } from './test-support'

const BODY_TYPES: BodyType[] = (['female', 'male'] as const).flatMap((sex) =>
  (['slim', 'regular', 'stout'] as const).map((build) => ({ id: `${sex}-${build}`, sex, build, mesh: '' })),
)

function Panel() {
  const [bodyType, setBodyType] = useState('female-regular')
  return <BodyPanel bodyTypes={BODY_TYPES} bodyType={bodyType} onBodyType={setBodyType} />
}

test('a pick of a sex checks it', () => {
  render(<Panel />)
  const sex = screen.getByRole('radiogroup', { name: 'sex' })

  expect(checkedOptions(sex)).toEqual(['female'])

  fireEvent.click(within(sex).getByRole('radio', { name: 'male' }))

  expect(checkedOptions(sex)).toEqual(['male'])
})
