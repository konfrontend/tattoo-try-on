import { expect, test } from 'vitest'
import { createTryOn } from '.'
import type { DollSet } from '.'

const dollSet: DollSet = { quads: 'quads.bin', joints: [], bodyTypes: [{ id: 'female', mesh: 'female.bin' }], bodyParts: [] }

test('reports unsupported when the browser can render neither WebGPU nor WebGL2', async () => {
  const noContext = { getContext: () => null }
  const canvas = { ...noContext, ownerDocument: { createElement: () => noContext } } as unknown as HTMLCanvasElement
  const tryOn = createTryOn(canvas, { dollSet, skinTone: '#a27a56', bodyPart: { id: 'torso', side: 'front' }, selectionColor: '#4a8a8c', background: '#000' })
  expect(tryOn.getSnapshot().status).toBe('loading')

  await new Promise<void>((resolve) => tryOn.subscribe(resolve))

  expect(tryOn.getSnapshot().status).toBe('unsupported')
})
