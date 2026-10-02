"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAuth } from "@/contexts/auth-context"
import { useAlerts } from "@/contexts/alerts-context"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { workApi } from "@/lib/work-api"
import { productionApi, type ProdTask, type ProductionBundle, type ProductionStats } from "@/lib/production-api"
import { reportsApi } from "@/lib/reports-api"
import { dashboardApi, type DashboardData } from "@/lib/admin-api"
import { formatCurrency } from "@/lib/utils"
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock3,
  Download,
  Flame,
  GraduationCap,
  LayoutDashboard,
  PieChart as PieChartIcon,
  RefreshCw,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

// ─── Cache Key for Instant 0ms Paint ──────────────────────────────────────────

const DASHBOARD_CACHE_KEY = "bg_ops_dash_cache_v4"

function getInitialCache() {
  if (typeof window === "undefined") return null
  try {
    const raw = sessionStorage.getItem(DASHBOARD_CACHE_KEY)
    if (raw) return JSON.parse(raw)
  } catch {}
  return null
}

function saveDashboardCache(data: Record<string, unknown>) {
  if (typeof window === "undefined") return
  try {
    sessionStorage.setItem(DASHBOARD_CACHE_KEY, JSON.stringify(data))
  } catch {}
}

// ─── Types ────────────────────────────────────────────────────────────────────

type MyDayTask = {
  id: number; title: string; project?: string | null
  priority?: string | null; status?: string | null
  due_time?: string | null; is_completed?: boolean
}
type MyDayEvent = {
  id: number; title: string; type?: string | null
  start_time?: string | null; location?: string | null
}
type ProjectDeadline = {
  project: string; deadline: string
  days_remaining: number; tasks_due_count: number
}
type MyDayData = {
  tasks: MyDayTask[]; events: MyDayEvent[]
  project_deadlines: ProjectDeadline[]
  stats: {
    today: { completed_tasks: number; total_tasks: number; high_priority_count: number; total_estimated_time: number }
    weekly: { completed_tasks: number; total_tasks: number; hours_logged: number; meetings: number; KPI_ShareKnowledge?: { uploaded: number; target: number; percentage: number } }
  }
}
type AttendanceDashboard = {
  summary?: { attendance_rate?: number; average_hours?: number; late_arrivals?: number; total_employees?: number }
  daily_trend?: Array<{ date: string; present: number }>
}
type TrendPoint = { month: string; attendance_rate: number; average_hours: number; records: number }
type AttendanceRate = { id: number; name: string; department: string | null; attendance_rate: number }

type Tab = "analytics" | "today"
type ActionTaskFilter = "all" | "overdue" | "today"
type RightTab = "schedule" | "deadlines"

// ─── Constants ────────────────────────────────────────────────────────────────

const CHART_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4"]

// ─── Helpers ─────────────────────────────────────────────────────────────────

const toNum = (v: unknown): number => {
  if (typeof v === "number") return v
  if (typeof v === "string") { const n = Number(v); return Number.isFinite(n) ? n : 0 }
  return 0
}

const formatLongDate = (d: Date) =>
  new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(d)

const getGreeting = () => {
  const h = new Date().getHours()
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"
}

const firstName = (name?: string | null) => (name ? name.trim().split(/\s+/)[0] : "there")

const isOverdue = (dueDate?: string | null, status?: string | null) => {
  if (!dueDate || status === "done" || status === "cancelled") return false
  const due = new Date(dueDate); due.setHours(0, 0, 0, 0)
  const today = new Date(); today.setHours(0, 0, 0, 0)
  return due.getTime() < today.getTime()
}

const formatShortDate = (v?: string | null) => {
  if (!v) return "No date"
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? v : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(d)
}

const statusTone = (days: number) =>
  days < 0 ? "text-red-700 bg-red-500/10 border-red-200 dark:border-red-900/50" :
  days <= 2 ? "text-amber-700 bg-amber-500/10 border-amber-200 dark:border-amber-900/50" :
  "text-emerald-700 bg-emerald-500/10 border-emerald-200 dark:border-emerald-900/50"

const taskPriorityBadge = (p?: string | null) => {
  switch (p?.toLowerCase()) {
    case "urgent":
      return <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-200 dark:border-red-900 text-[10px] font-semibold py-0 px-1.5">Urgent</Badge>
    case "high":
      return <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-200 dark:border-amber-900 text-[10px] font-semibold py-0 px-1.5">High</Badge>
    case "medium":
      return <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-200 dark:border-blue-900 text-[10px] py-0 px-1.5">Medium</Badge>
    default:
      return <Badge variant="outline" className="bg-slate-500/10 text-slate-600 border-slate-200 dark:border-slate-800 text-[10px] py-0 px-1.5">Normal</Badge>
  }
}

const formatTaskStatus = (s?: string | null) => !s ? "Open" : s.replace(/_/g, " ")
const formatPeriod = (m: number) => m === 3 ? "Last 3 Months" : m === 6 ? "Last 6 Months" : "Last 12 Months"

