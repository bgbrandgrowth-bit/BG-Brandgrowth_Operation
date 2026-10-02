"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import {
  Search, X, LogOut, Sun, Moon,
  ChevronDown, ChevronRight, PanelLeftClose, PanelLeft,
  Sparkles, Settings, ArrowUpRight,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { appConfirm } from "@/lib/app-dialog"
import { Button } from "@/components/ui/button"
import { useSidebar } from "./sidebar-provider"
import { useAuth } from "@/contexts/auth-context"
import { useAlerts } from "@/contexts/alerts-context"
import { NotificationButton } from "./notification-button"
import { API_URL } from "@/lib/config"

import { navigation, NavItem } from "@/lib/navigation-config"

// Section grouping definition
const NAV_SECTIONS: { label: string; hrefs: string[] }[] = [
  { label: "OVERVIEW",   hrefs: ["/", "/work/myday"] },
  { label: "OPERATIONS", hrefs: ["/people", "/crm", "/work/contracts", "/work/my-work", "/training"] },
  { label: "MANAGEMENT", hrefs: ["/finance", "/reports", "/admin"] },
]

export function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { isCollapsed, setIsCollapsed, isMobileOpen, setIsMobileOpen } = useSidebar()
  const { user, logout, hasAnyPermission } = useAuth()
  const { alerts } = useAlerts()
  const { resolvedTheme, setTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const [expandedItems, setExpandedItems] = useState<string[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [isClient, setIsClient] = useState(false)

  /** Returns true when the user is allowed to see this nav item */
  const canSee = (item: NavItem): boolean => {
    if (!item.permissions || item.permissions.length === 0) return true
    return hasAnyPermission(item.permissions)
  }

  /** Remove section headers that have no visible actionable item under them. */
  const pruneOrphanHeaders = (items: NavItem[]): NavItem[] => {
    const pruned: NavItem[] = []

    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      if (item.type !== "header") {
        pruned.push(item)
        continue
      }

      let hasVisibleSectionItem = false
      for (let j = i + 1; j < items.length; j++) {
        if (items[j].type === "header") break
        hasVisibleSectionItem = true
        break
      }

      if (hasVisibleSectionItem) {
        pruned.push(item)
      }
    }

    return pruned
  }

  /** Recursively build the filtered navigation tree based on the user's permissions. */
  const filterNavItems = (items: NavItem[]): NavItem[] => {
    const filtered = items.flatMap((item) => {
      if (!canSee(item)) return []

      if (!item.children) return [item]

      const visibleChildren = pruneOrphanHeaders(filterNavItems(item.children))
      if (visibleChildren.length === 0) return []

      return [{ ...item, children: visibleChildren }]
    })

    return pruneOrphanHeaders(filtered)
  }

  const filteredNav: NavItem[] = useMemo(() => filterNavItems(navigation), [user])

  // Filtered by search query if any
  const displayedNav: NavItem[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return filteredNav

    return filteredNav.filter((item) => {
      const matchParent = item.title.toLowerCase().includes(q)
      const matchChildren = item.children?.some((child) =>
        child.title.toLowerCase().includes(q)
      )
      return matchParent || matchChildren
    })
  }, [filteredNav, searchQuery])

  const handleLogout = async () => {
    if (await appConfirm("Are you sure you want to logout?")) {
      await logout()
    }
  }

  const getUserInitials = () => {
    if (!user) return "U"
    return user.name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }

  const getAvatarUrl = () => {
    const url = user?.avatar || user?.avatar_url
    if (!url) return null

    if (url.startsWith("http") && !url.includes("localhost") && !url.includes("127.0.0.1")) {
      const storageMatch = url.indexOf("/storage/")
      if (storageMatch === -1) return url
    }

    let path = url
    const storageIndex = url.indexOf("/storage/")
    if (storageIndex !== -1) {
      path = url.substring(storageIndex + "/storage/".length)
    } else if (url.startsWith("storage/")) {
      path = url.substring("storage/".length)
    }

    const baseUrl = API_URL.replace(/\/$/, "")
    return `${baseUrl}/storage/${path}`
  }

  // Load from localStorage after mount (client-side only)
  useEffect(() => {
    setIsClient(true)
    const saved = localStorage.getItem("sidebar-expanded")
    if (saved) {
      try {
        setExpandedItems(JSON.parse(saved))
      } catch {
        setExpandedItems([])
      }
    }
  }, [])

  // Save to localStorage whenever expandedItems changes
  useEffect(() => {
    if (isClient) {
      localStorage.setItem("sidebar-expanded", JSON.stringify(expandedItems))
    }
  }, [expandedItems, isClient])

  // Auto-expand menu containing current page
  useEffect(() => {
    if (!isClient) return

    const currentMenu = filteredNav.find((item) =>
      item.children &&
      item.children.some(
        (child) => pathname === child.href || pathname?.startsWith(child.href + "/")
      )
    )
    if (currentMenu) {
      setExpandedItems((prev) => {
        if (!prev.includes(currentMenu.href)) {
          return [...prev, currentMenu.href]
        }
        return prev
      })
    }
  }, [pathname, isClient, filteredNav])

  const toggleExpanded = (href: string) => {
    setExpandedItems((prev) => {
      if (prev.includes(href)) {
        return prev.filter((item) => item !== href)
      } else {
        return [...prev, href]
      }
    })
  }

  const isActive = (href: string, item?: NavItem) => {
    if (pathname === href) return true
    if (item?.children && item.children.length > 0) {
      return item.children.some(
        (child) => pathname === child.href || pathname?.startsWith(child.href + "/")
      )
    }
    if (href === "/") return false
    return pathname?.startsWith(href + "/")
  }

  const handleNavClick = () => {
    if (isMobileOpen) {
      setIsMobileOpen(false)
    }
  }

  const renderAlertBadge = (
    count: number,
    meta: { severity: "error" | "warning" | "info"; signal: string; id?: string } | null,
    size: "sm" | "md" = "md",
    fallback?: string | null
  ) => {
    if (count <= 0) {
      if (!fallback) return null
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-muted/60 text-muted-foreground border border-border/40">
          {fallback}
        </span>
      )
    }

    const countText = count > 99 ? "99+" : String(count)
    const isError = meta?.severity === "error" || meta?.signal === "overdue"
    const isWarning = meta?.severity === "warning" || meta?.signal === "today" || meta?.signal === "unassigned"

    const colorClasses = isError
      ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25"
      : isWarning
      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25"
      : "bg-primary/10 text-primary border-primary/25"

    return (
      <span
        className={cn(
          "sidebar-badge-num inline-flex items-center justify-center font-extrabold tabular-nums border shadow-2xs leading-none select-none",
          size === "sm"
            ? "px-1.5 py-0.5 rounded-md text-[9.5px]"
            : "px-2 py-0.5 rounded-full text-[10.5px]",
          colorClasses
        )}
        title={meta?.id ?? meta?.signal ?? ""}
      >
        {countText}
      </span>
    )
  }

  // Renders badge(s): sleek dual pill for work total | inbox total
  const renderAllBadges = (
    href: string,
    size: "sm" | "md" = "md",
    isParent = false,
    fallback?: string | null,
    itemChildren?: NavItem[]
  ) => {
    const INBOX_IDS = new Set([
      "work_new_requests",
      "work_inbox_not_converted",
      "my_work_inbox_unaccepted",
      "my_work_new_assignments",
    ])

    const allMatched = alerts.filter((a) => {
      if (a.href === href) return true
      if (isParent) {
        if (itemChildren && itemChildren.length > 0) {
          return itemChildren.some(
            (c) => a.href === c.href || a.href.startsWith(c.href + "/")
          )
        }
        return false
      }
      return a.href.startsWith(href + "/")
    })

    if (allMatched.length === 0) {
      if (!fallback) return null
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-muted/60 text-muted-foreground border border-border/40">
          {fallback}
        </span>
      )
    }

    const dedupe = (list: typeof allMatched) => {
      const seen = new Map<string, typeof list[0]>()
      for (const a of list) {
        const key = a.dedupe_key ?? a.id
        const existing = seen.get(key)
        if (!existing || a.count > existing.count) seen.set(key, a)
      }
      return [...seen.values()].sort((a, b) => {
        const sev = { error: 3, warning: 2, info: 1 } as const
        return sev[b.severity] - sev[a.severity]
      })
    }

    const workDeduped = dedupe(allMatched.filter((a) => !INBOX_IDS.has(a.id)))
    const inboxDeduped = dedupe(allMatched.filter((a) => INBOX_IDS.has(a.id)))

    const workTotal = workDeduped.reduce((s, a) => s + a.count, 0)
    const inboxTotal = inboxDeduped.reduce((s, a) => s + a.count, 0)

    if (workTotal === 0 && inboxTotal === 0) return null

    // Dual badge pill: [ workTotal / inboxTotal ]
    if (workTotal > 0 && inboxTotal > 0) {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10.5px] font-extrabold bg-muted/90 border border-border/70 shadow-2xs tabular-nums select-none">
          <span className="text-amber-600 dark:text-amber-400">
            {workTotal > 99 ? "99+" : workTotal}
          </span>
          <span className="text-muted-foreground/35 text-[9px] font-normal">/</span>
          <span className="text-emerald-600 dark:text-emerald-400">
            {inboxTotal > 99 ? "99+" : inboxTotal}
          </span>
        </span>
      )
    }

    if (workTotal > 0) {
      return renderAlertBadge(
        workTotal,
        { severity: workDeduped[0].severity, signal: workDeduped[0].signal, id: workDeduped[0].id },
        size
      )
    }

    if (inboxTotal > 0) {
      return renderAlertBadge(
        inboxTotal,
        { severity: inboxDeduped[0].severity, signal: inboxDeduped[0].signal, id: inboxDeduped[0].id },
        size
      )
    }

    return null
  }

  // Build grouped nav with section labels and dividers
  const buildGroupedNav = () => {
    if (isCollapsed) {
      return displayedNav.map((item) => renderCollapsedItem(item))
    }
    const result: React.ReactNode[] = []
    let lastSection: string | null = null

    displayedNav.forEach((item) => {
      const section = NAV_SECTIONS.find((s) => s.hrefs.includes(item.href))?.label ?? null
      if (section && section !== lastSection) {
        const isFirst = lastSection === null
        lastSection = section
        result.push(
          <div
            key={`section-${section}`}
            className={cn(
              "px-3 flex items-center justify-between",
              isFirst ? "pt-2 pb-1" : "pt-4 pb-1"
            )}
          >
            <span className="text-[10px] font-extrabold tracking-[0.14em] text-muted-foreground/50 uppercase select-none">
              {section}
            </span>
            <span className="h-px flex-1 ml-2.5 bg-border/40" />
          </div>
        )
      }
      result.push(renderExpandedItem(item))
    })

    if (displayedNav.length === 0) {
      result.push(
        <div key="no-matches" className="px-4 py-8 text-center text-xs text-muted-foreground/70">
          No matching menu items
        </div>
      )
    }

    return result
  }

  const renderCollapsedItem = (item: NavItem) => {
    const active = isActive(item.href, item)
    return (
      <button
        key={item.href}
        onClick={() => {
          if (item.children) {
            setIsCollapsed(false)
            setTimeout(() => toggleExpanded(item.href), 100)
            router.push(item.href)
          } else {
            router.push(item.href)
          }
          handleNavClick()
        }}
        className={cn(
          "w-full flex items-center justify-center rounded-xl p-2.5 transition-all duration-150 relative group cursor-pointer",
          active
            ? "bg-primary/10 text-primary font-semibold dark:bg-primary/15 shadow-2xs"
            : "text-muted-foreground hover:bg-accent/70 hover:text-foreground"
        )}
        title={item.title}
      >
        {active && (
          <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-primary" />
        )}
        <item.icon className={cn("h-[18px] w-[18px]", active ? "text-primary" : "")} />
        {(() => {
          const badge = renderAllBadges(
            item.href,
            "sm",
            !!item.children,
            item.badge ?? null,
            item.children
          )
          return badge ? <span className="absolute top-1 right-1">{badge}</span> : null
        })()}
        <span className="absolute left-full ml-2 px-2.5 py-1 rounded-md bg-popover border border-border text-foreground text-xs font-semibold whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none z-50 shadow-lg transition-opacity duration-150">
          {item.title}
        </span>
      </button>
    )
  }

  const renderExpandedItem = (item: NavItem) => {
    const active = isActive(item.href, item)
    const hasChildren = !!item.children
    const isExpanded = expandedItems.includes(item.href)

    return (
      <div key={item.href} className="relative">
        {hasChildren ? (
          <button
            onClick={() => toggleExpanded(item.href)}
            className={cn(
              "relative w-full flex items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-150 cursor-pointer group",
              active
                ? "bg-primary/10 text-primary font-semibold dark:bg-primary/15"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
            )}
          >
            {active && (
              <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-primary" />
            )}
            <div className="flex items-center gap-2.5 min-w-0">
              <item.icon
                className={cn(
                  "h-[17px] w-[17px] flex-shrink-0 transition-colors",
                  active ? "text-primary" : "text-muted-foreground/70 group-hover:text-foreground"
                )}
              />
              <span className="truncate">{item.title}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {renderAllBadges(item.href, "md", true, item.badge ?? null, item.children)}
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground/50 transition-transform duration-200" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50 transition-transform duration-200" />
              )}
            </div>
          </button>
        ) : (
          <Link
            href={item.href}
            scroll={false}
            onClick={handleNavClick}
            className={cn(
              "relative flex items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-150 group",
              active
                ? "bg-primary/10 text-primary font-semibold dark:bg-primary/15 shadow-2xs"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
            )}
          >
            {active && (
              <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-primary" />
            )}
            <div className="flex items-center gap-2.5 min-w-0">
              <item.icon
                className={cn(
                  "h-[17px] w-[17px] flex-shrink-0 transition-colors",
                  active ? "text-primary" : "text-muted-foreground/70 group-hover:text-foreground"
                )}
              />
              <span className="truncate">{item.title}</span>
            </div>
            {renderAllBadges(item.href, "md", false, item.badge ?? null)}
          </Link>
        )}

        {hasChildren && isExpanded && (
          <div className="mt-0.5 ml-4 pl-2.5 border-l border-border/50 space-y-0.5 mb-1">
            {item.children!.map((child) => {
              if (child.type === "header") {
                return (
                  <div key={child.href} className="pt-2 pb-1 px-2">
                    <span className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-[0.1em]">
                      {child.title}
                    </span>
                  </div>
                )
              }
              const childActive = isActive(child.href)
              const childExpanded = expandedItems.includes(child.href)
              const hasGrandchildren = !!child.children

              return (
                <div key={child.href}>
                  {hasGrandchildren ? (
                    <button
                      onClick={() => {
                        router.push(child.href)
                        if (!expandedItems.includes(child.href)) toggleExpanded(child.href)
                        handleNavClick()
                      }}
                      className={cn(
                        "w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] transition-all duration-150 font-medium cursor-pointer",
                        childActive
                          ? "bg-primary/10 text-primary font-semibold"
                          : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                      )}
                    >
                      <child.icon className="h-3.5 w-3.5 flex-shrink-0" />
                      <span className="truncate flex-1 text-left">{child.title}</span>
                      {renderAllBadges(child.href, "md", !!child.children, undefined, child.children)}
                      <span
                        onClick={(e) => {
                          e.stopPropagation()
                          toggleExpanded(child.href)
                        }}
                        className="flex items-center"
                      >
                        {childExpanded ? (
                          <ChevronDown className="h-3 w-3" />
                        ) : (
                          <ChevronRight className="h-3 w-3" />
                        )}
                      </span>
                    </button>
                  ) : (
                    <Link
                      href={child.href}
                      scroll={false}
                      onClick={handleNavClick}
                      className={cn(
                        "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] transition-all duration-150 font-medium",
                        childActive
                          ? "bg-primary/10 text-primary font-semibold"
                          : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                      )}
                    >
                      <child.icon className="h-3.5 w-3.5 flex-shrink-0" />
                      <span className="truncate flex-1">{child.title}</span>
                      {renderAllBadges(child.href, "md")}
                    </Link>
                  )}
                  {hasGrandchildren && childExpanded && (
                    <div className="ml-3 pl-2.5 border-l border-border/40 space-y-0.5 mt-0.5 mb-1">
                      {child.children!.map((sub) => (
                        <Link
                          key={sub.href}
                          href={sub.href}
                          scroll={false}
                          onClick={handleNavClick}
                          className={cn(
                            "flex items-center gap-2 rounded-lg px-2 py-1 text-[12px] transition-all duration-150 font-medium",
                            isActive(sub.href)
                              ? "bg-primary/10 text-primary font-semibold"
                              : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                          )}
                        >
                          <sub.icon className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate flex-1">{sub.title}</span>
                          {renderAllBadges(sub.href, "sm")}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      {/* Sidebar */}
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 h-screen border-r border-border/70 bg-card transition-all duration-300 flex flex-col select-none",
          isCollapsed ? "w-[68px]" : "w-[232px]",
          isMobileOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full md:translate-x-0"
        )}
      >
        {/* ── Header / Logo ── */}
        <div
          className={cn(
            "flex h-14 items-center border-b border-border/60 transition-all duration-300 w-full shrink-0",
            isCollapsed ? "justify-center px-0" : "justify-between px-3.5"
          )}
        >
          {isCollapsed ? (
            <button
              onClick={() => setIsCollapsed(false)}
              className="relative flex items-center justify-center cursor-pointer p-1 rounded-xl hover:bg-accent/50 transition-colors"
              title="Expand sidebar"
            >
              <div className="relative h-8 w-8 bg-gradient-to-br from-purple-600 via-pink-600 to-orange-600 rounded-xl flex items-center justify-center shadow-sm">
                <span className="text-white font-black text-xs tracking-tight">BG</span>
              </div>
            </button>
          ) : (
            <>
              <Link
                href="/"
                className="flex items-center gap-2.5 group overflow-hidden"
                title="Go to Dashboard"
              >
                <div className="relative flex items-center justify-center shrink-0">
                  <div className="absolute h-8 w-8 bg-gradient-to-br from-purple-500 via-pink-500 to-orange-500 rounded-xl blur-xs opacity-70 group-hover:opacity-100 transition-opacity" />
                  <div className="relative h-8 w-8 bg-gradient-to-br from-purple-600 via-pink-600 to-orange-600 rounded-xl flex items-center justify-center shadow-xs">
                    <span className="text-white font-black text-xs tracking-tight">BG</span>
                  </div>
                </div>
                <div className="flex flex-col leading-tight min-w-0 text-left">
                  <span className="text-[13.5px] font-black bg-gradient-to-r from-purple-600 via-pink-600 to-orange-600 bg-clip-text text-transparent leading-none truncate">
                    Brand Growth
                  </span>
                  <span className="text-[9.5px] font-bold text-muted-foreground/60 tracking-widest uppercase leading-none mt-1">
                    Digital Agency
                  </span>
                </div>
              </Link>
              <button
                onClick={() => setIsCollapsed(true)}
                className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground/60 hover:text-foreground transition-colors shrink-0 cursor-pointer"
                title="Collapse sidebar"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </>
          )}
        </div>

        {/* ── Search Bar ── */}
        <div
          className={cn(
            "shrink-0 border-b border-border/40",
            isCollapsed ? "px-2 py-2" : "px-3 py-2"
          )}
        >
          {!isCollapsed ? (
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/50 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search menu..."
                className={cn(
                  "w-full rounded-lg border border-border/50 bg-muted/30 py-1.5 pl-8 pr-7",
                  "text-[12px] text-foreground placeholder:text-muted-foreground/50",
                  "focus:outline-none focus:ring-1 focus:ring-primary/40 focus:border-primary/40 focus:bg-background transition-all"
                )}
              />
              {searchQuery ? (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground/60 hover:text-foreground p-0.5 cursor-pointer"
                  title="Clear search"
                >
                  <X className="h-3 w-3" />
                </button>
              ) : (
                <kbd className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-[9.5px] font-semibold text-muted-foreground/40 px-1 py-0.2 rounded bg-background/80 border border-border/60">
                  ⌘K
                </kbd>
              )}
            </div>
          ) : (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsCollapsed(false)}
              className="w-full h-8 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
              title="Search"
            >
              <Search className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        {/* ── Navigation Tree ── */}
        <nav
          className={cn(
            "flex-1 overflow-y-auto py-2 custom-scrollbar flex flex-col justify-between",
            isCollapsed ? "px-2 space-y-1" : "px-2 space-y-0.5"
          )}
        >
          <div className="space-y-0.5">{buildGroupedNav()}</div>

          {/* ── Compact Workspace Pulse Widget (Fills the void & provides quick utility) ── */}
          {!isCollapsed && !searchQuery && (
            <div className="pt-4 pb-1">
              <div className="rounded-xl border border-border/50 bg-gradient-to-br from-muted/40 via-muted/15 to-transparent p-2.5 mx-1 transition-all">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                    </span>
                    <span className="text-[10.5px] font-extrabold text-foreground/80 tracking-wide uppercase">
                      Digital Vault
                    </span>
                  </div>
                  <span className="text-[9.5px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded-full border border-emerald-500/20">
                    Live Ops
                  </span>
                </div>
                <p className="text-[10.5px] text-muted-foreground leading-snug">
                  Active Agency Operations
                </p>
                <div className="mt-2 pt-2 border-t border-border/40 flex items-center justify-between">
                  <Link
                    href="/work/myday"
                    onClick={handleNavClick}
                    className="text-[11px] font-semibold text-primary hover:underline flex items-center gap-1 group"
                  >
                    <Sparkles className="h-3 w-3 text-primary group-hover:rotate-12 transition-transform" />
                    <span>My Day Focus</span>
                  </Link>
                  <Link
                    href="/reports"
                    onClick={handleNavClick}
                    className="text-[10px] text-muted-foreground/70 hover:text-foreground flex items-center gap-0.5"
                  >
                    <span>Hub</span>
                    <ArrowUpRight className="h-2.5 w-2.5" />
                  </Link>
                </div>
              </div>
            </div>
          )}
        </nav>

        {/* ── User Profile & Utility Dock ── */}
        <div
          className={cn(
            "border-t border-border/60 shrink-0 bg-card/60 backdrop-blur-xs",
            isCollapsed ? "p-2" : "p-2.5"
          )}
        >
          {isCollapsed ? (
            <div className="flex flex-col items-center gap-2">
              <button
                onClick={() => router.push("/profile")}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary/80 to-primary text-primary-foreground font-bold hover:ring-2 hover:ring-primary hover:ring-offset-1 transition-all overflow-hidden text-xs shadow-2xs cursor-pointer"
                title="My Profile"
              >
                {getAvatarUrl() ? (
                  <img src={getAvatarUrl()!} alt={user?.name} className="h-full w-full object-cover" />
                ) : (
                  getUserInitials()
                )}
                <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-card" />
              </button>
              <NotificationButton collapsed />
              <button
                onClick={() => setTheme(isDark ? "light" : "dark")}
                className="p-2 hover:bg-accent rounded-xl transition-colors text-muted-foreground hover:text-foreground cursor-pointer"
                title={isDark ? "Switch to Light mode" : "Switch to Dark mode"}
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                onClick={handleLogout}
                className="p-2 hover:bg-destructive/10 hover:text-destructive rounded-xl transition-colors text-muted-foreground cursor-pointer"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {/* Profile Card */}
              <button
                onClick={() => router.push("/profile")}
                className="flex items-center gap-2.5 w-full hover:bg-accent/60 p-1.5 rounded-xl transition-colors group text-left border border-transparent hover:border-border/50 cursor-pointer"
                title="View Profile Settings"
              >
                <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/80 to-primary text-primary-foreground flex-shrink-0 font-bold text-xs group-hover:ring-2 group-hover:ring-primary/60 transition-all overflow-hidden shadow-2xs">
                  {getAvatarUrl() ? (
                    <img src={getAvatarUrl()!} alt={user?.name} className="h-full w-full object-cover" />
                  ) : (
                    getUserInitials()
                  )}
                  <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-emerald-500 ring-1.5 ring-background" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] font-semibold truncate leading-tight group-hover:text-primary transition-colors">
                    {user?.name || "User"}
                  </p>
                  <p className="text-[10.5px] text-muted-foreground truncate leading-tight mt-0.5">
                    {user?.email || "Active Operator"}
                  </p>
                </div>
                <Settings className="h-3.5 w-3.5 text-muted-foreground/40 group-hover:text-foreground transition-colors shrink-0 mr-1" />
              </button>

              {/* Utility Dock Bar */}
              <div className="flex items-center justify-between pt-1 border-t border-border/40">
                <div className="flex items-center gap-0.5">
                  <NotificationButton />
                  <button
                    onClick={() => setTheme(isDark ? "light" : "dark")}
                    className="h-8 w-8 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors cursor-pointer"
                    title={isDark ? "Switch to Light mode" : "Switch to Dark mode"}
                  >
                    {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  </button>
                </div>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 px-2.5 py-1 text-[11.5px] font-semibold text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors cursor-pointer"
                  title="Sign out of account"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 md:hidden backdrop-blur-xs transition-opacity"
          onClick={() => setIsMobileOpen(false)}
        />
      )}
    </>
  )
}
