import { useSyncExternalStore } from 'react'

/** Matches `--breakpoint-wide` in look.css. */
const WIDE = '(width >= 900px)'

function subscribe(listener: () => void) {
  const query = matchMedia(WIDE)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

/** Whether the layout is wide, for controls that move between places rather than only restyle. */
export function useWide() {
  return useSyncExternalStore(subscribe, () => matchMedia(WIDE).matches)
}
