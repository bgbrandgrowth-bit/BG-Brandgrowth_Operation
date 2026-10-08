"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  RefreshCw, Loader2, AlertCircle, CheckCircle2, XCircle,
  Clock, Search, Eye, Rocket, RotateCcw, ChevronLeft, ChevronRight, Download,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { studioPublishingApi, StudioCalendarItem } from "@/lib/studio-api"

interface PublishingListResponse {
  logs: StudioCalendarItem[]
  meta: {
    current_page: number
    last_page: number
    per_page: number
    total: number
  }
}

const STATUS_COLOR: Record<string, string> = {
  published: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  scheduled: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  approved: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300",
  in_review: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  draft: "bg-muted text-muted-foreground",
  failed: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  cancelled: "bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-100",
}

const STATUS_LABEL: Record<string, string> = {
  published: "Published",
  scheduled: "Scheduled",
  approved: "Approved",
  in_review: "In Review",
  draft: "Draft",
  failed: "Failed",
  cancelled: "Cancelled",
}

const PLATFORMS = ["Instagram", "Facebook", "Twitter", "LinkedIn", "YouTube", "Website", "TikTok"]

const PLATFORM_BADGE: Record<string, string> = {
  Instagram: "bg-pink-100 text-pink-700 border-pink-200 dark:bg-pink-900/40 dark:text-pink-200 dark:border-pink-800",
  Facebook: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/40 dark:text-blue-200 dark:border-blue-800",
  Twitter: "bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-900/40 dark:text-sky-200 dark:border-sky-800",
  LinkedIn: "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/40 dark:text-indigo-200 dark:border-indigo-800",
  YouTube: "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/40 dark:text-red-200 dark:border-red-800",
  Website: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-200 dark:border-emerald-800",
  TikTok: "bg-zinc-200 text-zinc-800 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700",
}

