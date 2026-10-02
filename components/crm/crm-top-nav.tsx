"use client"

import { usePathname } from "next/navigation"
import Link from "next/link"
import { useAuth } from "@/contexts/auth-context"
import { cn } from "@/lib/utils"
import {
  Target, Users, FileText, DollarSign, Receipt,
  ChevronRight, Sparkles, Building2, BarChart3,
  Layers, PieChart
} from "lucide-react"
import { useRef, useEffect } from "react"

interface CrmSubItem {
  title: string
  shortTitle: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  permission?: string
}

interface CrmCategory {
  id: string
  title: string
  shortTitle: string
  defaultHref: string
  icon: React.ComponentType<{ className?: string }>
  items: CrmSubItem[]
}

const CRM_CATEGORIES: CrmCategory[] = [
  {
    id: "overview",
    title: "Overview",
    shortTitle: "Overview",
    defaultHref: "/crm",
    icon: Target,
    items: [
      { title: "CRM Hub", shortTitle: "Hub", href: "/crm", icon: Target },
    ],
  },
  {
    id: "sales",
    title: "Sales & Clients",
    shortTitle: "Sales",
    defaultHref: "/crm/leads",
    icon: Target,
    items: [
      { title: "Leads Pipeline", shortTitle: "Leads", href: "/crm/leads", icon: Target, permission: "crm.leads.view" },
      { title: "Clients Directory", shortTitle: "Clients", href: "/crm/clients", icon: Users, permission: "crm.clients.view" },
    ],
  },
  {
    id: "contracts",
    title: "Contracts",
    shortTitle: "Contracts",
    defaultHref: "/crm/contracts",
    icon: FileText,
    items: [
      { title: "Contracts & Retainers", shortTitle: "Contracts", href: "/crm/contracts", icon: FileText, permission: "crm.contracts.view" },
    ],
  },
  {
    id: "finance",
    title: "Finance & Revenue",
    shortTitle: "Finance",
    defaultHref: "/crm/billing",
    icon: DollarSign,
    items: [
      { title: "Billing & Invoices", shortTitle: "Billing", href: "/crm/billing", icon: Receipt, permission: "crm.billing.view" },
      { title: "Sales Commission", shortTitle: "Commission", href: "/crm/commission", icon: DollarSign, permission: "crm.commission.view" },
    ],
  },
]

export function CrmTopNav() {
  const pathname = usePathname()
  const { hasAnyPermission, hasAnyRole } = useAuth()
  const tier2Ref = useRef<HTMLDivElement>(null)

  const isSuperAdmin = hasAnyRole(["admin", "super_admin"])

  const canSeeItem = (item: CrmSubItem): boolean => {
    if (isSuperAdmin) return true
    if (!item.permission) return true
    return hasAnyPermission([item.permission])
  }

  const activeCategory = CRM_CATEGORIES.find((cat) => {
    if (cat.id === "overview") return pathname === "/crm"
    return cat.items.some((item) => pathname === item.href || pathname.startsWith(item.href + "/"))
  }) ?? CRM_CATEGORIES[0]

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

        {/* ── CRM Brand ── */}
        <Link
          href="/crm"
          className="flex items-center gap-2 shrink-0 pr-4 mr-2 border-r border-border/40 hover:opacity-80 transition-opacity"
        >
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-sm">
            <Target className="w-3.5 h-3.5" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-[11.5px] font-extrabold tracking-wider text-foreground uppercase leading-none">CRM</span>
            <span className="text-[8.5px] text-muted-foreground/50 font-semibold tracking-widest uppercase leading-none mt-0.5">Commercial</span>
          </div>
        </Link>

        {/* ── Category Tabs ── */}
        <nav className="flex items-stretch flex-1 overflow-x-auto no-scrollbar">
          {CRM_CATEGORIES.map((cat) => {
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
            <span className="text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400">Live Pipeline</span>
          </div>
          <span className="text-[11px] text-muted-foreground/50 font-medium">Commercial Suite</span>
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
            const isItemActive = pathname === item.href || (item.href !== "/crm" && pathname.startsWith(item.href + "/"))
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
