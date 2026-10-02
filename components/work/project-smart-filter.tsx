"use client"

import React, { useMemo } from "react"
import {
  Search, X, SlidersHorizontal, ArrowUpDown, Sparkles,
  AlertTriangle, Clock, TrendingUp, CheckCircle2, DollarSign,
  LayoutGrid, LayoutList, ChevronDown, Check, Briefcase, User, Calendar
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import type { ProductionBundle } from "@/lib/production-api"

export type ProjectSortKey = "title" | "client_name" | "start_date" | "end_date" | "status" | "progress" | "tasks" | "value"
export type ProjectPreset = "all" | "at-risk" | "due-soon" | "in-review" | "high-value" | "on-track"
export type ProjectHealthFilter = "all" | "at-risk" | "on-track" | "in-review" | "stalled" | "completed"
export type ProjectTimelineFilter = "all" | "overdue" | "due-soon" | "this-month" | "no-deadline"
export type ProjectProgressFilter = "all" | "zero" | "in-progress" | "near-done" | "done"
export type ProjectViewMode = "table" | "cards"

export interface ProjectFilterState {
  search: string
  status: string
  preset: ProjectPreset
  client: string
  service: string
  health: ProjectHealthFilter
  timeline: ProjectTimelineFilter
  progress: ProjectProgressFilter
  sortKey: ProjectSortKey
  sortAsc: boolean
  viewMode: ProjectViewMode
  showAdvanced: boolean
}

export const DEFAULT_PROJECT_FILTERS: ProjectFilterState = {
  search: "",
  status: "all",
  preset: "all",
  client: "all",
  service: "all",
  health: "all",
  timeline: "all",
  progress: "all",
  sortKey: "status",
  sortAsc: true,
  viewMode: "table",
  showAdvanced: false,
}

interface ProjectSmartFilterProps {
  bundles: ProductionBundle[]
  filters: ProjectFilterState
  onChange: (filters: ProjectFilterState) => void
  totalCount: number
  filteredCount: number
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const parseLocalDate = (dateStr: string | null | undefined): Date | null => {
  if (!dateStr) return null
  const raw = String(dateStr).slice(0, 10)
  const [y, m, d] = raw.split("-").map(Number)
  if (y && m && d) return new Date(y, m - 1, d)
  const parsed = new Date(dateStr)
  parsed.setHours(0, 0, 0, 0)
  return parsed
}

export const getDaysRemaining = (end: string | null): number | null => {
  if (!end) return null
  const target = parseLocalDate(end)
  if (!target) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / 86_400_000)
}

export const getProjectHealth = (b: ProductionBundle): "at-risk" | "in-review" | "on-track" | "stalled" | "completed" => {
  if (b.status === "completed" || b.progress >= 100) return "completed"
  const days = getDaysRemaining(b.end_date)
  const overdueTasks = b.stats?.overdue_tasks ?? 0
  const isPastDeadline = days !== null && days < 0 && b.status !== "cancelled"
  if (overdueTasks > 0 || isPastDeadline) return "at-risk"
  if ((b.stats?.in_review ?? 0) > 0) return "in-review"
  if (b.progress === 0) return "stalled"
  return "on-track"
}

export function ProjectSmartFilter({
  bundles,
  filters,
  onChange,
  totalCount,
  filteredCount,
}: ProjectSmartFilterProps) {
  // Extract unique clients with count
  const uniqueClients = useMemo(() => {
    const map = new Map<string, number>()
    for (const b of bundles) {
      if (b.client_name) {
        map.set(b.client_name, (map.get(b.client_name) || 0) + 1)
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }, [bundles])

  // Extract unique services
  const uniqueServices = useMemo(() => {
    const set = new Set<string>()
    for (const b of bundles) {
      if (b.service) set.add(b.service)
    }
    return Array.from(set).sort()
  }, [bundles])

  // Real-time status counts based on current search & advanced filters
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: bundles.length,
      active: 0,
      pending: 0,
      completed: 0,
      draft: 0,
      cancelled: 0,
    }
    for (const b of bundles) {
      if (b.status && counts[b.status] !== undefined) {
        counts[b.status]++
      }
    }
    return counts
  }, [bundles])

  // Preset counts
  const presetCounts = useMemo(() => {
    let atRisk = 0
    let dueSoon = 0
    let inReview = 0
    let highValue = 0

    // Threshold for high value = average value or > $5,000
    const values = bundles.map(b => b.value || 0).filter(v => v > 0)
    const avgVal = values.length > 0 ? values.reduce((s, v) => s + v, 0) / values.length : 5000

    for (const b of bundles) {
      const health = getProjectHealth(b)
      if (health === "at-risk") atRisk++
      if (health === "in-review") inReview++
      const days = getDaysRemaining(b.end_date)
      if (days !== null && days >= 0 && days <= 14 && b.status !== "completed" && b.status !== "cancelled") {
        dueSoon++
      }
      if ((b.value || 0) >= avgVal && (b.value || 0) > 0) {
        highValue++
      }
    }
    return { atRisk, dueSoon, inReview, highValue }
  }, [bundles])

  // Active advanced filters count (excluding search and status)
  const activeAdvancedCount = useMemo(() => {
    let count = 0
    if (filters.preset !== "all") count++
    if (filters.client !== "all") count++
    if (filters.service !== "all") count++
    if (filters.health !== "all") count++
    if (filters.timeline !== "all") count++
    if (filters.progress !== "all") count++
    return count
  }, [filters])

  const hasAnyFilterActive = useMemo(() => {
    return (
      Boolean(filters.search.trim()) ||
      filters.status !== "all" ||
      filters.preset !== "all" ||
      filters.client !== "all" ||
      filters.service !== "all" ||
      filters.health !== "all" ||
      filters.timeline !== "all" ||
      filters.progress !== "all"
    )
  }, [filters])

  const setPartial = (partial: Partial<ProjectFilterState>) => {
    onChange({ ...filters, ...partial })
  }

  const clearAllFilters = () => {
    onChange({
      ...filters,
      search: "",
      status: "all",
      preset: "all",
      client: "all",
      service: "all",
      health: "all",
      timeline: "all",
      progress: "all",
    })
  }

  const STATUS_CONFIG: { key: string; label: string }[] = [
    { key: "all", label: "All" },
    { key: "active", label: "Active" },
    { key: "pending", label: "Pending" },
    { key: "completed", label: "Completed" },
    { key: "draft", label: "Draft" },
    { key: "cancelled", label: "Cancelled" },
  ]

  const PRESETS: { key: ProjectPreset; label: string; icon: React.ComponentType<{ className?: string }>; count: number; alert?: boolean }[] = [
    { key: "all", label: "All Projects", icon: Briefcase, count: totalCount },
    { key: "at-risk", label: "At Risk", icon: AlertTriangle, count: presetCounts.atRisk, alert: true },
    { key: "due-soon", label: "Closing Soon", icon: Clock, count: presetCounts.dueSoon },
    { key: "in-review", label: "In Review", icon: Sparkles, count: presetCounts.inReview },
    { key: "high-value", label: "High Value", icon: DollarSign, count: presetCounts.highValue },
  ]

  return (
    <div className="space-y-3">
      {/* ── Main Filter Bar Container ────────────────────────────────────────── */}
      <div className="rounded-xl border bg-card p-3 shadow-sm transition-all duration-200">
        <div className="flex flex-col gap-3">

          {/* Row 1: Search bar + Status Segmented Tabs + View toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Search Input */}
            <div className="relative min-w-[200px] flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                type="text"
                placeholder="Search projects by name, client, service..."
                value={filters.search}
                onChange={e => setPartial({ search: e.target.value })}
                className="pl-9 pr-8 h-9 text-xs sm:text-sm bg-background border-border/80 focus-visible:ring-1"
              />
              {filters.search && (
                <button
                  type="button"
                  onClick={() => setPartial({ search: "" })}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded-full"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Right toolbar controls */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Filter Drawer Toggle */}
              <Button
                variant={filters.showAdvanced || activeAdvancedCount > 0 ? "secondary" : "outline"}
                size="sm"
                onClick={() => setPartial({ showAdvanced: !filters.showAdvanced })}
                className={cn(
                  "h-9 px-3 gap-1.5 text-xs font-medium transition-colors",
                  (filters.showAdvanced || activeAdvancedCount > 0) && "border-primary/40 text-primary"
                )}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Filters</span>
                {activeAdvancedCount > 0 && (
                  <Badge variant="default" className="ml-0.5 px-1.5 py-0 h-4 text-[10px] font-bold">
                    {activeAdvancedCount}
                  </Badge>
                )}
              </Button>

              {/* Sort Dropdown */}
              <div className="flex items-center border rounded-md bg-background h-9 px-1">
                <select
                  value={filters.sortKey}
                  onChange={e => setPartial({ sortKey: e.target.value as ProjectSortKey })}
                  aria-label="Sort projects by"
                  className="h-full bg-transparent text-xs text-foreground px-2 focus:outline-none cursor-pointer"
                >
                  <option value="status">Sort: Status</option>
                  <option value="title">Sort: Project Name</option>
                  <option value="client_name">Sort: Client</option>
                  <option value="end_date">Sort: Deadline</option>
                  <option value="progress">Sort: Progress</option>
                  <option value="tasks">Sort: Task Volume</option>
                  <option value="value">Sort: Contract Value</option>
                </select>
                <button
                  type="button"
                  onClick={() => setPartial({ sortAsc: !filters.sortAsc })}
                  title={filters.sortAsc ? "Sort Ascending (Click to reverse)" : "Sort Descending (Click to reverse)"}
                  className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* View Mode Switcher */}
              <div className="inline-flex items-center rounded-md border bg-muted/40 p-0.5">
                <button
                  type="button"
                  onClick={() => setPartial({ viewMode: "table" })}
                  title="Table View"
                  className={cn(
                    "p-1.5 rounded transition-all",
                    filters.viewMode === "table" ? "bg-background shadow-xs text-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <LayoutList className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPartial({ viewMode: "cards" })}
                  title="Cards Grid View"
                  className={cn(
                    "p-1.5 rounded transition-all",
                    filters.viewMode === "cards" ? "bg-background shadow-xs text-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: Status Tabs + Quick Smart Presets */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/50">
            {/* Status Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto py-0.5 max-w-full no-scrollbar">
              {STATUS_CONFIG.map(({ key, label }) => {
                const isActive = filters.status === key
                const count = statusCounts[key] ?? 0
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPartial({ status: key })}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-all whitespace-nowrap",
                      isActive
                        ? "bg-primary text-primary-foreground shadow-xs font-semibold"
                        : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <span>{label}</span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums",
                        isActive ? "bg-primary-foreground/20 text-primary-foreground" : "bg-background/80 text-muted-foreground"
                      )}
                    >
                      {count}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Smart Presets Pills */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-medium text-muted-foreground/80 hidden sm:inline">Presets:</span>
              {PRESETS.slice(1).map(p => {
                const Icon = p.icon
                const isActive = filters.preset === p.key
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setPartial({ preset: isActive ? "all" : p.key })}
                    className={cn(
                      "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-all border",
                      isActive
                        ? p.alert
                          ? "bg-destructive/15 text-destructive border-destructive/40 font-semibold"
                          : "bg-primary/10 text-primary border-primary/40 font-semibold"
                        : "bg-background border-border/80 text-muted-foreground hover:text-foreground hover:border-foreground/30"
                    )}
                  >
                    <Icon className={cn("h-3 w-3", p.alert && !isActive ? "text-amber-500" : "")} />
                    <span>{p.label}</span>
                    {p.count > 0 && (
                      <span className={cn(
                        "px-1 rounded text-[10px] tabular-nums font-bold",
                        isActive ? "bg-background/50" : "bg-muted"
                      )}>
                        {p.count}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* ── Advanced Filter Drawer (Expandable) ────────────────────────────── */}
        {filters.showAdvanced && (
          <div className="mt-3 pt-3 border-t border-border/60 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 bg-muted/20 p-3 rounded-lg">
            {/* Client Filter */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                <User className="h-3 w-3" /> Client
              </label>
              <select
                value={filters.client}
                onChange={e => setPartial({ client: e.target.value })}
                className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="all">All Clients ({uniqueClients.length})</option>
                {uniqueClients.map(([name, count]) => (
                  <option key={name} value={name}>
                    {name} ({count})
                  </option>
                ))}
              </select>
            </div>

            {/* Health & Risk Filter */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" /> Health Status
              </label>
              <select
                value={filters.health}
                onChange={e => setPartial({ health: e.target.value as ProjectHealthFilter })}
                className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="all">All Health Conditions</option>
                <option value="at-risk">⚠️ At Risk (Overdue)</option>
                <option value="on-track">🟢 On Track (Healthy)</option>
                <option value="in-review">⏳ In Review</option>
                <option value="stalled">💤 Stalled / Zero Progress</option>
                <option value="completed">✅ Fully Completed</option>
              </select>
            </div>

            {/* Timeline Filter */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3" /> Timeline / Due
              </label>
              <select
                value={filters.timeline}
                onChange={e => setPartial({ timeline: e.target.value as ProjectTimelineFilter })}
                className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="all">Any Deadline</option>
                <option value="overdue">🚨 Overdue Deadlines</option>
                <option value="due-soon">⏱️ Due within 7 Days</option>
                <option value="this-month">📅 Due within 30 Days</option>
                <option value="no-deadline">🚫 No Deadline Set</option>
              </select>
            </div>

            {/* Progress Tier Filter */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                <TrendingUp className="h-3 w-3" /> Progress Range
              </label>
              <select
                value={filters.progress}
                onChange={e => setPartial({ progress: e.target.value as ProjectProgressFilter })}
                className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="all">All Progress Levels</option>
                <option value="zero">0% (Not Started)</option>
                <option value="in-progress">1% - 79% (In Progress)</option>
                <option value="near-done">80% - 99% (Almost Complete)</option>
                <option value="done">100% (Finished)</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* ── Active Filters Summary Bar ───────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-muted-foreground font-medium">
            Showing <strong className="text-foreground">{filteredCount}</strong> of {totalCount} projects
          </span>

          {/* Active chips */}
          {filters.search && (
            <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
              Search: "{filters.search}"
              <button type="button" onClick={() => setPartial({ search: "" })} className="hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {filters.status !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground capitalize">
              Status: {filters.status}
              <button type="button" onClick={() => setPartial({ status: "all" })} className="hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {filters.preset !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 text-[11px] font-medium">
              Preset: {filters.preset.replace("-", " ")}
              <button type="button" onClick={() => setPartial({ preset: "all" })} className="hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {filters.client !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
              Client: {filters.client}
              <button type="button" onClick={() => setPartial({ client: "all" })} className="hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {filters.health !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
              Health: {filters.health.replace("-", " ")}
              <button type="button" onClick={() => setPartial({ health: "all" })} className="hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {filters.timeline !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
              Timeline: {filters.timeline.replace("-", " ")}
              <button type="button" onClick={() => setPartial({ timeline: "all" })} className="hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {filters.progress !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
              Progress: {filters.progress.replace("-", " ")}
              <button type="button" onClick={() => setPartial({ progress: "all" })} className="hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
        </div>

        {hasAnyFilterActive && (
          <Button
            variant="ghost"
            size="sm"
            onClick={clearAllFilters}
            className="h-6 px-2 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
          >
            Clear all filters
          </Button>
        )}
      </div>
    </div>
  )
}
