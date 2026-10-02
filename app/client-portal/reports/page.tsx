"use client"

import React, { useEffect, useMemo, useState } from "react"
import {
  Loader2, BarChart3, CheckCircle2, Clock, AlertCircle, TrendingUp,
  FolderOpen, Calendar, DollarSign, ChevronDown, ChevronUp,
  Activity, Target, Printer, Search, X, SlidersHorizontal, AlertTriangle, FileDown,
} from "lucide-react"
import { portalApi, type PortalReport } from "@/lib/portal-api"

// â”€â”€â”€ Palette â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const P = {
  bg:          "#F8FAFC",
  surface:     "#FFFFFF",
  surfaceHov:  "#F1F5F9",
  border:      "rgba(0,0,0,0.07)",
  borderBright:"rgba(0,0,0,0.13)",
  purple:      "#1D4ED8",
  purpleDim:   "rgba(29,78,216,0.7)",
  purpleFaint: "rgba(29,78,216,0.08)",
  purpleSoft:  "rgba(29,78,216,0.12)",
  fg:          "#0F172A",
  fgDim:       "rgba(15,23,42,0.55)",
  fgFaint:     "rgba(15,23,42,0.25)",
}

function fmtDate(d: string | null) {
  if (!d) return "—"
  const [y, m, day] = d.split("-").map(Number)
  return new Date(y, m - 1, day).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })
}

function fmtMonthRange(s: string | null, e: string | null): string | null {
  const mo = (d: string, yr = false) => { const [y,m] = d.split("-").map(Number); return new Date(y,m-1,1).toLocaleDateString("en-US", yr ? {month:"short",year:"2-digit"} : {month:"short"}) }
  if (s && e) { const [sy,sm]=s.split("-").map(Number), [ey,em]=e.split("-").map(Number); return sy===ey&&sm===em ? mo(e,true) : `${mo(s)} - ${mo(e,true)}` }
  if (e) return `Until ${mo(e,true)}`
  if (s) return `From ${mo(s,true)}`
  return null
}

function fmtCurrency(n: number, cur = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(n)
}

function fmtMoney(n: number) {
  if (n <= 0) return "—"
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
  if (n >= 10_000) return `$${(n / 1_000).toFixed(0)}k`
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`
  return `$${n.toLocaleString()}`
}

function parseLocalDate(dateStr: string | null | undefined) {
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

function isOverdue(r: PortalReport) {
  if (!r.contract_end || r.status === "completed") return false
  const due = parseLocalDate(r.contract_end)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return due ? due.getTime() < today.getTime() : false
}

function exportToExcel(reports: PortalReport[]) {
  const rows = [
    ["Engagement", "Type", "Status", "Start Date", "End Date", "Completion %", "Avg Progress %", "Total Deliverables", "Done", "In Progress", "In Review", "Planned", "Budget (USD)", "Spent (USD)"],
    ...reports.map(r => [
      r.name,
      r.type ?? "",
      r.status,
      r.contract_start ?? "",
      r.contract_end ?? "",
      r.completion_pct,
      r.avg_progress,
      r.task_stats.total,
      r.task_stats.completed,
      r.task_stats.in_progress,
      r.task_stats.review,
      r.task_stats.pending,
      r.total_budget > 0 ? r.total_budget : "",
      r.spent > 0 ? r.spent : "",
    ]),
  ]
  const csv = rows.map(row =>
    row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",")
  ).join("\n")
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement("a")
  a.href     = url
  a.download = `project-reports-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function isDueSoon(r: PortalReport) {
  if (!r.contract_end || r.status === "completed") return false
  const days = (new Date(r.contract_end).getTime() - Date.now()) / 86400000
  return days >= 0 && days <= 14
}

// ─── SVG Donut Ring ───────────────────────────────────────────────────────────
function Ring({ pct, color = "#1D4ED8", size = 64, stroke = 6 }: {
  pct: number; color?: string; size?: number; stroke?: number
}) {
  const r    = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  const dash = Math.min(pct, 100) / 100 * circ
  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)", flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(0,0,0,0.06)" strokeWidth={stroke} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke={color} strokeWidth={stroke}
        strokeDasharray={`${dash} ${circ - dash}`}
        strokeLinecap="round"
        style={{ transition: "stroke-dasharray 0.8s ease" }}
      />
    </svg>
  )
}

function Bar({ pct, color }: { pct: number; color?: string }) {
  const c = color ?? (pct >= 75 ? "#059669" : pct >= 40 ? "#1D4ED8" : "#f59e0b")
  return (
    <div style={{ height: 5, background: "rgba(30,58,138,0.08)", borderRadius: 99, overflow: "hidden" }}>
      <div style={{ height: "100%", width: `${Math.min(pct, 100)}%`, background: c, borderRadius: 99, transition: "width .7s ease" }} />
    </div>
  )
}

