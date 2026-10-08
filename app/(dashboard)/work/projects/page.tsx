"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import Link from "next/link"
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from "recharts"
import {
  Briefcase, CheckCircle2, AlertTriangle, Clock, TrendingUp,
  CalendarDays, DollarSign, Loader2, RefreshCw, ChevronRight, ChevronLeft,
  Layers, Circle, ArrowRight, ListChecks, Users, Activity,
  ChevronUp, ChevronDown,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { productionApi, type ProductionBundle, type ProductionStats } from "@/lib/production-api"

// ── Helpers ───────────────────────────────────────────────────────────────────

const parseLocalDate = (dateStr: string | null | undefined) => {
  if (!dateStr) return null
  const raw = String(dateStr).slice(0, 10)
  const [y, m, d] = raw.split("-").map(Number)
  if (y && m && d) {
    return new Date(y, m - 1, d)
  }
  const parsed = new Date(dateStr)
  parsed.setHours(0, 0, 0, 0)
  return parsed
}

const fmt = (d: string | null) => {
  if (!d) return "—"
  const parsed = parseLocalDate(d)
  return parsed ? parsed.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"
}

const fmtShort = (d: string | null) => {
  if (!d) return "—"
  const parsed = parseLocalDate(d)
  return parsed ? parsed.toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—"
}

const fmtMoney = (v: number, cur = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: cur, minimumFractionDigits: 0 }).format(v)

const daysLeft = (end: string | null): number | null => {
  if (!end) return null
  const target = parseLocalDate(end)
  if (!target) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  
  const diffTime = target.getTime() - today.getTime()
  return Math.round(diffTime / 86_400_000)
}

const truncate = (s: string, n = 14) => (s.length > n ? s.slice(0, n) + "…" : s)

// ── Status config ─────────────────────────────────────────────────────────────

const STATUS: Record<string, { label: string; dot: string; badge: string }> = {
  active:    { label: "Active",    dot: "bg-emerald-500", badge: "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800" },
  pending:   { label: "Pending",   dot: "bg-amber-400",   badge: "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800" },
  completed: { label: "Completed", dot: "bg-blue-400",    badge: "bg-blue-50 text-blue-600 border border-blue-200 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-800" },
  draft:     { label: "Draft",     dot: "bg-gray-400",    badge: "bg-gray-100 text-gray-500 border border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700" },
  cancelled: { label: "Cancelled", dot: "bg-red-400",     badge: "bg-red-50 text-red-500 border border-red-200 dark:bg-red-950/30 dark:text-red-400 dark:border-red-800" },
}

function StatusPill({ status }: { status: string }) {
  const s = STATUS[status] ?? STATUS["draft"]
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full font-medium", s.badge)}>
      <span className={cn("w-1.5 h-1.5 rounded-full", s.dot)} />
      {s.label}
    </span>
  )
}

// ── Progress bar ──────────────────────────────────────────────────────────────

function ProgressBar({ pct, className }: { pct: number; className?: string }) {
  const color = pct >= 100 ? "bg-emerald-500" : pct >= 70 ? "bg-primary" : pct >= 40 ? "bg-amber-500" : "bg-rose-500"
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
        <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
      <span className="text-xs tabular-nums font-medium w-9 text-right">{Math.round(pct)}%</span>
    </div>
  )
}

// ── Mini Calendar ─────────────────────────────────────────────────────────────

