"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import {
  LayoutDashboard, Users, Target, Briefcase, Calendar,
  GraduationCap, UserCheck, BarChart3, Settings,
  FileText, DollarSign, CheckSquare, Sparkles, Image, ListChecks, Layers,
  ChevronDown, ChevronRight, Bell, Search, Menu, X, Video, ChevronLeft, LogOut,
  PanelLeftClose, PanelLeft, Network, ClipboardList, Megaphone, Trash2, Sun, Moon,
  Coins, KanbanSquare, Eye, AlertTriangle, Clock3, LayoutPanelTop, Clapperboard, Inbox,
  Code2, FolderOpen, FlaskConical, TrendingUp, TrendingDown, Receipt, CreditCard, Tag, Wallet,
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
  { label: "OVERVIEW", hrefs: ["/", "/work/myday"] },
  { label: "OPERATIONS", hrefs: ["/people", "/crm", "/work", "/training"] },
  { label: "MANAGEMENT", hrefs: ["/work/contracts", "/work/my-work", "/finance", "/reports", "/admin"] },
]

export function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { isCollapsed, setIsCollapsed, isMobileOpen, setIsMobileOpen } = useSidebar()
  const { user, logout, hasAnyPermission } = useAuth()
  const { alerts, countFor, countUnder } = useAlerts()
  const { resolvedTheme, setTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const [expandedItems, setExpandedItems] = useState<string[]>([])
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

  const filteredNav: NavItem[] = filterNavItems(navigation)

  const handleLogout = async () => {
    if (await appConfirm('Are you sure you want to logout?')) {
      await logout()
    }
  }

  const getUserInitials = () => {
    if (!user) return 'U'
    return user.name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  const getAvatarUrl = () => {
    const url = user?.avatar || user?.avatar_url;
    if (!url) return null;

    if (url.startsWith('http') && !url.includes('localhost') && !url.includes('127.0.0.1')) {
      const storageMatch = url.indexOf('/storage/');
      if (storageMatch === -1) return url;
    }

    let path = url;
    const storageIndex = url.indexOf('/storage/');
    if (storageIndex !== -1) {
      path = url.substring(storageIndex + '/storage/'.length);
    } else if (url.startsWith('storage/')) {
      path = url.substring('storage/'.length);
    }

    // Remote trailing slash from API_URL if present, then append
    const baseUrl = API_URL.replace(/\/$/, '');
    return `${baseUrl}/storage/${path}`;
  }

  // Load from localStorage after mount (client-side only)
  useEffect(() => {
    setIsClient(true)
    const saved = localStorage.getItem('sidebar-expanded')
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
      localStorage.setItem('sidebar-expanded', JSON.stringify(expandedItems))
    }
  }, [expandedItems, isClient])

  // Auto-expand menu containing current page
  useEffect(() => {
    if (!isClient) return

    // Find the menu that contains the current page
    const currentMenu = filteredNav.find(item =>
      item.children && item.children.some(child =>
        pathname === child.href || pathname?.startsWith(child.href + "/")
      )
    )
    if (currentMenu) {
      setExpandedItems(prev => {
        // Only add if not already in the list
        if (!prev.includes(currentMenu.href)) {
          return [...prev, currentMenu.href]
        }
        return prev
      })
    }
  }, [pathname, isClient])

  const toggleExpanded = (href: string) => {
    // Toggle menu - allow multiple menus to be expanded
    setExpandedItems(prev => {
      if (prev.includes(href)) {
        return prev.filter(item => item !== href) // Close this menu
      } else {
        return [...prev, href] // Add this menu to expanded list
      }
    })
  }

  const isActive = (href: string, item?: NavItem) => {
    if (pathname === href) return true
    if (item?.children && item.children.length > 0) {
      return item.children.some(child =>
        pathname === child.href || pathname?.startsWith(child.href + "/")
      )
    }
    if (href === "/") return false
    return pathname?.startsWith(href + "/")
  }

  const getAlertMeta = (href: string, isParent = false, itemChildren?: NavItem[]): { severity: "error" | "warning" | "info"; signal: string } | null => {
    const matched = alerts.filter((a) => {
      if (a.href === href) return true
      if (isParent) {
        if (itemChildren && itemChildren.length > 0) {
          return itemChildren.some(c => a.href === c.href || a.href.startsWith(c.href + "/"))
        }
        return false
      }
      return a.href.startsWith(href + "/")
    })
    if (matched.length === 0) return null

    const bySeverity = { error: 3, warning: 2, info: 1 } as const
    const top = [...matched].sort((a, b) => {
      const sev = bySeverity[b.severity] - bySeverity[a.severity]
      if (sev !== 0) return sev
      return b.count - a.count
    })[0]

    return { severity: top.severity, signal: top.signal }
  }

  // Color map: signal → hex color
  // overdue=red, today=orange, review=purple, unassigned=amber, requests/incoming=emerald,
  // contract=cyan, expiry=pink, leave=lime, event=violet
  const SIGNAL_COLOR: Record<string, string> = {
    overdue: "#ef4444",  // red       — past due
    today: "#f97316",  // orange    — due today
    review: "#a855f7",  // purple    — stalled in review
    unassigned: "#f59e0b",  // amber     — needs assignee
    requests: "#10b981",  // emerald   — incoming / new requests
    contract: "#06b6d4",  // cyan      — new contract
    expiry: "#ec4899",  // pink      — expiring soon
    leave: "#84cc16",  // lime      — leave requests
    event: "#8b5cf6",  // violet    — upcoming events
  }

  // Per-alert-id color overrides (today = orange, week = blue)
  const ALERT_ID_COLOR: Record<string, string> = {
    work_today_tasks: "#f97316",  // orange — due today
    work_today_deliverables: "#f97316",
    work_week_tasks: "#3b82f6",  // blue   — due this week
    work_week_deliverables: "#3b82f6",
    my_work_new_assignments: "#10b981",  // emerald — incoming
    my_work_active_deliverables: "#3b82f6",  // blue    — active deliverables
    my_work_due_today: "#f97316",  // orange  — due today
    work_new_requests: "#10b981",
    work_inbox_not_converted: "#f97316",  // orange — needs action
  }

  const renderAlertBadge = (
    count: number,
    meta: { severity: "error" | "warning" | "info"; signal: string; id?: string } | null,
    size: "sm" | "md" = "md",
    fallback?: string | null
  ) => {
    if (count <= 0) {
      if (!fallback) return null
      return <span className="text-[10px] font-bold" style={{ color: "#9ca3af" }}>{fallback}</span>
    }

    const countText = count > 99 ? "99+" : String(count)
    const color =
      (meta?.id && ALERT_ID_COLOR[meta.id]) ||
      SIGNAL_COLOR[meta?.signal ?? ""] ||
      "#6b7280"
    const fontSize = size === "sm" ? "11px" : "12px"

    return (
      <span
        className="sidebar-badge-num"
        style={{ color, fontSize, fontWeight: 800, lineHeight: 1, letterSpacing: "-0.01em" }}
        title={meta?.id ?? meta?.signal ?? ""}
      >
        {countText}
      </span>
    )
  }

  // Renders badge(s): shows work total | inbox total separated by divider
  const renderAllBadges = (
    href: string,
    size: "sm" | "md" = "md",
    isParent = false,
    fallback?: string | null,
    itemChildren?: NavItem[]
  ) => {
    // Inbox alert IDs — shown separately from work counts
    const INBOX_IDS = new Set([
      "work_new_requests",
      "work_inbox_not_converted",
      "my_work_inbox_unaccepted",
      "my_work_new_assignments"
    ])

    const allMatched = alerts.filter((a) => {
      if (a.href === href) return true
      if (isParent) {
        if (itemChildren && itemChildren.length > 0) {
          return itemChildren.some(c => a.href === c.href || a.href.startsWith(c.href + "/"))
        }
        return false
      }
      return a.href.startsWith(href + "/")
    })

    if (allMatched.length === 0) {
      if (!fallback) return null
      return <span className="text-[10px] font-bold text-gray-500">{fallback}</span>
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

    // Split into work counts vs inbox counts
    const workDeduped = dedupe(allMatched.filter(a => !INBOX_IDS.has(a.id)))
    const inboxDeduped = dedupe(allMatched.filter(a => INBOX_IDS.has(a.id)))

    const workTotal = workDeduped.reduce((s, a) => s + a.count, 0)
    const inboxTotal = inboxDeduped.reduce((s, a) => s + a.count, 0)

    if (workTotal === 0 && inboxTotal === 0) return null

    return (
      <span className="flex items-center" style={{ gap: 4 }}>
        {workTotal > 0 && renderAlertBadge(workTotal, { severity: workDeduped[0].severity, signal: workDeduped[0].signal, id: workDeduped[0].id }, size)}
        {workTotal > 0 && inboxTotal > 0 && (
          <span style={{ width: 1, height: 10, background: "#d1d5db", borderRadius: 1, flexShrink: 0 }} />
        )}
        {inboxTotal > 0 && renderAlertBadge(inboxTotal, { severity: inboxDeduped[0].severity, signal: inboxDeduped[0].signal, id: inboxDeduped[0].id }, size)}
      </span>
    )
  }

  // Build grouped nav with section labels
  const buildGroupedNav = () => {
    if (isCollapsed) {
      return filteredNav.map((item) => renderCollapsedItem(item))
    }
    const result: React.ReactNode[] = []
    let lastSection: string | null = null
    filteredNav.forEach((item) => {
      const section = NAV_SECTIONS.find(s => s.hrefs.includes(item.href))?.label ?? null
      if (section && section !== lastSection) {
        lastSection = section
        result.push(
          <div key={`section-${section}`} className="px-2 pt-4 pb-1.5">
            <span className="text-[10px] font-bold tracking-[0.12em] text-muted-foreground/40 uppercase px-1">{section}</span>
          </div>
        )
      }
      result.push(renderExpandedItem(item))
    })
    return result
  }

  const renderCollapsedItem = (item: NavItem) => {
    const active = isActive(item.href, item)
    return (
      <button
        key={item.href}
        onClick={() => {
          if (item.children) { setIsCollapsed(false); setTimeout(() => toggleExpanded(item.href), 100); router.push(item.href) }
          else { router.push(item.href) }
        }}
        className={cn(
          "w-full flex items-center justify-center rounded-xl p-2.5 transition-all duration-200 relative group",
          active ? "bg-primary text-primary-foreground shadow-md" : "text-muted-foreground hover:bg-accent hover:text-foreground"
        )}
        title={item.title}
      >
        <item.icon className="h-[18px] w-[18px]" />
        {(() => {
          const badge = renderAllBadges(item.href, "sm", !!item.children, item.badge ?? null, item.children)
          return badge ? <span className="absolute top-1 right-1">{badge}</span> : null
        })()}
        <span className="absolute left-full ml-2 px-2 py-1 rounded-md bg-popover border border-border text-foreground text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none z-50 shadow-lg transition-opacity duration-150">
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
      <div key={item.href}>
        {hasChildren ? (
          <button
            onClick={() => toggleExpanded(item.href)}
            className={cn(
              "w-full flex items-center justify-between rounded-xl px-3 py-2 transition-all duration-200",
              active ? "bg-primary/10 text-primary font-semibold" : "text-muted-foreground hover:bg-accent hover:text-foreground"
            )}
          >
            <div className="flex items-center gap-2.5">
              <item.icon className={cn("h-[17px] w-[17px] flex-shrink-0", active ? "text-primary" : "")} />
              <span className="whitespace-nowrap font-medium text-[13px]">{item.title}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {renderAllBadges(item.href, "md", true, item.badge ?? null, item.children)}
              {isExpanded
                ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground/50" />
                : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" />
              }
            </div>
          </button>
        ) : (
          <Link
            href={item.href}
            scroll={false}
            className={cn(
              "flex items-center justify-between rounded-xl px-3 py-2 transition-all duration-200",
              active ? "bg-primary text-primary-foreground font-semibold shadow-md shadow-primary/20" : "text-muted-foreground hover:bg-accent hover:text-foreground"
            )}
          >
            <div className="flex items-center gap-2.5">
              <item.icon className="h-[17px] w-[17px] flex-shrink-0" />
              <span className="whitespace-nowrap font-medium text-[13px]">{item.title}</span>
            </div>
            {renderAllBadges(item.href, "md", false, item.badge ?? null)}
          </Link>
        )}

        {hasChildren && isExpanded && (
          <div className="mt-0.5 ml-3.5 pl-3 border-l border-border/40 space-y-0.5 mb-1">
            {item.children!.map((child) => {
              if (child.type === "header") return (
                <div key={child.href} className="pt-2.5 pb-1 px-2">
                  <span className="text-[10px] font-bold text-muted-foreground/40 uppercase tracking-[0.1em]">{child.title}</span>
                </div>
              )
              const childActive = isActive(child.href)
              const childExpanded = expandedItems.includes(child.href)
              const hasGrandchildren = !!child.children

              return (
                <div key={child.href}>
                  {hasGrandchildren ? (
                    <button
                      onClick={() => { router.push(child.href); if (!expandedItems.includes(child.href)) toggleExpanded(child.href) }}
                      className={cn(
                        "w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] transition-all duration-200 font-medium",
                        childActive ? "bg-primary/10 text-primary font-semibold" : "text-muted-foreground hover:bg-accent hover:text-foreground"
                      )}
                    >
                      <child.icon className="h-3.5 w-3.5 flex-shrink-0" />
                      <span className="whitespace-nowrap flex-1 text-left">{child.title}</span>
                      {renderAllBadges(child.href, "md", !!child.children, undefined, child.children)}
                      <span onClick={e => { e.stopPropagation(); toggleExpanded(child.href) }} className="flex items-center">
                        {childExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                      </span>
                    </button>
                  ) : (
                    <Link
                      href={child.href}
                      scroll={false}
                      className={cn(
                        "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] transition-all duration-200 font-medium",
                        childActive ? "bg-primary/10 text-primary font-semibold" : "text-muted-foreground hover:bg-accent hover:text-foreground"
                      )}
                    >
                      <child.icon className="h-3.5 w-3.5 flex-shrink-0" />
                      <span className="whitespace-nowrap flex-1">{child.title}</span>
                      {renderAllBadges(child.href, "md")}
                    </Link>
                  )}
                  {hasGrandchildren && childExpanded && (
                    <div className="ml-3 pl-3 border-l border-border/30 space-y-0.5 mt-0.5 mb-1">
                      {child.children!.map((sub) => (
                        <Link
                          key={sub.href}
                          href={sub.href}
                          scroll={false}
                          className={cn(
                            "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] transition-all duration-200 font-medium",
                            isActive(sub.href) ? "bg-primary/10 text-primary font-semibold" : "text-muted-foreground hover:bg-accent hover:text-foreground"
                          )}
                        >
                          <sub.icon className="h-3 w-3 flex-shrink-0" />
                          <span className="whitespace-nowrap flex-1">{sub.title}</span>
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
      <aside className={cn(
        "fixed left-0 top-0 z-40 h-screen border-r border-border/60 bg-card transition-all duration-300 flex flex-col",
        isCollapsed ? "w-[68px]" : "w-[232px]",
        isMobileOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full md:translate-x-0"
      )}>
        {/* ── Header / Logo ── */}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className={cn(
            "flex h-14 items-center border-b border-border/60 transition-all duration-300 w-full shrink-0 hover:bg-accent/40 cursor-pointer",
            isCollapsed ? "justify-center px-0" : "justify-between px-4"
          )}
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <div className="relative flex items-center justify-center">
            <div className="absolute h-8 w-8 bg-gradient-to-br from-purple-500 via-pink-500 to-orange-500 rounded-xl blur-sm opacity-60 animate-pulse" />
            <div className="relative h-8 w-8 bg-gradient-to-br from-purple-600 via-pink-600 to-orange-600 rounded-xl flex items-center justify-center shadow-md">
              <span className="text-white font-black text-sm tracking-tight">BG</span>
            </div>
          </div>
          {!isCollapsed && (
            <>
              <div className="flex flex-col leading-tight ml-2.5 flex-1 text-left">
                <span className="text-[14px] font-black bg-gradient-to-r from-purple-600 via-pink-600 to-orange-600 bg-clip-text text-transparent leading-none">
                  Brand Growth
                </span>
                <span className="text-[10px] font-semibold text-muted-foreground/60 tracking-widest uppercase leading-none mt-0.5">
                  Digital Agency
                </span>
              </div>
              <PanelLeftClose className="h-4 w-4 text-muted-foreground/40 shrink-0" />
            </>
          )}
        </button>

        {/* ── Search ── */}
        <div className={cn("shrink-0 border-b border-border/40", isCollapsed ? "px-2 py-2" : "px-3 py-2.5")}>
          {!isCollapsed ? (
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/50" />
              <input
                type="text"
                placeholder="Search..."
                className={cn(
                  "w-full rounded-lg border border-border/50 bg-muted/40 py-1.5 pl-8 pr-3",
                  "text-[12.5px] text-foreground placeholder:text-muted-foreground/50",
                  "focus:outline-none focus:ring-1 focus:ring-primary/50 focus:border-primary/50 transition-all"
                )}
              />
            </div>
          ) : (
            <Button variant="ghost" size="icon" className="w-full h-9 rounded-xl" title="Search">
              <Search className="h-4 w-4 text-muted-foreground/60" />
            </Button>
          )}
        </div>

        {/* ── Navigation ── */}
        <nav className={cn(
          "flex-1 overflow-y-auto py-2 custom-scrollbar",
          isCollapsed ? "px-2 space-y-1" : "px-2 space-y-0.5"
        )}>
          {buildGroupedNav()}
        </nav>

        {/* ── User Profile ── */}
        <div className={cn("border-t border-border/60 shrink-0", isCollapsed ? "p-2" : "p-3")}>
          {isCollapsed ? (
            <div className="flex flex-col items-center gap-1.5">
              <button
                onClick={() => router.push('/profile')}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary/80 to-primary text-primary-foreground font-bold hover:ring-2 hover:ring-primary hover:ring-offset-2 transition-all overflow-hidden text-xs"
                title="My Profile"
              >
                {getAvatarUrl() ? (
                  <img src={getAvatarUrl()!} alt={user?.name} className="h-full w-full object-cover" />
                ) : getUserInitials()}
              </button>
              <button
                onClick={() => setTheme(isDark ? "light" : "dark")}
                className="p-2 hover:bg-accent rounded-xl transition-colors text-muted-foreground hover:text-foreground"
                title={isDark ? "Light mode" : "Dark mode"}
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <NotificationButton collapsed />
              <button
                onClick={handleLogout}
                className="p-2 hover:bg-destructive/10 hover:text-destructive rounded-xl transition-colors text-muted-foreground"
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <button
                onClick={() => router.push('/profile')}
                className="flex items-center gap-2.5 w-full hover:bg-accent p-2 rounded-xl transition-colors group"
              >
                <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/80 to-primary text-primary-foreground flex-shrink-0 font-bold text-xs group-hover:ring-2 group-hover:ring-primary group-hover:ring-offset-1 transition-all overflow-hidden">
                  {getAvatarUrl() ? (
                    <img src={getAvatarUrl()!} alt={user?.name} className="h-full w-full object-cover" />
                  ) : getUserInitials()}
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <p className="text-[12.5px] font-semibold truncate leading-tight">{user?.name || 'User'}</p>
                  <p className="text-[11px] text-muted-foreground truncate leading-tight">{user?.email || ''}</p>
                </div>
              </button>
              <div className="flex items-center gap-1">
                <button
                  onClick={handleLogout}
                  className="flex-1 flex items-center gap-1.5 px-2 py-1.5 text-[12px] font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive rounded-lg transition-colors"
                  title="Logout"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" />
                  <span>Logout</span>
                </button>
                <NotificationButton />
                <button
                  onClick={() => setTheme(isDark ? "light" : "dark")}
                  className="p-1.5 flex items-center justify-center text-muted-foreground hover:bg-accent hover:text-foreground rounded-lg transition-colors flex-shrink-0"
                  title={isDark ? "Light mode" : "Dark mode"}
                >
                  {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 md:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setIsMobileOpen(false)}
        />
      )}
    </>
  )
}
