import React from "react"
import {
  ClipboardList,
  RefreshCw,
  Search,
  Inbox,
  CalendarDays,
  CheckCircle2,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import type { WorkspaceTab, FilterMode, DueFilter } from "./types"

export interface MyWorkHeaderProps {
  workspaceTab: WorkspaceTab
  setWorkspaceTab: (tab: WorkspaceTab) => void
  stats: {
    activeDeliverables: number
    deliverableOverdue: number
    deliverableDone: number
    deliverableCancelled?: number
    activeTasks: number
    overdue: number
    done: number
  }
  loading: boolean
  refreshing: boolean
  onRefresh: () => void
  search: string
  setSearch: (val: string) => void
  filterMode: FilterMode
  setFilterMode: (val: FilterMode) => void
  dueFilter: DueFilter
  setDueFilter: (val: DueFilter) => void
  filters: Array<{ key: FilterMode; label: string; count: number; hint: string }>
  dueFilters: Array<{ key: DueFilter; label: string; count: number; hint: string }>
  showFilterDetails: boolean
  setShowFilterDetails: React.Dispatch<React.SetStateAction<boolean>>
  hasCustomFilters: boolean
  onResetFilters: () => void
  filteredDeliverablesCount: number
  filteredTaskCount: number
  filteredOverdueTaskCount: number
  activeStatusFilterLabel: string
  activeDueFilterLabel: string
  inboxCount: number
  planCount: number
  achievementCount: number
}

export const MyWorkHeader = React.memo(function MyWorkHeader({
  workspaceTab,
  setWorkspaceTab,
  stats,
  loading,
  refreshing,
  onRefresh,
  search,
  setSearch,
  filterMode,
  setFilterMode,
  dueFilter,
  setDueFilter,
  filters,
  dueFilters,
  showFilterDetails,
  setShowFilterDetails,
  hasCustomFilters,
  onResetFilters,
  filteredDeliverablesCount,
  filteredTaskCount,
  filteredOverdueTaskCount,
  activeStatusFilterLabel,
  activeDueFilterLabel,
  inboxCount,
  planCount,
  achievementCount,
}: MyWorkHeaderProps) {
  return (
    <>
      {/* Modernized Compact Header Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-sm shrink-0">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-gray-900 tracking-tight">My Work</h1>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                Live Workspace
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">Assigned Deliverables, Production Tasks & Personal Execution</p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          {/* Deliverables KPI Card */}
          <div
            onClick={() => setWorkspaceTab("deliverables")}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all cursor-pointer",
              workspaceTab === "deliverables"
                ? "bg-blue-50/80 border-blue-200 ring-1 ring-blue-300/60 shadow-xs"
                : "bg-slate-50/70 border-slate-200 hover:bg-slate-100 hover:border-slate-300"
            )}
            title="Switch to Deliverables Workspace"
          >
            <div className="flex flex-col">
              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Deliverables</span>
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <span className="text-blue-700" title="Active">{stats.activeDeliverables} Active</span>
                <span className="text-slate-300">•</span>
                <span className={cn(stats.deliverableOverdue > 0 ? "text-red-600" : "text-slate-500")} title="Overdue">{stats.deliverableOverdue} Overdue</span>
                <span className="text-slate-300">•</span>
                <span className="text-emerald-700" title="Done">{stats.deliverableDone} Done</span>
                {(stats.deliverableCancelled ?? 0) > 0 && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span className="text-slate-500" title="Inactive">{stats.deliverableCancelled} Inactive</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Tasks KPI Card */}
          <div
            onClick={() => setWorkspaceTab("tasks")}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all cursor-pointer",
              workspaceTab === "tasks"
                ? "bg-indigo-50/80 border-indigo-200 ring-1 ring-indigo-300/60 shadow-xs"
                : "bg-slate-50/70 border-slate-200 hover:bg-slate-100 hover:border-slate-300"
            )}
            title="Switch to Tasks Workspace"
          >
            <div className="flex flex-col">
              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Tasks</span>
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <span className="text-blue-700" title="Active">{stats.activeTasks} Active</span>
                <span className="text-slate-300">•</span>
                <span className={cn(stats.overdue > 0 ? "text-red-600" : "text-slate-500")} title="Overdue">{stats.overdue} Overdue</span>
                <span className="text-slate-300">•</span>
                <span className="text-emerald-700" title="Done">{stats.done} Done</span>
              </div>
            </div>
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={onRefresh}
            disabled={loading || refreshing}
            className="gap-1.5 h-9 px-3 text-xs font-medium cursor-pointer border-slate-200 bg-white hover:bg-slate-50"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", (loading || refreshing) && "animate-spin text-blue-600")} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(280px,1fr)_220px_220px_auto] gap-2.5 items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">Search</p>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search deliverable, task, contract, or client..."
                className="w-full h-10 pl-10 pr-3 text-sm rounded-lg border border-slate-300 bg-slate-50 focus:bg-white focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">Status</p>
            <select
              value={filterMode}
              onChange={e => setFilterMode(e.target.value as FilterMode)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
            >
              {filters.map(f => (
                <option key={f.key} value={f.key}>{f.label} ({f.count})</option>
              ))}
            </select>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">Due Date</p>
            <select
              value={dueFilter}
              onChange={e => setDueFilter(e.target.value as DueFilter)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-100 cursor-pointer"
            >
              {dueFilters.map(f => (
                <option key={f.key} value={f.key}>{f.label} ({f.count})</option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 xl:justify-end">
            <button
              type="button"
              onClick={() => {
                setFilterMode("active")
                setDueFilter("overdue")
              }}
              className="h-10 px-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 cursor-pointer"
            >
              Focus Overdue
            </button>
            <button
              type="button"
              onClick={() => setDueFilter("today")}
              className="h-10 px-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-xs font-semibold hover:bg-amber-100 cursor-pointer"
            >
              Due Today
            </button>
            <button
              type="button"
              onClick={() => setShowFilterDetails(v => !v)}
              className="h-10 px-3 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
            >
              {showFilterDetails ? "Hide Details" : "Show Details"}
            </button>
            {hasCustomFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="h-10 px-3 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="px-2 py-1 rounded-md border border-slate-200 bg-slate-50 text-slate-700 font-medium">Deliverables: {filteredDeliverablesCount}</span>
          <span className="px-2 py-1 rounded-md border border-slate-200 bg-slate-50 text-slate-700 font-medium">Tasks: {filteredTaskCount}</span>
          <span className="px-2 py-1 rounded-md border border-red-200 bg-red-50 text-red-700 font-semibold">Overdue: {filteredOverdueTaskCount}</span>
          <span className="px-2 py-1 rounded-md border border-slate-200 bg-slate-50 text-slate-600">Status: {activeStatusFilterLabel}</span>
          <span className="px-2 py-1 rounded-md border border-slate-200 bg-slate-50 text-slate-600">Due: {activeDueFilterLabel}</span>
        </div>

        {showFilterDetails && (
          <div className="mt-2.5 grid grid-cols-1 md:grid-cols-2 gap-2">
            <div className="rounded-lg border border-slate-200 p-2.5">
              <p className="text-[10px] uppercase tracking-wide font-semibold text-slate-500 mb-1.5">Status Breakdown</p>
              <div className="space-y-1">
                {filters.map(f => (
                  <button
                    key={`detail-status-${f.key}`}
                    onClick={() => setFilterMode(f.key)}
                    className={cn(
                      "w-full flex items-center justify-between rounded-md px-2 py-1.5 text-[11px] border cursor-pointer",
                      filterMode === f.key ? "bg-blue-50 border-blue-200 text-blue-800" : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                    )}
                  >
                    <span>{f.label} • {f.hint}</span>
                    <span className="font-semibold">{f.count}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-2.5">
              <p className="text-[10px] uppercase tracking-wide font-semibold text-slate-500 mb-1.5">Due Breakdown</p>
              <div className="space-y-1">
                {dueFilters.map(f => (
                  <button
                    key={`detail-due-${f.key}`}
                    onClick={() => setDueFilter(f.key)}
                    className={cn(
                      "w-full flex items-center justify-between rounded-md px-2 py-1.5 text-[11px] border cursor-pointer",
                      dueFilter === f.key ? "bg-amber-50 border-amber-200 text-amber-900" : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                    )}
                  >
                    <span>{f.label} • {f.hint}</span>
                    <span className="font-semibold">{f.count}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Workspace Switcher Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setWorkspaceTab("deliverables")}
          className={cn(
            "h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer",
            workspaceTab === "deliverables"
              ? "bg-slate-900 text-white border-slate-900"
              : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
          )}
        >
          Deliverables Workspace
        </button>
        <button
          type="button"
          onClick={() => setWorkspaceTab("tasks")}
          className={cn(
            "h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer",
            workspaceTab === "tasks"
              ? "bg-slate-900 text-white border-slate-900"
              : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
          )}
        >
          Tasks Workspace
        </button>
        <button
          type="button"
          onClick={() => setWorkspaceTab("inbox")}
          className={cn(
            "h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer",
            workspaceTab === "inbox"
              ? "bg-orange-600 text-white border-orange-600"
              : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
          )}
        >
          <Inbox className="w-3.5 h-3.5" />
          Inbox
          {inboxCount > 0 && (
            <span className={cn(
              "inline-flex items-center justify-center rounded-full text-[10px] font-bold leading-none px-1.5 py-0.5 min-w-[18px]",
              workspaceTab === "inbox" ? "bg-white text-orange-600" : "bg-red-500 text-white"
            )}>
              {inboxCount > 99 ? "99+" : inboxCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setWorkspaceTab("plan")}
          className={cn(
            "h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer",
            workspaceTab === "plan"
              ? "bg-teal-600 text-white border-teal-600"
              : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
          )}
        >
          <CalendarDays className="w-3.5 h-3.5" />
          My Plan
          {planCount > 0 && (
            <span className={cn(
              "inline-flex items-center justify-center rounded-full text-[10px] font-bold leading-none px-1.5 py-0.5 min-w-[18px]",
              workspaceTab === "plan" ? "bg-white text-teal-700" : "bg-teal-100 text-teal-700"
            )}>
              {planCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setWorkspaceTab("achievements")}
          className={cn(
            "h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer",
            workspaceTab === "achievements"
              ? "bg-purple-600 text-white border-purple-600"
              : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
          )}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          My Achievement Deliverables
          {achievementCount > 0 && (
            <span className={cn(
              "inline-flex items-center justify-center rounded-full text-[10px] font-bold leading-none px-1.5 py-0.5 min-w-[18px]",
              workspaceTab === "achievements" ? "bg-white text-purple-700" : "bg-purple-100 text-purple-700"
            )}>
              {achievementCount}
            </span>
          )}
        </button>
      </div>
    </>
  )
})