function MiniCalendar() {
  const today = new Date()
  const [viewDate, setViewDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1))
  const year = viewDate.getFullYear()
  const month = viewDate.getMonth()
  const monthName = viewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })

  const firstWeekday = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold">Calendar</CardTitle>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setViewDate(new Date(year, month - 1, 1))}
              className="p-1 rounded hover:bg-muted transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="text-xs font-medium text-muted-foreground min-w-[7rem] text-center">{monthName}</span>
            <button
              onClick={() => setViewDate(new Date(year, month + 1, 1))}
              className="p-1 rounded hover:bg-muted transition-colors"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <table className="w-full text-center select-none">
          <thead>
            <tr>
              {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map(d => (
                <th key={d} className="pb-1.5 text-[10px] text-muted-foreground font-medium">{d}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: cells.length / 7 }, (_, row) => (
              <tr key={row}>
                {cells.slice(row * 7, row * 7 + 7).map((day, col) => {
                  const isToday = day === today.getDate() && month === today.getMonth() && year === today.getFullYear()
                  return (
                    <td key={col} className="py-0.5">
                      {day ? (
                        <span className={cn(
                          "inline-flex items-center justify-center w-6 h-6 rounded-full text-xs transition-colors",
                          isToday
                            ? "bg-primary text-primary-foreground font-bold"
                            : "text-foreground hover:bg-muted cursor-pointer"
                        )}>
                          {day}
                        </span>
                      ) : null}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  )
}

// ── Project Stages ────────────────────────────────────────────────────────────

function ProjectStages({ bundle }: { bundle: ProductionBundle }) {
  const p = bundle.progress
  const stages = [
    { num: 1, label: "PLANNING",  active: p >= 0  },
    { num: 2, label: "EXECUTION", active: p > 5   },
    { num: 3, label: "REVIEW",    active: p >= 60  },
    { num: 4, label: "DELIVERY",  active: p >= 90  },
  ]
  return (
    <div className="flex items-center gap-0 mt-3">
      {stages.map((stage, i) => (
        <div key={stage.num} className="flex items-center flex-1">
          <div className="flex flex-col items-center flex-1">
            <div className={cn(
              "w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-bold transition-colors",
              stage.active
                ? "bg-primary border-primary text-primary-foreground"
                : "bg-background border-muted-foreground/30 text-muted-foreground"
            )}>
              {stage.active && stage.num < 4 ? <CheckCircle2 className="h-3.5 w-3.5" /> : stage.num}
            </div>
            <span className={cn("text-[9px] font-semibold mt-1 tracking-wide",
              stage.active ? "text-primary" : "text-muted-foreground/50"
            )}>
              {stage.label}
            </span>
          </div>
          {i < stages.length - 1 && (
            <div className={cn(
              "h-0.5 flex-1 mx-0.5 -mt-4 transition-colors",
              stages[i + 1].active ? "bg-primary" : "bg-muted"
            )} />
          )}
        </div>
      ))}
    </div>
  )
}

// ── Featured Project Card ──────────────────────────────────────────────────────

function FeaturedProjectCard({ bundle }: { bundle: ProductionBundle }) {
  const days = daysLeft(bundle.end_date)
  const doneCount = bundle.stats.done_tasks
  const totalCount = bundle.stats.total_tasks
  const accentColor = bundle.status === "active" ? "border-l-emerald-500"
    : bundle.status === "pending" ? "border-l-amber-400"
    : bundle.status === "completed" ? "border-l-blue-400"
    : "border-l-gray-300"

  return (
    <Card className={cn("border-l-4 overflow-hidden", accentColor)}>
      <CardContent className="p-5 space-y-4">
        {/* Title + status */}
        <div>
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3 className="text-base font-bold leading-tight">{bundle.title}</h3>
            <StatusPill status={bundle.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            Client: <span className="font-medium text-foreground">{bundle.client_name}</span>
          </p>
        </div>

        {/* Dates */}
        <div className="flex items-center gap-4 text-xs">
          <div>
            <span className="text-muted-foreground">Start</span>
            <p className="font-semibold text-sm">{fmtShort(bundle.start_date)}</p>
          </div>
          <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
          <div>
            <span className="text-muted-foreground">Deadline</span>
            <p className={cn("font-semibold text-sm", days !== null && days < 0 ? "text-destructive" : days !== null && days <= 7 ? "text-amber-600" : "")}>
              {fmtShort(bundle.end_date)}
            </p>
          </div>
          {days !== null && (
            <div className="ml-auto text-right">
              <span className="text-muted-foreground text-xs">Remaining</span>
              <p className={cn("font-bold text-sm", days < 0 ? "text-destructive" : days <= 7 ? "text-amber-600" : "text-foreground")}>
                {days < 0 ? `${Math.abs(days)}d overdue` : `${days}d left`}
              </p>
            </div>
          )}
        </div>

        <hr className="border-border" />

        {/* Stages */}
        <ProjectStages bundle={bundle} />

        <hr className="border-border" />

        {/* Progress */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-sm font-medium">All Tasks</span>
            <span className="text-sm font-bold">{doneCount} / {totalCount}</span>
          </div>
          <ProgressBar pct={bundle.progress} />
          <p className="text-xs text-muted-foreground mt-1">{Math.round(bundle.progress)}% Complete</p>
        </div>

        {/* Quick stats */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          {[
            { icon: AlertTriangle, value: bundle.stats.overdue_tasks, label: "Overdue", color: "text-destructive" },
            { icon: Clock,         value: bundle.stats.in_review,      label: "In Review", color: "text-amber-600" },
            { icon: Activity,      value: bundle.stats.new_requests,   label: "New Req.",  color: "text-blue-600" },
          ].map(({ icon: Icon, value, label, color }) => (
            <div key={label} className="flex flex-col items-center p-2 rounded-lg bg-muted/40 border">
              <Icon className={cn("h-4 w-4 mb-1", color)} />
              <span className="text-base font-bold leading-tight">{value}</span>
              <span className="text-[10px] text-muted-foreground">{label}</span>
            </div>
          ))}
        </div>

        {/* Value + service */}
        {(bundle.value > 0 || bundle.service) && (
          <div className="flex items-center justify-between text-sm pt-1">
            {bundle.service && <span className="text-muted-foreground">{bundle.service}</span>}
            {bundle.value > 0 && (
              <span className="font-semibold text-primary">{fmtMoney(bundle.value, bundle.currency)}</span>
            )}
          </div>
        )}

        <Link href={`/work/contracts/${bundle.id}`}>
          <Button size="sm" variant="outline" className="w-full gap-1.5 mt-1">
            Open Project <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </CardContent>
    </Card>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

type SortKey = "title" | "client_name" | "start_date" | "end_date" | "status" | "progress"

export default function ProjectsDashboardPage() {
  const [bundles, setBundles] = useState<ProductionBundle[]>([])
  const [stats, setStats] = useState<ProductionStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [featured, setFeatured] = useState<ProductionBundle | null>(null)
  const [sortKey, setSortKey] = useState<SortKey>("status")
  const [sortAsc, setSortAsc] = useState(true)
  const [statusFilter, setStatusFilter] = useState("all")

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const [bundlesRes, statsRes] = await Promise.all([
        productionApi.getBundles({ status: "active,pending,draft,completed,cancelled" }),
        productionApi.getStats(),
      ])
      const list = (bundlesRes as { data: ProductionBundle[] }).data ?? []
      setBundles(list)
      setStats(statsRes as ProductionStats)
      if (!featured && list.length > 0) {
        setFeatured(list.find(b => b.status === "active") ?? list[0])
      }
    } catch {
      setError("Failed to load projects data.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  // When featured is set by id but bundles refresh, keep it updated
  useEffect(() => {
    if (featured) {
      const refreshed = bundles.find(b => b.id === featured.id)
      if (refreshed) setFeatured(refreshed)
    }
  }, [bundles])

  const filtered = useMemo(() => {
    let list = statusFilter === "all" ? bundles : bundles.filter(b => b.status === statusFilter)
    list = [...list].sort((a, b) => {
      let av: string | number = a[sortKey] ?? ""
      let bv: string | number = b[sortKey] ?? ""
      if (typeof av === "string") av = av.toLowerCase()
      if (typeof bv === "string") bv = bv.toLowerCase()
      return sortAsc ? (av < bv ? -1 : av > bv ? 1 : 0) : (av > bv ? -1 : av < bv ? 1 : 0)
    })
    return list
  }, [bundles, statusFilter, sortKey, sortAsc])

  // Derived stats
  const totalProjects = bundles.length
  const activeProjects = bundles.filter(b => b.status === "active").length
  const totalOverdue = bundles.reduce((s, b) => s + (b.stats?.overdue_tasks ?? 0), 0)
  const totalInReview = bundles.reduce((s, b) => s + (b.stats?.in_review ?? 0), 0)
  const totalValue = bundles.reduce((s, b) => s + (b.value ?? 0), 0)
  const avgProgress = bundles.length ? Math.round(bundles.reduce((s, b) => s + (b.progress ?? 0), 0) / bundles.length) : 0

  // Chart data — up to 8 bundles shown
  const chartData = useMemo(() => {
    return bundles
      .filter(b => b.status !== "cancelled")
      .slice(0, 8)
      .map(b => ({
        name: truncate(b.title, 12),
        Done: b.stats?.done_tasks ?? 0,
        Remaining: Math.max(0, (b.stats?.total_tasks ?? 0) - (b.stats?.done_tasks ?? 0)),
        Review: b.stats?.in_review ?? 0,
      }))
  }, [bundles])

  function handleSort(key: SortKey) {
    if (sortKey === key) setSortAsc(a => !a)
    else { setSortKey(key); setSortAsc(true) }
  }

  function SortIcon({ k }: { k: SortKey }) {
    if (sortKey !== k) return <ChevronUp className="h-3 w-3 opacity-0 group-hover:opacity-50" />
    return sortAsc ? <ChevronUp className="h-3 w-3 text-primary" /> : <ChevronDown className="h-3 w-3 text-primary" />
  }

  const STATUS_FILTERS = ["all", "active", "pending", "completed", "draft", "cancelled"]

  return (
    <main className="main-content min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card px-6 py-4 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Briefcase className="h-6 w-6 text-primary" />
              Projects
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">Overview of all active client projects &amp; deliveries</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </Button>
            <Link href="/work/contracts">
              <Button size="sm" variant="outline" className="gap-1.5">
                <Layers className="h-4 w-4" /> All Contracts
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <div className="p-6 space-y-6">
        {/* Stats row */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            { icon: Briefcase,     label: "Total Projects",  value: totalProjects,   color: "text-blue-600" },
            { icon: TrendingUp,    label: "Active",          value: activeProjects,  color: "text-emerald-600" },
            { icon: AlertTriangle, label: "Overdue Tasks",   value: totalOverdue,    color: "text-destructive" },
            { icon: Clock,         label: "In Review",       value: totalInReview,   color: "text-amber-600" },
            { icon: CheckCircle2,  label: "Avg Completion",  value: `${avgProgress}%`, color: "text-violet-600" },
            { icon: DollarSign,    label: "Total Value",     value: fmtMoney(totalValue), color: "text-primary" },
          ].map(({ icon: Icon, label, value, color }) => (
            <Card key={label}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <Icon className={cn("h-4 w-4", color)} />
                </div>
                <p className="text-xl font-bold truncate">
                  {loading ? <span className="h-6 bg-muted animate-pulse rounded inline-block w-12" /> : value}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* error */}
        {error && (
          <div className="flex items-center gap-2 text-destructive bg-destructive/10 px-4 py-3 rounded-lg text-sm">
            <AlertTriangle className="h-4 w-4" />{error}
            <Button variant="ghost" size="sm" onClick={load} className="ml-auto">Retry</Button>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          {/* ── Left column ── */}
          <div className="lg:col-span-2 space-y-6">

            {/* Task Overview Chart */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">Task Overview</CardTitle>
                  <p className="text-xs text-muted-foreground">Done vs Remaining per project</p>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                {loading ? (
                  <div className="h-48 flex items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : chartData.length === 0 ? (
                  <div className="h-48 flex items-center justify-center text-sm text-muted-foreground">No project data.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={chartData} margin={{ top: 4, right: 8, left: -24, bottom: 0 }} barSize={14} barCategoryGap="30%">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid hsl(var(--border))", background: "hsl(var(--popover))", color: "hsl(var(--popover-foreground))" }}
                        cursor={{ fill: "hsl(var(--muted))" }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                      <Bar dataKey="Done"      stackId="a" fill="hsl(142 71% 45%)" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="Review"    stackId="a" fill="hsl(38 92% 50%)"  radius={[0, 0, 0, 0]} />
                      <Bar dataKey="Remaining" stackId="a" fill="hsl(var(--muted))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* All Projects Table */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <CardTitle className="text-sm font-semibold">All Projects</CardTitle>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {STATUS_FILTERS.map(s => (
                      <button
                        key={s}
                        onClick={() => setStatusFilter(s)}
                        className={cn(
                          "text-xs px-2.5 py-1 rounded-full transition-colors capitalize",
                          statusFilter === s
                            ? "bg-primary text-primary-foreground font-medium"
                            : "bg-muted text-muted-foreground hover:bg-muted/80"
                        )}
                      >
                        {s === "all" ? `All (${bundles.length})` : s}
                      </button>
                    ))}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                {loading ? (
                  <div className="flex justify-center py-10">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : filtered.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No projects found.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          {(["title", "client_name", "start_date", "end_date", "status", "progress"] as SortKey[]).map((col) => {
                            const labels: Record<SortKey, string> = {
                              title: "Project", client_name: "Client", start_date: "Start",
                              end_date: "Deadline", status: "Status", progress: "Progress",
                            }
                            return (
                              <th
                                key={col}
                                onClick={() => handleSort(col)}
                                className="group text-left py-2 px-3 text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground select-none whitespace-nowrap"
                              >
                                <span className="flex items-center gap-1">
                                  {labels[col]}
                                  <SortIcon k={col} />
                                </span>
                              </th>
                            )
                          })}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filtered.map(bundle => {
                          const days = daysLeft(bundle.end_date)
                          const isSelected = featured?.id === bundle.id
                          return (
                            <tr
                              key={bundle.id}
                              onClick={() => setFeatured(bundle)}
                              className={cn(
                                "transition-colors cursor-pointer",
                                isSelected ? "bg-primary/5 border-l-2 border-l-primary" : "hover:bg-muted/40",
                                bundle.status === "cancelled" && "opacity-50"
                              )}
                            >
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-2">
                                  <span className={cn("w-2 h-2 rounded-full flex-shrink-0", STATUS[bundle.status]?.dot ?? "bg-gray-400")} />
                                  <span className="font-medium truncate max-w-[160px]">{bundle.title}</span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-muted-foreground truncate max-w-[120px]">{bundle.client_name}</td>
                              <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">{fmtShort(bundle.start_date)}</td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span className={cn(
                                  "text-sm",
                                  days !== null && days < 0 ? "text-destructive font-medium" :
                                  days !== null && days <= 7 ? "text-amber-600 font-medium" : "text-muted-foreground"
                                )}>
                                  {fmtShort(bundle.end_date)}
                                </span>
                              </td>
                              <td className="py-2.5 px-3">
                                <StatusPill status={bundle.status} />
                              </td>
                              <td className="py-2.5 px-3 min-w-[120px]">
                                <ProgressBar pct={bundle.progress} />
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* ── Right column ── */}
          <div className="space-y-5">
            {/* Featured project */}
            {loading ? (
              <Card>
                <CardContent className="p-5 space-y-3">
                  {[80, 50, 100, 60, 90].map((w, i) => (
                    <div key={i} className={`h-4 bg-muted animate-pulse rounded`} style={{ width: `${w}%` }} />
                  ))}
                </CardContent>
              </Card>
            ) : featured ? (
              <FeaturedProjectCard bundle={featured} />
            ) : (
              <Card>
                <CardContent className="p-5 text-center text-sm text-muted-foreground py-10">
                  <Briefcase className="h-8 w-8 opacity-30 mx-auto mb-2" />
                  Click a project row to view details
                </CardContent>
              </Card>
            )}

            {/* Mini Calendar */}
            <MiniCalendar />

            {/* Quick links */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">Quick Access</CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-1.5">
                {[
                  { href: "/work/contracts/task-board", icon: ListChecks, label: "Task Board" },
                  { href: "/work/deliverables",         icon: Layers,     label: "Deliverables" },
                  { href: "/work/contracts/inbox",      icon: Activity,   label: "Inbox" },
                  { href: "/work/board",                icon: Users,      label: "Team Board" },
                ].map(({ href, icon: Icon, label }) => (
                  <Link key={href} href={href}>
                    <div className="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm hover:bg-muted transition-colors cursor-pointer">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      {label}
                      <ChevronRight className="h-3.5 w-3.5 ml-auto text-muted-foreground" />
                    </div>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </main>
  )
}
