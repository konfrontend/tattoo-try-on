import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { DesignsSnapshot } from '../designs'
import { DesignStrip } from './DesignStrip'

const DESIGNS: DesignsSnapshot = {
  demoSet: [{ id: 'ornaments', src: 'ornaments.png', ink: 'black' }],
  userSet: [{ id: 'user-1', name: 'my rose', src: 'blob:rose', ink: 'black' }],
  full: false,
}

function strip(props: Partial<Parameters<typeof DesignStrip>[0]> = {}) {
  return render(<DesignStrip designs={DESIGNS} disabled={false} full={false} onDesign={() => {}} onAdd={async () => ({ refused: [], skipped: 0 })} onReplace={async () => null} onRemove={() => {}} selected={false} onDelete={() => {}} {...props} />)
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
  expect(onDesign.mock.calls).toEqual([['ornaments'], ['user-1']])
})

test('a Design Tile cannot be used while no Decal can be added', () => {
  const onDesign = vi.fn()
  strip({ full: true, onDesign })

  const tile = screen.getByRole<HTMLButtonElement>('button', { name: 'ornaments' })
  fireEvent.click(tile)

  expect(tile.disabled).toBe(true)
  expect(onDesign).not.toHaveBeenCalled()
})

test('deleting a User set Design asks first, with plain buttons, and answers with the one used', async () => {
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

function pick(input: HTMLElement, ...names: string[]) {
  const files = names.map((name) => new File([], name, { type: 'image/png' }))
  fireEvent.change(input, { target: { files } })
  return files
}

test('adds every file picked, in pick order, and says which were refused and how many were skipped', async () => {
  const onAdd = vi.fn(async () => ({ refused: [{ name: 'photo.jpg', refusal: 'type' as const }], skipped: 2 }))
  const { container } = strip({ onAdd })

  const files = pick(container.querySelector('input[multiple]')!, 'rose.png', 'photo.jpg', 'skull.png', 'anchor.png')

  expect(onAdd).toHaveBeenCalledWith(files)
  const notice = await screen.findByRole('status')
  expect(notice.textContent).toContain('photo.jpg: png or webp only')
  expect(notice.textContent).toContain('2 skipped')
})

test('a User set Design can be replaced with one file, and a refused file says why', async () => {
  const onReplace = vi.fn(async () => 'decode' as const)
  const { container } = strip({ onReplace })

  fireEvent.click(screen.getByRole('button', { name: 'replace your my rose' }))
  const [file] = pick(container.querySelector('input:not([multiple])')!, 'rose v2.png')

  expect(onReplace).toHaveBeenCalledWith('user-1', file)
  expect((await screen.findByRole('status')).textContent).toBe("can't read this image")
  expect(screen.queryByRole('button', { name: 'replace ornaments' })).toBeNull()
})

test('a User set tile names its Design as text, never as markup', () => {
  strip({ designs: { ...DESIGNS, userSet: [{ id: 'user-2', name: '<img src=x onerror=alert(1)>', src: 'blob:x', ink: 'black' }] } })

  expect(screen.getByRole('button', { name: 'your <img src=x onerror=alert(1)>' })).toBeTruthy()
  expect(document.querySelector('img[src="x"]')).toBeNull()
})