function BreakdownRow({ label, count, total, color }: { label: string; count: number; total: number; color: string }) {
  const pct = total > 0 ? (count / total) * 100 : 0
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div style={{ width: 7, height: 7, borderRadius: "50%", background: color, flexShrink: 0 }} />
      <span style={{ fontSize: 12, color: P.fgDim, minWidth: 80 }}>{label}</span>
      <div style={{ flex: 1, height: 4, background: P.surfaceHov, borderRadius: 99, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 99 }} />
      </div>
      <span style={{ fontSize: 12, fontWeight: 700, color: P.fg, width: 20, textAlign: "right" }}>{count}</span>
    </div>
  )
}

// ─── Status config ────────────────────────────────────────────────────────────
const STATUS_CFG: Record<string, { bg: string; color: string; label: string; dot: string }> = {
  active:    { bg: "rgba(16,185,129,0.1)",   color: "#065f46", label: "Active",    dot: "#10b981" },
  "on-hold": { bg: "rgba(245,158,11,0.1)",   color: "#92400e", label: "On Hold",   dot: "#f59e0b" },
  completed: { bg: "rgba(29,78,216,0.08)",   color: "#1D4ED8", label: "Completed", dot: "#3b82f6" },
  cancelled: { bg: "rgba(100,116,139,0.12)", color: "#475569", label: "Cancelled", dot: "#94a3b8" },
}

const TASK_STATUS_CFG: Record<string, { bg: string; color: string; label: string }> = {
  "in-progress": { bg: "rgba(29,78,216,0.1)",    color: "#1D4ED8", label: "In Progress" },
  review:        { bg: "rgba(245,158,11,0.1)",   color: "#92400e", label: "In Review"   },
  completed:     { bg: "rgba(16,185,129,0.1)",   color: "#065f46", label: "Completed"   },
  pending:       { bg: "rgba(148,163,184,0.12)", color: "#475569", label: "Planned"     },
}

