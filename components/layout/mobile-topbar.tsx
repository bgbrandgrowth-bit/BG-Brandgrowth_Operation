"use client"

import { Menu, X } from "lucide-react"
import { useSidebar } from "./sidebar-provider"

/**
 * MobileTopBar – visible only on mobile (md:hidden).
 *
 * IMPORTANT: uses `sticky top-0` instead of `fixed` so that Next.js
 * layout-router's auto-scroll logic is NOT skipped on navigation.
 * (Next.js warns and skips scroll-to-top when it finds a `fixed` or
 * `sticky` element at the top of the scroll container.)
 *
 * The toggle button is a plain child of this sticky bar — no
 * standalone `position: fixed` button exists in the DOM.
 */
export function MobileTopBar() {
  const { isMobileOpen, setIsMobileOpen } = useSidebar()

  return (
    <div className="sticky top-0 z-50 flex h-14 items-center gap-3 border-b bg-card px-4 shadow-sm md:hidden">
      <button
        onClick={() => setIsMobileOpen(!isMobileOpen)}
        className="flex h-9 w-9 items-center justify-center rounded-lg border bg-background hover:bg-accent transition-colors shadow-sm"
        aria-label={isMobileOpen ? "Close menu" : "Open menu"}
      >
        {isMobileOpen ? (
          <X className="h-5 w-5" />
        ) : (
          <Menu className="h-5 w-5" />
        )}
      </button>
      <span className="text-sm font-semibold bg-gradient-to-r from-purple-600 via-pink-600 to-orange-600 bg-clip-text text-transparent">
        Brand Growth
      </span>
    </div>
  )
}