// ─── Main Component ──────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { user, hasAnyRole, hasAnyPermission } = useAuth()
  const { lastUpdated } = useAlerts()

  const canSeeOps = hasAnyRole(['admin', 'super_admin', 'manager']) ||
    hasAnyPermission(['dashboard.view', 'reports.view', 'work.contracts.view', 'work.tasks.manage'])

  // Instant Cache Restoration (0ms Initial Paint)
  const initialCache = useMemo(() => getInitialCache(), [])

  // Analytics is DEFAULT
  const [tab, setTab] = useState<Tab>("analytics")
  const [rightTab, setRightTab] = useState<RightTab>("schedule")
  const [months, setMonths] = useState<3 | 6 | 12>(6)
  const [actionFilter, setActionFilter] = useState<ActionTaskFilter>("all")

  // State initialized immediately from cache if available
  const [myDay, setMyDay] = useState<MyDayData | null>(initialCache?.myDay ?? null)
  const [opsStats, setOpsStats] = useState<ProductionStats | null>(initialCache?.opsStats ?? null)
  const [myProdTasks, setMyProdTasks] = useState<ProdTask[]>(initialCache?.myProdTasks ?? [])
  const [adminData, setAdminData] = useState<DashboardData | null>(initialCache?.adminData ?? null)

  const [bundles, setBundles] = useState<ProductionBundle[]>(initialCache?.bundles ?? [])
  const [attendance, setAttendance] = useState<AttendanceDashboard | null>(initialCache?.attendance ?? null)
  const [attendanceTrends, setAttendanceTrends] = useState<TrendPoint[]>(initialCache?.attendanceTrends ?? [])
  const [attendanceRates, setAttendanceRates] = useState<AttendanceRate[]>(initialCache?.attendanceRates ?? [])

  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // ── Unified Fast SWR Loader (Progressive, Non-blocking) ──
  const loadDashboardData = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true)
    setError(null)

    const now = new Date()
    const startDate = new Date(now.getFullYear(), now.getMonth() - months + 1, 1)
    const toDate = (d: Date) => d.toISOString().split("T")[0]

    try {
      // 1. Core Fast Metrics (Progressive state update)
      const myDayPromise = workApi.getMyDay()
        .then(res => { if (res?.data) setMyDay(res.data); return res?.data ?? null })
        .catch(() => null)

      const statsPromise = productionApi.getStats()
        .then(res => { if (res) setOpsStats(res); return res ?? null })
        .catch(() => null)

      const myTasksPromise = productionApi.getMyTasks()
        .then(res => { if (res?.data) setMyProdTasks(res.data); return res?.data ?? [] })
        .catch(() => [])

      const adminPromise = canSeeOps
        ? dashboardApi.get()
            .then(res => { if (res?.data) setAdminData(res.data); return res?.data ?? null })
            .catch(() => null)
        : Promise.resolve(null)

      // 2. Analytics Datasets (Immediate fetch since Analytics is default)
      const bundlesPromise = canSeeOps
        ? productionApi.getBundles({ status: "active,pending" })
            .then(res => { if (res?.data) setBundles(res.data); return res?.data ?? [] })
            .catch(() => [])
        : Promise.resolve([])

      const attendancePromise = canSeeOps
        ? reportsApi.dashboard(now.getMonth() + 1, now.getFullYear())
            .then(res => { if (res?.data) setAttendance(res.data); return res?.data ?? null })
            .catch(() => null)
        : Promise.resolve(null)

      const trendsPromise = canSeeOps
        ? reportsApi.trends(months)
            .then(res => {
              const pts = ((res?.data as TrendPoint[]) ?? []).map(t => ({
                month: t.month,
                attendance_rate: toNum(t.attendance_rate),
                average_hours: toNum(t.average_hours),
                records: toNum(t.records),
              }))
              setAttendanceTrends(pts)
              return pts
            })
            .catch(() => [])
        : Promise.resolve([])

      const ratesPromise = canSeeOps
        ? reportsApi.attendanceRates(toDate(startDate), toDate(now))
            .then(res => {
              const rts = ((res?.data as AttendanceRate[]) ?? []).map(r => ({
                id: r.id, name: r.name, department: r.department, attendance_rate: toNum(r.attendance_rate),
              }))
              setAttendanceRates(rts)
              return rts
            })
            .catch(() => [])
        : Promise.resolve([])

      const [dDay, dStats, dTasks, dAdmin, dBundles, dAtt, dTrends, dRates] = await Promise.all([
        myDayPromise, statsPromise, myTasksPromise, adminPromise,
        bundlesPromise, attendancePromise, trendsPromise, ratesPromise,
      ])

      // Persist to sessionStorage for instantaneous reload
      saveDashboardCache({
        myDay: dDay ?? myDay,
        opsStats: dStats ?? opsStats,
        myProdTasks: dTasks ?? myProdTasks,
        adminData: dAdmin ?? adminData,
        bundles: dBundles ?? bundles,
        attendance: dAtt ?? attendance,
        attendanceTrends: dTrends ?? attendanceTrends,
        attendanceRates: dRates ?? attendanceRates,
      })
    } catch {
      setError("Unable to sync dashboard live data right now.")
    } finally {
      setRefreshing(false)
    }
  }, [canSeeOps, months, myDay, opsStats, myProdTasks, adminData, bundles, attendance, attendanceTrends, attendanceRates])

  useEffect(() => {
    loadDashboardData()
  }, []) // run once on mount

  useEffect(() => {
    loadDashboardData(true)
  }, [months])

  useAutoRefresh(() => loadDashboardData(true), 60_000)

  // ── Derived Data ──
  const todayStats = myDay?.stats?.today
  const weeklyStats = myDay?.stats?.weekly
  const todayTasks = myDay?.tasks ?? []
  const events = myDay?.events ?? []
  const deadlines = myDay?.project_deadlines ?? []
  const myOverdueTasks = useMemo(() => myProdTasks.filter(t => isOverdue(t.due_date, t.status)), [myProdTasks])

  const progressPct = useMemo(() => {
    const total = todayStats?.total_tasks ?? 0
    const done = todayStats?.completed_tasks ?? 0
    return total <= 0 ? 0 : Math.round((done / total) * 100)
  }, [todayStats])

  const taskStatusData = useMemo(() => {
    const total = opsStats?.total_all_tasks ?? 0
    const done = opsStats?.done_all_tasks ?? 0
    const active = opsStats?.active_all_tasks ?? 0
    const pending = opsStats?.pending_all_tasks ?? 0
    const overdue = opsStats?.overdue_tasks ?? 0
    const completionRate = opsStats?.completion_rate ?? (total > 0 ? Math.round((done / total) * 1000) / 10 : 0)

    return {
      total, done, active, pending, overdue, completionRate,
      chart: [
        { name: "Done", value: done },
        { name: "Active", value: active },
        { name: "Pending", value: pending },
        { name: "Overdue", value: overdue },
      ],
    }
  }, [opsStats])

  const allActionTasks = useMemo(() => {
    const list: Array<{
      id: string
      title: string
      context: string
      due: string
      priority: string | null | undefined
      status: string | null | undefined
      isOverdue: boolean
      href: string
    }> = []

    myOverdueTasks.forEach(t => {
      list.push({
        id: `prod-${t.id}`,
        title: t.title,
        context: [t.deliverable_name, t.contract_title, t.client_name].filter(Boolean).join(" · ") || "Production Deliverable",
        due: t.due_date ? `Due ${formatShortDate(t.due_date)}` : "No due date",
        priority: t.priority,
        status: "overdue",
        isOverdue: true,
        href: "/work/my-work",
      })
    })

    todayTasks.filter(t => !t.is_completed).forEach(t => {
      list.push({
        id: `today-${t.id}`,
        title: t.title,
        context: t.project || "My Day Workspace",
        due: t.due_time ? `Today · ${t.due_time}` : "Today",
        priority: t.priority,
        status: t.status,
        isOverdue: false,
        href: "/work/myday",
      })
    })

    return list
  }, [myOverdueTasks, todayTasks])

  const filteredActionTasks = useMemo(() => {
    if (actionFilter === "overdue") return allActionTasks.filter(t => t.isOverdue)
    if (actionFilter === "today") return allActionTasks.filter(t => !t.isOverdue)
    return allActionTasks.slice(0, 5)
  }, [allActionTasks, actionFilter])

  const serviceBreakdown = useMemo(() => {
    const grouped = bundles.reduce<Record<string, number>>((acc, b) => {
      const k = b.service || "Unspecified"
      acc[k] = (acc[k] || 0) + toNum(b.value)
      return acc
    }, {})
    const total = Object.values(grouped).reduce((s, v) => s + v, 0)
    return Object.entries(grouped)
      .map(([name, revenue]) => {
        const pct = total > 0 ? Math.round((revenue / total) * 100) : 0
        return { name, revenue, pct }
      })
      .sort((a, b) => b.revenue - a.revenue)
  }, [bundles])

  const topClients = useMemo(() => {
    const grouped = bundles.reduce<Record<string, { revenue: number; contracts: number; overdue: number }>>((acc, b) => {
      const k = b.client_name || "Unknown Client"
      if (!acc[k]) acc[k] = { revenue: 0, contracts: 0, overdue: 0 }
      acc[k].revenue += toNum(b.value)
      acc[k].contracts += 1
      acc[k].overdue += toNum((b.stats as { overdue_tasks?: number } | undefined)?.overdue_tasks)
      return acc
    }, {})
    return Object.entries(grouped).map(([name, s]) => ({ name, ...s })).sort((a, b) => b.revenue - a.revenue).slice(0, 4)
  }, [bundles])

  const departmentAttendance = useMemo(() => {
    const grouped = attendanceRates.reduce<Record<string, { total: number; count: number }>>((acc, r) => {
      const k = r.department || "General"
      if (!acc[k]) acc[k] = { total: 0, count: 0 }
      acc[k].total += toNum(r.attendance_rate); acc[k].count += 1
      return acc
    }, {})
    return Object.entries(grouped)
      .map(([name, i]) => ({ name, attendance: i.count > 0 ? Math.round((i.total / i.count) * 10) / 10 : 0 }))
      .sort((a, b) => b.attendance - a.attendance).slice(0, 5)
  }, [attendanceRates])

  const revenueSummary = useMemo(() => {
    const totalRevenue = bundles.reduce((s, b) => s + toNum(b.value), 0)
    return {
      totalRevenue,
      avgContractValue: bundles.length > 0 ? totalRevenue / bundles.length : 0,
      activeContracts: opsStats?.active_contracts ?? bundles.length,
    }
  }, [bundles, opsStats])

  const exportCsv = () => {
    const rows = [
      ["Dashboard Export", new Date().toISOString()], [],
      ["KPI", "Value"],
      ["Total Contract Revenue", revenueSummary.totalRevenue],
      ["Avg Contract Value", revenueSummary.avgContractValue],
      ["Active Contracts", revenueSummary.activeContracts],
      ["Attendance Rate", attendance?.summary?.attendance_rate ?? 0],
      ["Avg Hours", attendance?.summary?.average_hours ?? 0],
      ["Total Tasks", taskStatusData.total],
      ["Task Completion Rate", `${taskStatusData.completionRate}%`], [],
      ["Top Clients", "Revenue", "Contracts", "Overdue"],
      ...topClients.map(c => [c.name, c.revenue, c.contracts, c.overdue]),
    ]
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url; a.download = `dashboard-analytics-${new Date().toISOString().slice(0, 10)}.csv`; a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="main-content min-h-screen flex flex-col bg-background/95 w-full">

      {/* ── Compact Header (Full Width & Sticky) ───────────────────────────── */}
      <header className="border-b border-border/60 bg-card/90 backdrop-blur-md flex-shrink-0 px-4 sm:px-6 py-2.5 z-10 w-full">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between w-full">
          <div className="flex items-center gap-2.5">
            <div className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-primary to-primary/80 text-primary-foreground shadow-xs flex-shrink-0">
              <LayoutDashboard className="h-4 w-4" />
              <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500 border border-card"></span>
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold tracking-tight leading-none">
                  {canSeeOps ? "Operations Analytics & Intelligence" : "My Dashboard"}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  <span className="h-1 w-1 rounded-full bg-emerald-500"></span> Live Pipeline
                </span>
              </div>
              <p className="text-[10px] text-muted-foreground mt-0.5 leading-none">
                {getGreeting()}, {firstName(user?.name)} · {formatLongDate(new Date())}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Switcher Tabs — Analytics is Default Active */}
            <div className="inline-flex items-center rounded-lg border border-border/60 bg-muted/60 p-0.5 shadow-2xs">
              {canSeeOps && (
                <button
                  onClick={() => setTab("analytics")}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
                    tab === "analytics"
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Activity className="h-3 w-3 text-blue-500" />
                  Analytics &amp; Trends
                </button>
              )}

              <button
                onClick={() => setTab("today")}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
                  tab === "today"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Sparkles className="h-3 w-3 text-primary" />
                Action Queue
              </button>
            </div>

            {tab === "analytics" && (
              <Select value={String(months)} onValueChange={v => setMonths(Number(v) as 3 | 6 | 12)}>
                <SelectTrigger className="w-[115px] h-7 text-xs">
                  <Calendar className="mr-1 h-3 w-3 text-muted-foreground" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="3">3 Months</SelectItem>
                  <SelectItem value="6">6 Months</SelectItem>
                  <SelectItem value="12">12 Months</SelectItem>
                </SelectContent>
              </Select>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => loadDashboardData(true)}
              disabled={refreshing}
              className="h-7 px-2.5 text-xs"
            >
              <RefreshCw className={`mr-1 h-3 w-3 ${refreshing ? "animate-spin text-primary" : "text-muted-foreground"}`} />
              Sync
            </Button>

            {tab === "analytics" && canSeeOps && (
              <Button variant="outline" size="sm" onClick={exportCsv} className="h-7 px-2.5 text-xs">
                <Download className="mr-1 h-3 w-3 text-muted-foreground" />
                CSV
              </Button>
            )}

            <Button asChild size="sm" className="h-7 px-3 text-xs shadow-2xs">
              <Link href="/work/my-work">
                <Briefcase className="mr-1 h-3 w-3" />
                My Work
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* ── Main Viewport Container (Full Fit & Responsive) ── */}
      <div className="flex-1 flex flex-col p-3 sm:p-4 lg:p-5 w-full space-y-3.5 overflow-y-auto custom-scrollbar">

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50/80 px-3 py-1.5 text-xs text-amber-900 shadow-2xs dark:bg-amber-950/20 dark:border-amber-800 dark:text-amber-200 shrink-0">
            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0 text-amber-600" />
            <span>{error}</span>
          </div>
        )}

        {/* ── 4 Ergonomic Hero KPI Cards (Full width fluid grid) ── */}
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 shrink-0">

          {/* KPI 1: Contract Revenue */}
          <Card className="border-border/60 bg-card/90 shadow-xs hover:shadow-md transition-all relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-blue-500 to-indigo-500" />
            <CardContent className="p-3 sm:p-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Contract Revenue</p>
                  <p className="text-xl sm:text-2xl font-extrabold tracking-tight mt-0.5 text-foreground">
                    {formatCurrency(revenueSummary.totalRevenue)}
                  </p>
                </div>
                <div className="rounded-xl bg-blue-500/10 p-2 text-blue-600 border border-blue-500/20 shadow-2xs">
                  <Activity className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-1 text-[10.5px] text-muted-foreground truncate">
                Avg: <span className="font-semibold text-foreground/80">{formatCurrency(revenueSummary.avgContractValue)}</span> / bundle · {formatPeriod(months)}
              </p>
            </CardContent>
          </Card>

          {/* KPI 2: Delivery Pressure / Overdue */}
          <Card className="border-border/60 bg-card/90 shadow-xs hover:shadow-md transition-all relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-red-500 to-amber-500" />
            <CardContent className="p-3 sm:p-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Delivery Pressure</p>
                  <div className="mt-0.5 flex items-baseline gap-1.5">
                    <p className={`text-xl sm:text-2xl font-extrabold tracking-tight ${myOverdueTasks.length > 0 ? "text-red-600 dark:text-red-400" : "text-foreground"}`}>
                      {myOverdueTasks.length}
                    </p>
                    {myOverdueTasks.length > 0 ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-red-500/10 px-1.5 py-0.2 text-[9px] font-semibold text-red-600 dark:text-red-400">
                        <Flame className="h-2.5 w-2.5" /> Action Req
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/10 px-1.5 py-0.2 text-[9px] font-semibold text-emerald-600">
                        Clean
                      </span>
                    )}
                  </div>
                </div>
                <div className={`rounded-xl p-2 border shadow-2xs ${myOverdueTasks.length > 0 ? "bg-red-500/10 text-red-600 border-red-500/20" : "bg-muted text-muted-foreground border-border"}`}>
                  <AlertTriangle className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-1 text-[10.5px] text-muted-foreground truncate">
                <span className="font-semibold text-foreground/80">{myProdTasks.length}</span> tasks assigned to you in production
              </p>
            </CardContent>
          </Card>

          {/* KPI 3: Operational Velocity */}
          <Card className="border-border/60 bg-card/90 shadow-xs hover:shadow-md transition-all relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-emerald-500 to-teal-400" />
            <CardContent className="p-3 sm:p-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Operational Velocity</p>
                  <div className="mt-0.5 flex items-baseline gap-1.5">
                    <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">{taskStatusData.completionRate}%</p>
                    <span className="inline-flex items-center text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <TrendingUp className="h-3 w-3 mr-0.5" /> High
                    </span>
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-500/10 p-2 text-emerald-600 border border-emerald-500/20 shadow-2xs">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-1 text-[10.5px] text-muted-foreground truncate">
                <span className="font-semibold text-foreground/80">{taskStatusData.done}</span> done of {taskStatusData.total} · {taskStatusData.active} in-flight
              </p>
            </CardContent>
          </Card>

          {/* KPI 4: Staff & Attendance */}
          <Card className="border-border/60 bg-card/90 shadow-xs hover:shadow-md transition-all relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-purple-500 to-pink-500" />
            <CardContent className="p-3 sm:p-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Staff &amp; Attendance</p>
                  <div className="mt-0.5 flex items-baseline gap-1.5">
                    <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
                      {adminData?.kpis?.active ?? (attendance?.summary?.total_employees ?? "11")}
                    </p>
                    <span className="text-[10px] text-muted-foreground">Active Staff</span>
                  </div>
                </div>
                <div className="rounded-xl bg-purple-500/10 p-2 text-purple-600 border border-purple-500/20 shadow-2xs">
                  <Users className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-1 text-[10.5px] text-muted-foreground truncate">
                {attendance?.summary?.attendance_rate !== undefined
                  ? `${toNum(attendance.summary.attendance_rate).toFixed(1)}% presence today`
                  : "All departments operational"}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* ── DEFAULT TAB: ANALYTICS & EXECUTIVE INTELLIGENCE (Fluid Responsive Fit) ── */}
        {tab === "analytics" && (
          <div className="flex-1 flex flex-col gap-3.5">
            {/* Top Grid: Attendance Area Chart (8 cols) + Service Revenue Mix (4 cols) */}
            <div className="grid gap-3.5 grid-cols-1 lg:grid-cols-12 items-stretch">

              {/* Chart 1: Attendance Trend & Logged Hours */}
              <Card className="lg:col-span-7 xl:col-span-8 border-border/60 bg-card/90 shadow-xs flex flex-col justify-between overflow-hidden">
                <CardHeader className="py-2.5 px-4 border-b border-border/50 bg-muted/20 flex flex-row items-center justify-between shrink-0">
                  <div>
                    <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-1.5 leading-none text-foreground">
                      <Activity className="h-4 w-4 text-blue-500" />
                      Attendance &amp; Hours Trend
                    </CardTitle>
                    <CardDescription className="text-[10.5px] mt-0.5">
                      Monthly presence percentage vs. average logged work hours
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="text-[10px] font-semibold py-0.5">
                    {formatPeriod(months)}
                  </Badge>
                </CardHeader>
                <CardContent className="pt-3 px-3 pb-2 flex-1">
                  <div className="h-[250px] sm:h-[270px] xl:h-[290px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={attendanceTrends} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="attendanceFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                        <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                        <YAxis yAxisId="left" domain={[0, 100]} tick={{ fontSize: 10 }} />
                        <YAxis yAxisId="right" orientation="right" domain={[0, 12]} tick={{ fontSize: 10 }} />
                        <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                        <Legend wrapperStyle={{ fontSize: '10.5px', paddingTop: '4px' }} />
                        <Area yAxisId="left" type="monotone" dataKey="attendance_rate" stroke="#3b82f6" strokeWidth={2.5} fill="url(#attendanceFill)" name="Attendance %" />
                        <Bar yAxisId="right" dataKey="average_hours" fill="#10b981" name="Avg Hours" radius={[3, 3, 0, 0]} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Chart 2: Service Revenue Breakdown (Clean Donut + Side Legend, No Overlap!) */}
              <Card className="lg:col-span-5 xl:col-span-4 border-border/60 bg-card/90 shadow-xs flex flex-col justify-between overflow-hidden">
                <CardHeader className="py-2.5 px-4 border-b border-border/50 bg-muted/20 flex flex-row items-center justify-between shrink-0">
                  <div>
                    <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-1.5 leading-none text-foreground">
                      <PieChartIcon className="h-4 w-4 text-emerald-500" />
                      Service Revenue Mix
                    </CardTitle>
                    <CardDescription className="text-[10.5px] mt-0.5">
                      Distribution across active packages
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="text-[10px] py-0.5 font-semibold">
                    {bundles.length} bundles
                  </Badge>
                </CardHeader>
                <CardContent className="p-3 flex-1 flex flex-col justify-center">
                  {serviceBreakdown.length === 0 ? (
                    <div className="flex items-center justify-center h-[240px] text-xs text-muted-foreground">
                      No service breakdown available.
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row items-center justify-between w-full h-full min-h-[250px] sm:min-h-[270px] xl:min-h-[290px] gap-3">
                      {/* Donut Chart without overlapping outer labels */}
                      <div className="w-full sm:w-[48%] h-[180px] sm:h-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={serviceBreakdown}
                              dataKey="revenue"
                              nameKey="name"
                              innerRadius="55%"
                              outerRadius="85%"
                              paddingAngle={3}
                            >
                              {serviceBreakdown.map((_, i) => (
                                <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(v: number) => formatCurrency(toNum(v))}
                              contentStyle={{ fontSize: '11px', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>

                      {/* Clean Side Legend with formatted currency & percentages */}
                      <div className="w-full sm:w-[52%] flex flex-col justify-center space-y-1.5 pr-1">
                        {serviceBreakdown.slice(0, 5).map((s, i) => (
                          <div key={s.name} className="flex items-center justify-between text-xs gap-2 p-1.5 rounded-lg bg-muted/20 border border-border/30 hover:bg-muted/40 transition-colors">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="h-2 w-2 rounded-full flex-shrink-0"
                                style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                              />
                              <span className="truncate font-medium text-foreground text-[10.5px]">{s.name}</span>
                            </div>
                            <div className="flex items-center gap-1.5 flex-shrink-0 text-[10.5px]">
                              <span className="font-bold text-foreground">{s.pct}%</span>
                              <span className="text-muted-foreground">({formatCurrency(s.revenue)})</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

            </div>

            {/* Bottom Grid: Department Attendance (4 cols) + Task Distribution (4 cols) + Top Clients (4 cols) */}
            <div className="grid gap-3.5 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 items-stretch">

              {/* Chart 3: Department Attendance */}
              <Card className="border-border/60 bg-card/90 shadow-xs flex flex-col justify-between overflow-hidden">
                <CardHeader className="py-2 px-3.5 border-b border-border/50 bg-muted/20 shrink-0">
                  <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-1.5 leading-none text-foreground">
                    <Users className="h-4 w-4 text-purple-500" />
                    Department Presence
                  </CardTitle>
                  <CardDescription className="text-[10px] mt-0.5">
                    Average presence rate by department
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-3 flex-1">
                  {departmentAttendance.length === 0 ? (
                    <div className="flex items-center justify-center h-[200px] text-xs text-muted-foreground">
                      No department records found.
                    </div>
                  ) : (
                    <div className="h-[210px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={departmentAttendance} layout="vertical" margin={{ left: 5, right: 15, top: 4, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                          <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 9 }} />
                          <YAxis type="category" dataKey="name" width={85} tick={{ fontSize: 9 }} />
                          <Tooltip formatter={(v: number) => `${toNum(v).toFixed(1)}%`} contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
                          <Bar dataKey="attendance" fill="#10b981" radius={[0, 4, 4, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Chart 4: Task Distribution */}
              <Card className="border-border/60 bg-card/90 shadow-xs flex flex-col justify-between overflow-hidden">
                <CardHeader className="py-2 px-3.5 border-b border-border/50 bg-muted/20 shrink-0">
                  <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-1.5 leading-none text-foreground">
                    <Briefcase className="h-4 w-4 text-indigo-500" />
                    Task Status Distribution
                  </CardTitle>
                  <CardDescription className="text-[10px] mt-0.5">
                    Across all {taskStatusData.total} company tasks
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-3 flex-1 flex flex-col justify-between">
                  <div className="h-[165px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={taskStatusData.chart} margin={{ top: 4, right: 8, left: -25, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                        <XAxis dataKey="name" tick={{ fontSize: 9.5 }} />
                        <YAxis tick={{ fontSize: 9.5 }} />
                        <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
                        <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                          {taskStatusData.chart.map((_, i) => (
                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="mt-2 pt-2 border-t border-border/40 flex flex-wrap gap-1 text-[10px] shrink-0">
                    <Badge variant="secondary" className="text-[9.5px] py-0 px-2 font-medium">Done: {taskStatusData.done}</Badge>
                    <Badge variant="secondary" className="text-[9.5px] py-0 px-2 font-medium">Active: {taskStatusData.active}</Badge>
                    <Badge variant="secondary" className="text-[9.5px] py-0 px-2 font-medium">Pending: {taskStatusData.pending}</Badge>
                    <Badge variant="destructive" className="text-[9.5px] py-0 px-2 font-medium">Overdue: {taskStatusData.overdue}</Badge>
                  </div>
                </CardContent>
              </Card>

              {/* Leaderboard: Top Clients by Value */}
              <Card className="md:col-span-2 lg:col-span-1 border-border/60 bg-card/90 shadow-xs flex flex-col justify-between overflow-hidden">
                <CardHeader className="py-2 px-3.5 border-b border-border/50 bg-muted/20 shrink-0">
                  <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-1.5 leading-none text-foreground">
                    <Flame className="h-4 w-4 text-amber-500" />
                    Top Clients Leaderboard
                  </CardTitle>
                  <CardDescription className="text-[10px] mt-0.5">
                    Highest value active contract packages
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-2.5 space-y-2 flex-1 flex flex-col justify-around">
                  {topClients.length === 0 ? (
                    <div className="flex items-center justify-center h-[200px] text-xs text-muted-foreground">
                      No client accounts active.
                    </div>
                  ) : (
                    topClients.map((client, i) => (
                      <div key={client.name} className="flex items-center justify-between rounded-lg border border-border/50 bg-muted/15 p-2 text-xs hover:bg-muted/30 transition-colors">
                        <div className="flex items-center gap-2 min-w-0 pr-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[9.5px] font-bold text-primary flex-shrink-0">
                            #{i + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-[11px] truncate leading-tight text-foreground">{client.name}</p>
                            <p className="text-[9.5px] text-muted-foreground">{client.contracts} active bundles</p>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="font-bold text-xs text-foreground">{formatCurrency(client.revenue)}</p>
                          <p className="text-[9.5px] text-muted-foreground">Overdue: <span className={client.overdue > 0 ? "text-red-500 font-semibold" : ""}>{client.overdue}</span></p>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

            </div>
          </div>
        )}

        {/* ── ACTION QUEUE TAB (Execution Center) ── */}
        {tab === "today" && (
          <div className="grid gap-3.5 grid-cols-1 lg:grid-cols-12 flex-1 items-stretch">

            {/* Left 7/12: Execution Engine */}
            <div className="lg:col-span-7 xl:col-span-8 space-y-3.5 flex flex-col">
              <Card className="border-border/60 bg-card/90 shadow-xs flex-1 flex flex-col justify-between">
                <CardHeader className="py-2 px-4 border-b bg-card/50 flex flex-row items-center justify-between shrink-0">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-sm sm:text-base font-bold">Action Queue</CardTitle>
                    <Badge variant="secondary" className="text-[10px] font-bold px-1.5 py-0">
                      {allActionTasks.length}
                    </Badge>
                  </div>

                  {/* Filter Pills */}
                  <div className="inline-flex rounded-md border bg-muted/60 p-0.5 text-[11px]">
                    <button
                      onClick={() => setActionFilter("all")}
                      className={`px-2 py-0.5 rounded font-medium transition-all ${
                        actionFilter === "all" ? "bg-card text-foreground shadow-2xs font-semibold" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      All ({allActionTasks.length})
                    </button>
                    <button
                      onClick={() => setActionFilter("overdue")}
                      className={`px-2 py-0.5 rounded font-medium transition-all ${
                        actionFilter === "overdue" ? "bg-red-500/10 text-red-600 shadow-2xs font-semibold" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Overdue ({myOverdueTasks.length})
                    </button>
                    <button
                      onClick={() => setActionFilter("today")}
                      className={`px-2 py-0.5 rounded font-medium transition-all ${
                        actionFilter === "today" ? "bg-card text-foreground shadow-2xs font-semibold" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Today ({allActionTasks.length - myOverdueTasks.length})
                    </button>
                  </div>
                </CardHeader>

                <CardContent className="p-2.5 space-y-1.5 flex-1 min-h-0 overflow-y-auto">
                  {filteredActionTasks.length === 0 ? (
                    <div className="rounded-xl border border-dashed p-6 text-center bg-muted/15">
                      <CheckCircle2 className="h-6 w-6 text-emerald-500 mx-auto mb-1.5 opacity-80" />
                      <h4 className="font-semibold text-xs">Action queue is clear</h4>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        No pending items matching this filter. Good work staying ahead of deadlines!
                      </p>
                    </div>
                  ) : (
                    filteredActionTasks.map(task => (
                      <Link
                        key={task.id}
                        href={task.href}
                        className="group flex items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-1.5 bg-card hover:bg-muted/40 hover:border-primary/40 transition-all shadow-2xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-xs group-hover:text-primary transition-colors truncate">
                              {task.title}
                            </span>
                            {taskPriorityBadge(task.priority)}
                            {task.isOverdue && (
                              <Badge variant="destructive" className="text-[9px] px-1 py-0 leading-none">
                                Overdue
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {task.context} · <span className="font-medium text-foreground/80">{task.due}</span>
                          </p>
                        </div>

                        <div className="flex items-center gap-1 flex-shrink-0">
                          <span className="text-[11px] font-medium text-muted-foreground group-hover:text-primary hidden sm:inline">
                            Open
                          </span>
                          <div className="rounded p-1 bg-muted/60 text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </div>
                        </div>
                      </Link>
                    ))
                  )}
                </CardContent>

                <div className="flex items-center justify-between px-3 py-1.5 border-t bg-card/30 shrink-0">
                  <Button asChild variant="outline" size="sm" className="h-6 text-xs px-2">
                    <Link href="/work/my-work">
                      <Briefcase className="h-3 w-3 mr-1" />
                      View All Deliverables
                    </Link>
                  </Button>
                  <Button asChild variant="ghost" size="sm" className="h-6 text-xs px-2">
                    <Link href="/work/myday">
                      Open My Day <ArrowRight className="h-3 w-3 ml-1" />
                    </Link>
                  </Button>
                </div>
              </Card>

              {/* Operational Vitals Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
                <div className="rounded-lg border border-border/60 bg-card p-2 shadow-2xs">
                  <p className="text-[9px] text-muted-foreground font-semibold uppercase tracking-wider">Active Contracts</p>
                  <p className="text-base font-bold mt-0.5">{opsStats?.active_contracts ?? bundles.length ?? 0}</p>
                  <p className="text-[9px] text-emerald-600 mt-0.2">{opsStats?.new_requests ?? 0} new requests</p>
                </div>

                <div className="rounded-lg border border-border/60 bg-card p-2 shadow-2xs">
                  <p className="text-[9px] text-muted-foreground font-semibold uppercase tracking-wider">Quota Used</p>
                  <p className="text-base font-bold mt-0.5">{opsStats?.quota_pct ?? 0}%</p>
                  <p className="text-[9px] text-muted-foreground mt-0.2">Allocation rate</p>
                </div>

                <div className="rounded-lg border border-border/60 bg-card p-2 shadow-2xs">
                  <p className="text-[9px] text-muted-foreground font-semibold uppercase tracking-wider">Review Backlog</p>
                  <p className={`text-base font-bold mt-0.5 ${(opsStats?.in_review_48h ?? 0) > 0 ? "text-amber-600" : ""}`}>
                    {opsStats?.in_review_48h ?? 0}
                  </p>
                  <p className="text-[9px] text-muted-foreground mt-0.2">Stuck &gt;48h</p>
                </div>

                <div className="rounded-lg border border-border/60 bg-card p-2 shadow-2xs">
                  <p className="text-[9px] text-muted-foreground font-semibold uppercase tracking-wider">Unassigned</p>
                  <p className={`text-base font-bold mt-0.5 ${(opsStats?.unassigned_tasks ?? 0) > 0 ? "text-blue-600" : ""}`}>
                    {opsStats?.unassigned_tasks ?? 0}
                  </p>
                  <p className="text-[9px] text-muted-foreground mt-0.2">Need assignee</p>
                </div>
              </div>
            </div>

            {/* Right 5/12: Unified Hub */}
            <div className="lg:col-span-5 xl:col-span-4 space-y-2.5 flex flex-col justify-between">
              <Card className="border-border/60 shadow-2xs flex-1 flex flex-col justify-between">
                <CardHeader className="py-1.5 px-3 border-b bg-card/50 shrink-0">
                  <div className="inline-flex rounded-md border bg-muted/60 p-0.5 text-xs">
                    <button
                      onClick={() => setRightTab("schedule")}
                      className={`flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold transition-all ${
                        rightTab === "schedule" ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Calendar className="h-3 w-3 text-primary" />
                      Today&apos;s Agenda ({events.length})
                    </button>
                    <button
                      onClick={() => setRightTab("deadlines")}
                      className={`flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold transition-all ${
                        rightTab === "deadlines" ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Briefcase className="h-3 w-3 text-emerald-600" />
                      Deadlines ({deadlines.length})
                    </button>
                  </div>
                </CardHeader>

                <CardContent className="p-2.5 flex-1 min-h-0 overflow-y-auto">
                  {rightTab === "schedule" ? (
                    events.length === 0 ? (
                      <div className="rounded-lg border border-dashed p-4 text-center bg-muted/15">
                        <Clock3 className="h-5 w-5 text-muted-foreground mx-auto mb-1 opacity-60" />
                        <p className="text-xs font-semibold">No meetings today</p>
                        <p className="text-[10px] text-muted-foreground">Schedule is clear for focused execution.</p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {events.slice(0, 3).map(e => (
                          <div key={e.id} className="flex items-start gap-2 rounded-lg border p-2 text-xs">
                            <Clock3 className="h-3 w-3 text-primary mt-0.5 flex-shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold truncate text-[11px]">{e.title}</p>
                              <p className="text-[9px] text-muted-foreground mt-0.5">{e.start_time || "All day"}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  ) : (
                    deadlines.length === 0 ? (
                      <div className="rounded-lg border border-dashed p-4 text-center bg-muted/15">
                        <p className="text-xs text-muted-foreground">No near-term deliverable deadlines found.</p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {deadlines.slice(0, 3).map(d => (
                          <div key={d.project} className="flex items-center justify-between rounded-lg border p-2 text-xs gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold truncate text-[11px]">{d.project}</p>
                              <p className="text-[9px] text-muted-foreground">{d.tasks_due_count} tasks · {formatShortDate(d.deadline)}</p>
                            </div>
                            <span className={`rounded-full border px-2 py-0.2 text-[9px] font-bold flex-shrink-0 ${statusTone(d.days_remaining)}`}>
                              {d.days_remaining < 0 ? "Late" : d.days_remaining === 0 ? "Today" : `${d.days_remaining}d`}
                            </span>
                          </div>
                        ))}
                      </div>
                    )
                  )}
                </CardContent>
              </Card>

              {/* Team Watchlist */}
              <Card className="border-border/60 shadow-2xs shrink-0">
                <CardHeader className="py-1 px-3 border-b bg-card/50">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xs font-bold flex items-center gap-1.5">
                      <Users className="h-3 w-3 text-purple-500" /> Team Watchlist
                    </CardTitle>
                    <span className="text-[9px] text-muted-foreground">
                      KPI: {weeklyStats?.KPI_ShareKnowledge?.percentage ?? 0}%
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="p-2 space-y-1.5">
                  {adminData?.expiring_contracts && adminData.expiring_contracts.length > 0 ? (
                    adminData.expiring_contracts.slice(0, 2).map(c => (
                      <div key={c.id} className="flex items-center justify-between rounded-md border p-1.5 text-xs">
                        <div className="min-w-0 pr-2">
                          <p className="font-semibold truncate text-[11px]">{c.user_name}</p>
                          <p className="text-[9px] text-muted-foreground truncate">{c.label}</p>
                        </div>
                        <Badge variant="secondary" className="text-[9px] font-bold bg-amber-500/10 text-amber-700 py-0">
                          {c.days_remaining}d left
                        </Badge>
                      </div>
                    ))
                  ) : (
                    <p className="text-[10px] text-muted-foreground text-center py-0.5">
                      No staff contracts expiring soon
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Quick Launchpad Portals */}
              <div className="grid grid-cols-2 gap-2 shrink-0">
                <Link
                  href="/work/myday"
                  className="flex items-center gap-2 rounded-lg border p-2 bg-gradient-to-br from-blue-500/5 to-cyan-500/5 hover:border-primary/50 transition-all text-xs font-semibold shadow-2xs"
                >
                  <Calendar className="h-3.5 w-3.5 text-blue-500" />
                  <span>My Day</span>
                </Link>

                <Link
                  href="/work/my-work"
                  className="flex items-center gap-2 rounded-lg border p-2 bg-gradient-to-br from-emerald-500/5 to-teal-500/5 hover:border-emerald-500/50 transition-all text-xs font-semibold shadow-2xs"
                >
                  <CheckSquare className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Deliverables</span>
                </Link>
              </div>
            </div>
          </div>
        )}

        <div className="pt-2 pb-1 flex items-center justify-between text-[10px] text-muted-foreground shrink-0 border-t border-border/40 mt-auto">
          <span>Brand Growth Digital Agency · Operations Platform</span>
          <span>Last refreshed: {lastUpdated ? lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "just now"}</span>
        </div>

      </div>
    </div>
  )
}
