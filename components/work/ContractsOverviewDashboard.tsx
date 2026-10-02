"use client"

import React, { useMemo, useState, useEffect, useRef } from "react"
import {
  Calendar, ChevronDown, ChevronRight, CheckCircle2, Clock, AlertTriangle, ArrowRight,
  Sparkles, TrendingUp, Users, Inbox as InboxIcon, Filter, Search, BarChart3,
  Building2, Package, ShieldAlert, Zap, Check, Eye, Layers, ChevronUp, Coins, History
} from "lucide-react"
import { type ProductionBundle, type ProductionStats } from "@/lib/production-api"

interface ContractsOverviewDashboardProps {
  bundles: ProductionBundle[]
  stats: ProductionStats | null
  onSelectContract: (contractId: number) => void
  onOpenNewRequest?: () => void
  onOpenTaskBoard?: (duePreset?: string) => void
  onOpenDeliverables?: () => void
  onOpenInbox?: () => void
}

const AVATAR_COLORS = [
  "bg-blue-600", "bg-indigo-600", "bg-violet-600", "bg-emerald-600",
  "bg-amber-600", "bg-rose-600", "bg-teal-600", "bg-cyan-600",
]

const colorFor = (s?: string | null) => {
  let h = 0
  for (const c of s || "") h += c.charCodeAt(0)
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

const initials = (s?: string | null) =>
  (s || "").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "?"

const fmtMoney = (v: number, cur = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: cur, minimumFractionDigits: 0 }).format(v)

