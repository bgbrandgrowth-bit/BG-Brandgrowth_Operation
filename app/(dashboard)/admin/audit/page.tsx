"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { workApi } from "@/lib/work-api"
import { cn } from "@/lib/utils"
import {
  Activity,
  AlertCircle,
  ArrowLeftRight,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  Database,
  Eye,
  Filter,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  ShieldX,
  Trash2,
  UserRound,
  XCircle,
} from "lucide-react"

type JsonRecord = Record<string, unknown>

type ActivityLogEntry = {
  id: number
  user_id: number | null
  user_name: string | null
  user_role: string | null
  action: string
  model_type: string
  model_id: number | null
  model_label: string | null
  before: JsonRecord | null
  after: JsonRecord | null
  source: string | null
  ip_address: string | null
  created_at: string
  updated_at: string
}

type PaginatedLogs = {
  current_page: number
  data: ActivityLogEntry[]
  last_page: number
  per_page: number
  total: number
  from: number | null
  to: number | null
}

type FilterState = {
  action: string
  source: string
  createdFrom: string
  createdTo: string
  modelType: string
  modelId: string
  userId: string
  search: string
  perPage: string
}

const EMPTY_FILTERS: FilterState = {
  action: "all",
  source: "all",
  createdFrom: "",
  createdTo: "",
  modelType: "all",
  modelId: "",
  userId: "",
  search: "",
  perPage: "25",
}

const ACTION_META: Record<string, { label: string; tone: string; icon: typeof Activity }> = {
  created: { label: "Created", tone: "bg-sky-50 text-sky-700 border-sky-200", icon: Activity },
  updated: { label: "Updated", tone: "bg-blue-50 text-blue-700 border-blue-200", icon: Pencil },
  deleted: { label: "Deleted", tone: "bg-red-50 text-red-700 border-red-200", icon: Trash2 },
  restored: { label: "Restored", tone: "bg-emerald-50 text-emerald-700 border-emerald-200", icon: RotateCcw },
  permanently_deleted: { label: "Permanent Delete", tone: "bg-red-100 text-red-800 border-red-300", icon: ShieldX },
  approved: { label: "Approved", tone: "bg-emerald-50 text-emerald-700 border-emerald-200", icon: CheckCircle2 },
  rejected: { label: "Rejected", tone: "bg-amber-50 text-amber-700 border-amber-200", icon: XCircle },
}

const getActionMeta = (action: string) => ACTION_META[action] || { label: action.replace(/_/g, " "), tone: "bg-slate-50 text-slate-700 border-slate-200", icon: Activity }

const sourceTone = (source: string | null) => {
  if (source === "system") return "bg-violet-50 text-violet-700 border-violet-200"
  if (source === "client_portal") return "bg-amber-50 text-amber-700 border-amber-200"
  return "bg-slate-50 text-slate-700 border-slate-200"
}

const formatAction = (action: string) => getActionMeta(action).label

const formatDateTime = (value: string) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

const stringifyValue = (value: unknown) => {
  if (value === null || value === undefined || value === "") return "-"
  if (typeof value === "boolean") return value ? "true" : "false"
  if (typeof value === "object") return JSON.stringify(value)
  return String(value)
}

const isRecordObject = (value: unknown): value is JsonRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const flattenNested = (value: unknown, prefix = ""): Record<string, unknown> => {
  if (Array.isArray(value)) {
    if (value.length === 0 && prefix) return { [prefix]: [] }
    return value.reduce<Record<string, unknown>>((acc, item, index) => {
      const nextKey = prefix ? `${prefix}[${index}]` : `[${index}]`
      Object.assign(acc, flattenNested(item, nextKey))
      return acc
    }, {})
  }

  if (isRecordObject(value)) {
    const entries = Object.entries(value)
    if (entries.length === 0 && prefix) return { [prefix]: {} }
    return entries.reduce<Record<string, unknown>>((acc, [key, nested]) => {
      const nextKey = prefix ? `${prefix}.${key}` : key
      Object.assign(acc, flattenNested(nested, nextKey))
      return acc
    }, {})
  }

  return prefix ? { [prefix]: value } : {}
}

