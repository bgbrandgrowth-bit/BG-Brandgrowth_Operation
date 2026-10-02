"use client"

import { useState, useMemo, useRef, useEffect } from "react"
import {
  ChevronRight, ChevronDown, CheckCircle2, AlertCircle,
  Calendar, Users, Search, X, Layers, Briefcase, Activity
} from "lucide-react"
import type { ProductionBundle } from "@/lib/production-api"
import { cn } from "@/lib/utils"

// ── Helpers ───────────────────────────────────────────────────────────────────

const AVATAR_COLORS = [
  "bg-rose-600", "bg-teal-600", "bg-violet-600",
  "bg-blue-700", "bg-amber-600", "bg-emerald-600", "bg-indigo-600", "bg-slate-700",
]

const colorFor = (s: string) => {
  let h = 0
  for (const c of s || "") h += c.charCodeAt(0)
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

const initials = (s: string) =>
  (s || "").split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "?"

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
]

const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]

export interface MonthClientData {
  clientName: string
  monthlyContracts: ProductionBundle[]
  singleContracts: ProductionBundle[]
  totalDeliverables: number
  totalTasks: number
  doneTasks: number
  contractsCount: number
}

export interface MonthGroupData {
  key: string       // "2026-10"
  label: string     // "October 2026"
  shortLabel: string// "Oct '26"
  year: number
  month: number
  isCurrent: boolean
  clients: MonthClientData[]
  totalDeliverables: number
  totalTasks: number
  doneTasks: number
  overdueTasks: number
  contractsCount: number
}

