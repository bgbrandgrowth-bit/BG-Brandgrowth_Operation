import { useEffect, useRef, useCallback } from 'react'

/**
 * useAutoRefresh
 *
 * Adds live-update behaviour to any page that has a loadData function.
 *
 * Features:
 *  - Polls at `intervalMs` in the background (silent, no loading spinner)
 *  - Re-fetches immediately when the user comes back to the tab (via app:refresh)
 *  - Re-fetches when the device reconnects to the internet (via app:refresh)
 *  - Cancels all timers and listeners on unmount (no memory leaks)
 *
 * Usage:
 *   useAutoRefresh(loadData, 30_000) // poll every 30 s
 *   useAutoRefresh(loadData)         // visibility/online only, no polling
 */
export function useAutoRefresh(
  loadData: (background?: boolean) => void,
  intervalMs?: number
) {
  // Keep a stable ref so the effect never closes over a stale copy
  const loadRef = useRef(loadData)
  useEffect(() => { loadRef.current = loadData })

  const refresh = useCallback(() => {
    loadRef.current(true)
  }, [])

  useEffect(() => {
    // ── App-level refresh event (fired by ApiClient on visibilitychange / online) ──
    const onAppRefresh = () => refresh()
    window.addEventListener('app:refresh', onAppRefresh)

    // ── Optional polling ──
    let timer: ReturnType<typeof setInterval> | undefined
    if (intervalMs && intervalMs > 0) {
      timer = setInterval(refresh, intervalMs)
    }

    return () => {
      window.removeEventListener('app:refresh', onAppRefresh)
      if (timer !== undefined) clearInterval(timer)
    }
  }, [intervalMs, refresh])
}