const buildChangeRows = (entry: ActivityLogEntry) => {
  const beforeFlat = flattenNested(entry.before ?? {})
  const afterFlat = flattenNested(entry.after ?? {})
  const keys = Array.from(new Set([...Object.keys(beforeFlat), ...Object.keys(afterFlat)])).sort()

  return keys.map((key) => {
    const beforeValue = stringifyValue(beforeFlat[key])
    const afterValue = stringifyValue(afterFlat[key])
    let kind: "changed" | "added" | "removed" | "unchanged" = "unchanged"
    if (!(key in beforeFlat) && key in afterFlat) kind = "added"
    else if (key in beforeFlat && !(key in afterFlat)) kind = "removed"
    else if (beforeValue !== afterValue) kind = "changed"

    return {
      key,
      before: beforeValue,
      after: afterValue,
      changed: kind !== "unchanged",
      kind,
    }
  })
}

export default function AuditPage() {
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [logs, setLogs] = useState<PaginatedLogs | null>(null)
  const [selectedLog, setSelectedLog] = useState<ActivityLogEntry | null>(null)
  const [showBeforeJson, setShowBeforeJson] = useState(false)
  const [showAfterJson, setShowAfterJson] = useState(false)

  const requestParams = useMemo(() => ({
    created_from: filters.createdFrom || undefined,
    created_to: filters.createdTo || undefined,
    action: filters.action !== "all" ? filters.action : undefined,
    source: filters.source !== "all" ? filters.source : undefined,
    model_type: filters.modelType !== "all" ? filters.modelType : undefined,
    model_id: filters.modelId ? Number(filters.modelId) : undefined,
    user_id: filters.userId ? Number(filters.userId) : undefined,
    per_page: Number(filters.perPage),
    page,
  }), [filters.action, filters.createdFrom, filters.createdTo, filters.modelId, filters.modelType, filters.perPage, filters.source, filters.userId, page])

  const loadLogs = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true)
    else setLoading(true)
    setError(null)

    try {
      const response = await workApi.getActivityLogs(requestParams)
      setLogs(response as PaginatedLogs)
    } catch (err) {
      console.error(err)
      setError("Failed to load audit logs.")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [requestParams])

  useEffect(() => {
    loadLogs()
  }, [loadLogs])

  const rawLogs = logs?.data ?? []

  const filteredLogs = useMemo(() => {
    const q = filters.search.trim().toLowerCase()
    if (!q) return rawLogs
    return rawLogs.filter((log) => {
      const haystack = [
        log.user_name,
        log.user_role,
        log.action,
        log.model_type,
        log.model_label,
        log.source,
        log.ip_address,
      ].filter(Boolean).join(" ").toLowerCase()
      return haystack.includes(q)
    })
  }, [filters.search, rawLogs])

  const modelTypeOptions = useMemo(() => Array.from(new Set(rawLogs.map((log) => log.model_type).filter(Boolean))).sort(), [rawLogs])
  const actionOptions = useMemo(() => Array.from(new Set(rawLogs.map((log) => log.action).filter(Boolean))).sort(), [rawLogs])
  const sourceOptions = useMemo(() => Array.from(new Set(rawLogs.map((log) => log.source).filter(Boolean) as string[])).sort(), [rawLogs])

  const summary = useMemo(() => {
    const destructive = filteredLogs.filter((log) => ["deleted", "permanently_deleted", "rejected"].includes(log.action)).length
    const uniqueActors = new Set(filteredLogs.map((log) => log.user_name || `user-${log.user_id || "unknown"}`)).size
    const changedRecords = filteredLogs.filter((log) => (log.before && Object.keys(log.before).length > 0) || (log.after && Object.keys(log.after).length > 0)).length
    return {
      total: logs?.total ?? 0,
      visible: filteredLogs.length,
      destructive,
      uniqueActors,
      changedRecords,
    }
  }, [filteredLogs, logs?.total])

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS)
    setPage(1)
  }

  const fetchAllServerMatchingLogs = useCallback(async () => {
    const allRows: ActivityLogEntry[] = []
    let currentPage = 1
    let lastPage = 1

    do {
      const response = await workApi.getActivityLogs({
        ...requestParams,
        per_page: 100,
        page: currentPage,
      }) as PaginatedLogs

      allRows.push(...(response.data ?? []))
      lastPage = response.last_page ?? 1
      currentPage += 1
    } while (currentPage <= lastPage)

    return allRows
  }, [requestParams])

  const exportCsv = () => {
    const rows = filteredLogs.map((log) => {
      const changes = buildChangeRows(log).filter((row) => row.changed)
      return [
        log.id,
        formatDateTime(log.created_at),
        log.user_name || "System",
        log.user_role || "Unknown",
        formatAction(log.action),
        log.model_type,
        log.model_id ?? "",
        log.model_label || "",
        (log.source || "unknown").replace(/_/g, " "),
        log.ip_address || "",
        changes.length,
        changes.map((row) => `${row.key}: ${row.before} -> ${row.after}`).join(" | "),
      ]
    })

    const header = [
      "ID",
      "Timestamp",
      "Actor",
      "Role",
      "Action",
      "Model Type",
      "Model ID",
      "Model Label",
      "Source",
      "IP Address",
      "Changed Fields",
      "Diff Summary",
    ]

    const csv = [header, ...rows]
      .map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n")

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `audit-log-filtered-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const exportAllMatchingCsv = async () => {
    setExporting(true)
    setError(null)
    try {
      const serverRows = await fetchAllServerMatchingLogs()
      const localSearch = filters.search.trim().toLowerCase()
      const matchingRows = localSearch
        ? serverRows.filter((log) => {
            const haystack = [
              log.user_name,
              log.user_role,
              log.action,
              log.model_type,
              log.model_label,
              log.source,
              log.ip_address,
            ].filter(Boolean).join(" ").toLowerCase()
            return haystack.includes(localSearch)
          })
        : serverRows

      const rows = matchingRows.map((log) => {
        const changes = buildChangeRows(log).filter((row) => row.changed)
        return [
          log.id,
          formatDateTime(log.created_at),
          log.user_name || "System",
          log.user_role || "Unknown",
          formatAction(log.action),
          log.model_type,
          log.model_id ?? "",
          log.model_label || "",
          (log.source || "unknown").replace(/_/g, " "),
          log.ip_address || "",
          changes.length,
          changes.map((row) => `${row.key}: ${row.before} -> ${row.after}`).join(" | "),
        ]
      })

      const header = [
        "ID", "Timestamp", "Actor", "Role", "Action", "Model Type", "Model ID", "Model Label", "Source", "IP Address", "Changed Fields", "Diff Summary",
      ]
      const csv = [header, ...rows]
        .map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(","))
        .join("\n")

      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = `audit-log-all-matching-${new Date().toISOString().slice(0, 10)}.csv`
      link.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error(err)
      setError("Failed to export all matching audit logs.")
    } finally {
      setExporting(false)
    }
  }

  useEffect(() => {
    setShowBeforeJson(false)
    setShowAfterJson(false)
  }, [selectedLog])

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Page Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-border/40">
        <div>
          <h1 className="text-sm md:text-base font-bold text-foreground leading-tight">Audit Logs &amp; Activity Trail</h1>
          <p className="text-[11px] text-muted-foreground">System-wide activity trail, change history, and security accountability records</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={filteredLogs.length === 0} className="h-7 px-2.5 text-xs">
            Export Visible CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportAllMatchingCsv} disabled={exporting || loading} className="h-7 px-2.5 text-xs">
            {exporting ? "Exporting..." : "Export All Matching"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => loadLogs(true)} disabled={refreshing} className="h-7 px-2.5 text-xs gap-1.5">
            <RefreshCw className={cn("h-3 w-3", refreshing && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}

      {/* ── Stat Chips ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <div className="rounded-lg border bg-card/80 px-3 py-2 flex items-center gap-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="p-1.5 rounded-md bg-blue-500/10 text-blue-500 shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Total Events</p>
            <p className="text-sm font-bold text-foreground leading-none mt-1">{summary.total}</p>
          </div>
        </div>
        <div className="rounded-lg border bg-card/80 px-3 py-2 flex items-center gap-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="p-1.5 rounded-md bg-violet-500/10 text-violet-500 shrink-0">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Visible Rows</p>
            <p className="text-sm font-bold text-foreground leading-none mt-1">{summary.visible}</p>
          </div>
        </div>
        <div className="rounded-lg border bg-card/80 px-3 py-2 flex items-center gap-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="p-1.5 rounded-md bg-rose-500/10 text-rose-500 shrink-0">
            <ShieldX className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Destructive</p>
            <p className="text-sm font-bold text-rose-600 dark:text-rose-400 leading-none mt-1">{summary.destructive}</p>
          </div>
        </div>
        <div className="rounded-lg border bg-card/80 px-3 py-2 flex items-center gap-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="p-1.5 rounded-md bg-amber-500/10 text-amber-500 shrink-0">
            <UserRound className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Unique Actors</p>
            <p className="text-sm font-bold text-foreground leading-none mt-1">{summary.uniqueActors}</p>
          </div>
        </div>
      </div>

      {/* ── Filters ── */}
      <Card className="border shadow-none bg-card">
        <CardContent className="p-2.5 space-y-2">
          <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 md:grid-cols-6">
            <div className="col-span-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search actor, record, IP, source..."
                  value={filters.search}
                  onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value }))}
                  className="pl-8 h-8 text-xs"
                />
              </div>
            </div>

            <Select value={filters.action} onValueChange={(value) => { setFilters((prev) => ({ ...prev, action: value })); setPage(1) }}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="Action" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All actions</SelectItem>
                {actionOptions.map((action) => <SelectItem key={action} value={action}>{formatAction(action)}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={filters.source} onValueChange={(value) => { setFilters((prev) => ({ ...prev, source: value })); setPage(1) }}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="Source" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sources</SelectItem>
                {sourceOptions.map((source) => <SelectItem key={source} value={source}>{source.replace(/_/g, " ")}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={filters.modelType} onValueChange={(value) => { setFilters((prev) => ({ ...prev, modelType: value })); setPage(1) }}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="Model type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All models</SelectItem>
                {modelTypeOptions.map((model) => <SelectItem key={model} value={model}>{model}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={filters.perPage} onValueChange={(value) => { setFilters((prev) => ({ ...prev, perPage: value })); setPage(1) }}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="Rows" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="25">25 rows</SelectItem>
                <SelectItem value="50">50 rows</SelectItem>
                <SelectItem value="100">100 rows</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 md:grid-cols-6">
            <Input
              type="date"
              value={filters.createdFrom}
              onChange={(event) => { setFilters((prev) => ({ ...prev, createdFrom: event.target.value })); setPage(1) }}
              className="h-8 text-xs"
            />
            <Input
              type="date"
              value={filters.createdTo}
              onChange={(event) => { setFilters((prev) => ({ ...prev, createdTo: event.target.value })); setPage(1) }}
              className="h-8 text-xs"
            />
            <Input
              type="number"
              min={1}
              placeholder="User ID"
              value={filters.userId}
              onChange={(event) => { setFilters((prev) => ({ ...prev, userId: event.target.value })); setPage(1) }}
              className="h-8 text-xs"
            />
            <Input
              type="number"
              min={1}
              placeholder="Model ID"
              value={filters.modelId}
              onChange={(event) => { setFilters((prev) => ({ ...prev, modelId: event.target.value })); setPage(1) }}
              className="h-8 text-xs"
            />
            <div className="col-span-2 flex items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={resetFilters} className="h-8 px-2.5 text-xs flex-1">Reset</Button>
              <Button variant="outline" size="sm" onClick={() => loadLogs(true)} disabled={refreshing} className="h-8 px-2.5 text-xs flex-1">Apply</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Table Card ── */}
      <Card className="border shadow-none bg-card">
        <div className="flex items-center justify-between px-3 py-2 border-b border-border/50">
          <div>
            <span className="text-xs font-semibold text-foreground">Audit Timeline</span>
            <span className="text-[11px] text-muted-foreground ml-2">
              {logs?.from && logs?.to ? `(${logs.from}-${logs.to} of ${logs.total})` : "(No records)"}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <Badge variant="secondary" className="text-[10px] h-5 px-1.5"><Database className="mr-1 h-3 w-3" />Diffs: {summary.changedRecords}</Badge>
            <Badge variant="secondary" className="text-[10px] h-5 px-1.5"><UserRound className="mr-1 h-3 w-3" />Actors: {summary.uniqueActors}</Badge>
          </div>
        </div>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="h-8 px-3 py-1 text-xs font-semibold text-muted-foreground bg-muted/30 min-w-[130px]">Time</TableHead>
                  <TableHead className="h-8 px-3 py-1 text-xs font-semibold text-muted-foreground bg-muted/30 min-w-[140px]">Actor</TableHead>
                  <TableHead className="h-8 px-3 py-1 text-xs font-semibold text-muted-foreground bg-muted/30">Action</TableHead>
                  <TableHead className="h-8 px-3 py-1 text-xs font-semibold text-muted-foreground bg-muted/30 min-w-[180px]">Record</TableHead>
                  <TableHead className="h-8 px-3 py-1 text-xs font-semibold text-muted-foreground bg-muted/30">Source</TableHead>
                  <TableHead className="h-8 px-3 py-1 text-xs font-semibold text-muted-foreground bg-muted/30">IP</TableHead>
                  <TableHead className="h-8 px-3 py-1 text-xs font-semibold text-muted-foreground bg-muted/30 text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 6 }).map((_, index) => (
                    <TableRow key={`loading-${index}`}>
                      <TableCell colSpan={7} className="px-3 py-3 text-center text-xs text-muted-foreground">Loading audit records...</TableCell>
                    </TableRow>
                  ))
                ) : filteredLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="px-3 py-6 text-center text-xs text-muted-foreground">
                      No audit records matched the current filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLogs.map((log) => (
                    <TableRow key={log.id} className="hover:bg-muted/40">
                      <TableCell className="align-middle px-3 py-1.5 text-xs text-muted-foreground whitespace-nowrap">{formatDateTime(log.created_at)}</TableCell>
                      <TableCell className="align-middle px-3 py-1.5">
                        <div className="leading-tight">
                          <span className="font-medium text-xs text-foreground">{log.user_name || "System"}</span>
                          <div className="text-[10px] text-muted-foreground">{log.user_role || "Unknown role"}{log.user_id ? ` · ID ${log.user_id}` : ""}</div>
                        </div>
                      </TableCell>
                      <TableCell className="align-middle px-3 py-1.5">
                        {(() => {
                          const meta = getActionMeta(log.action)
                          const Icon = meta.icon
                          return (
                            <Badge className={cn("border inline-flex items-center gap-1 text-[10px] py-0 px-1.5", meta.tone)}>
                              <Icon className="h-3 w-3" />
                              {meta.label}
                            </Badge>
                          )
                        })()}
                      </TableCell>
                      <TableCell className="align-middle px-3 py-1.5">
                        <div className="leading-tight">
                          <span className="font-medium text-xs text-foreground">{log.model_label || `#${log.model_id ?? "-"}`}</span>
                          <div className="text-[10px] text-muted-foreground">{log.model_type}{log.model_id ? ` · ID ${log.model_id}` : ""}</div>
                        </div>
                      </TableCell>
                      <TableCell className="align-middle px-3 py-1.5">
                        <Badge variant="outline" className={cn("text-[10px] py-0 px-1.5 font-normal", sourceTone(log.source))}>
                          {(log.source || "unknown").replace(/_/g, " ")}
                        </Badge>
                      </TableCell>
                      <TableCell className="align-middle px-3 py-1.5 text-xs text-muted-foreground font-mono">{log.ip_address || "-"}</TableCell>
                      <TableCell className="align-middle px-3 py-1.5 text-right">
                        <Button variant="ghost" size="sm" onClick={() => setSelectedLog(log)} className="h-6 text-xs px-2 gap-1">
                          <Eye className="h-3 w-3" />
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-between px-3 py-2 border-t border-border/40">
            <span className="text-[11px] text-muted-foreground">
              Page {logs?.current_page ?? 1} of {logs?.last_page ?? 1}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={(logs?.current_page ?? 1) <= 1 || loading}
                className="h-7 px-2.5 text-xs"
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((prev) => Math.min(logs?.last_page ?? prev, prev + 1))}
                disabled={(logs?.current_page ?? 1) >= (logs?.last_page ?? 1) || loading}
                className="h-7 px-2.5 text-xs"
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!selectedLog} onOpenChange={(open) => { if (!open) setSelectedLog(null) }}>
        <DialogContent className="max-w-5xl max-h-[85vh] overflow-y-auto">
          {selectedLog && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <ArrowLeftRight className="h-5 w-5 text-slate-500" />
                  Audit Record #{selectedLog.id}
                </DialogTitle>
                <DialogDescription>
                  {formatAction(selectedLog.action)} on {selectedLog.model_type} at {formatDateTime(selectedLog.created_at)}
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Record Info</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div><span className="font-medium text-slate-700">Actor:</span> {selectedLog.user_name || "System"}</div>
                    <div><span className="font-medium text-slate-700">Role:</span> {selectedLog.user_role || "Unknown"}</div>
                    <div><span className="font-medium text-slate-700">Action:</span> {formatAction(selectedLog.action)}</div>
                    <div><span className="font-medium text-slate-700">Model:</span> {selectedLog.model_type}</div>
                    <div><span className="font-medium text-slate-700">Label:</span> {selectedLog.model_label || "-"}</div>
                    <div><span className="font-medium text-slate-700">Source:</span> {selectedLog.source || "-"}</div>
                    <div><span className="font-medium text-slate-700">IP:</span> {selectedLog.ip_address || "-"}</div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Change Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div><span className="font-medium text-slate-700">Before fields:</span> {selectedLog.before ? Object.keys(selectedLog.before).length : 0}</div>
                    <div><span className="font-medium text-slate-700">After fields:</span> {selectedLog.after ? Object.keys(selectedLog.after).length : 0}</div>
                    <div><span className="font-medium text-slate-700">Changed fields:</span> {buildChangeRows(selectedLog).filter((row) => row.changed).length}</div>
                    <div><span className="font-medium text-slate-700">Added fields:</span> {buildChangeRows(selectedLog).filter((row) => row.kind === "added").length}</div>
                    <div><span className="font-medium text-slate-700">Removed fields:</span> {buildChangeRows(selectedLog).filter((row) => row.kind === "removed").length}</div>
                    <div><span className="font-medium text-slate-700">Created at:</span> {formatDateTime(selectedLog.created_at)}</div>
                    <div><span className="font-medium text-slate-700">Updated at:</span> {formatDateTime(selectedLog.updated_at)}</div>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Field Changes</CardTitle>
                  <CardDescription>Nested before/after comparison expanded into exact field paths</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="mb-4 flex flex-wrap gap-2 text-xs">
                    <Badge variant="secondary">Changed: {buildChangeRows(selectedLog).filter((row) => row.kind === "changed").length}</Badge>
                    <Badge className="border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-50">Added: {buildChangeRows(selectedLog).filter((row) => row.kind === "added").length}</Badge>
                    <Badge className="border border-red-200 bg-red-50 text-red-700 hover:bg-red-50">Removed: {buildChangeRows(selectedLog).filter((row) => row.kind === "removed").length}</Badge>
                  </div>
                  <div className="overflow-x-auto rounded-xl border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="min-w-[180px]">Field</TableHead>
                          <TableHead className="min-w-[120px]">Type</TableHead>
                          <TableHead className="min-w-[260px]">Before</TableHead>
                          <TableHead className="min-w-[260px]">After</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {buildChangeRows(selectedLog).length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={4} className="py-6 text-center text-sm text-muted-foreground">
                              No before/after payload was stored for this event.
                            </TableCell>
                          </TableRow>
                        ) : (
                          buildChangeRows(selectedLog).map((row) => (
                            <TableRow key={row.key} className={row.changed ? "bg-amber-50/40" : undefined}>
                              <TableCell className="font-medium text-slate-900">{row.key}</TableCell>
                              <TableCell>
                                <Badge
                                  className={cn(
                                    "border",
                                    row.kind === "added"
                                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                      : row.kind === "removed"
                                        ? "border-red-200 bg-red-50 text-red-700"
                                        : row.kind === "changed"
                                          ? "border-amber-200 bg-amber-50 text-amber-700"
                                          : "border-slate-200 bg-slate-50 text-slate-700"
                                  )}
                                >
                                  {row.kind}
                                </Badge>
                              </TableCell>
                              <TableCell className="align-top text-xs text-slate-600"><pre className="whitespace-pre-wrap break-all font-mono">{row.before}</pre></TableCell>
                              <TableCell className="align-top text-xs text-slate-600"><pre className="whitespace-pre-wrap break-all font-mono">{row.after}</pre></TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader className="pb-3">
                    <button
                      type="button"
                      className="flex w-full items-center justify-between text-left"
                      onClick={() => setShowBeforeJson((prev) => !prev)}
                    >
                      <div>
                        <CardTitle className="text-base">Raw Before JSON</CardTitle>
                        <CardDescription>Collapsible raw payload for large records</CardDescription>
                      </div>
                      {showBeforeJson ? <ChevronDown className="h-4 w-4 text-slate-500" /> : <ChevronRight className="h-4 w-4 text-slate-500" />}
                    </button>
                  </CardHeader>
                  {showBeforeJson && (
                    <CardContent>
                      <pre className="max-h-[280px] overflow-auto rounded-xl border bg-slate-950 p-4 text-xs text-slate-100">{JSON.stringify(selectedLog.before ?? {}, null, 2)}</pre>
                    </CardContent>
                  )}
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <button
                      type="button"
                      className="flex w-full items-center justify-between text-left"
                      onClick={() => setShowAfterJson((prev) => !prev)}
                    >
                      <div>
                        <CardTitle className="text-base">Raw After JSON</CardTitle>
                        <CardDescription>Collapsible raw payload for large records</CardDescription>
                      </div>
                      {showAfterJson ? <ChevronDown className="h-4 w-4 text-slate-500" /> : <ChevronRight className="h-4 w-4 text-slate-500" />}
                    </button>
                  </CardHeader>
                  {showAfterJson && (
                    <CardContent>
                      <pre className="max-h-[280px] overflow-auto rounded-xl border bg-slate-950 p-4 text-xs text-slate-100">{JSON.stringify(selectedLog.after ?? {}, null, 2)}</pre>
                    </CardContent>
                  )}
                </Card>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