// ─── Types ────────────────────────────────────────────────────────────────────
type StatusFilter   = "all" | "active" | "on-hold" | "completed" | "cancelled"
type DueDateFilter  = "all" | "overdue" | "due-soon" | "this-month" | "no-deadline"
type ProgressFilter = "all" | "not-started" | "in-progress" | "done"
type SortOption     = "newest" | "oldest" | "completion-desc" | "completion-asc" | "due-asc" | "due-desc"

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 8px", borderRadius: 99, background: P.purpleFaint, border: `1px solid rgba(29,78,216,0.2)`, fontSize: 10, fontWeight: 600, color: P.purple }}>
      {label}
      <button onClick={onRemove} style={{ background: "none", border: "none", cursor: "pointer", color: P.purple, padding: 0, display: "flex", alignItems: "center" }}>
        <X style={{ width: 9, height: 9 }} />
      </button>
    </span>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function ReportsPage() {
  const [reports,    setReports]    = useState<PortalReport[]>([])
  const [loading,    setLoading]    = useState(true)
  const [error,      setError]      = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<number | null>(null)

  // Filter state
  const [search,         setSearch]         = useState("")
  const [statusFilter,   setStatusFilter]   = useState<StatusFilter>("all")
  const [typeFilter,     setTypeFilter]     = useState("all")
  const [dueDateFilter,  setDueDateFilter]  = useState<DueDateFilter>("all")
  const [progressFilter, setProgressFilter] = useState<ProgressFilter>("all")
  const [sortBy,         setSortBy]         = useState<SortOption>("newest")
  const [showFilters,    setShowFilters]    = useState(false)

  const loadReports = React.useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res: any = await portalApi.reports()
      const data: PortalReport[] = Array.isArray(res?.reports)
        ? res.reports
        : Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
            ? res
            : []

      setReports(data)
      const first = data.find((r: PortalReport) => r.status === "active") ?? data[0]
      if (first) setExpandedId(first.id)
    } catch {
      setError("Failed to load reports.")
      setReports([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadReports()
  }, [loadReports])

  useEffect(() => {
    const timer = setInterval(loadReports, 30_000)
    return () => clearInterval(timer)
  }, [loadReports])

  useEffect(() => {
    return () => {
      setShowFilters(false)
    }
  }, [])

  const uniqueTypes = useMemo(() => {
    const t = Array.from(new Set(reports.map(r => r.type).filter(Boolean))) as string[]
    return t.sort()
  }, [reports])

  const counts = useMemo(() => {
    const now = new Date()
    return {
      all:       reports.length,
      active:    reports.filter(r => r.status === "active").length,
      "on-hold": reports.filter(r => r.status === "on-hold").length,
      completed: reports.filter(r => r.status === "completed").length,
      cancelled: reports.filter(r => r.status === "cancelled").length,
      overdue:   reports.filter(r => {
        if (!r.contract_end || r.status === "completed") return false
        const due = parseLocalDate(r.contract_end)
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        return due ? due.getTime() < today.getTime() : false
      }).length,
    }
  }, [reports])

  const activeFilterCount = useMemo(() => {
    let n = 0
    if (statusFilter   !== "all") n++
    if (typeFilter     !== "all") n++
    if (dueDateFilter  !== "all") n++
    if (progressFilter !== "all") n++
    if (search.trim()  !== "")   n++
    return n
  }, [statusFilter, typeFilter, dueDateFilter, progressFilter, search])

  function clearAllFilters() {
    setSearch(""); setStatusFilter("all"); setTypeFilter("all")
    setDueDateFilter("all"); setProgressFilter("all")
  }

  const filtered = useMemo(() => {
    const now          = new Date()
    now.setHours(0, 0, 0, 0)
    const q            = search.toLowerCase().trim()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    startOfMonth.setHours(0, 0, 0, 0)
    const endOfMonth   = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    endOfMonth.setHours(23, 59, 59, 999)
    const in14Days     = new Date(now.getTime() + 14 * 86400000)
    in14Days.setHours(23, 59, 59, 999)

    let list = reports.filter(r => {
      if (q && !r.name.toLowerCase().includes(q) && !(r.type ?? "").toLowerCase().includes(q)) return false
      if (statusFilter !== "all" && r.status !== statusFilter) return false
      if (typeFilter   !== "all" && r.type   !== typeFilter)   return false
      if (dueDateFilter !== "all") {
        const end = parseLocalDate(r.contract_end)
        if (dueDateFilter === "overdue"     && !(end && end.getTime() < now.getTime() && r.status !== "completed")) return false
        if (dueDateFilter === "due-soon"    && !(end && end.getTime() >= now.getTime() && end.getTime() <= in14Days.getTime()))          return false
        if (dueDateFilter === "this-month"  && !(end && end.getTime() >= startOfMonth.getTime() && end.getTime() <= endOfMonth.getTime())) return false
        if (dueDateFilter === "no-deadline" && end)                                               return false
      }
      if (progressFilter === "not-started" && r.completion_pct > 0)                                return false
      if (progressFilter === "in-progress" && (r.completion_pct === 0 || r.completion_pct === 100)) return false
      if (progressFilter === "done"        && r.completion_pct < 100)                              return false
      return true
    })

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case "newest":          return new Date(b.contract_start ?? "").getTime() - new Date(a.contract_start ?? "").getTime()
        case "oldest":          return new Date(a.contract_start ?? "").getTime() - new Date(b.contract_start ?? "").getTime()
        case "completion-desc": return b.completion_pct - a.completion_pct
        case "completion-asc":  return a.completion_pct - b.completion_pct
        case "due-asc":         return (a.contract_end ?? "9999").localeCompare(b.contract_end ?? "9999")
        case "due-desc":        return (b.contract_end ?? "").localeCompare(a.contract_end ?? "")
        default:                return 0
      }
    })
  }, [reports, search, statusFilter, typeFilter, dueDateFilter, progressFilter, sortBy])

  const summary = useMemo(() => {
    const total         = reports.length
    const avgCompletion = total > 0 ? Math.round(reports.reduce((s, r) => s + r.completion_pct, 0) / total) : 0
    const totalTasks    = reports.reduce((s, r) => s + r.task_stats.total,     0)
    const doneTasks     = reports.reduce((s, r) => s + r.task_stats.completed, 0)
    const totalBudget   = reports.reduce((s, r) => s + r.total_budget,         0)
    const totalSpent    = reports.reduce((s, r) => s + r.spent,                0)
    return { total, avgCompletion, totalTasks, doneTasks, totalBudget, totalSpent, overdueCount: counts.overdue }
  }, [reports, counts])

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "60vh", backgroundColor: P.bg }}>
      <Loader2 className="h-8 w-8 animate-spin" style={{ color: P.purple }} />
    </div>
  )

  if (error) return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "60vh", gap: 12, backgroundColor: P.bg }}>
      <AlertCircle style={{ width: 36, height: 36, color: "#dc2626" }} />
      <p style={{ fontSize: 13, color: P.fgDim }}>{error}</p>
      <button
        onClick={loadReports}
        style={{ padding: "8px 14px", borderRadius: 8, border: `1px solid ${P.border}`, background: P.surface, color: P.purple, fontSize: 12, fontWeight: 700, cursor: "pointer" }}
      >
        Retry
      </button>
    </div>
  )

  return (
    <div style={{ backgroundColor: P.bg, minHeight: "100%", fontFamily: "inherit" }}>

      {/* ── Page Header ───────────────────────────────────────────────────── */}
      <div style={{ padding: "28px 32px 20px", borderBottom: `1px solid ${P.border}` }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: P.purpleDim, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 4 }}>
          Client Portal
        </p>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: P.fg, margin: 0, letterSpacing: "-0.01em", display: "flex", alignItems: "center", gap: 10 }}>
              <BarChart3 style={{ width: 20, height: 20, color: P.purple }} />
              Project Reports
            </h1>
            <p style={{ fontSize: 13, color: P.fgDim, marginTop: 4 }}>
              Real-time progress and delivery overview for all your engagements.
            </p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={loadReports}
              style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: 8, border: `1px solid ${P.border}`, background: P.surface, color: P.purple, fontSize: 12, fontWeight: 700, cursor: "pointer", flexShrink: 0 }}
            >
              <Activity style={{ width: 13, height: 13 }} /> Refresh
            </button>
            <button
              onClick={() => exportToExcel(filtered)}
              style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: 8, border: `1px solid rgba(5,150,105,0.3)`, background: "rgba(5,150,105,0.06)", color: "#065f46", fontSize: 12, fontWeight: 600, cursor: "pointer", flexShrink: 0 }}
            >
              <FileDown style={{ width: 13, height: 13 }} /> Export CSV
            </button>
            <button onClick={() => window.print()} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: 8, border: `1px solid ${P.border}`, background: P.surface, color: P.fgDim, fontSize: 12, fontWeight: 600, cursor: "pointer", flexShrink: 0 }}>
              <Printer style={{ width: 13, height: 13 }} /> Print
            </button>
          </div>
        </div>
      </div>

      <div style={{ padding: "20px 32px", display: "flex", flexDirection: "column", gap: 18 }}>

        {/* ── Executive Summary ─────────────────────────────────────────── */}
        {reports.length > 0 && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {([
              {
                icon: <FolderOpen style={{ width: 11, height: 11, color: P.purple }} />,
                iconBg: P.purpleFaint, label: "Engagements",
                value: String(summary.total), sub: `${counts.active} active`,
              },
              {
                icon: <Target style={{ width: 11, height: 11, color: "#059669" }} />,
                iconBg: "rgba(16,185,129,0.09)", label: "Avg Completion",
                value: `${summary.avgCompletion}%`, sub: "across all",
                valueColor: summary.avgCompletion >= 75 ? "#059669" : summary.avgCompletion >= 40 ? P.purple : "#f59e0b",
              },
              {
                icon: <CheckCircle2 style={{ width: 11, height: 11, color: "#10b981" }} />,
                iconBg: "rgba(16,185,129,0.09)", label: "Deliverables Done",
                value: `${summary.doneTasks}/${summary.totalTasks}`,
                sub: summary.doneTasks === summary.totalTasks && summary.totalTasks > 0
                  ? "All complete 🎉"
                  : `${summary.totalTasks - summary.doneTasks} remaining`,
              },
              ...(summary.overdueCount > 0 ? [{
                icon: <AlertTriangle style={{ width: 11, height: 11, color: "#dc2626" }} />,
                iconBg: "rgba(220,38,38,0.08)", label: "Overdue",
                value: String(summary.overdueCount), sub: "need attention",
                valueColor: "#dc2626", alert: true,
              }] : summary.totalBudget > 0 ? [{
                icon: <DollarSign style={{ width: 11, height: 11, color: "#b45309" }} />,
                iconBg: "rgba(245,158,11,0.08)", label: "Budget Used",
                value: fmtMoney(summary.totalSpent), sub: `of ${fmtMoney(summary.totalBudget)} total`,
              }] : []),
            ] as any[]).map((s, i) => (
              <div key={i} style={{ background: P.surface, border: `1px solid ${s.alert ? "rgba(220,38,38,0.2)" : P.border}`, borderRadius: 10, padding: "9px 14px", display: "flex", alignItems: "center", gap: 10, boxShadow: "0 1px 3px rgba(0,0,0,0.03)", flex: "1 1 140px" }}>
                <div style={{ width: 22, height: 22, borderRadius: 6, background: s.iconBg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{s.icon}</div>
                <div style={{ minWidth: 0 }}>
                  <span style={{ fontSize: 9, fontWeight: 700, color: P.fgFaint, textTransform: "uppercase", letterSpacing: "0.07em", display: "block" }}>{s.label}</span>
                  <span style={{ fontSize: 18, fontWeight: 800, color: s.valueColor ?? P.fg, lineHeight: 1.1, letterSpacing: "-0.02em", display: "block" }}>{s.value}</span>
                  <span style={{ fontSize: 10, color: P.fgFaint }}>{s.sub}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Smart Filter Bar ──────────────────────────────────────────── */}
        <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 14, overflow: "hidden" }}>

          {/* Main filter row */}
          <div style={{ padding: "12px 14px", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>

            {/* Search */}
            <div style={{ position: "relative", flex: "1 1 200px", minWidth: 140 }}>
              <Search style={{ position: "absolute", left: 9, top: "50%", transform: "translateY(-50%)", width: 12, height: 12, color: P.fgFaint, pointerEvents: "none" }} />
              <input
                type="text" placeholder="Search engagements..."
                value={search} onChange={e => setSearch(e.target.value)}
                style={{ width: "100%", paddingLeft: 28, paddingRight: search ? 26 : 10, paddingTop: 7, paddingBottom: 7, border: `1px solid ${P.border}`, borderRadius: 8, fontSize: 12, color: P.fg, background: P.bg, outline: "none", boxSizing: "border-box" }}
              />
              {search && (
                <button onClick={() => setSearch("")} style={{ position: "absolute", right: 7, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: P.fgFaint, padding: 1 }}>
                  <X style={{ width: 11, height: 11 }} />
                </button>
              )}
            </div>

            {/* Status pills */}
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {(["all", "active", "on-hold", "completed"] as const).map(f => {
                const lbl: Record<string, string> = {
                  all:       `All (${counts.all})`,
                  active:    `Active (${counts.active})`,
                  "on-hold": `On Hold (${counts["on-hold"]})`,
                  completed: `Done (${counts.completed})`,
                }
                const on = statusFilter === f
                return (
                  <button key={f} onClick={() => setStatusFilter(f)} style={{ padding: "5px 12px", borderRadius: 999, fontSize: 11, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", border: `1px solid ${on ? P.purple : P.border}`, background: on ? P.purple : "transparent", color: on ? "#fff" : P.fgDim }}>
                    {lbl[f]}
                  </button>
                )
              })}
            </div>

            <div style={{ flex: 1 }} />

            {/* Advanced filters toggle */}
            <button
              onClick={() => setShowFilters(v => !v)}
              style={{ display: "flex", alignItems: "center", gap: 5, padding: "6px 12px", borderRadius: 8, border: `1px solid ${showFilters || activeFilterCount > 0 ? P.purple : P.border}`, background: showFilters ? P.purpleFaint : "transparent", color: showFilters || activeFilterCount > 0 ? P.purple : P.fgDim, fontSize: 11, fontWeight: 600, cursor: "pointer" }}
            >
              <SlidersHorizontal style={{ width: 12, height: 12 }} />
              Filters
              {activeFilterCount > 0 && (
                <span style={{ background: P.purple, color: "#fff", borderRadius: 99, fontSize: 9, fontWeight: 800, padding: "1px 5px" }}>{activeFilterCount}</span>
              )}
            </button>

            {/* Sort */}
            <select value={sortBy} onChange={e => setSortBy(e.target.value as SortOption)} style={{ padding: "6px 8px", borderRadius: 8, border: `1px solid ${P.border}`, fontSize: 11, color: P.fgDim, background: P.bg, cursor: "pointer", outline: "none" }}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="completion-desc">Completion ↑</option>
              <option value="completion-asc">Completion ↓</option>
              <option value="due-asc">Due date ↑</option>
              <option value="due-desc">Due date ↓</option>
            </select>

            {activeFilterCount > 0 && (
              <button onClick={clearAllFilters} style={{ display: "flex", alignItems: "center", gap: 3, padding: "6px 8px", borderRadius: 8, border: "none", background: "none", color: "#dc2626", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
                <X style={{ width: 11, height: 11 }} /> Clear
              </button>
            )}
          </div>

          {/* Advanced filter drawer */}
          {showFilters && (
            <div style={{ borderTop: `1px solid ${P.border}`, padding: "14px 16px", background: P.bg, display: "flex", gap: 24, flexWrap: "wrap" }}>

              {/* Type */}
              {uniqueTypes.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: P.fgFaint, textTransform: "uppercase", letterSpacing: "0.07em" }}>Type</span>
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                    {["all", ...uniqueTypes].map(t => {
                      const on = typeFilter === t
                      return (
                        <button key={t} onClick={() => setTypeFilter(t)} style={{ padding: "4px 10px", borderRadius: 99, fontSize: 11, fontWeight: 600, cursor: "pointer", textTransform: "capitalize", border: `1px solid ${on ? P.purple : P.border}`, background: on ? P.purpleFaint : P.surface, color: on ? P.purple : P.fgDim }}>
                          {t === "all" ? "All Types" : t}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Due date */}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 10, fontWeight: 700, color: P.fgFaint, textTransform: "uppercase", letterSpacing: "0.07em" }}>Due Date</span>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  {([
                    { key: "all",         label: "Any time",       alert: false },
                    { key: "overdue",     label: "\u26A0 Overdue", alert: true  },
                    { key: "due-soon",    label: "Within 14 days", alert: false },
                    { key: "this-month",  label: "This month",     alert: false },
                    { key: "no-deadline", label: "No deadline",    alert: false },
                  ] as const).map(({ key, label, alert }) => {
                    const on = dueDateFilter === key
                    return (
                      <button key={key} onClick={() => setDueDateFilter(key)} style={{ padding: "4px 10px", borderRadius: 99, fontSize: 11, fontWeight: 600, cursor: "pointer", border: `1px solid ${on ? (alert ? "#dc2626" : P.purple) : P.border}`, background: on ? (alert ? "rgba(220,38,38,0.08)" : P.purpleFaint) : P.surface, color: on ? (alert ? "#dc2626" : P.purple) : P.fgDim }}>
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Progress */}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 10, fontWeight: 700, color: P.fgFaint, textTransform: "uppercase", letterSpacing: "0.07em" }}>Progress</span>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  {([
                    { key: "all",         label: "All"         },
                    { key: "not-started", label: "Not started" },
                    { key: "in-progress", label: "In progress" },
                    { key: "done",        label: "Completed"   },
                  ] as const).map(({ key, label }) => {
                    const on = progressFilter === key
                    return (
                      <button key={key} onClick={() => setProgressFilter(key)} style={{ padding: "4px 10px", borderRadius: 99, fontSize: 11, fontWeight: 600, cursor: "pointer", border: `1px solid ${on ? P.purple : P.border}`, background: on ? P.purpleFaint : P.surface, color: on ? P.purple : P.fgDim }}>
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Active filter chips strip */}
          {activeFilterCount > 0 && (
            <div style={{ borderTop: `1px solid ${P.border}`, padding: "8px 14px", display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ fontSize: 10, color: P.fgFaint, fontWeight: 600 }}>Active:</span>
              {search         && <FilterChip label={`"${search}"`}                                         onRemove={() => setSearch("")} />}
              {statusFilter   !== "all" && <FilterChip label={STATUS_CFG[statusFilter]?.label ?? statusFilter} onRemove={() => setStatusFilter("all")} />}
              {typeFilter     !== "all" && <FilterChip label={typeFilter}                                   onRemove={() => setTypeFilter("all")} />}
              {dueDateFilter  !== "all" && <FilterChip label={dueDateFilter}                               onRemove={() => setDueDateFilter("all")} />}
              {progressFilter !== "all" && <FilterChip label={progressFilter}                              onRemove={() => setProgressFilter("all")} />}
            </div>
          )}
        </div>

        {/* Results count */}
        {reports.length > 0 && (
          <p style={{ fontSize: 12, color: P.fgFaint, margin: 0 }}>
            {filtered.length === reports.length
              ? `${reports.length} engagement${reports.length !== 1 ? "s" : ""}`
              : `${filtered.length} of ${reports.length} engagements`}
          </p>
        )}

        {/* ── Empty state ───────────────────────────────────────────────── */}
        {filtered.length === 0 && (
          <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 16, padding: "56px 32px", textAlign: "center" }}>
            <BarChart3 style={{ width: 36, height: 36, color: P.fgFaint, margin: "0 auto 12px" }} />
            <p style={{ fontSize: 14, color: P.fgDim, marginBottom: 8 }}>
              {reports.length === 0 ? "No report data available yet." : "No engagements match your filters."}
            </p>
            {activeFilterCount > 0 && (
              <button onClick={clearAllFilters} style={{ fontSize: 12, fontWeight: 600, color: P.purple, background: "none", border: "none", cursor: "pointer" }}>
                Clear all filters
              </button>
            )}
          </div>
        )}

        {/* ── Report cards ─────────────────────────────────────────────── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {filtered.map(report => {
            const stCfg         = STATUS_CFG[report.status] ?? { bg: "rgba(148,163,184,0.12)", color: "#64748b", label: report.status, dot: "#94a3b8" }
            const isExpanded    = expandedId === report.id
            const overdue       = isOverdue(report)
            const dueSoon       = isDueSoon(report)
            const completionClr = report.completion_pct >= 75 ? "#059669" : report.completion_pct >= 40 ? "#1D4ED8" : "#f59e0b"
            const budgetClr     = report.budget_pct > 85 ? "#dc2626" : report.budget_pct > 60 ? "#b45309" : "#1D4ED8"
            const { total, completed, in_progress, review, pending } = report.task_stats

            return (
              <div
                key={report.id}
                style={{ background: P.surface, border: `1px solid ${isExpanded ? P.borderBright : overdue ? "rgba(220,38,38,0.25)" : P.border}`, borderRadius: 16, overflow: "hidden", boxShadow: isExpanded ? "0 4px 24px rgba(29,78,216,0.08)" : "0 1px 4px rgba(0,0,0,0.04)", transition: "box-shadow 0.2s, border-color 0.2s" }}
              >
                {/* Alert banners */}
                {overdue && (
                  <div style={{ background: "rgba(220,38,38,0.05)", borderBottom: "1px solid rgba(220,38,38,0.12)", padding: "6px 20px", display: "flex", alignItems: "center", gap: 6 }}>
                    <AlertTriangle style={{ width: 11, height: 11, color: "#dc2626" }} />
                    <span style={{ fontSize: 11, fontWeight: 600, color: "#dc2626" }}>Contract end date passed — awaiting renewal or closure</span>
                  </div>
                )}
                {!overdue && dueSoon && (
                  <div style={{ background: "rgba(245,158,11,0.05)", borderBottom: "1px solid rgba(245,158,11,0.12)", padding: "6px 20px", display: "flex", alignItems: "center", gap: 6 }}>
                    <Clock style={{ width: 11, height: 11, color: "#b45309" }} />
                    <span style={{ fontSize: 11, fontWeight: 600, color: "#b45309" }}>Due within 14 days</span>
                  </div>
                )}

                {/* Card header */}
                <button
                  onClick={() => setExpandedId(isExpanded ? null : report.id)}
                  style={{ width: "100%", padding: "18px 22px", display: "flex", alignItems: "center", gap: 16, background: "none", border: "none", cursor: "pointer", textAlign: "left" }}
                >
                  {/* Donut ring */}
                  <div style={{ position: "relative", flexShrink: 0, width: 56, height: 56 }}>
                    <Ring pct={report.completion_pct} color={completionClr} size={56} stroke={5} />
                    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <span style={{ fontSize: 11, fontWeight: 800, color: completionClr }}>{report.completion_pct}%</span>
                    </div>
                  </div>

                  {/* Name + meta */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
                      <h3 style={{ fontSize: 14, fontWeight: 700, color: P.fg, margin: 0 }}>{report.name}</h3>
                      <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 9px", borderRadius: 99, background: stCfg.bg, color: stCfg.color, display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                        <span style={{ width: 5, height: 5, borderRadius: "50%", background: stCfg.dot, display: "inline-block" }} />{stCfg.label}
                      </span>
                      {report.type && (
                        <span style={{ fontSize: 10, fontWeight: 600, padding: "2px 8px", borderRadius: 99, background: P.purpleFaint, color: P.purple, flexShrink: 0, textTransform: "capitalize" }}>
                          {report.type}
                        </span>
                      )}
                    </div>
                    <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
                      {(report.contract_start || report.contract_end) && (
                        <span style={{ fontSize: 11, color: P.fgDim, display: "flex", alignItems: "center", gap: 4 }}>
                          <Calendar style={{ width: 10, height: 10 }} />
                          {fmtMonthRange(report.contract_start, report.contract_end) ?? "Ongoing"}
                        </span>
                      )}
                      <span style={{ fontSize: 11, color: P.fgDim }}>{completed}/{total} done</span>
                      {report.total_budget > 0 && (
                        <span style={{ fontSize: 11, color: report.budget_pct > 85 ? "#dc2626" : P.fgDim }}>
                          {fmtCurrency(report.spent)} used{report.budget_pct > 85 ? " \u26A0" : ""}
                        </span>
                      )}
                    </div>
                    {/* Inline progress bar */}
                    <div style={{ marginTop: 7, height: 3, background: "rgba(0,0,0,0.06)", borderRadius: 99, overflow: "hidden", maxWidth: 280 }}>
                      <div style={{ height: "100%", width: `${report.completion_pct}%`, background: completionClr, borderRadius: 99, transition: "width .7s ease" }} />
                    </div>
                  </div>

                  {/* Task pills */}
                  <div style={{ display: "flex", gap: 5, flexShrink: 0, flexWrap: "wrap", justifyContent: "flex-end" }}>
                    {[
                      { label: "Planned", count: pending,     bg: "rgba(148,163,184,0.12)", color: "#64748b" },
                      { label: "Active",  count: in_progress, bg: "rgba(29,78,216,0.09)",  color: "#1D4ED8" },
                      { label: "Review",  count: review,      bg: "rgba(245,158,11,0.09)", color: "#92400e" },
                      { label: "Done",    count: completed,   bg: "rgba(16,185,129,0.1)",  color: "#065f46" },
                    ].map(s => (
                      <div key={s.label} style={{ textAlign: "center", padding: "5px 10px", borderRadius: 9, background: s.bg, minWidth: 42 }}>
                        <p style={{ fontSize: 15, fontWeight: 800, color: s.color, margin: 0, lineHeight: 1 }}>{s.count}</p>
                        <p style={{ fontSize: 9, fontWeight: 600, color: s.color, opacity: 0.7, marginTop: 2, letterSpacing: "0.04em" }}>{s.label}</p>
                      </div>
                    ))}
                  </div>

                  <div style={{ color: P.fgFaint, flexShrink: 0 }}>
                    {isExpanded ? <ChevronUp style={{ width: 14, height: 14 }} /> : <ChevronDown style={{ width: 14, height: 14 }} />}
                  </div>
                </button>

                {/* ── Expanded detail ── */}
                {isExpanded && (
                  <div style={{ borderTop: `1px solid ${P.border}` }}>

                    {/* Progress metrics */}
                    <div style={{ padding: "18px 24px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 20, borderBottom: `1px solid ${P.border}`, background: "rgba(248,250,252,0.7)" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ fontSize: 11, fontWeight: 600, color: P.fgDim, display: "flex", alignItems: "center", gap: 5 }}>
                            <CheckCircle2 style={{ width: 11, height: 11, color: "#10b981" }} /> Completion
                          </span>
                          <span style={{ fontSize: 13, fontWeight: 800, color: completionClr }}>{report.completion_pct}%</span>
                        </div>
                        <Bar pct={report.completion_pct} color="#10b981" />
                        <p style={{ fontSize: 11, color: P.fgFaint }}>{completed} of {total} done</p>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ fontSize: 11, fontWeight: 600, color: P.fgDim, display: "flex", alignItems: "center", gap: 5 }}>
                            <Activity style={{ width: 11, height: 11, color: "#3b82f6" }} /> Avg Progress
                          </span>
                          <span style={{ fontSize: 13, fontWeight: 800, color: P.fg }}>{report.avg_progress}%</span>
                        </div>
                        <Bar pct={report.avg_progress} color="#3b82f6" />
                        <p style={{ fontSize: 11, color: P.fgFaint }}>Across all deliverables</p>
                      </div>

                      {report.total_budget > 0 && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ fontSize: 11, fontWeight: 600, color: P.fgDim, display: "flex", alignItems: "center", gap: 5 }}>
                              <DollarSign style={{ width: 11, height: 11, color: budgetClr }} /> Budget
                            </span>
                            <span style={{ fontSize: 13, fontWeight: 800, color: budgetClr }}>{report.budget_pct}%</span>
                          </div>
                          <Bar pct={Math.min(report.budget_pct, 100)} color={budgetClr} />
                          <p style={{ fontSize: 11, color: P.fgFaint }}>
                            {fmtCurrency(report.spent)} of {fmtCurrency(report.total_budget)}
                            {report.budget_pct > 85 && <span style={{ color: "#dc2626", marginLeft: 6, fontWeight: 600 }}>High usage</span>}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Breakdown + recent deliverables */}
                    <div style={{ padding: "18px 24px", display: "grid", gridTemplateColumns: "1fr 1.5fr", gap: 28 }}>
                      <div>
                        <p style={{ fontSize: 10, fontWeight: 700, color: P.fgFaint, letterSpacing: "0.09em", textTransform: "uppercase", marginBottom: 12 }}>Breakdown</p>
                        <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                          <BreakdownRow label="Planned"     count={pending}     total={total} color="#94a3b8" />
                          <BreakdownRow label="In Progress" count={in_progress} total={total} color="#1D4ED8" />
                          <BreakdownRow label="In Review"   count={review}      total={total} color="#f59e0b" />
                          <BreakdownRow label="Completed"   count={completed}   total={total} color="#10b981" />
                        </div>
                        <div style={{ marginTop: 18, display: "flex", alignItems: "center", gap: 10 }}>
                          <div style={{ position: "relative" }}>
                            <Ring pct={report.completion_pct} color={completionClr} size={54} stroke={6} />
                            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                              <span style={{ fontSize: 11, fontWeight: 800, color: completionClr }}>{report.completion_pct}%</span>
                            </div>
                          </div>
                          <div>
                            <p style={{ fontSize: 12, fontWeight: 700, color: P.fg, margin: 0 }}>Done</p>
                            <p style={{ fontSize: 11, color: P.fgDim, margin: 0 }}>{completed} of {total} deliverables</p>
                          </div>
                        </div>
                      </div>

                      <div>
                        <p style={{ fontSize: 10, fontWeight: 700, color: P.fgFaint, letterSpacing: "0.09em", textTransform: "uppercase", marginBottom: 12, display: "flex", alignItems: "center", gap: 5 }}>
                          <Clock style={{ width: 10, height: 10 }} /> Recent Deliverables
                        </p>
                        {report.recent_tasks.length === 0 ? (
                          <div style={{ padding: "20px 0", textAlign: "center" }}>
                            <TrendingUp style={{ width: 18, height: 18, color: P.fgFaint, margin: "0 auto 8px" }} />
                            <p style={{ fontSize: 12, color: P.fgFaint }}>No deliverables yet.</p>
                          </div>
                        ) : (
                          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                            {report.recent_tasks.map(t => {
                              const tCfg = TASK_STATUS_CFG[t.status] ?? TASK_STATUS_CFG["pending"]
                              return (
                                <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 10, background: P.purpleFaint }}>
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <p style={{ fontSize: 12, fontWeight: 600, color: P.fg, margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textTransform: "capitalize" }}>{t.title}</p>
                                    {t.due_date && <p style={{ fontSize: 10, color: P.fgFaint, marginTop: 1 }}>Due {fmtDate(t.due_date)}</p>}
                                  </div>
                                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                                    <div style={{ width: 48, height: 3, background: "rgba(30,58,138,0.08)", borderRadius: 99, overflow: "hidden" }}>
                                      <div style={{ height: "100%", background: "#1D4ED8", width: `${t.progress}%`, borderRadius: 99 }} />
                                    </div>
                                    <span style={{ fontSize: 10, color: P.fgDim, width: 24, textAlign: "right" }}>{t.progress}%</span>
                                    <span style={{ fontSize: 9, fontWeight: 700, padding: "2px 7px", borderRadius: 99, background: tCfg.bg, color: tCfg.color, textTransform: "uppercase", letterSpacing: "0.06em", whiteSpace: "nowrap" }}>
                                      {tCfg.label}
                                    </span>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                  </div>
                )}
              </div>
            )
          })}
        </div>

      </div>
    </div>
  )
}
