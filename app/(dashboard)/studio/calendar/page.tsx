"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  CalendarDays, Plus, Search, Filter, Loader2, AlertCircle, RefreshCw,
  Pencil, Trash2, Clock, ChevronLeft, ChevronRight, Download,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  studioCalendarApi,
  StudioCalendarItem,
  StudioClientLookup,
  StudioDeliverableLookup,
  StudioUserSummary,
} from "@/lib/studio-api"

const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  in_review: "In Review",
  approved: "Approved",
  scheduled: "Scheduled",
  published: "Published",
  failed: "Failed",
  cancelled: "Cancelled",
}

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  in_review: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  approved: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300",
  scheduled: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300",
  published: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  failed: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  cancelled: "bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-100",
}

const PLATFORMS = ["Instagram", "Facebook", "Twitter", "LinkedIn", "YouTube", "Website", "TikTok"]
const CONTENT_TYPES = ["post", "image", "video", "story", "carousel"]

const PLATFORM_BADGE: Record<string, string> = {
  Instagram: "bg-pink-100 text-pink-700 border-pink-200 dark:bg-pink-900/40 dark:text-pink-200 dark:border-pink-800",
  Facebook: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/40 dark:text-blue-200 dark:border-blue-800",
  Twitter: "bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-900/40 dark:text-sky-200 dark:border-sky-800",
  LinkedIn: "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/40 dark:text-indigo-200 dark:border-indigo-800",
  YouTube: "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/40 dark:text-red-200 dark:border-red-800",
  Website: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-200 dark:border-emerald-800",
  TikTok: "bg-zinc-200 text-zinc-800 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700",
}

const EMPTY_FORM = {
  title: "",
  caption: "",
  content_type: "post",
  platform: "Instagram",
  status: "draft",
  crm_client_id: "",
  prod_deliverable_id: "",
  assigned_to: "",
  scheduled_at: "",
}

type CalendarFormState = typeof EMPTY_FORM

interface CalendarFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: StudioCalendarItem | null
  clients: StudioClientLookup[]
  deliverables: StudioDeliverableLookup[]
  assignees: StudioUserSummary[]
  onSaved: () => void
}

