"use client"

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { PageSkeleton } from "@/components/ui/skeleton-loader"
import { taskReportsApi } from "@/lib/task-reports-api"
import { exportDailyTasksToExcel, exportDailyTasksToCSV } from "@/lib/daily-task-exporter"
import { useAuth } from "@/contexts/auth-context"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react"
import { TaskIdBadge } from "@/components/work/TaskIdBadge"

interface TaskReportTask {
  id: number | string
  task_code?: string | null
  title: string
  project?: string
  priority: 'high' | 'medium' | 'low'
  status: 'pending' | 'in-progress' | 'completed' | 'cancelled' | 'blocked'
  due_date?: string
  source?: 'manual' | 'project' | 'manager' | 'deliverable' | 'checklist'
  user?: {
    id: number
    name: string
    department?: string
  }
}

interface TaskReportUser {
  id: number
  name: string
  department?: string
  total: number
  completed: number
  in_progress: number
  overdue: number
  locked: number
}

interface ReportFilters {
  projects: string[]
  teams: Array<{ id: number; name: string }>
  statuses: string[]
  priorities: string[]
  locked: string[]
}

// Local date formatter avoiding timezone shifts from toISOString()
const fmtLocalDate = (d: Date): string => {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

// Get Monday - Sunday of the week containing d
const getWeekRange = (d = new Date()) => {
  const current = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const day = current.getDay() // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diffToMon = day === 0 ? -6 : 1 - day
  const mon = new Date(current)
  mon.setDate(current.getDate() + diffToMon)
  const sun = new Date(mon)
  sun.setDate(mon.getDate() + 6)
  return {
    dateFrom: fmtLocalDate(mon),
    dateTo: fmtLocalDate(sun),
  }
}

// Get 1st day of month - last day of month containing d
const getMonthRange = (d = new Date()) => {
  const year = d.getFullYear()
  const month = d.getMonth()
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  return {
    dateFrom: fmtLocalDate(firstDay),
    dateTo: fmtLocalDate(lastDay),
  }
}

// Get today's local date
const getTodayRange = (d = new Date()) => {
  const todayStr = fmtLocalDate(d)
  return {
    dateFrom: todayStr,
    dateTo: todayStr,
  }
}

export default function DailyTaskReportPage() {
  const { hasAnyPermission } = useAuth()
  const canViewReport = hasAnyPermission(["reports.view", "reports.export"])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tasks, setTasks] = useState<TaskReportTask[]>([])
  const [users, setUsers] = useState<TaskReportUser[]>([])
  const [filters, setFilters] = useState<ReportFilters>({
    projects: [],
    teams: [],
    statuses: ["all", "pending", "in-progress", "completed", "cancelled", "blocked"],
    priorities: ["all", "high", "medium", "low"],
    locked: ["all", "manual", "locked"],
  })
  const [kpis, setKpis] = useState({
    completed_today: 0,
    overdue: 0,
    in_progress: 0,
    blocked: 0,
  })
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null)
  const [collapsedUsers, setCollapsedUsers] = useState<Set<number>>(new Set())
  const defaultWeek = getWeekRange()
  const [timeFilter, setTimeFilter] = useState<"all" | "today" | "week" | "month" | "custom">("week")
  const loadingRef = useRef(false)

  // Export states
  const [exporting, setExporting] = useState<false | 'xlsx' | 'csv'>(false)
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const [toastNotif, setToastNotif] = useState<{ type: 'success' | 'error'; msg: string } | null>(null)
  const exportMenuRef = useRef<HTMLDivElement>(null)

  const [filterState, setFilterState] = useState<{
    team: string
    project: string
    date_from: string
    date_to: string
    status: string
    priority: string
    locked: 'all' | 'manual' | 'locked'
  }>({
    team: "",
    project: "",
    date_from: defaultWeek.dateFrom,
    date_to: defaultWeek.dateTo,
    status: "all",
    priority: "all",
    locked: "all",
  })

  // Close export menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setExportMenuOpen(false)
      }
    }
    if (exportMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside)
      return () => document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [exportMenuOpen])

  // Selected employee object
  const selectedUser = useMemo(() => {
    if (!selectedUserId) return null
    return users.find((u) => u.id === selectedUserId) || null
  }, [users, selectedUserId])

  const validUsers = useMemo(() => {
    return users.filter((u) => u && typeof u.id === 'number' && u.id > 0)
  }, [users])

  const applyTimeFilter = (filter: "all" | "today" | "week" | "month") => {
    setTimeFilter(filter)
    let dateFrom = ""
    let dateTo = ""
    if (filter === "today") {
      const r = getTodayRange()
      dateFrom = r.dateFrom
      dateTo = r.dateTo
    } else if (filter === "week") {
      const r = getWeekRange()
      dateFrom = r.dateFrom
      dateTo = r.dateTo
    } else if (filter === "month") {
      const r = getMonthRange()
      dateFrom = r.dateFrom
      dateTo = r.dateTo
    }
    const newState = { ...filterState, date_from: dateFrom, date_to: dateTo }
    setFilterState(newState)
    loadData(false, newState, selectedUserId)
  }

  const loadData = async (
    background = false,
    overrideFilters?: typeof filterState,
    overrideUserId?: number | null
  ) => {
    if (loadingRef.current) return
    loadingRef.current = true
    if (!background) setLoading(true)
    setError(null)
    const currentFilters = overrideFilters ?? filterState
    const uid = overrideUserId !== undefined ? overrideUserId : selectedUserId

    const params = {
      ...currentFilters,
      user_id: uid ?? undefined,
    }

    try {
      const response = await taskReportsApi.dailyTasks(params)
      if (response?.success) {
        setTasks(response.data.tasks || [])
        setUsers(response.data.users || [])
        setFilters(response.data.filters || filters)
        setKpis(response.data.kpis || kpis)
        if (typeof window !== "undefined") {
          try {
            const cacheKey = `cache_daily_tasks_${currentFilters.date_from}_${currentFilters.date_to}_${currentFilters.team}_${currentFilters.project}_${currentFilters.status}_${currentFilters.priority}_${uid ?? 'all'}`
            sessionStorage.setItem(cacheKey, JSON.stringify({
              data: response.data,
              timestamp: Date.now(),
            }))
          } catch {}
        }
      } else {
        setError(response?.message || "Failed to load report")
      }
    } catch (err: any) {
      setError(err.message || "Failed to load report")
    } finally {
      setLoading(false)
      loadingRef.current = false
    }
  }

  useEffect(() => {
    if (canViewReport) {
      let hasCache = false
      if (typeof window !== "undefined") {
        try {
          const cacheKey = `cache_daily_tasks_${filterState.date_from}_${filterState.date_to}_${filterState.team}_${filterState.project}_${filterState.status}_${filterState.priority}_${selectedUserId ?? 'all'}`
          const cachedStr = sessionStorage.getItem(cacheKey)
          if (cachedStr) {
            const cached = JSON.parse(cachedStr)
            if (cached?.data && Date.now() - (cached.timestamp || 0) < 5 * 60 * 1000) {
              setTasks(cached.data.tasks || [])
              setUsers(cached.data.users || [])
              setFilters(cached.data.filters || filters)
              setKpis(cached.data.kpis || kpis)
              setLoading(false)
              hasCache = true
            }
          }
        } catch {}
      }
      loadData(hasCache, filterState, selectedUserId)
    } else {
      setLoading(false)
    }
  }, [canViewReport])

  useAutoRefresh((background) => loadData(background), 30_000)

  const toggleCollapse = (userId: number) => {
    setCollapsedUsers((prev) => {
      const next = new Set(prev)
      next.has(userId) ? next.delete(userId) : next.add(userId)
      return next
    })
  }

  const handleSelectUser = (userId: number | null) => {
    setSelectedUserId(userId)
    loadData(false, filterState, userId)
  }

  const handleExport = async (format: 'xlsx' | 'csv') => {
    if (exporting) return
    setExportMenuOpen(false)
    setExporting(format)
    setToastNotif(null)

    try {
      // 1. Fetch exact matching data from backend query
      const exportParams = {
        ...filterState,
        user_id: selectedUserId ?? undefined,
      }
      const response = await taskReportsApi.exportDailyTasks(exportParams)

      if (!response?.success) {
        setToastNotif({
          type: 'error',
          msg: response?.message || 'Failed to export daily tasks report.',
        })
        return
      }

      const exportData = response.data
      const totalRecords = exportData?.tasks?.length ?? 0

      // Requirement 10: If no matching records: Do NOT generate an empty file.
      if (totalRecords === 0) {
        setToastNotif({
          type: 'error',
          msg: 'No tasks found for the selected filters.',
        })
        return
      }

      // 2. Identify team name if filtered
      const teamObj = filters.teams.find((t) => t.id.toString() === filterState.team)

      const options = {
        data: exportData,
        activeFilters: {
          selectedUserName: selectedUser?.name ?? exportData.employee?.name ?? null,
          selectedUserCount: selectedUserId ? 1 : null,
          teamName: teamObj?.name ?? null,
          date_from: filterState.date_from || undefined,
          date_to: filterState.date_to || undefined,
          status: filterState.status,
          priority: filterState.priority,
        },
      }

      let downloadedFileName = ''
      if (format === 'xlsx') {
        downloadedFileName = await exportDailyTasksToExcel(options)
      } else {
        downloadedFileName = exportDailyTasksToCSV(options)
      }

      setToastNotif({
        type: 'success',
        msg: `Export completed successfully (${totalRecords} task${totalRecords === 1 ? '' : 's'}).`,
      })
    } catch (err: any) {
      console.error('Daily task export error:', err)
      setToastNotif({
        type: 'error',
        msg: err?.message || 'Unable to export report. Please try again.',
      })
    } finally {
      setExporting(false)
    }
  }

  // Group tasks by user
  const tasksByUser = useMemo(() => {
    const visibleTasks = selectedUserId ? tasks.filter((t) => t.user?.id === selectedUserId) : tasks
    const grouped = new Map<number, { user: TaskReportUser; tasks: TaskReportTask[] }>()
    users.forEach((u) => {
      if (selectedUserId && u.id !== selectedUserId) return
      grouped.set(u.id, { user: u, tasks: [] })
    })
    visibleTasks.forEach((t) => {
      const uid = t.user?.id ?? -1
      if (!grouped.has(uid)) {
        grouped.set(uid, {
          user: { id: uid, name: t.user?.name ?? "Unknown", department: t.user?.department, total: 0, completed: 0, in_progress: 0, overdue: 0, locked: 0 },
          tasks: [],
        })
      }
      grouped.get(uid)!.tasks.push(t)
    })
    return Array.from(grouped.values())
  }, [tasks, users, selectedUserId])

  const statusConfig: Record<string, { label: string; color: string; icon: ReactNode }> = {
    completed: { label: "Done", color: "text-green-600", icon: <CheckCircle2 className="h-3.5 w-3.5 text-green-500" /> },
    "in-progress": { label: "In Progress", color: "text-blue-600", icon: <Clock className="h-3.5 w-3.5 text-blue-500" /> },
    pending: { label: "Pending", color: "text-muted-foreground", icon: <Clock className="h-3.5 w-3.5 text-muted-foreground" /> },
    cancelled: { label: "Cancelled", color: "text-muted-foreground", icon: <XCircle className="h-3.5 w-3.5 text-muted-foreground" /> },
    blocked: { label: "Blocked", color: "text-red-600", icon: <XCircle className="h-3.5 w-3.5 text-red-500" /> },
  }

  const priorityColor = (p: string) =>
    p === "high" ? "bg-red-100 text-red-700 border-red-200" :
    p === "medium" ? "bg-amber-100 text-amber-700 border-amber-200" :
    "bg-slate-100 text-slate-600 border-slate-200"

  const initials = (name?: string | null) => {
    if (!name) return "?"
    const parts = name.trim().split(/\s+/).filter(Boolean)
    if (parts.length === 0) return "?"
    return parts.slice(0, 2).map((w) => w[0]).join("").toUpperCase()
  }

  const avatarColor = (name?: string | null) => {
    const colors = ["bg-violet-500", "bg-blue-500", "bg-emerald-500", "bg-orange-500", "bg-pink-500", "bg-cyan-500", "bg-indigo-500"]
    const str = name || ""
    let h = 0
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) & 0xffff
    return colors[h % colors.length]
  }

  if (!canViewReport) {
    return (
      <div className="w-full p-4">
        <Card className="border-border/60">
          <CardHeader className="p-4">
            <CardTitle className="text-base font-bold">Daily To-Do Report</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">Access restricted by report permissions.</p>
          </CardHeader>
        </Card>
      </div>
    )
  }

  if (loading) return <PageSkeleton />

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div>
          <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Daily To-Do Report</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
            {selectedUser ? `Viewing daily to-dos for ${selectedUser.name}` : "Personal to-dos across the team"}
          </p>
        </div>
        {/* Compact KPI chips */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center gap-1.5 rounded-lg border bg-green-500/10 border-green-500/20 px-2.5 py-1 text-xs">
            <CheckCircle2 className="h-3 w-3 text-green-600" />
            <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">Done</span>
            <span className="font-bold text-green-700 dark:text-green-400 text-xs">{kpis.completed_today}</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg border bg-red-500/10 border-red-500/20 px-2.5 py-1 text-xs">
            <AlertCircle className="h-3 w-3 text-red-600" />
            <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">Overdue</span>
            <span className="font-bold text-red-700 dark:text-red-400 text-xs">{kpis.overdue}</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg border bg-blue-500/10 border-blue-500/20 px-2.5 py-1 text-xs">
            <Clock className="h-3 w-3 text-blue-600" />
            <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">Progress</span>
            <span className="font-bold text-blue-700 dark:text-blue-400 text-xs">{kpis.in_progress}</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg border bg-muted/40 border-border/60 px-2.5 py-1 text-xs">
            <XCircle className="h-3 w-3 text-muted-foreground" />
            <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">Blocked</span>
            <span className="font-bold text-xs">{kpis.blocked}</span>
          </div>
        </div>

            {/* Actions: Export Dropdown + Refresh */}
            <div className="flex items-center gap-2">
              <div className="relative inline-block text-left" ref={exportMenuRef}>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setExportMenuOpen(!exportMenuOpen)}
                  disabled={Boolean(exporting)}
                  className="h-8 gap-1.5 border-primary/40 text-primary hover:bg-primary/10 font-medium text-xs shadow-sm transition-all"
                  title="Export tasks matching current filters"
                >
                  {exporting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                      <span>
                        {selectedUser ? `Exporting ${selectedUser.name}...` : 'Preparing export...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Download className="h-3.5 w-3.5" />
                      <span>{selectedUser ? `Export (${selectedUser.name.split(' ')[0]})` : 'Export'}</span>
                      <ChevronDown className="h-3 w-3 opacity-70" />
                    </>
                  )}
                </Button>

                {exportMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-60 rounded-lg border bg-popover p-1.5 shadow-xl ring-1 ring-black/5 z-50 text-xs">
                    <div className="px-2.5 py-1.5 border-b border-border/60 mb-1">
                      <p className="font-semibold text-foreground truncate">
                        {selectedUser ? selectedUser.name : 'All Employees'}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {tasks.length} matching task{tasks.length === 1 ? '' : 's'}
                      </p>
                    </div>

                    <button
                      onClick={() => handleExport('xlsx')}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-left hover:bg-muted font-medium transition group"
                    >
                      <FileSpreadsheet className="h-4 w-4 text-emerald-600 shrink-0 group-hover:scale-105 transition-transform" />
                      <div className="flex-1">
                        <div className="text-foreground font-semibold flex items-center justify-between">
                          <span>Export Excel (.xlsx)</span>
                          <span className="text-[9px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-normal">Recommended</span>
                        </div>
                        <p className="text-[10px] text-muted-foreground">Styled business report with filters & summary</p>
                      </div>
                    </button>

                    <button
                      onClick={() => handleExport('csv')}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-left hover:bg-muted font-medium transition group"
                    >
                      <FileText className="h-4 w-4 text-blue-600 shrink-0 group-hover:scale-105 transition-transform" />
                      <div className="flex-1">
                        <div className="text-foreground font-semibold">Export CSV (.csv)</div>
                        <p className="text-[10px] text-muted-foreground">Clean UTF-8 BOM with multilingual support</p>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              <Button variant="outline" size="sm" onClick={() => loadData()} className="h-8 gap-1.5">
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </Button>
            </div>
          </div>

        <div className="space-y-3">
          {/* Toast Notification Banner */}
          {toastNotif && (
            <div
              className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm shadow-sm transition-all ${
                toastNotif.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : 'border-green-200 bg-green-50 text-green-700'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {toastNotif.type === 'error' ? (
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
                )}
                <span className="font-medium">{toastNotif.msg}</span>
              </div>
              <button
                onClick={() => setToastNotif(null)}
                className="text-xs px-2 py-0.5 rounded opacity-70 hover:opacity-100 hover:bg-black/5"
              >
                ✕
              </button>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {/* ── Filter bar ── */}
          <div className="rounded-lg border bg-card px-3 py-2 overflow-x-auto shadow-sm">
            <div className="flex items-center gap-2 min-w-max">
              {/* Time pills */}
              {(["all", "today", "week", "month"] as const).map((f) => {
                const labels = { all: "All", today: "Today", week: "This Week", month: "This Month" }
                return (
                  <button
                    key={f}
                    onClick={() => applyTimeFilter(f)}
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                      timeFilter === f
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-border bg-muted/40 text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {labels[f]}
                  </button>
                )
              })}

              <div className="w-px h-4 bg-border shrink-0" />

              {/* Employee Selector Dropdown */}
              <Select
                value={selectedUserId ? selectedUserId.toString() : "all"}
                onValueChange={(v) => handleSelectUser(v === "all" ? null : parseInt(v, 10))}
              >
                <SelectTrigger className="h-7 w-[140px] text-xs shrink-0 font-medium">
                  <SelectValue placeholder="All employees" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All employees</SelectItem>
                  {validUsers.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)}>
                      {u.name || "Unknown"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Team Selector Dropdown */}
              <Select
                value={filterState.team || "all"}
                onValueChange={(v) => {
                  const newState = { ...filterState, team: v === "all" ? "" : v }
                  setFilterState(newState)
                  loadData(false, newState, selectedUserId)
                }}
              >
                <SelectTrigger className="h-7 w-[110px] text-xs shrink-0"><SelectValue placeholder="All teams" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All teams</SelectItem>
                  {filters.teams.map((t) => <SelectItem key={t.id} value={t.id.toString()}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>

              {/* Status Selector Dropdown */}
              <Select
                value={filterState.status}
                onValueChange={(v) => {
                  const newState = { ...filterState, status: v }
                  setFilterState(newState)
                  loadData(false, newState, selectedUserId)
                }}
              >
                <SelectTrigger className="h-7 w-[110px] text-xs shrink-0"><SelectValue placeholder="All status" /></SelectTrigger>
                <SelectContent>
                  {filters.statuses.map((s) => <SelectItem key={s} value={s}>{s === "all" ? "All status" : s.replace('-', ' ')}</SelectItem>)}
                </SelectContent>
              </Select>

              {/* Priority Selector Dropdown */}
              <Select
                value={filterState.priority}
                onValueChange={(v) => {
                  const newState = { ...filterState, priority: v }
                  setFilterState(newState)
                  loadData(false, newState, selectedUserId)
                }}
              >
                <SelectTrigger className="h-7 w-[110px] text-xs shrink-0"><SelectValue placeholder="All priority" /></SelectTrigger>
                <SelectContent>
                  {filters.priorities.map((p) => <SelectItem key={p} value={p}>{p === "all" ? "All priority" : p}</SelectItem>)}
                </SelectContent>
              </Select>

              <div className="w-px h-4 bg-border shrink-0" />

              <span className="text-xs text-muted-foreground shrink-0">From</span>
              <Input
                type="date"
                value={filterState.date_from}
                onChange={(e) => { setTimeFilter("custom"); setFilterState({ ...filterState, date_from: e.target.value }) }}
                className="h-7 w-[130px] text-xs shrink-0"
              />
              <span className="text-xs text-muted-foreground shrink-0">To</span>
              <Input
                type="date"
                value={filterState.date_to}
                onChange={(e) => { setTimeFilter("custom"); setFilterState({ ...filterState, date_to: e.target.value }) }}
                className="h-7 w-[130px] text-xs shrink-0"
              />

              <Button
                onClick={() => loadData(false, filterState, selectedUserId)}
                size="sm"
                className="h-7 px-4 text-xs shrink-0"
              >
                Apply
              </Button>
            </div>
          </div>

          {/* ── Person quick-filter chips ── */}
          {validUsers.length > 0 && (
            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-xs font-medium text-muted-foreground mr-1">Employee:</span>
              <button
                onClick={() => handleSelectUser(null)}
                className={`rounded-full border px-3 py-0.5 text-xs font-medium transition ${
                  !selectedUserId
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "border-border bg-muted/40 text-muted-foreground hover:bg-muted"
                }`}
              >
                All ({validUsers.length} people)
              </button>
              {validUsers.map((u) => (
                <button
                  key={u.id}
                  onClick={() => handleSelectUser(u.id === selectedUserId ? null : u.id)}
                  className={`rounded-full border px-3 py-0.5 text-xs font-medium transition ${
                    selectedUserId === u.id
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border bg-muted/40 text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {u.name || "Unknown"} · {u.total}
                </button>
              ))}
            </div>
          )}

          {/* ── Per-person grouped cards ── */}
          {tasksByUser.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                No to-dos found for the selected filters.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {tasksByUser.map(({ user, tasks: userTasks }) => {
                const pct = user.total > 0 ? Math.round((user.completed / user.total) * 100) : 0
                const isCollapsed = collapsedUsers.has(user.id)
                return (
                  <Card key={user.id} className="overflow-hidden shadow-sm">
                    {/* Person header */}
                    <button
                      className="w-full text-left"
                      onClick={() => toggleCollapse(user.id)}
                    >
                      <div className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40 transition">
                        {/* Avatar */}
                        <div className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white shrink-0 shadow-sm ${avatarColor(user.name)}`}>
                          {initials(user.name)}
                        </div>

                        {/* Name + dept */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm">{user.name || "Unknown"}</span>
                            {user.department && <span className="text-xs text-muted-foreground">({user.department})</span>}
                          </div>
                          {/* Progress bar */}
                          <div className="mt-1 flex items-center gap-2">
                            <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden max-w-[200px]">
                              <div className="h-full rounded-full bg-green-500 transition-all" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="text-xs text-muted-foreground shrink-0">{pct}%</span>
                          </div>
                        </div>

                        {/* Stats */}
                        <div className="flex items-center gap-3 text-xs shrink-0">
                          <span className="flex items-center gap-1 text-green-600"><CheckCircle2 className="h-3.5 w-3.5" />{user.completed}</span>
                          <span className="flex items-center gap-1 text-blue-600"><Clock className="h-3.5 w-3.5" />{user.in_progress}</span>
                          {user.overdue > 0 && <span className="flex items-center gap-1 text-red-600"><AlertCircle className="h-3.5 w-3.5" />{user.overdue}</span>}
                          <Badge variant="outline" className="text-xs font-medium">{user.total} items</Badge>
                        </div>

                        {/* Collapse icon */}
                        {isCollapsed ? <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" /> : <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />}
                      </div>
                    </button>

                    {/* To-do rows */}
                    {!isCollapsed && (
                      <div className="border-t">
                        {userTasks.length === 0 ? (
                          <p className="px-4 py-3 text-xs text-muted-foreground">No to-dos</p>
                        ) : (
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="border-b bg-muted/30 text-left text-muted-foreground">
                                <th className="px-4 py-2 font-medium w-[40%]">To-Do</th>
                                <th className="px-2 py-2 font-medium">Status</th>
                                <th className="px-2 py-2 font-medium">Priority</th>
                                <th className="px-2 py-2 font-medium">Due Date</th>
                              </tr>
                            </thead>
                            <tbody>
                              {userTasks.map((task) => {
                                const sc = statusConfig[task.status] ?? statusConfig["pending"]
                                return (
                                  <tr key={task.id} className="border-b last:border-b-0 hover:bg-muted/20 transition">
                                    <td className="px-4 py-2.5">
                                      <div className="flex items-center gap-2 min-w-0">
                                        {sc.icon}
                                        <TaskIdBadge id={task.id} taskCode={task.task_code} size="xs" />
                                        {task.source === "checklist" && (
                                          <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium bg-sky-100/70 text-sky-800 dark:bg-sky-950 dark:text-sky-300 shrink-0">
                                            Checklist
                                          </span>
                                        )}
                                        {task.source === "deliverable" && (
                                          <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium bg-purple-100/70 text-purple-800 dark:bg-purple-950 dark:text-purple-300 shrink-0">
                                            Deliverable
                                          </span>
                                        )}
                                        <span className={`font-medium truncate ${task.status === "completed" ? "line-through text-muted-foreground" : ""}`}>
                                          {task.title}
                                        </span>
                                      </div>
                                    </td>
                                    <td className="px-2 py-2.5">
                                      <span className={`font-medium ${sc.color}`}>{sc.label}</span>
                                    </td>
                                    <td className="px-2 py-2.5">
                                      <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${priorityColor(task.priority)}`}>
                                        {task.priority}
                                      </span>
                                    </td>
                                    <td className="px-2 py-2.5 text-muted-foreground">
                                      {task.due_date ? (
                                        <span className={task.due_date < fmtLocalDate(new Date()) && task.status !== "completed" ? "text-red-600 font-medium" : ""}>
                                          {task.due_date}
                                        </span>
                                      ) : "--"}
                                    </td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        )}
                      </div>
                    )}
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      </div>
  )
}