export default function PublishingLogPage() {
  const [rows, setRows] = useState<StudioCalendarItem[]>([])
  const [meta, setMeta] = useState<PublishingListResponse["meta"] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("all")
  const [platform, setPlatform] = useState("all")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [bulkAction, setBulkAction] = useState<"publish" | "retry">("publish")
  const [bulkLoading, setBulkLoading] = useState(false)
  const [exportLoading, setExportLoading] = useState(false)

  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null)
  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null)

  const showToast = (msg: string, type: "ok" | "err" = "ok") => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3500)
  }

  const load = useCallback(async (p = page) => {
    setLoading(true)
    setError(null)
    try {
      const res = await studioPublishingApi.logs({
        search,
        status,
        platform,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
        page: p,
        per_page: 20,
      }) as PublishingListResponse
      setRows(res.logs)
      setMeta(res.meta)
    } catch {
      setError("Failed to load publishing log.")
    } finally {
      setLoading(false)
    }
  }, [search, status, platform, fromDate, toDate, page])

  useEffect(() => { load() }, [load])
  useEffect(() => { setPage(1) }, [search, status, platform, fromDate, toDate])
  useEffect(() => { setSelectedIds([]) }, [rows])

  const stats = useMemo(() => {
    return {
      published: rows.filter(r => r.status === "published").length,
      scheduled: rows.filter(r => r.status === "scheduled").length,
      failed: rows.filter(r => r.status === "failed").length,
      draft: rows.filter(r => r.status === "draft" || r.status === "in_review").length,
    }
  }, [rows])

  const selectedRows = useMemo(
    () => rows.filter(row => selectedIds.includes(row.id)),
    [rows, selectedIds],
  )

  const publishEligibleIds = useMemo(
    () => selectedRows.filter(row => row.status === "approved" || row.status === "scheduled").map(row => row.id),
    [selectedRows],
  )

  const retryEligibleIds = useMemo(
    () => selectedRows.filter(row => row.status === "failed").map(row => row.id),
    [selectedRows],
  )

  const canBulkPublish = publishEligibleIds.length > 0
  const canBulkRetry = retryEligibleIds.length > 0
  const canRunBulk = selectedIds.length > 0 && (bulkAction === "publish" ? canBulkPublish : canBulkRetry)

  const publishNow = async (id: number) => {
    setActionLoadingId(id)
    try {
      await studioPublishingApi.publish(id)
      showToast("Content marked as published.")
      load()
    } catch {
      showToast("Failed to publish content.", "err")
    } finally {
      setActionLoadingId(null)
    }
  }

  const retryPublish = async (id: number) => {
    setActionLoadingId(id)
    try {
      await studioPublishingApi.retry(id)
      showToast("Content moved back to scheduled queue.")
      load()
    } catch {
      showToast("Failed to retry publish.", "err")
    } finally {
      setActionLoadingId(null)
    }
  }

  const setDatePreset = (preset: "today" | "week" | "month") => {
    const now = new Date()
    const end = new Date(now)
    const start = new Date(now)
    if (preset === "week") {
      start.setDate(now.getDate() - 6)
    } else if (preset === "month") {
      start.setDate(now.getDate() - 29)
    }
    setFromDate(start.toISOString().slice(0, 10))
    setToDate(end.toISOString().slice(0, 10))
  }

  const toggleRow = (id: number, checked: boolean) => {
    setSelectedIds(prev => checked ? Array.from(new Set([...prev, id])) : prev.filter(v => v !== id))
  }

  const toggleSelectPage = (checked: boolean) => {
    if (checked) {
      setSelectedIds(rows.map(row => row.id))
      return
    }
    setSelectedIds([])
  }

  const runBulk = async () => {
    if (selectedIds.length === 0) return
    const eligibleIds = bulkAction === "publish" ? publishEligibleIds : retryEligibleIds
    if (eligibleIds.length === 0) {
      showToast("No selected items are eligible for this action.", "err")
      return
    }
    setBulkLoading(true)
    try {
      await studioPublishingApi.bulk({ action: bulkAction, ids: eligibleIds })
      showToast(`Updated ${eligibleIds.length} item(s).`)
      setSelectedIds([])
      load()
    } catch {
      showToast("Bulk action failed.", "err")
    } finally {
      setBulkLoading(false)
    }
  }

  const exportCsv = async () => {
    setExportLoading(true)
    try {
      await studioPublishingApi.exportCsv({
        search,
        status,
        platform,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
      })
      showToast("CSV export started.")
    } catch {
      showToast("CSV export failed.", "err")
    } finally {
      setExportLoading(false)
    }
  }

  return (
    <main className="main-content min-h-screen bg-background">
      {toast && (
        <div className={cn(
          "fixed top-5 right-5 z-50 px-4 py-3 rounded-lg shadow-lg text-sm font-medium transition-all",
          toast.type === "ok" ? "bg-green-600 text-white" : "bg-destructive text-destructive-foreground"
        )}>
          {toast.msg}
        </div>
      )}

      <header className="border-b bg-card px-6 py-4 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Publishing Log</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Track publishing outcomes and retry failed content quickly.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => load()} disabled={loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={exportLoading}>
              {exportLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
              Export CSV
            </Button>
          </div>
        </div>
      </header>

      <div className="p-6 space-y-6">
        <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Published</p><p className="text-2xl font-bold text-emerald-600">{stats.published}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Scheduled</p><p className="text-2xl font-bold text-blue-600">{stats.scheduled}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Failed</p><p className="text-2xl font-bold text-red-600">{stats.failed}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Draft / Review</p><p className="text-2xl font-bold">{stats.draft}</p></CardContent></Card>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-56">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search content or client..." className="pl-9" />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              {Object.entries(STATUS_LABEL).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={platform} onValueChange={setPlatform}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Platform" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Platforms</SelectItem>
              {PLATFORMS.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="w-[150px]" />
          <Input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="w-[150px]" />
          <Button variant="outline" size="sm" onClick={() => setDatePreset("today")}>Today</Button>
          <Button variant="outline" size="sm" onClick={() => setDatePreset("week")}>This week</Button>
          <Button variant="outline" size="sm" onClick={() => setDatePreset("month")}>This month</Button>
          <Button variant="outline" size="sm" onClick={() => { setSearch(""); setStatus("all"); setPlatform("all"); setFromDate(""); setToDate(""); setSelectedIds([]) }}>
            Reset
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card px-3 py-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={rows.length > 0 && selectedIds.length === rows.length}
              onChange={e => toggleSelectPage(e.target.checked)}
            />
            Select page
          </label>
          <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs text-muted-foreground">{selectedIds.length} selected</span>
          {selectedIds.length > 0 && (
            <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => setSelectedIds([])}>
              Clear
            </Button>
          )}
          <Select value={bulkAction} onValueChange={v => setBulkAction(v as "publish" | "retry")}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="publish" disabled={selectedIds.length > 0 && !canBulkPublish}>Bulk publish</SelectItem>
              <SelectItem value="retry" disabled={selectedIds.length > 0 && !canBulkRetry}>Bulk retry</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" onClick={runBulk} disabled={bulkLoading || !canRunBulk}>
            {bulkLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Apply
          </Button>
        </div>

        {loading && (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin" />
            <span className="text-sm">Loading publishing records...</span>
          </div>
        )}

        {!loading && error && (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <AlertCircle className="h-8 w-8 text-destructive" />
            <p className="text-sm text-muted-foreground">{error}</p>
            <Button variant="outline" size="sm" onClick={() => load()}>Retry</Button>
          </div>
        )}

        {!loading && !error && rows.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
            <Clock className="h-10 w-10 opacity-30" />
            <p className="text-sm">No publishing records found.</p>
          </div>
        )}

        {!loading && !error && rows.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Recent Publishing Activity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {rows.map(row => (
                <div key={row.id} className="p-4 rounded-lg border hover:shadow-sm transition-shadow">
                  <div className="flex items-start justify-between gap-3">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={selectedIds.includes(row.id)}
                      onChange={e => toggleRow(row.id, e.target.checked)}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <h3 className="font-semibold truncate">{row.title}</h3>
                        {row.platform && <Badge variant="outline" className={cn("text-xs border", PLATFORM_BADGE[row.platform] ?? "")}>{row.platform}</Badge>}
                        <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium", STATUS_COLOR[row.status ?? ""] ?? STATUS_COLOR.draft)}>
                          {STATUS_LABEL[row.status ?? ""] ?? row.status ?? "Unknown"}
                        </span>
                      </div>

                      <p className="text-sm text-muted-foreground mb-2">
                        Client: {row.client_name ?? "-"} · Type: {row.content_type ?? "-"}
                      </p>

                      <div className="text-xs text-muted-foreground space-y-0.5">
                        <p>Scheduled: {row.scheduled_at ? new Date(row.scheduled_at).toLocaleString() : "-"}</p>
                        <p>Published: {row.published_at ? new Date(row.published_at).toLocaleString() : "-"}</p>
                      </div>

                      {row.error_message && (
                        <p className="mt-2 text-xs text-red-600 bg-red-50 dark:bg-red-950/40 dark:text-red-300 px-2 py-1.5 rounded">
                          {row.error_message}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {row.external_url && (
                        <Button variant="ghost" size="sm" className="h-8 px-2" asChild>
                          <a href={row.external_url} target="_blank" rel="noopener noreferrer">
                            <Eye className="h-3.5 w-3.5" />
                          </a>
                        </Button>
                      )}
                      {(row.status === "approved" || row.status === "scheduled") && (
                        <Button variant="outline" size="sm" className="h-8" onClick={() => publishNow(row.id)} disabled={actionLoadingId === row.id}>
                          {actionLoadingId === row.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Rocket className="h-3.5 w-3.5" />}
                        </Button>
                      )}
                      {row.status === "failed" && (
                        <Button variant="outline" size="sm" className="h-8" onClick={() => retryPublish(row.id)} disabled={actionLoadingId === row.id}>
                          {actionLoadingId === row.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {meta && meta.last_page > 1 && (
          <div className="flex items-center justify-between mt-4 text-sm text-muted-foreground">
            <span>Page {meta.current_page} of {meta.last_page} · {meta.total} total</span>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" disabled={meta.current_page <= 1} onClick={() => setPage(p => p - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" disabled={meta.current_page >= meta.last_page} onClick={() => setPage(p => p + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