function CalendarFormDialog({ open, onOpenChange, item, clients, deliverables, assignees, onSaved }: CalendarFormDialogProps) {
  const [form, setForm] = useState<CalendarFormState>({ ...EMPTY_FORM })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    if (item) {
      setForm({
        title: item.title ?? "",
        caption: item.caption ?? "",
        content_type: item.content_type ?? "post",
        platform: item.platform ?? "Instagram",
        status: item.status ?? "draft",
        crm_client_id: item.crm_client_id ? String(item.crm_client_id) : "",
        prod_deliverable_id: item.prod_deliverable_id ? String(item.prod_deliverable_id) : "",
        assigned_to: item.assigned_to ? String(item.assigned_to) : "",
        scheduled_at: item.scheduled_at ? item.scheduled_at.slice(0, 16) : "",
      })
    } else {
      setForm({ ...EMPTY_FORM })
    }
    setError(null)
  }, [open, item])

  const set = (key: keyof CalendarFormState, value: string) => setForm(prev => ({ ...prev, [key]: value }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const payload: Partial<StudioCalendarItem> = {
      title: form.title,
      caption: form.caption || null,
      content_type: form.content_type as StudioCalendarItem["content_type"],
      platform: form.platform as StudioCalendarItem["platform"],
      status: form.status as StudioCalendarItem["status"],
      crm_client_id: form.crm_client_id ? Number(form.crm_client_id) : null,
      prod_deliverable_id: form.prod_deliverable_id ? Number(form.prod_deliverable_id) : null,
      assigned_to: form.assigned_to ? Number(form.assigned_to) : null,
      scheduled_at: form.scheduled_at || null,
    }

    try {
      if (item) {
        await studioCalendarApi.update(item.id, payload)
      } else {
        await studioCalendarApi.create(payload)
      }
      onOpenChange(false)
      onSaved()
    } catch (err: unknown) {
      const maybe = err as { message?: string }
      setError(maybe?.message ?? "Failed to save calendar item.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{item ? "Edit Calendar Content" : "Create Calendar Content"}</DialogTitle>
          <DialogDescription>Schedule and track content publishing details.</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4 mt-2">
          {error && (
            <div className="flex items-center gap-2 text-destructive bg-destructive/10 px-3 py-2 rounded-md text-sm">
              <AlertCircle className="h-4 w-4" />
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="cc_title">Title <span className="text-destructive">*</span></Label>
            <Input id="cc_title" value={form.title} onChange={e => set("title", e.target.value)} required />
          </div>

          <div className="space-y-2">
            <Label htmlFor="cc_caption">Caption</Label>
            <Textarea id="cc_caption" rows={3} value={form.caption} onChange={e => set("caption", e.target.value)} placeholder="Short content summary or copy..." />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Platform</Label>
              <Select value={form.platform} onValueChange={v => set("platform", v)}>
                <SelectTrigger><SelectValue placeholder="Select platform" /></SelectTrigger>
                <SelectContent>
                  {PLATFORMS.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Content Type</Label>
              <Select value={form.content_type} onValueChange={v => set("content_type", v)}>
                <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                <SelectContent>
                  {CONTENT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={v => set("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cc_scheduled">Scheduled At</Label>
              <Input id="cc_scheduled" type="datetime-local" value={form.scheduled_at} onChange={e => set("scheduled_at", e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Client</Label>
              <Select value={form.crm_client_id || "__none__"} onValueChange={v => set("crm_client_id", v === "__none__" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Not linked</SelectItem>
                  {clients.map(client => (
                    <SelectItem key={client.id} value={String(client.id)}>{client.company_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Deliverable</Label>
              <Select value={form.prod_deliverable_id || "__none__"} onValueChange={v => set("prod_deliverable_id", v === "__none__" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Not linked</SelectItem>
                  {deliverables.map(d => (
                    <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Assignee</Label>
              <Select value={form.assigned_to || "__none__"} onValueChange={v => set("assigned_to", v === "__none__" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Unassigned</SelectItem>
                  {assignees.map(user => (
                    <SelectItem key={user.id} value={String(user.id)}>{user.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>Cancel</Button>
            <Button type="submit" disabled={loading || !form.title.trim()}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {item ? "Save Changes" : "Create Content"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default function ContentCalendarPage() {
  const [rows, setRows] = useState<StudioCalendarItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [meta, setMeta] = useState<{ current_page: number; last_page: number; per_page: number; total: number } | null>(null)
  const [stats, setStats] = useState<{ total: number; draft: number; in_review: number; approved: number; scheduled: number; published: number; failed: number } | null>(null)

  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("all")
  const [platform, setPlatform] = useState("all")
  const [contentType, setContentType] = useState("all")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [bulkAction, setBulkAction] = useState<"update_status" | "delete">("update_status")
  const [bulkStatus, setBulkStatus] = useState<StudioCalendarItem["status"]>("scheduled")
  const [bulkLoading, setBulkLoading] = useState(false)
  const [exportLoading, setExportLoading] = useState(false)

  const [clients, setClients] = useState<StudioClientLookup[]>([])
  const [assignees, setAssignees] = useState<StudioUserSummary[]>([])
  const [deliverables, setDeliverables] = useState<StudioDeliverableLookup[]>([])

  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<StudioCalendarItem | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<StudioCalendarItem | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null)

  const showToast = (msg: string, type: "ok" | "err" = "ok") => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3500)
  }

  const load = useCallback(async (p = page) => {
    setLoading(true)
    setError(null)
    try {
      const res = await studioCalendarApi.list({
        search,
        status,
        platform,
        content_type: contentType,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
        page: p,
        per_page: 20,
      })
      setRows(res.items)
      setMeta(res.meta)
      setStats(res.stats)
    } catch {
      setError("Failed to load studio calendar data.")
    } finally {
      setLoading(false)
    }
  }, [search, status, platform, contentType, fromDate, toDate, page])

  useEffect(() => { load() }, [load])
  useEffect(() => { setPage(1) }, [search, status, platform, contentType, fromDate, toDate])
  useEffect(() => { setSelectedIds([]) }, [rows])

  useEffect(() => {
    const loadLookups = async () => {
      try {
        const [clientRows, assigneeRows, deliverableRows] = await Promise.all([
          studioCalendarApi.clients(),
          studioCalendarApi.assignees(),
          studioCalendarApi.deliverables(),
        ])
        setClients(clientRows)
        setAssignees(assigneeRows)
        setDeliverables(deliverableRows)
      } catch {
        // Allow page usage even if lookup endpoints fail.
      }
    }
    loadLookups()
  }, [])

  const upcoming = useMemo(() => {
    return rows
      .filter(row => row.scheduled_at && ["scheduled", "approved"].includes(row.status ?? ""))
      .sort((a, b) => new Date(a.scheduled_at ?? "").getTime() - new Date(b.scheduled_at ?? "").getTime())
      .slice(0, 8)
  }, [rows])

  const selectedRows = useMemo(
    () => rows.filter(row => selectedIds.includes(row.id)),
    [rows, selectedIds],
  )

  const isNoopStatusChange = bulkAction === "update_status"
    && selectedRows.length > 0
    && selectedRows.every(row => row.status === bulkStatus)

  const openCreate = () => {
    setEditTarget(null)
    setFormOpen(true)
  }

  const openEdit = (item: StudioCalendarItem) => {
    setEditTarget(item)
    setFormOpen(true)
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleteLoading(true)
    try {
      await studioCalendarApi.remove(deleteTarget.id)
      setDeleteTarget(null)
      showToast("Calendar item archived.")
      load()
    } catch {
      showToast("Failed to archive item.", "err")
    } finally {
      setDeleteLoading(false)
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
    setBulkLoading(true)
    try {
      await studioCalendarApi.bulk({
        action: bulkAction,
        ids: selectedIds,
        status: bulkAction === "update_status" ? bulkStatus : undefined,
      })
      showToast(`Updated ${selectedIds.length} item(s).`)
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
      await studioCalendarApi.exportCsv({
        search,
        status,
        platform,
        content_type: contentType,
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
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <CalendarDays className="h-6 w-6 text-primary" />
              Content Calendar
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">Plan, schedule, and track content from a single workspace.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => load()} disabled={loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={exportLoading}>
              {exportLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
              Export CSV
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              New Content
            </Button>
          </div>
        </div>
      </header>

      <div className="p-6 space-y-6">
        <div className="grid gap-4 grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
          {[
            { label: "Total", value: stats?.total ?? "-" },
            { label: "Draft", value: stats?.draft ?? "-" },
            { label: "In Review", value: stats?.in_review ?? "-" },
            { label: "Approved", value: stats?.approved ?? "-" },
            { label: "Scheduled", value: stats?.scheduled ?? "-" },
            { label: "Published", value: stats?.published ?? "-" },
            { label: "Failed", value: stats?.failed ?? "-" },
          ].map(item => (
            <Card key={item.label}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground mb-1">{item.label}</p>
                <p className="text-2xl font-bold">{item.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-56">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search title or caption..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              {Object.entries(STATUS_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={platform} onValueChange={setPlatform}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Platform" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Platforms</SelectItem>
              {PLATFORMS.map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={contentType} onValueChange={setContentType}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {CONTENT_TYPES.map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="w-[150px]" />
          <Input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="w-[150px]" />
          <Button variant="outline" size="sm" onClick={() => setDatePreset("today")}>Today</Button>
          <Button variant="outline" size="sm" onClick={() => setDatePreset("week")}>This week</Button>
          <Button variant="outline" size="sm" onClick={() => setDatePreset("month")}>This month</Button>
          <Button variant="outline" size="sm" onClick={() => { setSearch(""); setStatus("all"); setPlatform("all"); setContentType("all"); setFromDate(""); setToDate(""); setSelectedIds([]) }}>
            <Filter className="mr-2 h-4 w-4" />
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
          <Select value={bulkAction} onValueChange={v => setBulkAction(v as "update_status" | "delete")}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="update_status">Update status</SelectItem>
              <SelectItem value="delete">Archive items</SelectItem>
            </SelectContent>
          </Select>
          {bulkAction === "update_status" && (
            <Select value={bulkStatus ?? "scheduled"} onValueChange={v => setBulkStatus(v as StudioCalendarItem["status"])}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <SelectItem
                    key={value}
                    value={value}
                    disabled={selectedRows.length > 0 && selectedRows.every(row => row.status === value)}
                  >
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button size="sm" onClick={runBulk} disabled={bulkLoading || selectedIds.length === 0 || isNoopStatusChange}>
            {bulkLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Apply
          </Button>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            {loading && (
              <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
                <Loader2 className="h-8 w-8 animate-spin" />
                <span className="text-sm">Loading content...</span>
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
                <CalendarDays className="h-10 w-10 opacity-30" />
                <p className="text-sm">No content items found.</p>
                <Button size="sm" onClick={openCreate}><Plus className="mr-2 h-4 w-4" />Create First Item</Button>
              </div>
            )}

            {!loading && !error && rows.map(item => (
              <Card key={item.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={selectedIds.includes(item.id)}
                      onChange={e => toggleRow(item.id, e.target.checked)}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center flex-wrap gap-2 mb-1">
                        <h3 className="font-semibold text-base leading-tight truncate">{item.title}</h3>
                        <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium", STATUS_BADGE[item.status ?? ""] ?? STATUS_BADGE.draft)}>
                          {STATUS_LABELS[item.status ?? ""] ?? item.status ?? "Unknown"}
                        </span>
                        {item.platform && <Badge variant="outline" className={cn("text-xs border", PLATFORM_BADGE[item.platform] ?? "")}>{item.platform}</Badge>}
                        {item.content_type && <Badge variant="secondary" className="text-xs">{item.content_type}</Badge>}
                      </div>

                      {item.caption && <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{item.caption}</p>}

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">Client</p>
                          <p className="font-medium truncate">{item.client_name ?? "-"}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">Assignee</p>
                          <p className="font-medium truncate">{item.assignee?.name ?? "Unassigned"}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">Scheduled</p>
                          <p className="font-medium truncate">{item.scheduled_at ? new Date(item.scheduled_at).toLocaleString() : "-"}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">Deliverable</p>
                          <p className="font-medium truncate">{item.deliverable_name ?? "-"}</p>
                        </div>
                      </div>

                      {item.error_message && (
                        <p className="mt-3 text-xs text-red-600 bg-red-50 dark:bg-red-950/40 dark:text-red-300 px-2 py-1.5 rounded">
                          {item.error_message}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => openEdit(item)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="sm" className="h-8 px-2 text-destructive hover:text-destructive" onClick={() => setDeleteTarget(item)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}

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

          <div className="space-y-5">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">Upcoming Queue</CardTitle>
              </CardHeader>
              <CardContent>
                {upcoming.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No upcoming scheduled items.</p>
                ) : (
                  <div className="space-y-3">
                    {upcoming.map(item => (
                      <div key={item.id} className="p-3 rounded-lg border bg-muted/30">
                        <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {item.scheduled_at ? new Date(item.scheduled_at).toLocaleString() : "Not scheduled"}
                        </p>
                        <p className="text-sm font-medium leading-tight">{item.title}</p>
                        <div className="flex items-center justify-between mt-1 text-xs text-muted-foreground">
                          <span>{item.client_name ?? "-"}</span>
                          <span>{item.platform ?? "-"}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <CalendarFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        item={editTarget}
        clients={clients}
        deliverables={deliverables}
        assignees={assignees}
        onSaved={() => {
          showToast(editTarget ? "Content updated." : "Content created.")
          load()
        }}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive Content Item?</AlertDialogTitle>
            <AlertDialogDescription>
              This will archive <strong>{deleteTarget?.title}</strong> from the content calendar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleteLoading} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleteLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  )
}
