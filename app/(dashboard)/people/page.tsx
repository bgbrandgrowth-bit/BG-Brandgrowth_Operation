"use client"

import Link from "next/link"
import {
  Users, Clock, CalendarDays, Calendar,
  ClipboardList, UserCheck, BarChart2, ChevronRight,
  ArrowRight, RefreshCw, Activity, CheckCircle2, AlertCircle,
  LayoutGrid
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useState } from "react"

interface PeopleItem {
  title: string
  desc: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  status: "active" | "locked"
  badge?: string
}

interface PeopleSection {
  id: string
  title: string
  description: string
  icon: React.ComponentType<{ className?: string }>
  color: string
  bg: string
  border: string
  items: PeopleItem[]
}

const PEOPLE_SECTIONS: PeopleSection[] = [
  {
    id: "attendance",
    title: "Attendance",
    description: "Daily check-in/out tracking, status board & team presence",
    icon: Clock,
    color: "text-violet-600",
    bg: "bg-violet-500/8 dark:bg-violet-500/10",
    border: "border-violet-500/20",
    items: [
      {
        title: "Daily Attendance",
        desc: "Real-time check-in/out board, status overview & my schedule",
        href: "/people/attendance",
        icon: Clock,
        status: "active",
        badge: "Realtime",
      },
    ],
  },
  {
    id: "leave",
    title: "Leave Management",
    description: "Leave requests, approvals, team calendar & balance tracking",
    icon: CalendarDays,
    color: "text-sky-600",
    bg: "bg-sky-500/8 dark:bg-sky-500/10",
    border: "border-sky-500/20",
    items: [
      {
        title: "Leave Requests",
        desc: "Submit, track & approve leave requests across the team",
        href: "/people/leave",
        icon: CalendarDays,
        status: "active",
        badge: "My & Team",
      },
    ],
  },
  {
    id: "holidays",
    title: "Holiday Calendar",
    description: "Public & company holidays, recurring events & schedule",
    icon: Calendar,
    color: "text-emerald-600",
    bg: "bg-emerald-500/8 dark:bg-emerald-500/10",
    border: "border-emerald-500/20",
    items: [
      {
        title: "Holiday Calendar",
        desc: "Annual holiday schedule, public & company-declared dates",
        href: "/people/holidays",
        icon: Calendar,
        status: "active",
      },
    ],
  },
  {
    id: "reports",
    title: "Attendance Reports",
    description: "Monthly register, employee & department attendance analytics",
    icon: ClipboardList,
    color: "text-indigo-600",
    bg: "bg-indigo-500/8 dark:bg-indigo-500/10",
    border: "border-indigo-500/20",
    items: [
      {
        title: "Monthly Register",
        desc: "Full-month attendance grid per employee with status codes",
        href: "/people/reports",
        icon: ClipboardList,
        status: "active",
        badge: "Master Table",
      },
      {
        title: "Employee Report",
        desc: "Individual attendance history, summary & trend analysis",
        href: "/people/reports/employee",
        icon: UserCheck,
        status: "active",
      },
      {
        title: "Department Report",
        desc: "Department-level attendance rates, leave patterns & KPIs",
        href: "/people/reports/department",
        icon: BarChart2,
        status: "active",
        badge: "Analytics",
      },
    ],
  },
]

