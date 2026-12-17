"use client"

import { usePathname } from "next/navigation"
import Link from "next/link"
import { useAuth } from "@/contexts/auth-context"
import { cn } from "@/lib/utils"
import {
  BarChart3, Activity, CheckSquare, Layers, ClipboardList,
  Users, UserCheck, TrendingUp, PieChart, AlertTriangle,
  ChevronRight, Globe
} from "lucide-react"
import { useRef, useEffect } from "react"

interface ReportSubItem {
  title: string
  shortTitle: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  permission?: string
}

interface ReportCategory {
  id: string
  title: string
  shortTitle: string
  defaultHref: string
  icon: React.ComponentType<{ className?: string }>
  items: ReportSubItem[]
}

const REPORT_CATEGORIES: ReportCategory[] = [
  {
    id: "overview",
    title: "Overview",
    shortTitle: "Overview",
    defaultHref: "/reports",
    icon: BarChart3,
    items: [
      { title: "Reports Hub", shortTitle: "Hub", href: "/reports", icon: BarChart3 },
    ],
  },
  {
    id: "operations",
    title: "Operations",
    shortTitle: "Ops",
    defaultHref: "/reports/operations",
    icon: Activity,
    items: [
      { title: "Operations Analytics", shortTitle: "Analytics", href: "/reports/operations", icon: Activity, permission: "reports.view" },
      { title: "Daily To-Dos", shortTitle: "To-Dos", href: "/reports/daily-tasks", icon: CheckSquare, permission: "reports.view" },
      { title: "Deliverable Detail", shortTitle: "Deliverables", href: "/reports/deliverable-detail", icon: Layers, permission: "reports.view" },
    ],
  },
  {
    id: "weekly",
    title: "Weekly Reports",
    shortTitle: "Weekly",
    defaultHref: "/reports/weekly-staff",
    icon: ClipboardList,
    items: [
      { title: "Weekly Staff", shortTitle: "Staff", href: "/reports/weekly-staff", icon: ClipboardList, permission: "reports.view" },
      { title: "Weekly Team", shortTitle: "Team", href: "/reports/weekly-team", icon: Users, permission: "reports.team.view" },
    ],
  },
  {
    id: "monthly",
    title: "Monthly Reports",
    shortTitle: "Monthly",
    defaultHref: "/reports/monthly-staff",
    icon: UserCheck,
    items: [
      { title: "Monthly Staff", shortTitle: "Staff", href: "/reports/monthly-staff", icon: UserCheck, permission: "reports.view" },
      { title: "Monthly Ops", shortTitle: "Ops", href: "/reports/monthly-ops", icon: BarChart3, permission: "reports.ops.view" },
      { title: "Director Report", shortTitle: "Director", href: "/reports/director", icon: TrendingUp, permission: "reports.director.view" },
      { title: "Monthly Digital Client Report", shortTitle: "Client Report", href: "/reports/monthly-client", icon: Globe },
    ],
  },
  {
    id: "audits",
    title: "Governance & Audits",
    shortTitle: "Audits",
    defaultHref: "/reports/contract-utilization",
    icon: PieChart,
    items: [
      { title: "Contract Utilization", shortTitle: "Credits", href: "/reports/contract-utilization", icon: PieChart, permission: "reports.view" },
      { title: "Missing Data Alerts", shortTitle: "Alerts", href: "/reports/missing-data-alerts", icon: AlertTriangle, permission: "reports.view" },
    ],
  },
]

export function ReportsTopNav() {
  const pathname = usePathname()
  const { hasAnyPermission, hasAnyRole } = useAuth()
  const tier2Ref = useRef<HTMLDivElement>(null)

  const isSuperAdmin = hasAnyRole(["admin", "super_admin", "administrator", "Administrator"])

  const canSeeItem = (item: ReportSubItem): boolean => {
    if (isSuperAdmin) return true
    if (!item.permission) return true
    return hasAnyPermission([item.permission])
  }

  const activeCategory = REPORT_CATEGORIES.find((cat) => {
    if (cat.id === "overview") return pathname === "/reports"
    return cat.items.some((item) => pathname === item.href || pathname.startsWith(item.href + "/"))
  }) ?? REPORT_CATEGORIES[0]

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

        {/* ── Reports Brand ── */}
        <Link
          href="/reports"
          className="flex items-center gap-2 shrink-0 pr-4 mr-2 border-r border-border/40 hover:opacity-80 transition-opacity"
        >
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-600 flex items-center justify-center text-white shadow-sm">
            <BarChart3 className="w-3.5 h-3.5" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-[11.5px] font-extrabold tracking-wider text-foreground uppercase leading-none">Reports</span>
            <span className="text-[8.5px] text-muted-foreground/50 font-semibold tracking-widest uppercase leading-none mt-0.5">Analytics</span>
          </div>
        </Link>

        {/* ── Category Tabs ── */}
        <nav className="flex items-stretch flex-1 overflow-x-auto no-scrollbar">
          {REPORT_CATEGORIES.map((cat) => {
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
        <div className="hidden lg:flex items-center gap-2 pl-4 ml-2 border-l border-border/40 shrink-0">
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-emerald-500/8 border border-emerald-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400">Live BI</span>
          </div>
          <span className="text-[11px] text-muted-foreground/50 font-medium">Business Intelligence</span>
        </div>
      </div>

      {/* ═══ TIER 2: SUB-NAVIGATION ═══════════════════════════════════════════ */}
      {hasSubNav && (
        <div
          ref={tier2Ref}
          className="flex items-center h-8 px-4 md:px-6 gap-1 overflow-x-auto no-scrollbar bg-muted/20"
        >
          {currentSubItems.map((item) => {
            const Icon = item.icon
            const isItemActive = pathname === item.href || (item.href !== "/reports" && pathname.startsWith(item.href + "/"))
            return (
              <Link
                key={item.href}
                href={item.href}
                data-active={isItemActive}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 h-6 rounded-md text-[11px] font-medium whitespace-nowrap transition-all duration-150 shrink-0",
                  isItemActive
                    ? "bg-background text-foreground font-semibold shadow-xs border border-border/60"
                    : "text-muted-foreground/70 hover:text-foreground hover:bg-muted/50"
                )}
              >
                <Icon className={cn(
                  "w-3 h-3 shrink-0",
                  isItemActive ? "text-primary" : "text-muted-foreground/50"
                )} />
                <span>{item.title}</span>
              </Link>
            )
          })}
        </div>
      )}
    </header>
  )
}
