"use client"

import React, { useState } from "react"
import {
  Layers, Calendar, AlertTriangle, Clock, Eye, UserX, CheckCircle2,
  Building2, Tag, ChevronDown, ChevronRight, PanelLeftClose, PanelLeft,
  Plus, Search, TrendingUp, Sparkles, Filter, X
} from "lucide-react"

export interface DeliverablesSidebarStats {
  total: number
  done: number
  overdue: number
  week: number
  review: number
  unassigned: number
  currentMonth: number
  clients: { name: string; count: number }[]
  types: { type: string; count: number }[]
  months: { key: string; label: string; count: number; isCurrent: boolean }[]
}

interface Props {
  stats?: DeliverablesSidebarStats | null
  activeQueue: string
  onSelectQueue: (queue: string) => void
  activeClient: string
  onSelectClient: (client: string) => void
  activeType: string
  onSelectType: (type: string) => void
  activeMonth: string
  onSelectMonth: (month: string) => void
  onAddDeliverable?: () => void
  isCollapsed: boolean
  onToggleCollapse: () => void
}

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

const TYPE_DOT: Record<string, string> = {
  design: "bg-violet-500",
  video: "bg-red-500",
  production: "bg-red-500",
  post: "bg-blue-500",
  "content-creation": "bg-blue-500",
  "social-media": "bg-blue-500",
  ads: "bg-amber-500",
  "digital-marketing": "bg-amber-500",
  copy: "bg-green-500",
  "it-support": "bg-slate-500",
  other: "bg-gray-400",
}

