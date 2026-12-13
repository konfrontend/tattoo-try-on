import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { DesignsSnapshot } from '../designs'
import { DesignStrip } from './DesignStrip'

const DESIGNS: DesignsSnapshot = {
  demoSet: [{ id: 'ornaments', src: 'ornaments.png', ink: 'black' }],
  userSet: [{ id: 'user-1', name: 'my rose', src: 'blob:rose', ink: 'black' }],
  full: false,
}

type Props = Parameters<typeof DesignStrip>[0]

function props(overrides: Partial<Props> = {}): Props {
  return { designs: DESIGNS, disabled: false, full: false, onDesign() {}, onAdd: async () => ({ refused: [], skipped: 0 }), onReplace: async () => null, onDeleteDesign() {}, restored: Promise.resolve(), selected: false, onDelete() {}, ...overrides }
}

function strip(overrides: Partial<Props> = {}) {
  return render(<DesignStrip {...props(overrides)} />)
}

/** Lets the read-back User set settle, so the tab the load rule picks is open. */
async function loaded(overrides: Partial<Props> = {}) {
  const rendered = strip(overrides)
  await act(async () => {})
  return rendered
}

function openTab(name: 'demo' | 'yours') {
  fireEvent.click(screen.getByRole('tab', { name }))
}

function openTabName() {
  return screen.getByRole('tab', { selected: true }).textContent
}

function files(...names: string[]) {
  return names.map((name) => new File([], name, { type: 'image/png' }))
}

function pick(input: HTMLElement, ...names: string[]) {
  const picked = files(...names)
  fireEvent.change(input, { target: { files: picked } })
  return picked
}

function drop(target: Element, ...names: string[]) {
  const dropped = files(...names)
  fireEvent.drop(target, { dataTransfer: { files: dropped, types: ['Files'] } })
  return dropped
}

test('a Design Tile is a plain button that adds its Design and never reports a picked state', async () => {
  const onDesign = vi.fn()
  await loaded({ onDesign })

  for (const [tab, name] of [['demo', 'ornaments'], ['yours', 'your my rose'], ['yours', 'add designs']] as const) {
    openTab(tab)
    const tile = screen.getByRole('button', { name })
    fireEvent.click(tile)
    expect(tile.hasAttribute('aria-pressed')).toBe(false)
    expect(tile.hasAttribute('aria-checked')).toBe(false)
  }
  expect(onDesign.mock.calls).toEqual([['ornaments'], ['user-1']])
})

test('a Design Tile cannot be used while no Decal can be added', async () => {
  const onDesign = vi.fn()
  await loaded({ full: true, onDesign })
  openTab('demo')

  const tile = screen.getByRole<HTMLButtonElement>('button', { name: 'ornaments' })
  fireEvent.click(tile)

  expect(tile.disabled).toBe(true)
  expect(onDesign).not.toHaveBeenCalled()
})

test('deleting a User set Design asks first, with plain buttons, and answers with the one used', async () => {
  const answers: boolean[] = []
  await loaded({ onDeleteDesign: async (_, confirm) => void answers.push(await confirm()) })

  fireEvent.click(screen.getByRole('button', { name: 'remove your my rose' }))
  await screen.findByRole('alertdialog', { name: 'remove design' })
  const remove = screen.getByRole('button', { name: 'remove' })

  expect(remove.hasAttribute('aria-pressed')).toBe(false)

  fireEvent.click(remove)
  await vi.waitFor(() => expect(answers).toEqual([true]))
})

