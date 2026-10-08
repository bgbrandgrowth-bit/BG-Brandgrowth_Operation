"use client"

import { usePathname } from "next/navigation"
import Link from "next/link"
import { useAuth } from "@/contexts/auth-context"
import { cn } from "@/lib/utils"
import {
  Briefcase, Layers, KanbanSquare, Inbox, Clock,
  BarChart2, AlertTriangle, CheckCircle2,
} from "lucide-react"
import { useEffect, useState, useCallback } from "react"
import { productionApi, type ProductionStats } from "@/lib/production-api"
import { getPageCache, setPageCache, PAGE_KEYS } from "@/lib/page-cache"

interface NavTab {
  title: string
  shortTitle: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  exact?: boolean
  badge?: number | string
  badgeVariant?: "default" | "warning" | "danger" | "info"
}

export function ContractsTopNav() {
  const pathname = usePathname()
  const { hasAnyPermission } = useAuth()
  const [stats, setStats] = useState<ProductionStats | null>(() => {
    const cached = getPageCache<{ stats?: ProductionStats }>(PAGE_KEYS.WORK_CONTRACTS)
    return cached?.stats ?? null
  })

  const fetchStats = useCallback(() => {
    productionApi.getStats()
      .then(res => {
        const s = (res as any)?.data ?? res
        if (s) {
          setStats(s)
          const existing = getPageCache<any>(PAGE_KEYS.WORK_CONTRACTS) || {}
          setPageCache(PAGE_KEYS.WORK_CONTRACTS, { ...existing, stats: s })
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    fetchStats()
    window.addEventListener("work:contracts-refresh", fetchStats)
    window.addEventListener("app:refresh", fetchStats)
    return () => {
      window.removeEventListener("work:contracts-refresh", fetchStats)
      window.removeEventListener("app:refresh", fetchStats)
    }
  }, [fetchStats])

  const tabs: NavTab[] = [
    {
      title: "Contracts Overview",
      shortTitle: "Overview",
      href: "/work/contracts",
      icon: Briefcase,
      exact: true,
    },
    {
      title: "Deliverables",
      shortTitle: "Deliverables",
      href: "/work/contracts/deliverables",
      icon: Layers,
    },
    {
      title: "Task Board",
      shortTitle: "Task Board",
      href: "/work/contracts/task-board",
      icon: KanbanSquare,
      badge: stats?.overdue_tasks && stats.overdue_tasks > 0 ? stats.overdue_tasks : undefined,
      badgeVariant: "danger",
    },
    {
      title: "Client Inbox",
      shortTitle: "Inbox",
      href: "/work/contracts/inbox",
      icon: Inbox,
      badge: stats?.new_requests && stats.new_requests > 0 ? stats.new_requests : undefined,
      badgeVariant: "info",
    },
    {
      title: "Activity & Logs",
      shortTitle: "Activity",
      href: "/work/contracts/activity",
      icon: Clock,
    },
  ]

  const isTabActive = (tab: NavTab) => {
    if (tab.exact) {
      return pathname === tab.href || pathname === `${tab.href}/`
    }
    return pathname.startsWith(tab.href)
  }

  return (
    <div className="sticky top-0 z-30 w-full bg-white/95 backdrop-blur border-b border-slate-200/80 shadow-xs">
      {/* ── Tier 1: Brand & Live KPI Strip ── */}
      <div className="px-4 py-2.5 flex items-center justify-between gap-3 border-b border-slate-100 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-xs">
            <Briefcase className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm md:text-base font-bold text-slate-900 leading-tight">Contracts Manage</h1>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/60 hidden sm:inline-block">
                Production Hub
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-tight">
              Client contracts, service quotas, deliverables & request triage
            </p>
          </div>
        </div>

        {/* Live metric chips */}
        {stats && (
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200/80 text-[11px] text-emerald-800">
              <BarChart2 className="w-3.5 h-3.5 text-emerald-600" />
              <span className="font-bold">{stats.active_contracts}</span>
              <span className="text-emerald-600 hidden sm:inline">Active</span>
              <div className="w-12 h-1.5 bg-emerald-200 rounded-full overflow-hidden ml-1 hidden md:block">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    stats.quota_pct >= 90 ? "bg-red-500" : stats.quota_pct >= 70 ? "bg-amber-500" : "bg-emerald-600"
                  )}
                  style={{ width: `${Math.min(100, stats.quota_pct)}%` }}
                />
              </div>
              <span className="font-semibold tabular-nums ml-0.5">{stats.quota_pct}%</span>
            </div>

            {stats.overdue_tasks > 0 && (
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-50 border border-red-200/80 text-[11px] text-red-700 font-semibold">
                <AlertTriangle className="w-3 h-3 text-red-500" />
                <span>{stats.overdue_tasks} overdue</span>
              </div>
            )}

            {stats.new_requests > 0 && (
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200/80 text-[11px] text-blue-700 font-semibold">
                <Inbox className="w-3 h-3 text-blue-500" />
                <span>{stats.new_requests} new requests</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Tier 2: Clean Sub-Route Navigation Pills ── */}
      <div className="px-4 py-1.5 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
        {tabs.map(tab => {
          const active = isTabActive(tab)
          const Icon = tab.icon

          return (
            <Link
              key={tab.href}
              href={tab.href}
              prefetch={true}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap",
                active
                  ? "bg-blue-50 text-blue-700 font-semibold shadow-2xs border border-blue-200/60"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80"
              )}
            >
              <Icon className={cn("w-3.5 h-3.5", active ? "text-blue-600" : "text-slate-400")} />
              <span>{tab.title}</span>

              {tab.badge !== undefined && (
                <span
                  className={cn(
                    "text-[10px] px-1.5 py-0.2 rounded-full font-bold ml-0.5",
                    tab.badgeVariant === "danger"
                      ? "bg-red-500 text-white animate-pulse"
                      : tab.badgeVariant === "info"
                      ? "bg-blue-500 text-white"
                      : "bg-slate-200 text-slate-700"
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </Link>
          )
        })}
      </div>
    </div>
  )
}