export default function ContractsOverviewDashboard({
  bundles,
  stats,
  onSelectContract,
  onOpenNewRequest,
  onOpenTaskBoard,
  onOpenDeliverables,
  onOpenInbox,
}: ContractsOverviewDashboardProps) {
  const today = useMemo(() => new Date(), [])
  const curYear = today.getFullYear()
  const curMonth = today.getMonth() + 1 // 10 for Oct 2026

  // Operational Month Keys: Last Month (M-1), Current Month (M), Next Month (M+1)
  const lastMonthYear = curMonth === 1 ? curYear - 1 : curYear
  const lastMonthNum = curMonth === 1 ? 12 : curMonth - 1
  const lastMonthKey = `${lastMonthYear}-${String(lastMonthNum).padStart(2, "0")}`

  const currentMonthKey = `${curYear}-${String(curMonth).padStart(2, "0")}`

  const nextMonthYear = curMonth === 12 ? curYear + 1 : curYear
  const nextMonthNum = curMonth === 12 ? 1 : curMonth + 1
  const nextMonthKey = `${nextMonthYear}-${String(nextMonthNum).padStart(2, "0")}`

  const nextMonthLabel = useMemo(() => {
    return new Date(nextMonthYear, nextMonthNum - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" })
  }, [nextMonthYear, nextMonthNum])

  const nextMonthShort = useMemo(() => {
    return new Date(nextMonthYear, nextMonthNum - 1, 1).toLocaleDateString("en-US", { month: "short" }).toLowerCase() + ` '${String(nextMonthYear).slice(-2)}`
  }, [nextMonthYear, nextMonthNum])

  // ── Month resolver for each contract ─────────────────────────────────────────
  const resolveContractMonth = (b: ProductionBundle) => {
    const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
    const match = b.title?.match(/(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[_\s]+(\d{4})/i)
    if (match) {
      const mStr = match[1].toLowerCase().slice(0, 3)
      const y = parseInt(match[2], 10)
      const SHORT_MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
      const mIdx = SHORT_MONTHS.indexOf(mStr)
      if (mIdx !== -1 && y) {
        const m = mIdx + 1
        return {
          key: `${y}-${String(m).padStart(2, "0")}`,
          label: `${MONTHS[mIdx]} ${y}`,
          shortLabel: `${SHORT_MONTHS[mIdx]} '${String(y).slice(-2)}`,
          year: y,
          month: m,
          isCurrent: y === curYear && m === curMonth,
        }
      }
    }
    if (b.start_date) {
      const raw = String(b.start_date).slice(0, 10)
      const [y, m] = raw.split("-").map(Number)
      if (y && m && m >= 1 && m <= 12) {
        return {
          key: `${y}-${String(m).padStart(2, "0")}`,
          label: `${MONTHS[m - 1]} ${y}`,
          shortLabel: `${MONTHS[m - 1].slice(0, 3)} '${String(y).slice(-2)}`,
          year: y,
          month: m,
          isCurrent: y === curYear && m === curMonth,
        }
      }
    }
    return {
      key: "ongoing",
      label: "Ongoing Work",
      shortLabel: "Ongoing",
      year: 9999,
      month: 99,
      isCurrent: false,
    }
  }

  // ── Overall Aggregate Metrics ────────────────────────────────────────────────
  const overallMetrics = useMemo(() => {
    let totalValue = 0
    let totalDeliverables = 0
    let doneDeliverables = 0
    let totalTasks = 0
    let doneTasks = 0
    let overdueTasks = 0
    let atRiskContracts = 0

    const clientSet = new Set<string>()

    for (const b of bundles) {
      if (b.client_name) clientSet.add(b.client_name)
      totalValue += b.value || 0
      const delivs = b.stats?.total_deliverables ?? (b.deliverables?.length ?? 0)
      const doneD = b.stats?.done_deliverables ?? 0
      totalDeliverables += delivs
      doneDeliverables += doneD
      totalTasks += b.stats?.total_tasks ?? 0
      doneTasks += b.stats?.done_tasks ?? 0
      overdueTasks += b.stats?.overdue_tasks ?? 0

      const isOverdueContract =
        ["active", "pending", "draft"].includes(b.status) &&
        !!b.end_date &&
        new Date(b.end_date) < today &&
        !(b.stats.total_tasks > 0 && b.stats.done_tasks === b.stats.total_tasks)
      if (isOverdueContract || (b.stats?.overdue_tasks ?? 0) > 0) atRiskContracts++
    }

    const taskPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0

    return {
      totalContracts: bundles.length,
      totalClients: clientSet.size,
      totalValue,
      totalDeliverables,
      doneDeliverables,
      totalTasks,
      doneTasks,
      taskPct,
      overdueTasks,
      atRiskContracts,
    }
  }, [bundles, today])

  // ── Month Breakdown Groups (Level 1: Month > Level 2: Client > Level 3: Contracts) ──
  const monthGroups = useMemo(() => {
    interface ClientGroup {
      clientName: string
      contracts: ProductionBundle[]
      monthlyContracts: ProductionBundle[]
      singleContracts: ProductionBundle[]
      totalDeliverables: number
      totalTasks: number
      doneTasks: number
      overdueTasks: number
      totalValue: number
    }

    const map = new Map<string, {
      key: string
      label: string
      shortLabel: string
      isCurrent: boolean
      isLastMonth: boolean
      isFuture: boolean
      isArchive: boolean
      contracts: ProductionBundle[]
      totalDeliverables: number
      totalTasks: number
      doneTasks: number
      overdueTasks: number
      totalValue: number
      clientMap: Map<string, ClientGroup>
    }>()

    for (const b of bundles) {
      const mInfo = resolveContractMonth(b)
      if (!map.has(mInfo.key)) {
        const isCurrent = mInfo.key === currentMonthKey
        const isLastMonth = mInfo.key === lastMonthKey
        const isFuture = mInfo.key >= nextMonthKey
        const isArchive = !isCurrent && !isLastMonth && !isFuture

        map.set(mInfo.key, {
          key: mInfo.key,
          label: mInfo.label,
          shortLabel: mInfo.shortLabel,
          isCurrent,
          isLastMonth,
          isFuture,
          isArchive,
          contracts: [],
          totalDeliverables: 0,
          totalTasks: 0,
          doneTasks: 0,
          overdueTasks: 0,
          totalValue: 0,
          clientMap: new Map(),
        })
      }
      const grp = map.get(mInfo.key)!
      grp.contracts.push(b)

      const delivs = b.stats?.total_deliverables ?? (b.deliverables?.length ?? 0)
      const tasks = b.stats?.total_tasks ?? 0
      const doneT = b.stats?.done_tasks ?? 0
      const odT = b.stats?.overdue_tasks ?? 0
      const val = b.value || 0

      grp.totalDeliverables += delivs
      grp.totalTasks += tasks
      grp.doneTasks += doneT
      grp.overdueTasks += odT
      grp.totalValue += val

      const cName = b.client_name || "Unknown Client"
      if (!grp.clientMap.has(cName)) {
        grp.clientMap.set(cName, {
          clientName: cName,
          contracts: [],
          monthlyContracts: [],
          singleContracts: [],
          totalDeliverables: 0,
          totalTasks: 0,
          doneTasks: 0,
          overdueTasks: 0,
          totalValue: 0,
        })
      }
      const cGrp = grp.clientMap.get(cName)!
      cGrp.contracts.push(b)
      cGrp.totalDeliverables += delivs
      cGrp.totalTasks += tasks
      cGrp.doneTasks += doneT
      cGrp.overdueTasks += odT
      cGrp.totalValue += val

      const isSingle = !b.package_id && (b.service === "Single Services" || !b.package_name)
      if (isSingle) {
        cGrp.singleContracts.push(b)
      } else {
        cGrp.monthlyContracts.push(b)
      }
    }

    return Array.from(map.values())
      .sort((a, b) => {
        if (a.key === "ongoing") return 1
        if (b.key === "ongoing") return -1
        return b.key.localeCompare(a.key)
      })
      .map(grp => ({
        key: grp.key,
        label: grp.label,
        shortLabel: grp.shortLabel,
        isCurrent: grp.isCurrent,
        isLastMonth: grp.isLastMonth,
        isFuture: grp.isFuture,
        isArchive: grp.isArchive,
        contracts: grp.contracts,
        totalDeliverables: grp.totalDeliverables,
        totalTasks: grp.totalTasks,
        doneTasks: grp.doneTasks,
        overdueTasks: grp.overdueTasks,
        totalValue: grp.totalValue,
        clients: Array.from(grp.clientMap.values()).sort((a, b) => a.clientName.localeCompare(b.clientName)),
      }))
  }, [bundles, currentMonthKey, lastMonthKey, nextMonthKey])

  // Extract distinct groups: Current, Last Month, Future, Archive
  const currentMonthGroup = useMemo(() => monthGroups.find(m => m.isCurrent) ?? null, [monthGroups])
  const lastMonthGroup = useMemo(() => monthGroups.find(m => m.isLastMonth) ?? null, [monthGroups])
  const futureMonthGroups = useMemo(() => monthGroups.filter(m => m.isFuture), [monthGroups])
  const archiveMonthGroups = useMemo(() => monthGroups.filter(m => m.isArchive), [monthGroups])

  // ── Collapsed States ────────────────────────────────────────────────────────
  // Crucial: ALL months AND ALL companies start COLLAPSED! Nothing auto drops down!
  const [collapsedMonths, setCollapsedMonths] = useState<Set<string>>(() => {
    return new Set(monthGroups.map(m => m.key))
  })

  // Ensure all months are initialized as collapsed when month groups load
  const initializedMonthsRef = useRef(false)
  useEffect(() => {
    if (!initializedMonthsRef.current && monthGroups.length > 0) {
      setCollapsedMonths(new Set(monthGroups.map(m => m.key)))
      initializedMonthsRef.current = true
    }
  }, [monthGroups])

  const [expandedCompanies, setExpandedCompanies] = useState<Set<string>>(new Set())

  const [searchQuery, setSearchQuery] = useState("")
  // Active Filter: 'all' (All Months) | 'current' | 'late_due'
  const [activeFilter, setActiveFilter] = useState<"all" | "current" | "late_due">("all")

  const toggleMonth = (key: string) => {
    setCollapsedMonths(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const toggleCompany = (companyKey: string) => {
    setExpandedCompanies(prev => {
      const next = new Set(prev)
      if (next.has(companyKey)) next.delete(companyKey)
      else next.add(companyKey)
      return next
    })
  }

  const collapseAll = () => {
    setCollapsedMonths(new Set(monthGroups.map(m => m.key)))
    setExpandedCompanies(new Set())
  }

  const expandAll = () => {
    setCollapsedMonths(new Set())
  }

  const focusMonth = (key: string) => {
    setCollapsedMonths(prev => {
      const next = new Set(monthGroups.map(m => m.key))
      next.delete(key)
      return next
    })
    const el = document.getElementById(`month-section-${key}`)
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  // ── Filtered Month Groups according to Operational Scope ─────────────────────
  const displayedMonthGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()

    return monthGroups
      .map(m => {
        // Filter by operational scope:
        if (activeFilter === "current" && !m.isCurrent) return null
        if (activeFilter === "late_due" && m.overdueTasks === 0) return null

        let matchingClients = m.clients
        if (q) {
          matchingClients = m.clients.filter(c => {
            const matchClient = c.clientName.toLowerCase().includes(q)
            const matchContract = c.contracts.some(b =>
              b.title.toLowerCase().includes(q) ||
              (b.service ?? "").toLowerCase().includes(q) ||
              (b.package_name ?? "").toLowerCase().includes(q)
            )
            return matchClient || matchContract
          })
          if (matchingClients.length === 0) return null
        }

        // In late_due filter, filter down to only clients with overdue tasks
        if (activeFilter === "late_due") {
          matchingClients = matchingClients.filter(c => c.overdueTasks > 0)
          if (matchingClients.length === 0) return null
        }

        return {
          ...m,
          clients: matchingClients,
        }
      })
      .filter((m): m is NonNullable<typeof m> => m !== null)
  }, [monthGroups, activeFilter, searchQuery])

  return (
    <div className="flex-1 h-full overflow-y-auto bg-[#F8FAFC] custom-scrollbar p-5 space-y-5">

      {/* ── UNIFIED EXECUTIVE OPERATIONS HEADER ── */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
        {/* Top Row: Title, Subtitle, & Quick Actions */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                Contracts Operations Overview
              </h1>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {stats?.active_contracts ?? bundles.length} Active
              </span>
              {overallMetrics.overdueTasks > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> {overallMetrics.overdueTasks} Overdue Tasks
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Active operations focused on Last Month, Current Month, and Next Month requests.
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            {onOpenNewRequest && (
              <button
                onClick={onOpenNewRequest}
                className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-xs hover:shadow-blue-500/20 flex items-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>New Request</span>
              </button>
            )}
            {onOpenTaskBoard && (
              <button
                onClick={() => onOpenTaskBoard()}
                className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all border border-slate-200 flex items-center gap-1.5"
              >
                <BarChart3 className="w-3.5 h-3.5 text-slate-500" />
                <span>Task Board</span>
              </button>
            )}
            {onOpenDeliverables && (
              <button
                onClick={onOpenDeliverables}
                className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all border border-slate-200 flex items-center gap-1.5"
              >
                <Layers className="w-3.5 h-3.5 text-slate-500" />
                <span>Deliverables Matrix</span>
              </button>
            )}
          </div>
        </div>

        {/* Middle Row: 4 Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Metric 1 */}
          <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-100 hover:border-slate-200 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500">Portfolio Value</span>
              <div className="w-6 h-6 rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Coins className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-lg font-black text-slate-900 mt-1 tabular-nums">
              {fmtMoney(overallMetrics.totalValue)}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              Across {overallMetrics.totalClients} client accounts
            </p>
          </div>

          {/* Metric 2 */}
          <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-100 hover:border-slate-200 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500">Deliverables Velocity</span>
              <div className="w-6 h-6 rounded-md bg-blue-50 text-blue-600 flex items-center justify-center">
                <Layers className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-lg font-black text-slate-900 mt-1 tabular-nums">
              {overallMetrics.totalDeliverables} Total
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              Across {overallMetrics.totalContracts} contracts
            </p>
          </div>

          {/* Metric 3 */}
          <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-100 hover:border-slate-200 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500">Task Completion</span>
              <span className="text-[11px] font-bold text-blue-600 tabular-nums">{overallMetrics.taskPct}%</span>
            </div>
            <p className="text-lg font-black text-slate-900 mt-1 tabular-nums">
              {overallMetrics.doneTasks} <span className="text-xs font-medium text-slate-400">/ {overallMetrics.totalTasks}</span>
            </p>
            <div className="w-full bg-slate-200 rounded-full h-1 mt-1.5 overflow-hidden">
              <div className="h-full rounded-full bg-blue-600" style={{ width: `${overallMetrics.taskPct}%` }} />
            </div>
          </div>

          {/* Metric 4 */}
          <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-100 hover:border-slate-200 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500">Client Portal Intake</span>
              <div className="w-6 h-6 rounded-md bg-amber-50 text-amber-600 flex items-center justify-center">
                <InboxIcon className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-lg font-black text-slate-900 tabular-nums">
                {stats?.new_requests ?? 0}
              </span>
              <span className="text-xs font-semibold text-slate-500">Pending</span>
              {overallMetrics.overdueTasks > 0 && (
                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-red-100 text-red-700 ml-auto">
                  {overallMetrics.overdueTasks} overdue
                </span>
              )}
            </div>
            <div className="mt-1">
              {onOpenInbox ? (
                <button onClick={onOpenInbox} className="text-[10px] font-bold text-blue-600 hover:underline flex items-center gap-1">
                  Review inbound triage <ArrowRight className="w-2.5 h-2.5" />
                </button>
              ) : (
                <p className="text-[10px] text-slate-400">All requests up to date</p>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Row: Focused Operational Timeline (Last Month, Current, Next Month/Future, Late/Due) */}
        <div className="pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              <span>Operational Timeline (Last Month · Current · Next Month)</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <button
                onClick={expandAll}
                className="text-[11px] font-semibold text-slate-500 hover:text-blue-600 transition-colors"
              >
                Expand All
              </button>
              <span className="text-slate-300">·</span>
              <button
                onClick={collapseAll}
                className="text-[11px] font-semibold text-slate-500 hover:text-blue-600 transition-colors"
              >
                Collapse All
              </button>
            </div>
          </div>

          {/* Operational Timeline Grid: Focused on Last Month, Current, Next Month, Late/Due */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {/* Card 1: Last Month */}
            {lastMonthGroup ? (
              <button
                type="button"
                onClick={() => {
                  setActiveFilter("all")
                  focusMonth(lastMonthGroup.key)
                }}
                className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden group ${
                  !collapsedMonths.has(lastMonthGroup.key)
                    ? "border-blue-600 bg-blue-50/70 shadow-xs ring-1 ring-blue-500/20"
                    : "border-slate-200/80 bg-slate-50/50 hover:bg-slate-100/70"
                }`}
              >
                <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-700">
                  Last Month
                </span>
                <p className="text-xs font-bold text-slate-900 mt-1">
                  {lastMonthGroup.label}
                </p>
                <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                  {lastMonthGroup.clients.length} clients · {lastMonthGroup.totalDeliverables} deliv.
                </p>
                <div className="mt-2 flex items-center justify-between text-[10px]">
                  <span className="font-semibold text-emerald-600 flex items-center gap-0.5">
                    <Check className="w-3 h-3" /> {lastMonthGroup.doneTasks}/{lastMonthGroup.totalTasks} done
                  </span>
                  <span className="font-bold text-slate-700">{fmtMoney(lastMonthGroup.totalValue)}</span>
                </div>
              </button>
            ) : (
              <div className="p-3 rounded-xl border border-dashed border-slate-200 text-left bg-slate-50/30">
                <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-600">
                  Last Month
                </span>
                <p className="text-xs font-bold text-slate-500 mt-1">No Past Work</p>
              </div>
            )}

            {/* Card 2: Current Month */}
            {currentMonthGroup ? (
              <button
                type="button"
                onClick={() => {
                  setActiveFilter("all")
                  focusMonth(currentMonthGroup.key)
                }}
                className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden group ${
                  !collapsedMonths.has(currentMonthGroup.key)
                    ? "border-emerald-600 bg-emerald-50/80 shadow-xs ring-1 ring-emerald-500/30"
                    : "border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50/70"
                }`}
              >
                <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded-full bg-emerald-600 text-white shadow-xs">
                  CURRENT
                </span>
                <p className="text-xs font-bold text-emerald-950 mt-1">
                  {currentMonthGroup.label}
                </p>
                <p className="text-[10px] text-emerald-800/80 mt-0.5 truncate">
                  {currentMonthGroup.clients.length} clients · {currentMonthGroup.totalDeliverables} deliv.
                </p>
                <div className="mt-2 flex items-center justify-between text-[10px]">
                  <span className="font-semibold text-emerald-700">
                    {currentMonthGroup.doneTasks}/{currentMonthGroup.totalTasks} tasks
                  </span>
                  <span className="font-bold text-emerald-900">{fmtMoney(currentMonthGroup.totalValue)}</span>
                </div>
              </button>
            ) : null}

            {/* Card 3: Next Month / Future Requests */}
            {futureMonthGroups.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setActiveFilter("all")
                  focusMonth(futureMonthGroups[0].key)
                }}
                className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden group ${
                  !collapsedMonths.has(futureMonthGroups[0].key)
                    ? "border-blue-600 bg-blue-50/70 shadow-xs ring-1 ring-blue-500/20"
                    : "border-slate-200/80 bg-slate-50/50 hover:bg-slate-100/70"
                }`}
              >
                <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded-full bg-blue-100 text-blue-700 font-bold">
                  Next Month / Future
                </span>
                <p className="text-xs font-bold text-slate-900 mt-1">
                  {futureMonthGroups[0].label}
                </p>
                <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                  {futureMonthGroups[0].clients.length} clients · {futureMonthGroups[0].totalDeliverables} deliv.
                </p>
                <div className="mt-2 flex items-center justify-between text-[10px]">
                  <span className="text-blue-600 font-semibold">Scheduled Work</span>
                  <span className="font-bold text-slate-700">{fmtMoney(futureMonthGroups[0].totalValue)}</span>
                </div>
              </button>
            ) : (
              <div className="p-3 rounded-xl border border-dashed border-slate-200 text-left bg-slate-50/30 flex flex-col justify-between">
                <div>
                  <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                    Next Month
                  </span>
                  <p className="text-xs font-bold text-slate-700 mt-1">{nextMonthLabel}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Ready for inbound requests</p>
                </div>
                {onOpenNewRequest && (
                  <button
                    onClick={onOpenNewRequest}
                    className="mt-2 text-[10px] font-bold text-blue-600 hover:underline flex items-center gap-1"
                  >
                    + Request Work for {nextMonthShort}
                  </button>
                )}
              </div>
            )}

            {/* Card 4: Late or Due Alert Card */}
            <button
              type="button"
              onClick={() => setActiveFilter(activeFilter === "late_due" ? "all" : "late_due")}
              className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden group ${
                activeFilter === "late_due"
                  ? "border-red-600 bg-red-50/80 shadow-xs ring-1 ring-red-500/30"
                  : overallMetrics.overdueTasks > 0
                    ? "border-red-200 bg-red-50/30 hover:bg-red-50/60"
                    : "border-slate-200/80 bg-slate-50/40 hover:bg-slate-100/60"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded-full bg-red-100 text-red-700 font-bold flex items-center gap-0.5">
                  <AlertTriangle className="w-2.5 h-2.5" /> Late / Due
                </span>
                <span className="text-[10px] font-bold text-red-600 tabular-nums">
                  {overallMetrics.overdueTasks} Overdue
                </span>
              </div>
              <p className="text-xs font-bold text-slate-900 mt-1">
                {overallMetrics.overdueTasks > 0 ? "Immediate Attention Required" : "All Deliveries On Track"}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {activeFilter === "late_due" ? "Click to reset filter" : "Click to view late/due items"}
              </p>
              <div className="mt-2 flex items-center justify-between text-[10px]">
                <span className="text-red-600 font-bold">
                  {overallMetrics.overdueTasks > 0 ? "Filter Late Items →" : "Zero Bottlenecks"}
                </span>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* ── Monthly Breakdown Section ────────────────────────────────────────── */}
      <div className="space-y-3">
        {/* Controls Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <span className="text-xs font-bold text-slate-500 mr-1 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" />
              <span>Show:</span>
            </span>

            <button
              onClick={() => setActiveFilter("all")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                activeFilter === "all"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              All Months ({monthGroups.length})
            </button>

            <button
              onClick={() => setActiveFilter("current")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                activeFilter === "current"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50"
              }`}
            >
              Current Month Only
            </button>

            {overallMetrics.overdueTasks > 0 && (
              <button
                onClick={() => setActiveFilter(activeFilter === "late_due" ? "all" : "late_due")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  activeFilter === "late_due"
                    ? "bg-red-600 text-white shadow-xs"
                    : "bg-white text-red-600 border border-red-200 hover:bg-red-50"
                }`}
              >
                Late or Due ({overallMetrics.overdueTasks})
              </button>
            )}

            <div className="h-4 w-px bg-slate-200 mx-1 hidden sm:block" />

            {/* Collapse All / Expand All actions directly on the Monthly Breakdown toolbar */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={collapseAll}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 hover:text-slate-900 flex items-center gap-1 transition-all shadow-2xs"
                title="Collapse all months and companies"
              >
                <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                <span>Collapse All</span>
              </button>

              <button
                type="button"
                onClick={expandAll}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 hover:text-slate-900 flex items-center gap-1 transition-all shadow-2xs"
                title="Expand all months"
              >
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                <span>Expand All</span>
              </button>
            </div>
          </div>

          {/* Search bar */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search contracts or clients…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
          </div>
        </div>

        {/* ── Monthly Rows (Level 1: Month > Level 2: Company > Level 3: Contracts) ── */}
        <div className="space-y-3">
          {displayedMonthGroups.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
              <Layers className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-600">No contracts found in this view</p>
              <p className="text-[11px] text-slate-400 mt-1">Try switching to &quot;Last, Current &amp; Future&quot; or clearing your search.</p>
            </div>
          ) : (
            displayedMonthGroups.map(grp => {
              const isMonthCollapsed = collapsedMonths.has(grp.key)
              const taskPct = grp.totalTasks > 0 ? Math.round((grp.doneTasks / grp.totalTasks) * 100) : 0
              const isAllDone = grp.totalTasks > 0 && grp.doneTasks === grp.totalTasks

              return (
                <div
                  key={grp.key}
                  id={`month-section-${grp.key}`}
                  className={`bg-white rounded-xl border transition-all overflow-hidden shadow-xs ${
                    grp.isCurrent
                      ? "border-emerald-300 ring-1 ring-emerald-500/20"
                      : "border-slate-200/80 hover:border-slate-300"
                  }`}
                >
                  {/* Level 1: Month Bar (Click to toggle month) */}
                  <div
                    onClick={() => toggleMonth(grp.key)}
                    className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer select-none ${
                      grp.isCurrent
                        ? "bg-emerald-50/50 hover:bg-emerald-50/80"
                        : "bg-slate-50/60 hover:bg-slate-100/60"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        grp.isCurrent
                          ? "bg-emerald-600 text-white"
                          : grp.isLastMonth
                            ? "bg-slate-700 text-white"
                            : grp.isFuture
                              ? "bg-blue-600 text-white"
                              : "bg-slate-200 text-slate-600"
                      }`}>
                        <Calendar className="w-4 h-4" />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{grp.label}</span>
                          {grp.isCurrent && (
                            <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-600 text-white shadow-xs">
                              CURRENT
                            </span>
                          )}
                          {grp.isLastMonth && (
                            <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                              LAST MONTH
                            </span>
                          )}
                          {grp.isFuture && (
                            <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                              FUTURE
                            </span>
                          )}
                          {isAllDone && !grp.isCurrent && (
                            <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <Check className="w-3 h-3" /> Completed
                            </span>
                          )}
                          {grp.overdueTasks > 0 && (
                            <span className="text-[10px] font-semibold text-red-600 bg-red-100/80 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" /> {grp.overdueTasks} Overdue
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                          {grp.clients.length} {grp.clients.length === 1 ? "company" : "companies"}
                          {" · "}{grp.totalDeliverables} {grp.totalDeliverables === 1 ? "delivery" : "deliveries"}
                          {" · "}{grp.doneTasks}/{grp.totalTasks} tasks ({taskPct}%)
                          {" · "}{fmtMoney(grp.totalValue)}
                        </p>
                      </div>
                    </div>

                    {/* Right side: Mini progress bar + Expand toggle */}
                    <div className="flex items-center gap-4 flex-shrink-0">
                      <div className="hidden sm:flex flex-col items-end gap-1 w-28">
                        <div className="flex items-center justify-between w-full text-[10px]">
                          <span className="text-slate-400">Progress</span>
                          <span className="font-bold text-slate-700">{taskPct}%</span>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isAllDone
                                ? "bg-emerald-500"
                                : grp.overdueTasks > 0
                                  ? "bg-amber-500"
                                  : "bg-blue-600"
                            }`}
                            style={{ width: `${taskPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-1 text-xs font-semibold">
                        <span className={isMonthCollapsed ? "text-slate-500 hidden md:inline" : "text-blue-600 font-bold hidden md:inline"}>
                          {isMonthCollapsed ? "Expand" : "Collapse"}
                        </span>
                        {isMonthCollapsed ? (
                          <ChevronRight className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-blue-600" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Level 2: Companies inside Month (Start COLLAPSED by default!) */}
                  {!isMonthCollapsed && (
                    <div className="p-3 border-t border-slate-100 space-y-2 bg-white">
                      {grp.clients.map(cGrp => {
                        const companyKey = `${grp.key}_${cGrp.clientName}`
                        const isCompanyExpanded = expandedCompanies.has(companyKey)
                        const cTaskPct = cGrp.totalTasks > 0 ? Math.round((cGrp.doneTasks / cGrp.totalTasks) * 100) : 0

                        return (
                          <div
                            key={companyKey}
                            className="border border-slate-200/80 rounded-xl overflow-hidden bg-slate-50/30 transition-all"
                          >
                            {/* Company Header Row (Clean, 1 line, Click to expand company contracts) */}
                            <button
                              type="button"
                              onClick={() => toggleCompany(companyKey)}
                              className="w-full px-3 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-100/60 transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className={`w-6 h-6 rounded-lg text-white font-bold text-[10px] flex items-center justify-center flex-shrink-0 shadow-xs ${colorFor(cGrp.clientName)}`}>
                                  {initials(cGrp.clientName)}
                                </div>
                                <p className="text-xs font-bold text-slate-800 truncate">
                                  {cGrp.clientName}
                                </p>
                              </div>

                              <div className="flex items-center gap-3 flex-shrink-0">
                                <span className="text-[11px] text-slate-500 font-medium">
                                  {cGrp.totalDeliverables} {cGrp.totalDeliverables === 1 ? "delivery" : "deliveries"}
                                </span>
                                <span className="text-[11px] font-semibold text-slate-700">
                                  {cGrp.doneTasks}/{cGrp.totalTasks} tasks ({cTaskPct}%)
                                </span>
                                {cGrp.overdueTasks > 0 && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-red-100 text-red-700 flex items-center gap-1">
                                    <AlertTriangle className="w-2.5 h-2.5" /> {cGrp.overdueTasks} Overdue
                                  </span>
                                )}
                                <span className="text-[11px] font-bold text-slate-900 tabular-nums">
                                  {fmtMoney(cGrp.totalValue)}
                                </span>
                                <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                                  isCompanyExpanded ? "rotate-90" : ""
                                }`} />
                              </div>
                            </button>

                            {/* Level 3: Specific Contracts for this Company (Only when company is clicked!) */}
                            {isCompanyExpanded && (
                              <div className="p-2.5 bg-white border-t border-slate-200/60 space-y-1.5">
                                {cGrp.contracts.map(b => {
                                  const isSingle = !b.package_id && (b.service === "Single Services" || !b.package_name)
                                  const bTotalTasks = b.stats?.total_tasks ?? 0
                                  const bDoneTasks = b.stats?.done_tasks ?? 0
                                  const bDelivs = b.stats?.total_deliverables ?? (b.deliverables?.length ?? 0)

                                  return (
                                    <div
                                      key={b.id}
                                      onClick={() => onSelectContract(b.id)}
                                      className="p-2.5 rounded-lg bg-slate-50/50 hover:bg-blue-50/30 border border-slate-200/80 hover:border-blue-400 cursor-pointer transition-all flex items-center justify-between gap-3 group"
                                    >
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2">
                                          <span className={`text-[8px] font-bold px-1.5 py-0.2 rounded uppercase ${
                                            isSingle
                                              ? "bg-blue-50 text-blue-700 border border-blue-200"
                                              : "bg-purple-50 text-purple-700 border border-purple-200"
                                          }`}>
                                            {isSingle ? "Single Contract" : "Monthly Contract"}
                                          </span>
                                          <p className="text-xs font-semibold text-slate-800 group-hover:text-blue-600 transition-colors truncate">
                                            {b.package_name ?? b.service ?? b.title}
                                          </p>
                                        </div>
                                        <p className="text-[10px] text-slate-400 mt-0.5">
                                          {bDelivs} {bDelivs === 1 ? "delivery" : "deliveries"} · {bDoneTasks}/{bTotalTasks} tasks completed
                                        </p>
                                      </div>

                                      <div className="flex items-center gap-3 flex-shrink-0">
                                        {(b.stats?.overdue_tasks ?? 0) > 0 && (
                                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-red-50 text-red-600 border border-red-200">
                                            {b.stats.overdue_tasks} overdue
                                          </span>
                                        )}
                                        <span className="text-xs font-bold text-slate-800 tabular-nums">
                                          {fmtMoney(b.value, b.currency)}
                                        </span>
                                        <span className="text-xs font-bold text-blue-600 group-hover:underline flex items-center gap-0.5">
                                          Manage <ArrowRight className="w-3 h-3" />
                                        </span>
                                      </div>
                                    </div>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
