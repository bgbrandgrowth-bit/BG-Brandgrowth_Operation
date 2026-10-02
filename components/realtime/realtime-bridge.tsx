"use client"

import { useEffect } from "react"
import { getEchoClient } from "@/lib/echo-client"
import { apiClient } from "@/lib/api-client"

/**
 * Invisible component mounted once in the dashboard layout.
 *
 * Subscribes to the Reverb `data-updates` channel and bridges every
 * incoming DataChanged event into the `app:refresh` CustomEvent that
 * all useAutoRefresh hooks already listen for.
 *
 * IMPORTANT: clears the ApiClient cache before dispatching app:refresh
 * so every tab always fetches fresh data from the server — not stale cache.
 */
export function RealtimeBridge() {
  useEffect(() => {
    let cancelled = false

    getEchoClient().then((echo) => {
      if (!echo || cancelled) return

      // Global data-updates channel — broadcasts whenever ANY authenticated user
      // makes an API change (task assigned, deliverable updated, etc.)
      echo.channel("data-updates").listen(".DataChanged", () => {
        // Bust the cache first, then signal all useAutoRefresh hooks to reload
        apiClient.clearCache()
        window.dispatchEvent(new CustomEvent("app:refresh"))
      })
    })

    return () => {
      cancelled = true
      getEchoClient().then((echo) => {
        echo?.leave("data-updates")
      })
    }
  }, [])

  return null
}

