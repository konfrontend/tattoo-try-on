import { useCallback, useState, useSyncExternalStore } from 'react'
import { createTryOn } from '../try-on'
import type { TryOn, TryOnOptions, TryOnSnapshot } from '../try-on'

const loading: TryOnSnapshot = { status: 'loading' }
const getLoading = () => loading
const subscribeNone = () => () => {}

/** Creates the Try-on on the canvas the returned ref is attached to. `options` are read once. */
export function useTryOn(options: TryOnOptions) {
  const [initial] = useState(options)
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

  const snapshot = useSyncExternalStore(tryOn?.subscribe ?? subscribeNone, tryOn?.getSnapshot ?? getLoading)
  return { ref, snapshot }
}