export default function DeliverablesFunctionSidebar({
  stats,
  activeQueue,
  onSelectQueue,
  activeClient,
  onSelectClient,
  activeType,
  onSelectType,
  activeMonth,
  onSelectMonth,
  onAddDeliverable,
  isCollapsed,
  onToggleCollapse,
}: Props) {
  const [clientSearch, setClientSearch] = useState("")
  const [isClientsExpanded, setIsClientsExpanded] = useState(true)
  const [isTypesExpanded, setIsTypesExpanded] = useState(false)
  const [isMonthsExpanded, setIsMonthsExpanded] = useState(false)

  const queues = [
    {
      id: "all",
      label: "All Deliverables",
      icon: Layers,
      count: stats?.total ?? 0,
      badgeColor: "bg-slate-100 text-slate-700",
    },
    {
      id: "current",
      label: "Current Month",
      icon: Calendar,
      count: stats?.currentMonth ?? 0,
      badgeColor: "bg-emerald-50 text-emerald-700 font-bold",
    },
    {
      id: "overdue",
      label: "Past Deadline",
      icon: AlertTriangle,
      count: stats?.overdue ?? 0,
      badgeColor: (stats?.overdue ?? 0) > 0 ? "bg-red-500 text-white font-bold animate-pulse" : "bg-slate-100 text-slate-400",
      iconColor: (stats?.overdue ?? 0) > 0 ? "text-red-500" : "text-gray-400",
    },
    {
      id: "week",
      label: "Due This Week",
      icon: Clock,
      count: stats?.week ?? 0,
      badgeColor: (stats?.week ?? 0) > 0 ? "bg-blue-100 text-blue-700 font-bold" : "bg-slate-100 text-slate-400",
      iconColor: (stats?.week ?? 0) > 0 ? "text-blue-500" : "text-gray-400",
    },
    {
      id: "review",
      label: "Awaiting Review",
      icon: Eye,
      count: stats?.review ?? 0,
      badgeColor: (stats?.review ?? 0) > 0 ? "bg-amber-100 text-amber-700 font-bold" : "bg-slate-100 text-slate-400",
      iconColor: (stats?.review ?? 0) > 0 ? "text-amber-500" : "text-gray-400",
    },
    {
      id: "unassigned",
      label: "Unassigned Staff",
      icon: UserX,
      count: stats?.unassigned ?? 0,
      badgeColor: (stats?.unassigned ?? 0) > 0 ? "bg-orange-100 text-orange-700 font-medium" : "bg-slate-100 text-slate-400",
      iconColor: (stats?.unassigned ?? 0) > 0 ? "text-orange-500" : "text-gray-400",
    },
    {
      id: "done",
      label: "Delivered / Done",
      icon: CheckCircle2,
      count: stats?.done ?? 0,
      badgeColor: "bg-emerald-100 text-emerald-800 font-medium",
      iconColor: "text-emerald-500",
    },
  ]

  const filteredClients = React.useMemo(
    () => (stats?.clients ?? []).filter(c => c.name.toLowerCase().includes(clientSearch.toLowerCase())),
    [stats?.clients, clientSearch]
  )

  const pct = stats && stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0

  if (isCollapsed) {
    return (
      <aside className="w-14 flex-shrink-0 bg-white border-r border-slate-200/80 flex flex-col h-full items-center py-3 select-none">
        <button
          onClick={onToggleCollapse}
          className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors mb-3"
          title="Expand Function Menu"
        >
          <PanelLeft className="w-5 h-5 text-blue-600" />
        </button>

        <div className="space-y-1.5 flex flex-col items-center w-full px-1.5">
          {queues.slice(0, 5).map(q => {
            const active = activeQueue === q.id
            const Icon = q.icon
            return (
              <button
                key={q.id}
                onClick={() => {
                  onSelectQueue(q.id)
                  onSelectClient("")
                  onSelectType("")
                  onSelectMonth("")
                }}
                className={`w-10 h-10 rounded-xl flex items-center justify-center relative transition-all ${
                  active
                    ? "bg-blue-50 text-blue-700 shadow-2xs font-bold ring-1 ring-blue-400/40"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                }`}
                title={`${q.label} (${q.count})`}
              >
                <Icon className={`w-4 h-4 ${q.iconColor ?? (active ? "text-blue-600" : "text-slate-500")}`} />
                {q.count > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-blue-600" />
                )}
              </button>
            )
          })}
        </div>

        {onAddDeliverable && (
          <button
            onClick={onAddDeliverable}
            className="mt-auto w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs hover:bg-blue-700 transition-colors"
            title="Add Deliverable"
          >
            <Plus className="w-5 h-5" />
          </button>
        )}
      </aside>
    )
  }

  return (
    <aside className="w-64 flex-shrink-0 bg-white border-r border-slate-200/80 flex flex-col h-full select-none">
      {/* ── Top Header ── */}
      <div className="p-3.5 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center font-bold">
            <Layers className="w-4 h-4 text-blue-600" />
          </div>
          <div>
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider leading-none">
              Deliverables Hub
            </h2>
            <p className="text-[10px] text-slate-400 mt-0.5 leading-none">Operations & Queues</p>
          </div>
        </div>
        <button
          onClick={onToggleCollapse}
          className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          title="Collapse Menu"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {/* ── Scrollable Body ── */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-4">
        {/* Active filter reset notice if non-standard filter is active */}
        {(activeQueue !== "all" || activeClient || activeType || activeMonth) && (
          <div className="flex items-center justify-between bg-blue-50/70 border border-blue-200/60 rounded-lg px-2.5 py-1.5">
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider block">Filtered View</span>
              <p className="text-[11px] text-blue-900 font-medium truncate">
                {activeClient ? `Client: ${activeClient}` : activeType ? `Type: ${activeType}` : activeMonth ? `Month: ${activeMonth}` : `Queue: ${activeQueue}`}
              </p>
            </div>
            <button
              onClick={() => {
                onSelectQueue("all")
                onSelectClient("")
                onSelectType("")
                onSelectMonth("")
              }}
              className="text-[10px] text-blue-600 hover:text-blue-800 font-bold hover:underline flex items-center gap-0.5"
            >
              <X className="w-3 h-3" /> Reset
            </button>
          </div>
        )}

        {/* ── Section 1: Work Queues ── */}
        <div>
          <div className="px-2 mb-1.5 flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            <span>Work Queues</span>
            <span className="text-[9px] font-normal text-slate-400">{stats?.total ?? 0} total</span>
          </div>

          <div className="space-y-0.5">
            {queues.map(q => {
              const active = activeQueue === q.id && !activeClient && !activeType && !activeMonth
              const Icon = q.icon

              return (
                <button
                  key={q.id}
                  onClick={() => {
                    onSelectQueue(q.id)
                    onSelectClient("")
                    onSelectType("")
                    onSelectMonth("")
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-all text-left ${
                    active
                      ? "bg-blue-50 text-blue-700 font-semibold shadow-2xs border border-blue-200/60"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className={`w-3.5 h-3.5 flex-shrink-0 ${q.iconColor ?? (active ? "text-blue-600" : "text-slate-400")}`} />
                    <span className="truncate">{q.label}</span>
                  </div>

                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full tabular-nums flex-shrink-0 ${q.badgeColor}`}>
                    {q.count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* ── Section 2: Client Accounts ── */}
        {(stats?.clients?.length ?? 0) > 0 && (
          <div>
            <div
              onClick={() => setIsClientsExpanded(!isClientsExpanded)}
              className="px-2 mb-1.5 flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider cursor-pointer hover:text-slate-600 transition-colors"
            >
              <div className="flex items-center gap-1">
                <span>Client Portfolios</span>
                <span className="text-[9px] font-normal text-slate-400">({stats?.clients?.length})</span>
              </div>
              {isClientsExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </div>

            {isClientsExpanded && (
              <div className="space-y-1">
                {/* Search input for clients */}
                {(stats?.clients?.length ?? 0) > 6 && (
                  <div className="relative mb-1.5 px-1">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Filter clients…"
                      value={clientSearch}
                      onChange={e => setClientSearch(e.target.value)}
                      className="w-full text-[11px] pl-6 pr-2 py-1 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-400"
                    />
                  </div>
                )}

                <div className="max-h-48 overflow-y-auto custom-scrollbar space-y-0.5">
                  {filteredClients.map(c => {
                    const active = activeClient === c.name

                    return (
                      <button
                        key={c.name}
                        onClick={() => {
                          onSelectClient(active ? "" : c.name)
                          onSelectType("")
                          onSelectMonth("")
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all text-left ${
                          active
                            ? "bg-purple-50 text-purple-700 font-semibold shadow-2xs border border-purple-200/60"
                            : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-4 h-4 rounded flex-shrink-0 flex items-center justify-center text-white text-[8px] font-bold ${colorFor(c.name)}`}>
                            {initials(c.name)}
                          </div>
                          <span className="truncate">{c.name}</span>
                        </div>
                        <span className="text-[10px] text-slate-400 tabular-nums">
                          {c.count}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Section 3: Service Disciplines ── */}
        {(stats?.types?.length ?? 0) > 0 && (
          <div>
            <div
              onClick={() => setIsTypesExpanded(!isTypesExpanded)}
              className="px-2 mb-1.5 flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider cursor-pointer hover:text-slate-600 transition-colors"
            >
              <span>Disciplines</span>
              {isTypesExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </div>

            {isTypesExpanded && (
              <div className="space-y-0.5">
                {stats?.types.map(t => {
                  const active = activeType === t.type

                  return (
                    <button
                      key={t.type}
                      onClick={() => {
                        onSelectType(active ? "" : t.type)
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all text-left capitalize ${
                        active
                          ? "bg-violet-50 text-violet-700 font-semibold shadow-2xs border border-violet-200/60"
                          : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${TYPE_DOT[t.type] ?? "bg-gray-400"}`} />
                        <span className="truncate">{t.type.replace(/[-_]+/g, " ")}</span>
                      </div>
                      <span className="text-[10px] text-slate-400 tabular-nums">
                        {t.count}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* ── Section 4: Calendar Months ── */}
        {(stats?.months?.length ?? 0) > 0 && (
          <div>
            <div
              onClick={() => setIsMonthsExpanded(!isMonthsExpanded)}
              className="px-2 mb-1.5 flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider cursor-pointer hover:text-slate-600 transition-colors"
            >
              <span>Months</span>
              {isMonthsExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </div>

            {isMonthsExpanded && (
              <div className="space-y-0.5">
                {stats?.months.map(m => {
                  const active = activeMonth === m.key

                  return (
                    <button
                      key={m.key}
                      onClick={() => {
                        onSelectMonth(active ? "" : m.key)
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all text-left ${
                        active
                          ? "bg-blue-50 text-blue-700 font-semibold shadow-2xs border border-blue-200/60"
                          : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Calendar className="w-3 h-3 text-slate-400 flex-shrink-0" />
                        <span className="truncate">{m.label}</span>
                        {m.isCurrent && (
                          <span className="text-[9px] bg-emerald-50 text-emerald-700 font-bold px-1 rounded">Cur</span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 tabular-nums">
                        {m.count}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Bottom Mini Velocity Card ── */}
      <div className="p-3 border-t border-slate-100 bg-slate-50/50">
        <div className="bg-white border border-slate-200/80 rounded-xl p-2.5 shadow-2xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Velocity</span>
            <span className="text-[11px] font-bold text-emerald-600">{pct}%</span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden mb-1.5">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] text-slate-400">
            <span>Delivered:</span>
            <span className="font-semibold text-slate-700 tabular-nums">{stats?.done ?? 0} / {stats?.total ?? 0}</span>
          </div>
        </div>

        {onAddDeliverable && (
          <button
            onClick={onAddDeliverable}
            className="mt-2.5 w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Deliverable</span>
          </button>
        )}
      </div>
    </aside>
  )
}
