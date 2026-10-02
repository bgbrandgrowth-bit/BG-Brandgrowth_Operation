"use client"

import React, { useState } from "react"
import {
  Inbox, CheckCircle2, Clock, XCircle, AlertTriangle, ArrowRight,
  Globe, MessageSquare, Users, Bell, Building2, ChevronDown, ChevronRight,
  PanelLeftClose, PanelLeft, Plus, Search, TrendingUp, Sparkles, Filter, X
} from "lucide-react"

export interface InboxSidebarStats {
  total: number
  newCount: number
  approvedCount: number
  convertedCount: number
  rejectedCount: number
  notifCount: number
  clients: { name: string; count: number }[]
  sources: { source: string; count: number }[]
  categories: { category: string; count: number }[]
}

interface Props {
  stats?: InboxSidebarStats | null
  activeQueue: string
  onSelectQueue: (queue: string) => void
  activeClient: string
  onSelectClient: (client: string) => void
  activeSource: string
  onSelectSource: (source: string) => void
  activeCategory: string
  onSelectCategory: (category: string) => void
  onNewRequest?: () => void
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

const SOURCE_ICONS: Record<string, React.ElementType> = {
  client_portal: Globe,
  telegram: MessageSquare,
  internal: Users,
  system: Bell,
}

export default function InboxFunctionSidebar({
  stats,
  activeQueue,
  onSelectQueue,
  activeClient,
  onSelectClient,
  activeSource,
  onSelectSource,
  activeCategory,
  onSelectCategory,
  onNewRequest,
  isCollapsed,
  onToggleCollapse,
}: Props) {
  const [clientSearch, setClientSearch] = useState("")
  const [isClientsExpanded, setIsClientsExpanded] = useState(true)
  const [isSourcesExpanded, setIsSourcesExpanded] = useState(true)

  const queues = [
    {
      id: "all",
      label: "All Requests",
      icon: Inbox,
      count: stats?.total ?? 0,
      badgeColor: "bg-slate-100 text-slate-700",
    },
    {
      id: "new",
      label: "New Incoming",
      icon: Clock,
      count: stats?.newCount ?? 0,
      badgeColor: (stats?.newCount ?? 0) > 0 ? "bg-blue-600 text-white font-bold animate-pulse" : "bg-slate-100 text-slate-400",
      iconColor: (stats?.newCount ?? 0) > 0 ? "text-blue-500" : "text-gray-400",
    },
    {
      id: "approved",
      label: "Ready to Convert",
      icon: ArrowRight,
      count: stats?.approvedCount ?? 0,
      badgeColor: (stats?.approvedCount ?? 0) > 0 ? "bg-amber-100 text-amber-800 font-bold" : "bg-slate-100 text-slate-400",
      iconColor: (stats?.approvedCount ?? 0) > 0 ? "text-amber-500" : "text-gray-400",
    },
    {
      id: "converted",
      label: "Converted Deliverables",
      icon: CheckCircle2,
      count: stats?.convertedCount ?? 0,
      badgeColor: "bg-emerald-100 text-emerald-800 font-medium",
      iconColor: "text-emerald-500",
    },
    {
      id: "rejected",
      label: "Rejected",
      icon: XCircle,
      count: stats?.rejectedCount ?? 0,
      badgeColor: (stats?.rejectedCount ?? 0) > 0 ? "bg-red-50 text-red-600 font-medium" : "bg-slate-100 text-slate-400",
      iconColor: "text-red-400",
    },
    {
      id: "notification",
      label: "System Alerts",
      icon: Bell,
      count: stats?.notifCount ?? 0,
      badgeColor: "bg-purple-100 text-purple-700 font-medium",
      iconColor: "text-purple-500",
    },
  ]

  const filteredClients = React.useMemo(
    () => (stats?.clients ?? []).filter(c => c.name.toLowerCase().includes(clientSearch.toLowerCase())),
    [stats?.clients, clientSearch]
  )

  const pct = stats && stats.total > 0 ? Math.round((stats.convertedCount / stats.total) * 100) : 0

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
                  onSelectSource("")
                  onSelectCategory("")
                }}
                className={`relative p-2.5 rounded-xl transition-all group flex items-center justify-center ${
                  active ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                }`}
                title={`${q.label} (${q.count})`}
              >
                <Icon className={`w-4 h-4 ${active ? "text-white" : q.iconColor || ""}`} />
                {q.count > 0 && !active && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-blue-500" />
                )}
              </button>
            )
          })}
        </div>

        {onNewRequest && (
          <div className="mt-auto pb-2">
            <button
              onClick={onNewRequest}
              className="p-2.5 bg-blue-600 text-white rounded-xl shadow-sm hover:bg-blue-700 transition-colors"
              title="New Request"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>
    )
  }

  return (
    <aside className="w-64 flex-shrink-0 bg-white border-r border-slate-200/80 flex flex-col h-full select-none">
      {/* ── Header ── */}
      <div className="p-3.5 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 font-bold">
            <Inbox className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Inbox Hub</h2>
            <p className="text-[10px] text-slate-400">Triage & Approvals</p>
          </div>
        </div>
        <button
          onClick={onToggleCollapse}
          className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-md transition-colors"
          title="Collapse Sidebar"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {/* ── Scrollable Menu ── */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5 text-xs">
        {/* REQUEST QUEUES */}
        <div>
          <div className="flex items-center justify-between px-2 mb-1.5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Request Queues</span>
            {stats && (
              <span className="text-[10px] text-slate-400 font-mono">{stats.total} Total</span>
            )}
          </div>
          <div className="space-y-0.5">
            {queues.map(q => {
              const active = activeQueue === q.id && !activeClient && !activeSource && !activeCategory
              const Icon = q.icon
              return (
                <button
                  key={q.id}
                  onClick={() => {
                    onSelectQueue(q.id)
                    onSelectClient("")
                    onSelectSource("")
                    onSelectCategory("")
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-all ${
                    active
                      ? "bg-blue-600 text-white font-semibold shadow-xs"
                      : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className={`w-3.5 h-3.5 flex-shrink-0 ${active ? "text-white" : q.iconColor || "text-slate-400"}`} />
                    <span className="truncate">{q.label}</span>
                  </div>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full flex-shrink-0 font-mono transition-colors ${
                      active ? "bg-white/20 text-white" : q.badgeColor
                    }`}
                  >
                    {q.count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* SOURCES */}
        <div>
          <button
            onClick={() => setIsSourcesExpanded(prev => !prev)}
            className="w-full flex items-center justify-between px-2 mb-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider hover:text-slate-600 transition-colors"
          >
            <span>Intake Sources</span>
            {isSourcesExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          </button>
          {isSourcesExpanded && (
            <div className="space-y-0.5">
              {[
                { key: "client_portal", label: "Client Portal", icon: Globe, color: "text-blue-500" },
                { key: "telegram",      label: "Telegram",      icon: MessageSquare, color: "text-sky-500" },
                { key: "internal",      label: "Internal Staff",icon: Users, color: "text-slate-500" },
                { key: "system",        label: "System Alerts", icon: Bell, color: "text-purple-500" },
              ].map(s => {
                const count = stats?.sources?.find(x => x.source === s.key)?.count ?? 0
                const active = activeSource === s.key
                const Icon = s.icon
                return (
                  <button
                    key={s.key}
                    onClick={() => onSelectSource(active ? "" : s.key)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-all ${
                      active
                        ? "bg-slate-900 text-white font-semibold"
                        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className={`w-3.5 h-3.5 flex-shrink-0 ${active ? "text-white" : s.color}`} />
                      <span className="truncate">{s.label}</span>
                    </div>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full flex-shrink-0 font-mono ${
                        active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* CLIENT PORTFOLIOS */}
        <div>
          <button
            onClick={() => setIsClientsExpanded(prev => !prev)}
            className="w-full flex items-center justify-between px-2 mb-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider hover:text-slate-600 transition-colors"
          >
            <span>Client Portfolios ({stats?.clients?.length ?? 0})</span>
            {isClientsExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          </button>
          {isClientsExpanded && (
            <div className="space-y-1">
              <div className="relative px-1 mb-1.5">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter clients…"
                  value={clientSearch}
                  onChange={e => setClientSearch(e.target.value)}
                  className="w-full pl-7 pr-2 py-1 bg-slate-50 border border-slate-200/80 rounded-md text-[11px] placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>
              <div className="space-y-0.5 max-h-48 overflow-y-auto pr-0.5">
                {filteredClients.map(c => {
                  const active = activeClient.toLowerCase() === c.name.toLowerCase()
                  return (
                    <button
                      key={c.name}
                      onClick={() => onSelectClient(active ? "" : c.name)}
                      className={`w-full flex items-center justify-between px-2 py-1 rounded-lg text-left transition-all ${
                        active
                          ? "bg-blue-50 text-blue-700 font-semibold border border-blue-200"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={`w-4 h-4 rounded text-[9px] font-bold flex items-center justify-center text-white flex-shrink-0 ${colorFor(c.name)}`}>
                          {initials(c.name)}
                        </span>
                        <span className="truncate">{c.name}</span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono flex-shrink-0 ml-1">
                        {c.count}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Footer KPI Conversion Rate ── */}
      <div className="p-3 border-t border-slate-100 bg-slate-50/50">
        <div className="flex items-center justify-between text-[11px] mb-1">
          <span className="font-semibold text-slate-600">Conversion Rate</span>
          <span className="font-bold text-emerald-600">{pct}%</span>
        </div>
        <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden mb-2">
          <div
            className="bg-emerald-500 h-full rounded-full transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] text-slate-400 mb-2.5">
          <span>Converted:</span>
          <span className="font-medium text-slate-700">{stats?.convertedCount ?? 0} / {stats?.total ?? 0}</span>
        </div>
        {onNewRequest && (
          <button
            onClick={onNewRequest}
            className="w-full py-1.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Request</span>
          </button>
        )}
      </div>
    </aside>
  )
}