/** Dynamically resolves contract month from start_date, end_date, or contract title */
function resolveBundleMonth(b: ProductionBundle, currentYear: number, currentMonth: number): {
  key: string
  label: string
  shortLabel: string
  year: number
  month: number
  isCurrent: boolean
} {
  // 1. Check title pattern first (e.g. "HR_April 2026", "BG DigitalM_May 2026", "Magic Iron_August 2026")
  const match = b.title?.match(/(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[_\s]+(\d{4})/i)
  if (match) {
    const mStr = match[1].toLowerCase().slice(0, 3)
    const y = parseInt(match[2], 10)
    const mIdx = SHORT_MONTHS.findIndex(sm => sm.toLowerCase() === mStr)
    if (mIdx !== -1 && y) {
      const m = mIdx + 1
      return {
        key: `${y}-${String(m).padStart(2, "0")}`,
        label: `${MONTH_NAMES[mIdx]} ${y}`,
        shortLabel: `${SHORT_MONTHS[mIdx]} '${String(y).slice(-2)}`,
        year: y,
        month: m,
        isCurrent: y === currentYear && m === currentMonth,
      }
    }
  }

  // 2. Check start_date (standard "YYYY-MM-DD")
  if (b.start_date) {
    const raw = String(b.start_date).slice(0, 10)
    const [y, m] = raw.split("-").map(Number)
    if (y && m && m >= 1 && m <= 12) {
      return {
        key: `${y}-${String(m).padStart(2, "0")}`,
        label: `${MONTH_NAMES[m - 1]} ${y}`,
        shortLabel: `${SHORT_MONTHS[m - 1]} '${String(y).slice(-2)}`,
        year: y,
        month: m,
        isCurrent: y === currentYear && m === currentMonth,
      }
    }
  }

  // 3. Check end_date as secondary fallback
  if (b.end_date) {
    const raw = String(b.end_date).slice(0, 10)
    const [y, m] = raw.split("-").map(Number)
    if (y && m && m >= 1 && m <= 12) {
      return {
        key: `${y}-${String(m).padStart(2, "0")}`,
        label: `${MONTH_NAMES[m - 1]} ${y}`,
        shortLabel: `${SHORT_MONTHS[m - 1]} '${String(y).slice(-2)}`,
        year: y,
        month: m,
        isCurrent: y === currentYear && m === currentMonth,
      }
    }
  }

  // 4. Undated / general ongoing contracts
  return {
    key: "9999-99",
    label: "Ongoing Work",
    shortLabel: "Ongoing",
    year: 9999,
    month: 99,
    isCurrent: false,
  }
}

// ── Component ─────────────────────────────────────────────────────────────────

interface Props {
  bundles: ProductionBundle[]
  selectedId: number | null
  onSelect: (id: number | null) => void
  /** Map of contract id -> pending inbox count (new + approved-not-converted) */
  inboxCounts?: Record<number, number>
  /** Default view mode: "month" or "client" */
  defaultView?: "month" | "client"
}

export default function ContractSidePanel({
  bundles,
  selectedId,
  onSelect,
  inboxCounts = {},
  defaultView = "month",
}: Props) {
  const [viewMode, setViewMode] = useState<"month" | "client">(defaultView)
  const [search, setSearch] = useState("")
  const [collapsedMonths, setCollapsedMonths] = useState<Set<string>>(new Set())
  const [collapsedMonthClients, setCollapsedMonthClients] = useState<Set<string>>(new Set())
  const [expandedClients, setExpandedClients] = useState<Set<string>>(new Set())

  const sideInitializedRef = useRef(false)

  const today = new Date()
  const currentYear = today.getFullYear()
  const currentMonth = today.getMonth() + 1 // 1-12

  // Toggle month collapse
  const toggleMonth = (key: string) => {
    setCollapsedMonths(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  // Toggle month client collapse
  const toggleMonthClient = (key: string) => {
    setCollapsedMonthClients(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  // Toggle client archived section
  const toggleClient = (name: string) => {
    setExpandedClients(prev => {
      const s = new Set(prev)
      s.has(name) ? s.delete(name) : s.add(name)
      return s
    })
  }

  const isSingleContract = (b: ProductionBundle) =>
    !b.package_id &&
    (b.service === "Single Services" ||
     !b.package_name ||
     b.title.toLowerCase().includes("single"))

  // Filter bundles by search query & ensure they have request due dates/work
  const filteredBundles = useMemo(() => {
    const q = search.trim().toLowerCase()
    return bundles.filter(b => {
      const hasWork =
        (b.stats?.total_tasks ?? 0) > 0 ||
        (b.stats?.new_requests ?? 0) > 0 ||
        (b.deliverables && b.deliverables.length > 0)

      // Only include contracts with real request due dates/work (exclude auto-generated empty placeholders)
      if (!q && !hasWork) return false

      if (!q) return true
      return (
        b.title.toLowerCase().includes(q) ||
        b.client_name.toLowerCase().includes(q)
      )
    })
  }, [bundles, search])

  // ── 100% Dynamic Month Grouping: Month > Company or Client > Contracts ─────
  const monthGroups = useMemo<MonthGroupData[]>(() => {
    const map = new Map<string, {
      key: string
      label: string
      shortLabel: string
      year: number
      month: number
      isCurrent: boolean
      clientMap: Map<string, MonthClientData>
      totalDeliverables: number
      totalTasks: number
      doneTasks: number
      overdueTasks: number
      contractsCount: number
    }>()

    for (const b of filteredBundles) {
      const info = resolveBundleMonth(b, currentYear, currentMonth)

      if (!map.has(info.key)) {
        map.set(info.key, {
          ...info,
          clientMap: new Map(),
          totalDeliverables: 0,
          totalTasks: 0,
          doneTasks: 0,
          overdueTasks: 0,
          contractsCount: 0,
        })
      }

      const group = map.get(info.key)!
      group.contractsCount++
      const delivs = b.stats?.total_deliverables ?? (b.deliverables?.length ?? 0)
      group.totalDeliverables += delivs
      group.totalTasks += b.stats?.total_tasks ?? 0
      group.doneTasks += b.stats?.done_tasks ?? 0
      group.overdueTasks += b.stats?.overdue_tasks ?? 0

      const cName = b.client_name || "Unknown Client"
      if (!group.clientMap.has(cName)) {
        group.clientMap.set(cName, {
          clientName: cName,
          monthlyContracts: [],
          singleContracts: [],
          totalDeliverables: 0,
          totalTasks: 0,
          doneTasks: 0,
          contractsCount: 0,
        })
      }
      const cData = group.clientMap.get(cName)!
      cData.contractsCount++
      cData.totalDeliverables += delivs
      cData.totalTasks += b.stats?.total_tasks ?? 0
      cData.doneTasks += b.stats?.done_tasks ?? 0

      if (isSingleContract(b)) {
        cData.singleContracts.push(b)
      } else {
        cData.monthlyContracts.push(b)
      }
    }

    // Sort months chronologically (newest months / current work at the top)
    const sorted = Array.from(map.values())
      .sort((a, b) => {
        if (a.key === "9999-99") return 1
        if (b.key === "9999-99") return -1
        return b.key.localeCompare(a.key)
      })
      .map(mGrp => ({
        ...mGrp,
        clients: Array.from(mGrp.clientMap.values()).sort((a, b) => a.clientName.localeCompare(b.clientName)),
      }))

    return sorted
  }, [filteredBundles, currentYear, currentMonth])

  // Auto-initialize months & clients as collapsed by default
  useEffect(() => {
    if (!sideInitializedRef.current && monthGroups.length > 0) {
      if (selectedId) {
        const foundGroup = monthGroups.find(g =>
          g.clients.some(c =>
            c.monthlyContracts.some(b => b.id === selectedId) ||
            c.singleContracts.some(b => b.id === selectedId)
          )
        )
        const foundClient = foundGroup?.clients.find(c =>
          c.monthlyContracts.some(b => b.id === selectedId) ||
          c.singleContracts.some(b => b.id === selectedId)
        )
        const allMonths = new Set(monthGroups.map(m => m.key))
        if (foundGroup) allMonths.delete(foundGroup.key)
        setCollapsedMonths(allMonths)

        const allClients = new Set<string>()
        monthGroups.forEach(g => g.clients.forEach(c => allClients.add(`${g.key}_${c.clientName}`)))
        if (foundGroup && foundClient) allClients.delete(`${foundGroup.key}_${foundClient.clientName}`)
        setCollapsedMonthClients(allClients)
      } else {
        setCollapsedMonths(new Set(monthGroups.map(m => m.key)))
        const allClients = new Set<string>()
        monthGroups.forEach(g => g.clients.forEach(c => allClients.add(`${g.key}_${c.clientName}`)))
        setCollapsedMonthClients(allClients)
      }
      sideInitializedRef.current = true
    }
  }, [monthGroups, selectedId])

  const collapseAllSide = () => {
    setCollapsedMonths(new Set(monthGroups.map(m => m.key)))
    const allClients = new Set<string>()
    monthGroups.forEach(g => g.clients.forEach(c => allClients.add(`${g.key}_${c.clientName}`)))
    setCollapsedMonthClients(allClients)
  }

  const expandAllSide = () => {
    setCollapsedMonths(new Set())
    setCollapsedMonthClients(new Set())
  }

  // ── Client Grouping (Secondary view mode) ──────────────────────────────────
  const clientGroups = useMemo(() => {
    const clientMap = new Map<string, { active: ProductionBundle[]; archived: ProductionBundle[] }>()
    for (const b of filteredBundles) {
      if (!clientMap.has(b.client_name)) clientMap.set(b.client_name, { active: [], archived: [] })
      const grp = clientMap.get(b.client_name)!
      if (b.status === "completed") grp.archived.push(b)
      else grp.active.push(b)
    }
    return Array.from(clientMap.entries()).sort((a, b) => a[0].localeCompare(b[0]))
  }, [filteredBundles])

  const totalInboxAlerts = useMemo(() => {
    return Object.values(inboxCounts).reduce((s, n) => s + n, 0)
  }, [inboxCounts])

  return (
    <aside className="w-64 flex-shrink-0 border-r border-gray-200 dark:border-border bg-white dark:bg-card flex flex-col overflow-hidden select-none">
      {/* ── Panel Header ────────────────────────────────────────────────────── */}
      <div className="px-4 py-3 border-b border-gray-100 dark:border-border flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <p className="text-xs font-semibold text-gray-500 dark:text-muted-foreground uppercase tracking-wide">
            Contracts
          </p>
          <span className="text-[10px] text-gray-400 font-medium">({bundles.length})</span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Mode Switcher Buttons */}
          <div className="flex items-center rounded-md border border-gray-200 dark:border-border p-0.5 bg-gray-50 dark:bg-muted text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => setViewMode("month")}
              title="Group by Month"
              className={cn(
                "px-2 py-0.5 rounded transition-all flex items-center gap-1",
                viewMode === "month"
                  ? "bg-white dark:bg-card text-blue-600 dark:text-blue-400 shadow-xs font-bold"
                  : "text-gray-500 hover:text-gray-900 dark:text-muted-foreground"
              )}
            >
              <Calendar className="w-3 h-3" />
              <span>Month</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("client")}
              title="Group by Client"
              className={cn(
                "px-2 py-0.5 rounded transition-all flex items-center gap-1",
                viewMode === "client"
                  ? "bg-white dark:bg-card text-blue-600 dark:text-blue-400 shadow-xs font-bold"
                  : "text-gray-500 hover:text-gray-900 dark:text-muted-foreground"
              )}
            >
              <Users className="w-3 h-3" />
              <span>Client</span>
            </button>
          </div>

          {/* Inbox alerts counter */}
          {totalInboxAlerts > 0 && (
            <span className="flex items-center gap-1 text-[10px] font-bold text-orange-600 bg-orange-50 border border-orange-200 px-1.5 py-0.5 rounded-full">
              <AlertCircle className="w-3 h-3" />
              {totalInboxAlerts}
            </span>
          )}
        </div>
      </div>

      {/* ── Search Bar ──────────────────────────────────────────────────────── */}
      <div className="px-3 pt-2.5 pb-2 border-b border-gray-100 dark:border-border">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search contracts or clients…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-8 pr-7 py-1 text-xs rounded-lg border border-gray-200 dark:border-input bg-gray-50 dark:bg-background placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* ── "All Contracts" Unselect Row ────────────────────────────────────── */}
      <div className="px-2 pt-2 pb-1 flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => onSelect(null)}
          className={cn(
            "flex-1 flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition-colors",
            selectedId === null
              ? "bg-blue-50 text-blue-700 font-bold border border-blue-200 dark:bg-blue-950/40 dark:border-blue-800"
              : "text-gray-500 hover:bg-gray-50 dark:text-muted-foreground dark:hover:bg-muted"
          )}
        >
          <div className="flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-gray-400" />
            <span>All Contracts</span>
          </div>
          <span className="text-[10px] text-gray-400 font-semibold tabular-nums">
            {bundles.length}
          </span>
        </button>

        {viewMode === "month" && (
          <div className="flex items-center gap-1 text-[10px] text-gray-400 px-1">
            <button
              type="button"
              onClick={collapseAllSide}
              className="hover:text-blue-600 transition-colors font-semibold"
              title="Collapse all months and clients"
            >
              Collapse
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={expandAllSide}
              className="hover:text-blue-600 transition-colors font-semibold"
              title="Expand all months and clients"
            >
              Expand
            </button>
          </div>
        )}
      </div>

      {/* ── Scrollable Body ─────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto py-1">
        {viewMode === "month" ? (
          /* ═════════════════════════════════════════════════════════════════════
             MONTH VIEW (Primary dynamic grouping based on real contracts/work)
             ═════════════════════════════════════════════════════════════════════ */
          monthGroups.length === 0 ? (
            <p className="px-4 py-8 text-xs text-gray-400 text-center">No contracts found</p>
          ) : (
            monthGroups.map(group => {
              const isCollapsed = collapsedMonths.has(group.key)
              return (
                <div key={group.key} className="mb-2">
                  {/* Month Group Header */}
                  <button
                    type="button"
                    onClick={() => toggleMonth(group.key)}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-muted/50 transition-colors group text-left"
                  >
                    {/* Month Icon / Avatar */}
                    <div className={cn(
                      "w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-bold flex-shrink-0 transition-colors",
                      group.isCurrent
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "bg-blue-600/10 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400"
                    )}>
                      <Calendar className="w-3.5 h-3.5" />
                    </div>

                    {/* Month Title & Stats */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className={cn(
                          "text-xs font-bold truncate leading-tight",
                          group.isCurrent ? "text-emerald-700 dark:text-emerald-400 font-extrabold" : "text-gray-800 dark:text-foreground"
                        )}>
                          {group.label}
                        </p>
                        {group.isCurrent && (
                          <span className="text-[8px] font-extrabold uppercase px-1 py-0.2 rounded bg-emerald-500 text-white leading-none">
                            Current
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-gray-400 leading-tight">
                        {group.clients.length} {group.clients.length === 1 ? "client" : "clients"}
                        {group.totalDeliverables > 0 && ` · ${group.totalDeliverables} deliveries`}
                        {group.totalTasks > 0 && ` · ${group.doneTasks}/${group.totalTasks} tasks`}
                      </p>
                    </div>

                    <ChevronDown className={cn(
                      "w-3.5 h-3.5 text-gray-300 transition-transform duration-200 flex-shrink-0",
                      isCollapsed && "-rotate-90"
                    )} />
                  </button>

                  {/* Level 2 & Level 3: Company/Client > Contracts */}
                  {!isCollapsed && (
                    <div className="space-y-1 mt-0.5">
                      {group.clients.map(cData => {
                        const clientKey = `${group.key}_${cData.clientName}`
                        const isClientCollapsed = collapsedMonthClients.has(clientKey)

                        return (
                          <div key={clientKey} className="border-b border-gray-100/70 dark:border-border/50 last:border-b-0">
                            {/* Company or Client Header */}
                            <button
                              type="button"
                              onClick={() => toggleMonthClient(clientKey)}
                              className="w-full flex items-center gap-2 pl-4 pr-3 py-1.5 hover:bg-gray-50/70 dark:hover:bg-muted/40 transition-colors text-left group"
                            >
                              <div className={cn(
                                "w-4 h-4 rounded-md text-white text-[8px] font-bold flex items-center justify-center flex-shrink-0",
                                colorFor(cData.clientName)
                              )}>
                                {initials(cData.clientName)}
                              </div>
                              <p className="text-[11px] font-bold text-gray-800 dark:text-foreground truncate flex-1 group-hover:text-blue-600 transition-colors">
                                {cData.clientName}
                              </p>
                              <span className="text-[9px] font-semibold text-gray-400 flex-shrink-0">
                                {cData.totalDeliverables > 0 ? `${cData.totalDeliverables} deliv.` : `${cData.contractsCount} c.`}
                              </span>
                              <ChevronRight className={cn(
                                "w-3 h-3 text-gray-300 transition-transform duration-200 flex-shrink-0",
                                !isClientCollapsed && "rotate-90"
                              )} />
                            </button>

                            {/* Monthly Contracts & Single Contracts */}
                            {!isClientCollapsed && (
                              <div className="py-0.5 space-y-0.5">
                                {cData.monthlyContracts.map(b => {
                                  const isSel = selectedId === b.id
                                  const hasAlert = (inboxCounts[b.id] ?? 0) > 0
                                  const isOverdue = (b.stats?.overdue_tasks ?? 0) > 0
                                  const doneTasks = b.stats?.done_tasks ?? 0
                                  const totalTasks = b.stats?.total_tasks ?? 0
                                  const delivCount = b.stats?.total_deliverables ?? (b.deliverables?.length ?? 0)

                                  return (
                                    <button
                                      key={b.id}
                                      type="button"
                                      onClick={() => onSelect(isSel ? null : b.id)}
                                      className={cn(
                                        "w-full text-left pl-6 pr-3 py-1.5 transition-colors border-l-[3px]",
                                        isSel
                                          ? "border-blue-500 bg-blue-50 dark:bg-blue-950/40"
                                          : "border-transparent hover:bg-gray-50 dark:hover:bg-muted/40"
                                      )}
                                    >
                                      <div className="flex items-start gap-2">
                                        <span className={cn(
                                          "w-1.5 h-1.5 rounded-full mt-1 flex-shrink-0",
                                          isOverdue ? "bg-red-500" :
                                          b.status === "active" ? "bg-emerald-500" :
                                          b.status === "pending" ? "bg-amber-400" :
                                          b.status === "completed" ? "bg-blue-400" : "bg-gray-300"
                                        )} />
                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center gap-1.5 mb-0.5">
                                            <span className="text-[8.5px] font-bold px-1.5 py-0.2 rounded-full leading-none flex-shrink-0 bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                                              Monthly Contract
                                            </span>
                                            <span className="text-[9.5px] font-semibold text-gray-400 truncate">
                                              ({delivCount} {delivCount === 1 ? "Delivery" : "Deliveries"})
                                            </span>
                                          </div>
                                          <p className={cn(
                                            "text-xs truncate leading-tight",
                                            isSel ? "font-bold text-blue-700 dark:text-blue-400" : "text-gray-700 dark:text-foreground font-medium"
                                          )}>
                                            {b.package_name ?? b.title}
                                          </p>
                                          {totalTasks > 0 && (
                                            <p className={cn(
                                              "text-[10px] tabular-nums mt-0.5",
                                              isOverdue ? "text-red-500 font-semibold" : "text-gray-400"
                                            )}>
                                              {doneTasks}/{totalTasks} tasks
                                            </p>
                                          )}
                                        </div>
                                        {hasAlert && (
                                          <span className="flex-shrink-0 min-w-[16px] h-4 flex items-center justify-center text-[9px] font-extrabold bg-orange-500 text-white rounded-full px-1">
                                            {inboxCounts[b.id]}
                                          </span>
                                        )}
                                      </div>
                                    </button>
                                  )
                                })}

                                {cData.singleContracts.map(b => {
                                  const isSel = selectedId === b.id
                                  const hasAlert = (inboxCounts[b.id] ?? 0) > 0
                                  const isOverdue = (b.stats?.overdue_tasks ?? 0) > 0
                                  const doneTasks = b.stats?.done_tasks ?? 0
                                  const totalTasks = b.stats?.total_tasks ?? 0
                                  const delivCount = b.stats?.total_deliverables ?? (b.deliverables?.length ?? 0)

                                  return (
                                    <button
                                      key={b.id}
                                      type="button"
                                      onClick={() => onSelect(isSel ? null : b.id)}
                                      className={cn(
                                        "w-full text-left pl-6 pr-3 py-1.5 transition-colors border-l-[3px]",
                                        isSel
                                          ? "border-blue-500 bg-blue-50 dark:bg-blue-950/40"
                                          : "border-transparent hover:bg-gray-50 dark:hover:bg-muted/40"
                                      )}
                                    >
                                      <div className="flex items-start gap-2">
                                        <span className={cn(
                                          "w-1.5 h-1.5 rounded-full mt-1 flex-shrink-0",
                                          isOverdue ? "bg-red-500" :
                                          b.status === "active" ? "bg-emerald-500" :
                                          b.status === "pending" ? "bg-amber-400" :
                                          b.status === "completed" ? "bg-blue-400" : "bg-gray-300"
                                        )} />
                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center gap-1.5 mb-0.5">
                                            <span className="text-[8.5px] font-bold px-1.5 py-0.2 rounded-full leading-none flex-shrink-0 bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                              Single Contract
                                            </span>
                                            <span className="text-[9.5px] font-semibold text-gray-400 truncate">
                                              ({delivCount} {delivCount === 1 ? "Delivery" : "Deliveries"})
                                            </span>
                                          </div>
                                          <p className={cn(
                                            "text-xs truncate leading-tight",
                                            isSel ? "font-bold text-blue-700 dark:text-blue-400" : "text-gray-700 dark:text-foreground font-medium"
                                          )}>
                                            {b.service ?? b.title}
                                          </p>
                                          {totalTasks > 0 && (
                                            <p className={cn(
                                              "text-[10px] tabular-nums mt-0.5",
                                              isOverdue ? "text-red-500 font-semibold" : "text-gray-400"
                                            )}>
                                              {doneTasks}/{totalTasks} tasks
                                            </p>
                                          )}
                                        </div>
                                        {hasAlert && (
                                          <span className="flex-shrink-0 min-w-[16px] h-4 flex items-center justify-center text-[9px] font-extrabold bg-orange-500 text-white rounded-full px-1">
                                            {inboxCounts[b.id]}
                                          </span>
                                        )}
                                      </div>
                                    </button>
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
          )
        ) : (
          /* ═════════════════════════════════════════════════════════════════════
             CLIENT VIEW (Classic grouping by client name)
             ═════════════════════════════════════════════════════════════════════ */
          clientGroups.length === 0 ? (
            <p className="px-4 py-8 text-xs text-gray-400 text-center">No contracts found</p>
          ) : (
            clientGroups.map(([clientName, { active, archived }]) => (
              <div key={clientName} className="mb-1">
                {/* Client row */}
                <div className="flex items-center gap-2 px-3 py-2">
                  <div className={cn(
                    "w-6 h-6 rounded-full text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0",
                    colorFor(clientName)
                  )}>
                    {initials(clientName)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-gray-700 dark:text-foreground truncate">{clientName}</p>
                    <p className="text-[10px] text-gray-400">
                      {active.length + archived.length} contract{active.length + archived.length !== 1 ? "s" : ""}
                    </p>
                  </div>
                </div>

                {/* Active contracts */}
                {active.map(b => {
                  const isSel = selectedId === b.id
                  const info = resolveBundleMonth(b, currentYear, currentMonth)
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onSelect(isSel ? null : b.id)}
                      className={cn(
                        "w-full text-left flex items-center gap-2 py-1.5 pl-9 pr-3 transition-colors border-l-[3px]",
                        isSel
                          ? "border-blue-500 bg-blue-50 dark:bg-blue-950/40"
                          : "border-transparent hover:bg-gray-50 dark:hover:bg-muted/40"
                      )}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className={cn(
                          "text-xs truncate leading-tight",
                          isSel ? "font-semibold text-blue-700 dark:text-blue-400" : "text-gray-600 dark:text-foreground"
                        )}>
                          {b.title}
                        </p>
                        <p className="text-[10px] text-gray-400 leading-tight">
                          {info.label}
                        </p>
                      </div>
                      {(inboxCounts[b.id] ?? 0) > 0 && (
                        <span className="flex-shrink-0 min-w-[18px] h-[18px] flex items-center justify-center text-[9px] font-extrabold bg-orange-500 text-white rounded-full px-1">
                          {inboxCounts[b.id]}
                        </span>
                      )}
                    </button>
                  )
                })}

                {/* Archived toggle + contracts */}
                {archived.length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleClient(clientName)}
                      className="flex items-center gap-1 text-[10px] text-gray-400 hover:text-gray-600 py-1 pl-9 pr-3"
                    >
                      {expandedClients.has(clientName)
                        ? <ChevronDown className="w-3 h-3" />
                        : <ChevronRight className="w-3 h-3" />}
                      {archived.length} archived
                    </button>

                    {expandedClients.has(clientName) && archived.map(b => {
                      const isSel = selectedId === b.id
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => onSelect(isSel ? null : b.id)}
                          className={cn(
                            "w-full text-left flex items-center gap-2 py-1.5 pl-9 pr-3 transition-colors border-l-[3px]",
                            isSel
                              ? "border-blue-400 bg-blue-50 dark:bg-blue-950/40"
                              : "border-transparent hover:bg-gray-50 dark:hover:bg-muted/40"
                          )}
                        >
                          <CheckCircle2 className="w-3 h-3 text-gray-300 flex-shrink-0" />
                          <p className={cn(
                            "text-[11px] truncate",
                            isSel ? "text-blue-600 font-medium" : "text-gray-400"
                          )}>
                            {b.title}
                          </p>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            ))
          )
        )}
      </div>
    </aside>
  )
}
