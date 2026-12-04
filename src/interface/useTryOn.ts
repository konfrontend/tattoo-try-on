import { useCallback, useState, useSyncExternalStore } from 'react'
import { createTryOn } from '../try-on'
import type { TryOn, TryOnOptions, TryOnSnapshot } from '../try-on'

const getNone = () => null
const subscribeNone = () => () => {}

/** Creates the Try-on on the canvas the returned ref is attached to. `options` are read once. */
export function useTryOn(options: TryOnOptions) {
  const [initial] = useState(options)
  const [loading] = useState<TryOnSnapshot>(() => ({
    status: 'loading',
    bodyType: options.bodyType,
    nextBodyType: null,
    skinTone: options.skinTone,
    skinTexture: options.skinTexture,
    bodyPart: options.bodyPart,
    background: options.background,
    skybox: null,
    nextSkybox: options.skybox ?? null,
    decals: [],
    full: false,
    selectedId: null,
    gestureLock: false,
  }))
  const [tryOn, setTryOn] = useState<TryOn | null>(null)

  const ref = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (!canvas) return
      const handle = createTryOn(canvas, initial)
      setTryOn(handle)
      return () => {
        handle.dispose()
        setTryOn(null)
      }
    },
    [initial],
  )

  const snapshot = useSyncExternalStore(tryOn?.subscribe ?? subscribeNone, tryOn?.getSnapshot ?? getNone) ?? loading
  return { ref, snapshot, tryOn }
}
