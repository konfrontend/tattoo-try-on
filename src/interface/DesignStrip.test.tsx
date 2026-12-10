import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { DesignsSnapshot } from '../designs'
import { DesignStrip } from './DesignStrip'

const DESIGNS: DesignsSnapshot = {
  tiles: [
    { id: 'my-rose', src: 'my-rose.png', ink: 'black', upload: true },
    { id: 'ornaments', src: 'ornaments.png', ink: 'black', upload: false },
  ],
  full: false,
}

function strip(props: Partial<Parameters<typeof DesignStrip>[0]> = {}) {
  return render(<DesignStrip designs={DESIGNS} disabled={false} full={false} onDesign={() => {}} onUpload={async () => null} onRemove={() => {}} selected={false} onDelete={() => {}} {...props} />)
}

test('a Design Tile is a plain button that adds its Design and never reports a picked state', () => {
  const onDesign = vi.fn()
  strip({ onDesign })

  for (const name of ['ornaments', 'your my rose', 'upload a design']) {
    const tile = screen.getByRole('button', { name })
    fireEvent.click(tile)
    expect(tile.hasAttribute('aria-pressed')).toBe(false)
    expect(tile.hasAttribute('aria-checked')).toBe(false)
  }
  expect(onDesign.mock.calls).toEqual([['ornaments'], ['my-rose']])
})

test('a Design Tile cannot be used while no Decal can be added', () => {
  const onDesign = vi.fn()
  strip({ full: true, onDesign })

  const tile = screen.getByRole<HTMLButtonElement>('button', { name: 'ornaments' })
  fireEvent.click(tile)

  expect(tile.disabled).toBe(true)
  expect(onDesign).not.toHaveBeenCalled()
})

test('removing an upload asks first, with plain buttons, and answers with the one used', async () => {
  const answers: boolean[] = []
  strip({ onRemove: async (_, confirm) => void answers.push(await confirm()) })

  fireEvent.click(screen.getByRole('button', { name: 'remove your my rose' }))
  await screen.findByRole('alertdialog', { name: 'remove upload' })
  const remove = screen.getByRole('button', { name: 'remove' })

  expect(remove.hasAttribute('aria-pressed')).toBe(false)

  fireEvent.click(remove)
  await vi.waitFor(() => expect(answers).toEqual([true]))
})

test('a Demo set Design has no remove control', () => {
  strip()

  expect(screen.queryByRole('button', { name: 'remove ornaments' })).toBeNull()
  expect(screen.getByRole('button', { name: 'remove your my rose' })).toBeTruthy()
})

test('Delete is offered only with a Selected Decal, and deletes it', () => {
  const onDelete = vi.fn()
  const { unmount } = strip({ onDelete })

  expect(screen.queryByRole('button', { name: 'delete the selected design' })).toBeNull()

  unmount()
  strip({ onDelete, selected: true })
  fireEvent.click(screen.getByRole('button', { name: 'delete the selected design' }))

  expect(onDelete).toHaveBeenCalledOnce()
})

test('Delete is left out without onDelete, even with a Selected Decal', () => {
  strip({ onDelete: undefined, selected: true })

  expect(screen.queryByRole('button', { name: 'delete the selected design', hidden: true })).toBeNull()
})
