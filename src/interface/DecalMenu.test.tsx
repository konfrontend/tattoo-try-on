import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Box } from '../try-on'
import { DecalMenu } from './DecalMenu'

// happy-dom lays nothing out, so the canvas's top left is the window's.
const BOX: Box = { x: 100, y: 100, width: 50, height: 50 }
const ON = { clientX: 120, clientY: 120 }
const OFF = { clientX: 20, clientY: 20 }

const onDelete = vi.fn()
const canvas = () => screen.getByTestId('canvas')
const item = () => screen.queryByRole('menuitem', { name: 'delete' })
const hold = (time: number) => act(() => vi.advanceTimersByTime(time))

function menu(box: Box | null = BOX) {
  render(
    <DecalMenu boxRef={{ current: box }} onDelete={onDelete}>
      <canvas data-testid="canvas" />
    </DecalMenu>,
  )
  // As the Try-on does with a press on a Decal.
  canvas().addEventListener('pointerdown', (event) => event.stopImmediatePropagation())
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  onDelete.mockClear()
})

test('a right click on the Selected Decal offers Delete, which deletes it', () => {
  menu()
  fireEvent.contextMenu(canvas(), ON)
  hold(1)
  fireEvent.click(item()!)

  expect(onDelete).toHaveBeenCalledOnce()
})

test.each([
  ['away from the Selected Decal', BOX, OFF],
  ['with no Selected Decal', null, ON],
])('a right click %s offers nothing', (_, box, at) => {
  menu(box)
  fireEvent.contextMenu(canvas(), at)
  hold(1)

  expect(item()).toBeNull()
})

test('a long press on the Selected Decal offers Delete, and ends the gesture it began', () => {
  menu()
  const cancelled = vi.fn()
  canvas().addEventListener('pointercancel', cancelled)
  fireEvent.pointerDown(canvas(), { ...ON, pointerType: 'touch', pointerId: 7 })
  fireEvent.touchStart(canvas(), { touches: [ON] })

  hold(499)
  expect(item()).toBeNull()

  hold(2)
  expect(item()).not.toBeNull()
  expect(cancelled.mock.calls[0][0].pointerId).toBe(7)
})

test('a long press that the browser reports as a right click ends the gesture it began too', () => {
  menu()
  const cancelled = vi.fn()
  canvas().addEventListener('pointercancel', cancelled)
  fireEvent.pointerDown(canvas(), { ...ON, pointerType: 'touch', pointerId: 7 })
  fireEvent.contextMenu(canvas(), ON)
  hold(1)

  expect(item()).not.toBeNull()
  expect(cancelled.mock.calls[0][0].pointerId).toBe(7)
})

test('a press that moves is a drag, and offers nothing', () => {
  menu()
  fireEvent.touchStart(canvas(), { touches: [ON] })
  fireEvent.touchMove(canvas(), { touches: [{ clientX: 140, clientY: 120 }] })
  hold(1000)

  expect(item()).toBeNull()
})

test('a long press away from the Selected Decal offers nothing', () => {
  menu()
  fireEvent.touchStart(canvas(), { touches: [OFF] })
  hold(1000)

  expect(item()).toBeNull()
})
