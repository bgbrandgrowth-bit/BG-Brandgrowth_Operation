"use client"

import { usePathname } from "next/navigation"
import Link from "next/link"
import { useAuth } from "@/contexts/auth-context"
import { adminCategories, type AdminCategory, type NavItem } from "@/lib/navigation-config"
import { cn } from "@/lib/utils"
import { ShieldCheck, ChevronRight } from "lucide-react"
import { useRef, useEffect } from "react"

export function AdminTopNav() {
  const pathname = usePathname()
  const { hasAnyPermission, hasAnyRole } = useAuth()
  const tier2Ref = useRef<HTMLDivElement>(null)

  const isSuperAdmin = hasAnyRole(["admin", "super_admin"])

  const canSeeCategory = (cat: AdminCategory): boolean => {
    if (isSuperAdmin) return true
    if (!cat.permissions || cat.permissions.length === 0) return true
    return hasAnyPermission(cat.permissions)
  }

  const canSeeItem = (item: NavItem): boolean => {
    if (isSuperAdmin) return true
    if (!item.permissions || item.permissions.length === 0) return true
    return hasAnyPermission(item.permissions)
  }

  const visibleCategories = adminCategories.filter(canSeeCategory)

  const activeCategory = visibleCategories.find((cat) => {
    if (cat.id === "overview") return pathname === "/admin"
    return cat.items.some((item) => pathname === item.href || pathname.startsWith(item.href + "/"))
  }) ?? visibleCategories[0]

  const currentSubItems = activeCategory.items.filter(canSeeItem)
  const hasSubNav = activeCategory.id !== "overview" && currentSubItems.length > 1

  useEffect(() => {
    if (tier2Ref.current) {
      const activeTabEl = tier2Ref.current.querySelector('[data-active="true"]') as HTMLElement
      if (activeTabEl) {
        const container = tier2Ref.current
        const scrollLeft =
          activeTabEl.offsetLeft - container.offsetWidth / 2 + activeTabEl.offsetWidth / 2
        container.scrollTo({ left: Math.max(0, scrollLeft), behavior: "smooth" })
      }
    }
  }, [pathname])

  return (
    <header className="sticky top-0 z-30 w-full select-none bg-background/95 backdrop-blur-sm border-b border-border/60">

      {/* ═══ TIER 1: PRIMARY CATEGORY NAV ═══════════════════════════════════ */}
      <div className={cn(
        "flex items-stretch h-11 px-4 md:px-6",
        hasSubNav ? "border-b border-border/40" : ""
      )}>

        {/* ── Admin Brand ── */}
        <Link
          href="/admin"
          className="flex items-center gap-2 shrink-0 pr-4 mr-2 border-r border-border/40 hover:opacity-80 transition-opacity"
        >
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-white shadow-sm">
            <ShieldCheck className="w-3.5 h-3.5" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-[11.5px] font-extrabold tracking-wider text-foreground uppercase leading-none">Admin</span>
            <span className="text-[8.5px] text-muted-foreground/50 font-semibold tracking-widest uppercase leading-none mt-0.5">Console</span>
          </div>
        </Link>

        {/* ── Category Tabs ── */}
        <nav className="flex items-stretch flex-1 overflow-x-auto no-scrollbar">
          {visibleCategories.map((cat) => {
            const Icon = cat.icon
            const isCatActive = cat.id === activeCategory.id
            return (
              <Link
                key={cat.id}
                href={cat.defaultHref}
                title={cat.title}
                className={cn(
                  "relative flex items-center gap-1.5 px-3.5 h-full text-[12.5px] whitespace-nowrap transition-colors duration-150 shrink-0",
                  isCatActive
                    ? "text-primary font-semibold"
                    : "text-muted-foreground/70 hover:text-foreground font-medium"
                )}
              >
                {Icon && (
                  <Icon className={cn(
                    "w-3.5 h-3.5 shrink-0 transition-colors",
                    isCatActive ? "text-primary" : "text-muted-foreground/40"
                  )} />
                )}
                <span className="hidden sm:inline">{cat.title}</span>
                <span className="sm:hidden">{cat.shortTitle}</span>

                {/* Active indicator */}
                {isCatActive && (
                  <span className="absolute bottom-0 left-2 right-2 h-[2.5px] rounded-full bg-gradient-to-r from-primary/80 to-primary" />
                )}
              </Link>
            )
          })}
        </nav>

        {/* ── System Status ── */}
        <div className="hidden lg:flex items-center gap-2 shrink-0 pl-3 border-l border-border/30 ml-1">
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/8 border border-emerald-500/15">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] text-emerald-600 font-semibold tracking-wide">Live</span>
          </div>
          <span className="text-[10.5px] text-muted-foreground/40 font-medium">System Console</span>
        </div>
      </div>

      {/* ═══ TIER 2: SUB-PAGE NAV ════════════════════════════════════════════ */}
      {hasSubNav && (
        <div
          ref={tier2Ref}
          className="flex items-center h-9 px-4 md:px-6 bg-muted/20 overflow-x-auto no-scrollbar scroll-smooth"
        >
          {/* Breadcrumb prefix */}
          <div className="hidden md:flex items-center gap-1 mr-3 shrink-0">
            <span className="text-[9px] font-bold text-muted-foreground/35 uppercase tracking-[0.15em]">
              {activeCategory.shortTitle}
            </span>
            <ChevronRight className="w-3 h-3 text-muted-foreground/25" />
          </div>

          {/* Sub-tabs */}
          <div className="flex items-center gap-1">
            {currentSubItems.map((item) => {
              const Icon = item.icon
              const isSubActive =
                pathname === item.href ||
                (item.href !== "/admin" && pathname.startsWith(item.href + "/"))
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  data-active={isSubActive ? "true" : "false"}
                  title={item.title}
                  className={cn(
                    "relative flex items-center gap-1.5 px-3 h-7 rounded-lg text-[12px] whitespace-nowrap transition-all duration-150 shrink-0",
                    isSubActive
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50 font-medium"
                  )}
                >
                  {Icon && (
                    <Icon className={cn(
                      "w-3 h-3 shrink-0",
                      isSubActive ? "text-primary" : "text-muted-foreground/40"
                    )} />
                  )}
                  <span>{item.title}</span>
                </Link>
              )
            })}
          </div>
        </div>
      )}
    </header>
  )
}
