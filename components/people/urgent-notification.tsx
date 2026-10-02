"use client"

import { useState, useEffect } from "react"
import { remindersApi, Reminder } from "@/lib/reminders-api"
import { AlertTriangle, ShieldAlert, X } from "lucide-react"

/**
 * UrgentNotification
 *
 * Automatically shows a full-screen urgent popup for every published
 * `urgent`-type reminder that the current user hasn't acknowledged today.
 *
 * Multiple urgent reminders are shown one at a time (queue).
 * Acknowledgement is stored in localStorage keyed by reminder id + date,
 * so the same notice won't re-appear on refresh but will show again tomorrow
 * if the admin publishes a fresh one.
 */
export function UrgentNotification() {
  const [queue, setQueue] = useState<Reminder[]>([])

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      try {
        const resp = await remindersApi.listMine().catch(() => null)
        if (cancelled || !resp?.success || !Array.isArray(resp.data)) return

        const today = new Date().toDateString()

        const pending = resp.data.filter((r) => {
          if (r.type !== "urgent" || !r.is_active || !r.is_published) return false
          // Skip if already acknowledged today
          const key = `urgent_ack_${r.id}`
          return localStorage.getItem(key) !== today
        })

        if (pending.length > 0) setQueue(pending)
      } catch {
        // silently ignore — not critical
      }
    }

    // Defer until the browser is idle so urgent notices never compete with LCP
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number
    }
    if (win.requestIdleCallback) {
      win.requestIdleCallback(() => { if (!cancelled) run() }, { timeout: 4000 })
    } else {
      const t = setTimeout(run, 2500)
      return () => { cancelled = true; clearTimeout(t) }
    }

    return () => { cancelled = true }
  }, [])

  const acknowledge = (id: number) => {
    localStorage.setItem(`urgent_ack_${id}`, new Date().toDateString())
    setQueue((q) => q.filter((r) => r.id !== id))
  }

  // Show the first item in the queue; the rest wait their turn
  const current = queue[0] ?? null
  if (!current) return null

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-sm animate-in fade-in zoom-in-95 duration-200">

        {/* Remaining count badge */}
        {queue.length > 1 && (
          <div className="mb-2 flex justify-center">
            <span className="rounded-full bg-red-600 px-3 py-0.5 text-xs font-bold text-white shadow">
              {queue.length} urgent notices — {queue.length - 1} more after this
            </span>
          </div>
        )}

        <div className="rounded-2xl bg-white dark:bg-gray-950 shadow-2xl overflow-hidden border-2 border-red-500">

          {/* Pulsing red top stripe */}
          <div className="bg-gradient-to-r from-red-600 via-orange-500 to-red-600 px-5 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2.5 w-2.5 rounded-full bg-white animate-ping" />
              <span className="text-xs font-black tracking-[0.2em] text-white uppercase">
                Urgent Notice
              </span>
            </div>
            <span className="text-xs text-red-100 opacity-80">
              {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>

          {/* Main content */}
          <div className="p-6 flex flex-col items-center gap-5">

            {/* Icon with badge */}
            <div className="relative">
              <div className="h-20 w-20 rounded-full bg-red-100 dark:bg-red-900/40 flex items-center justify-center ring-4 ring-red-200 dark:ring-red-800">
                <ShieldAlert className="h-10 w-10 text-red-600 dark:text-red-400" />
              </div>
              <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[9px] font-black text-white shadow">
                !
              </span>
            </div>

            {/* URGENT pill */}
            <span className="rounded-full bg-red-600 px-4 py-0.5 text-xs font-black tracking-[0.18em] text-white shadow">
              ⚠ URGENT
            </span>

            {/* Title */}
            <div className="text-center space-y-1.5">
              <h2 className="text-xl font-black text-red-700 dark:text-red-400 uppercase leading-tight">
                {current.title}
              </h2>
              <div className="mx-auto h-0.5 w-12 rounded-full bg-red-300 dark:bg-red-700" />
            </div>

            {/* Body */}
            <p className="text-center text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
              {current.body}
            </p>

            {/* Scheduled info */}
            {current.scheduled_at && (
              <p className="text-xs text-gray-400">
                Issued: {new Date(current.scheduled_at).toLocaleString()}
              </p>
            )}

            {/* Warning bar */}
            <div className="w-full rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-4 py-2.5 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-500 shrink-0" />
              <p className="text-xs text-red-700 dark:text-red-300">
                This message requires your immediate attention. Please read carefully before acknowledging.
              </p>
            </div>

            {/* Acknowledge button */}
            <button
              onClick={() => acknowledge(current.id)}
              className="w-full rounded-xl bg-red-600 py-3 text-sm font-black tracking-wide text-white shadow-lg hover:bg-red-700 active:scale-[0.98] transition-transform uppercase"
            >
              I Acknowledge
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