test('a Demo set Design has no remove or replace control', async () => {
  await loaded()
  openTab('demo')

  expect(screen.getByRole('button', { name: 'ornaments' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /^(remove|replace) / })).toBeNull()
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

test('adds every file picked, in pick order, and says which were refused and how many were skipped', async () => {
  const onAdd = vi.fn(async () => ({ refused: [{ name: 'photo.jpg', refusal: 'type' as const }], skipped: 2 }))
  const { container } = await loaded({ onAdd })

  const picked = pick(container.querySelector('input[multiple]')!, 'rose.png', 'photo.jpg', 'skull.png', 'anchor.png')

  expect(onAdd).toHaveBeenCalledWith(picked)
  const notice = await screen.findByRole('status')
  expect(notice.textContent).toContain('photo.jpg: png or webp only')
  expect(notice.textContent).toContain('2 skipped')
})

test('a User set Design can be replaced with one file, and a refused file says why', async () => {
  const onReplace = vi.fn(async () => 'decode' as const)
  const { container } = await loaded({ onReplace })

  fireEvent.click(screen.getByRole('button', { name: 'replace your my rose' }))
  const [file] = pick(container.querySelector('input:not([multiple])')!, 'rose v2.png')

  expect(onReplace).toHaveBeenCalledWith('user-1', file)
  expect((await screen.findByRole('status')).textContent).toBe("can't read this image")
})

test('a User set tile names its Design as text, never as markup', async () => {
  await loaded({ designs: { ...DESIGNS, userSet: [{ id: 'user-2', name: '<img src=x onerror=alert(1)>', src: 'blob:x', ink: 'black' }] } })

  expect(screen.getByRole('button', { name: 'your <img src=x onerror=alert(1)>' })).toBeTruthy()
  expect(document.querySelector('img[src="x"]')).toBeNull()
})

test('the Design sets are two tabs, each showing its own panel', async () => {
  await loaded()

  const tablist = screen.getByRole('tablist', { name: 'design sets' })
  const [demo, yours] = screen.getAllByRole('tab')
  expect(tablist.contains(demo)).toBe(true)
  expect([demo.textContent, yours.textContent]).toEqual(['demo', 'yours'])

  fireEvent.click(demo)

  expect(demo.getAttribute('aria-selected')).toBe('true')
  expect(yours.getAttribute('aria-selected')).toBe('false')
  const panel = screen.getByRole('tabpanel')
  expect(panel.getAttribute('aria-labelledby')).toBe(demo.id)
  expect(demo.getAttribute('aria-controls')).toBe(panel.id)
  expect(screen.getByRole('button', { name: 'ornaments' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'your my rose' })).toBeNull()
})

test('the arrow keys move between the tabs, round the ends, and open the one reached; only the open tab is a Tab stop', async () => {
  await loaded({ designs: { ...DESIGNS, userSet: [] } })
  const [demo, yours] = screen.getAllByRole('tab')
  expect([demo.tabIndex, yours.tabIndex]).toEqual([0, -1])

  fireEvent.keyDown(demo, { key: 'ArrowRight' })
  expect(openTabName()).toBe('yours')
  expect(document.activeElement).toBe(yours)
  expect([demo.tabIndex, yours.tabIndex]).toEqual([-1, 0])

  fireEvent.keyDown(yours, { key: 'ArrowRight' })
  expect(openTabName()).toBe('demo')
  expect(document.activeElement).toBe(demo)

  fireEvent.keyDown(demo, { key: 'End' })
  expect(openTabName()).toBe('yours')
  fireEvent.keyDown(yours, { key: 'Home' })
  expect(openTabName()).toBe('demo')
})

test('opens on "yours" once the User set is read back and holds a Design', async () => {
  let restore!: () => void
  const restored = new Promise<void>((resolve) => (restore = resolve))
  const { rerender } = strip({ designs: { ...DESIGNS, userSet: [] }, restored })

  expect(openTabName()).toBe('demo')

  rerender(<DesignStrip {...props({ restored })} />)
  await act(async () => restore())

  expect(openTabName()).toBe('yours')
})

test('opens on "demo" when the User set read back is empty', async () => {
  await loaded({ designs: { ...DESIGNS, userSet: [] } })
  expect(openTabName()).toBe('demo')
})

test('"add" is the first tile in "yours" only, and is disabled while the User set is full', async () => {
  await loaded({ designs: { ...DESIGNS, full: true } })

  const panel = screen.getByRole('tabpanel')
  const add = screen.getByRole<HTMLButtonElement>('button', { name: 'add designs' })
  expect(panel.querySelector('button')).toBe(add)
  expect(add.disabled).toBe(true)

  openTab('demo')
  expect(screen.queryByRole('button', { name: 'add designs' })).toBeNull()
})

test('a full User set says to remove a Design first', async () => {
  await loaded({ designs: { ...DESIGNS, full: true } })

  expect(screen.getByRole('status').textContent).toBe('10 designs: remove one first')
})

test('files dropped onto the strip from "demo" are added, with the notice, and "yours" opens', async () => {
  const onAdd = vi.fn(async () => ({ refused: [], skipped: 1 }))
  await loaded({ designs: { ...DESIGNS, userSet: [] }, onAdd })

  const dropped = drop(screen.getByRole('tablist'), 'rose.png', 'skull.png')

  expect(onAdd).toHaveBeenCalledWith(dropped)
  expect((await screen.findByRole('status')).textContent).toBe('1 skipped: 10 max')
  expect(openTabName()).toBe('yours')
})

test('files dropped onto the canvas are added', async () => {
  const onAdd = vi.fn(async () => ({ refused: [], skipped: 0 }))
  const canvas = document.body.appendChild(document.createElement('div'))
  await loaded({ designs: { ...DESIGNS, userSet: [] }, onAdd, dropOn: { current: canvas } })

  const dropped = drop(canvas, 'rose.png')

  await vi.waitFor(() => expect(openTabName()).toBe('yours'))
  expect(onAdd).toHaveBeenCalledWith(dropped)
  canvas.remove()
})

test('"yours" opens even when every file dropped is refused', async () => {
  await loaded({ designs: { ...DESIGNS, userSet: [] }, onAdd: async () => ({ refused: [{ name: 'photo.jpg', refusal: 'type' }], skipped: 0 }) })

  drop(screen.getByRole('tablist'), 'photo.jpg')

  expect((await screen.findByRole('status')).textContent).toBe('photo.jpg: png or webp only')
  expect(openTabName()).toBe('yours')
})

test('the "?" panel links to the artist of the Demo set on "demo" only', async () => {
  await loaded()
  fireEvent.click(screen.getByRole('button', { name: 'about these designs' }))
  const panel = screen.getByRole('dialog', { name: 'about these designs' })

  expect(panel.querySelector('a')).toBeNull()

  openTab('demo')

  expect(panel.querySelector('a')).toBeTruthy()
})