export default function PeopleHubPage() {
  const [isRefreshing, setIsRefreshing] = useState(false)

  const handleRefresh = () => {
    setIsRefreshing(true)
    setTimeout(() => setIsRefreshing(false), 600)
  }

  const kpis = [
    { label: "Active Modules", value: "5", sub: "Operational", href: "#", warn: false },
    { label: "Attendance", value: "Realtime", sub: "Live Sync", href: "/people/attendance", warn: false },
    { label: "Leave Approvals", value: "Pending", sub: "Requires Review", href: "/people/leave", warn: false },
    { label: "Holiday Calendar", value: "2026", sub: "Up to Date", href: "/people/holidays", warn: false },
    { label: "Monthly Register", value: "Live", sub: "Full Register", href: "/people/reports", warn: false },
  ]

  return (
    <div className="w-full p-3 md:p-4 space-y-3 select-none">

      {/* ═══ HEADER ═══════════════════════════════════════════════════════════ */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-violet-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-[15px] font-bold tracking-tight text-foreground leading-none">
                People & HR Hub
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-violet-500/10 text-violet-600 border border-violet-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-pulse inline-block" />
                Live HR Stream
              </span>
            </div>
            <p className="text-[10.5px] text-muted-foreground mt-0.5 leading-tight">
              Attendance tracking, leave management, holiday calendar & workforce analytics
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="h-7 px-2.5 text-[11px] gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", isRefreshing && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Link href="/people/reports">
            <Button variant="outline" size="sm" className="h-7 px-3 text-[11px] gap-1.5 border-border/60">
              <ClipboardList className="w-3.5 h-3.5" />Register
            </Button>
          </Link>
        </div>
      </div>

      {/* ═══ STATS CHIP STRIP ═════════════════════════════════════════════════ */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        {kpis.map((kpi) => (
          <Link key={kpi.label} href={kpi.href} className="block">
            <div className={cn(
              "flex items-center justify-between px-3 py-2 rounded-lg border cursor-pointer transition-all hover:shadow-sm h-full",
              kpi.warn
                ? "bg-amber-500/5 border-amber-500/25 hover:border-amber-500/50"
                : "bg-card border-border/50 hover:border-primary/30 hover:bg-muted/30"
            )}>
              <div className="flex flex-col leading-none">
                <span className="text-[14px] font-black tabular-nums leading-none text-foreground">
                  {kpi.value}
                </span>
                <span className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wide leading-none mt-1">
                  {kpi.label}
                </span>
              </div>
              <div className={cn(
                "border-l pl-2 text-[9.5px] leading-tight text-right text-muted-foreground/60 border-border/30"
              )}>
                {kpi.sub}
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* ═══ DOMAIN SECTION CARDS GRID ════════════════════════════════════════ */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {PEOPLE_SECTIONS.map((section) => {
          const Icon = section.icon
          return (
            <Card key={section.id} className="border-border/60 bg-card/90 shadow-sm overflow-hidden flex flex-col">
              {/* Header */}
              <div className={cn("px-3.5 pt-3 pb-2.5 border-b border-border/40", section.bg)}>
                <div className="flex items-center gap-2.5">
                  <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center border shrink-0", section.bg, section.border)}>
                    <Icon className={cn("w-4 h-4", section.color)} />
                  </div>
                  <div className="min-w-0">
                    <p className={cn("text-[12px] font-bold leading-none", section.color)}>{section.title}</p>
                    <p className="text-[9.5px] text-muted-foreground/65 mt-0.5 leading-tight line-clamp-1">{section.description}</p>
                  </div>
                </div>
              </div>

              {/* Items */}
              <div className="divide-y divide-border/30 flex-1">
                {section.items.map((item) => {
                  const ItemIcon = item.icon
                  const isActive = item.status === "active"

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-2.5 px-3.5 py-2.5 hover:bg-muted/40 transition-colors group",
                        !isActive && "opacity-60 pointer-events-none"
                      )}
                    >
                      <ItemIcon className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-foreground/60 shrink-0 transition-colors" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-[11.5px] font-semibold text-foreground group-hover:text-primary transition-colors leading-none">
                            {item.title}
                          </p>
                          {item.badge && (
                            <Badge variant="outline" className="text-[9px] px-1 py-0 h-3.5 font-bold border-border/50 text-muted-foreground">
                              {item.badge}
                            </Badge>
                          )}
                        </div>
                        <p className="text-[9.5px] text-muted-foreground/55 mt-0.5 leading-none truncate">
                          {item.desc}
                        </p>
                      </div>
                      <ArrowRight className="w-3 h-3 text-muted-foreground/20 group-hover:text-primary/50 group-hover:translate-x-0.5 transition-all shrink-0" />
                    </Link>
                  )
                })}
              </div>
            </Card>
          )
        })}
      </div>

    </div>
  )
}
