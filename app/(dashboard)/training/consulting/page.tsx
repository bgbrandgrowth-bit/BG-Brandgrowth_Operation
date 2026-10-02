"use client"

import { useState, useEffect, useCallback } from "react"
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
  Users, Calendar, DollarSign, Clock, TrendingUp, Plus, Search, Pencil,
  Trash2, Loader2, AlertCircle, RefreshCw, Star, CheckCircle2, XCircle,
  Video, MapPin, ChevronLeft, ChevronRight, BarChart3,
} from "lucide-react"
import { formatCurrency, formatDate, cn } from "@/lib/utils"
import {
  trainingConsultingApi,
  ConsultingSession,
  ConsultingListResponse,
  TrainingInstructor,
  TrainingLookupClient,
} from "@/lib/training-api"

// â”€â”€ Constants â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const SESSION_TYPE_LABELS: Record<string, string> = {
  strategy: "Strategy", seo: "SEO", social: "Social Media",
  content: "Content", email: "Email", audit: "Audit", workshop: "Workshop",
}
const STATUS_CONFIG: Record<string, { label: string; className: string; icon: React.ReactNode }> = {
  scheduled:  { label: "Scheduled",  className: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",   icon: <Clock className="h-3 w-3" /> },
  completed:  { label: "Completed",  className: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300", icon: <CheckCircle2 className="h-3 w-3" /> },
  cancelled:  { label: "Cancelled",  className: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",       icon: <XCircle className="h-3 w-3" /> },
}

const EMPTY_FORM = {
  title: "", service: "", session_type: "" as string, status: "scheduled" as string,
  client_name: "", crm_client_id: "" as string, consultant_id: "" as string,
  scheduled_at: "", duration_minutes: "60", rate: "", currency: "USD",
  location: "", meeting_link: "", notes: "", outcomes: "", follow_up_actions: "",
  satisfaction_rating: "" as string,
}

// â”€â”€ Sub-components â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function StatusBadge({ status }: { status: string | null }) {
  const cfg = STATUS_CONFIG[status ?? ""] ?? { label: status ?? "â€”", className: "bg-gray-100 text-gray-600", icon: null }
  return (
    <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium", cfg.className)}>
      {cfg.icon}
      {cfg.label}
    </span>
  )
}

// â”€â”€ Session Form Dialog â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface SessionFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  session: ConsultingSession | null
  consultantOptions: TrainingInstructor[]
  clientOptions: TrainingLookupClient[]
  onSuccess: () => void
}

function SessionFormDialog({
  open,
  onOpenChange,
  session,
  consultantOptions,
  clientOptions,
  onSuccess,
}: SessionFormProps) {
  const [form, setForm] = useState({ ...EMPTY_FORM })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      if (session) {
        setForm({
          title: session.title ?? "",
          service: session.service ?? "",
          session_type: session.session_type ?? "",
          status: session.status ?? "scheduled",
          client_name: session.client_name ?? "",
          crm_client_id: session.crm_client_id ? String(session.crm_client_id) : "",
          consultant_id: session.consultant_id ? String(session.consultant_id) : "",
          scheduled_at: session.scheduled_at ? session.scheduled_at.slice(0, 16) : "",
          duration_minutes: session.duration_minutes ? String(session.duration_minutes) : "60",
          rate: session.rate ? String(session.rate) : "",
          currency: session.currency ?? "USD",
          location: session.location ?? "",
          meeting_link: session.meeting_link ?? "",
          notes: session.notes ?? "",
          outcomes: session.outcomes ?? "",
          follow_up_actions: session.follow_up_actions ?? "",
          satisfaction_rating: session.satisfaction_rating ? String(session.satisfaction_rating) : "",
        })
      } else {
        setForm({ ...EMPTY_FORM })
      }
      setError(null)
    }
  }, [open, session])

  const set = (key: keyof typeof form, val: string) => setForm(f => ({ ...f, [key]: val }))

  const onClientSelect = (value: string) => {
    if (value === "__none__") {
      setForm(f => ({ ...f, crm_client_id: "" }))
      return
    }
    const selected = clientOptions.find(client => String(client.id) === value)
    setForm(f => ({
      ...f,
      crm_client_id: value,
      client_name: selected?.company_name ?? f.client_name,
    }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const payload: Record<string, unknown> = {
        title: form.title,
        service: form.service,
        ...(form.session_type && { session_type: form.session_type }),
        status: form.status || "scheduled",
        client_name: form.client_name,
        ...(form.crm_client_id && { crm_client_id: Number(form.crm_client_id) }),
        ...(form.consultant_id && { consultant_id: Number(form.consultant_id) }),
        scheduled_at: form.scheduled_at,
        duration_minutes: Number(form.duration_minutes || 60),
        ...(form.rate !== "" && { rate: Number(form.rate) }),
        currency: form.currency || "USD",
        ...(form.location && { location: form.location }),
        ...(form.meeting_link && { meeting_link: form.meeting_link }),
        ...(form.notes && { notes: form.notes }),
        ...(form.outcomes && { outcomes: form.outcomes }),
        ...(form.follow_up_actions && { follow_up_actions: form.follow_up_actions }),
        ...(form.satisfaction_rating !== "" && { satisfaction_rating: Number(form.satisfaction_rating) }),
      }
      if (session) {
        await trainingConsultingApi.update(session.id, payload as Partial<ConsultingSession>)
      } else {
        await trainingConsultingApi.create(payload as Partial<ConsultingSession>)
      }
      onSuccess()
      onOpenChange(false)
    } catch (err: unknown) {
      const e = err as { message?: string }
      setError(e?.message ?? "Failed to save session.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{session ? "Edit Consulting Session" : "Schedule Consulting Session"}</DialogTitle>
          <DialogDescription>
            {session ? "Update the session details below." : "Fill in the details for the new consulting session."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-5 mt-2">
          {error && (
            <div className="flex items-center gap-2 text-destructive bg-destructive/10 px-3 py-2 rounded-md text-sm">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              {error}
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="cs_title">Session Title <span className="text-destructive">*</span></Label>
            <Input id="cs_title" value={form.title} onChange={e => set("title", e.target.value)} placeholder="e.g. Q2 Digital Strategy Review" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cs_service">Service Description <span className="text-destructive">*</span></Label>
            <Input id="cs_service" value={form.service} onChange={e => set("service", e.target.value)} placeholder="e.g. Marketing Strategy Consultation" required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Session Type</Label>
              <Select value={form.session_type} onValueChange={v => set("session_type", v)}>
                <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                <SelectContent>
                  {Object.entries(SESSION_TYPE_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={v => set("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.keys(STATUS_CONFIG).map(v => <SelectItem key={v} value={v}>{STATUS_CONFIG[v].label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="cs_client">Client Name <span className="text-destructive">*</span></Label>
            <Input id="cs_client" value={form.client_name} onChange={e => set("client_name", e.target.value)} placeholder="e.g. TechStartup Inc" required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Linked Client (optional)</Label>
              <Select value={form.crm_client_id || "__none__"} onValueChange={onClientSelect}>
                <SelectTrigger><SelectValue placeholder="Select CRM client" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Manual entry</SelectItem>
                  {clientOptions.map(client => (
                    <SelectItem key={client.id} value={String(client.id)}>
                      {client.company_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Consultant (optional)</Label>
              <Select
                value={form.consultant_id || "__none__"}
                onValueChange={v => set("consultant_id", v === "__none__" ? "" : v)}
              >
                <SelectTrigger><SelectValue placeholder="Assign consultant" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Unassigned</SelectItem>
                  {consultantOptions.map(consultant => (
                    <SelectItem key={consultant.id} value={String(consultant.id)}>
                      {consultant.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cs_scheduled">Scheduled At <span className="text-destructive">*</span></Label>
              <Input id="cs_scheduled" type="datetime-local" value={form.scheduled_at} onChange={e => set("scheduled_at", e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cs_duration">Duration (minutes)</Label>
              <Input id="cs_duration" type="number" min="15" max="1440" value={form.duration_minutes} onChange={e => set("duration_minutes", e.target.value)} placeholder="60" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2 col-span-2">
              <Label htmlFor="cs_rate">Session Rate</Label>
              <Input id="cs_rate" type="number" min="0" step="0.01" value={form.rate} onChange={e => set("rate", e.target.value)} placeholder="0.00" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cs_currency">Currency</Label>
              <Input id="cs_currency" value={form.currency} onChange={e => set("currency", e.target.value)} placeholder="USD" maxLength={10} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cs_location">Location</Label>
              <Input id="cs_location" value={form.location} onChange={e => set("location", e.target.value)} placeholder="e.g. Online - Zoom" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cs_meeting_link">Meeting Link</Label>
              <Input id="cs_meeting_link" type="url" value={form.meeting_link} onChange={e => set("meeting_link", e.target.value)} placeholder="https://..." />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="cs_notes">Notes</Label>
            <Textarea id="cs_notes" value={form.notes} onChange={e => set("notes", e.target.value)} rows={3} placeholder="Session agenda, focus areas..." />
          </div>
          {(form.status === "completed") && (
            <>
              <div className="space-y-2">
                <Label htmlFor="cs_outcomes">Outcomes</Label>
                <Textarea id="cs_outcomes" value={form.outcomes} onChange={e => set("outcomes", e.target.value)} rows={2} placeholder="What was achieved in this session..." />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="cs_followup">Follow-up Actions</Label>
                  <Textarea id="cs_followup" value={form.follow_up_actions} onChange={e => set("follow_up_actions", e.target.value)} rows={2} placeholder="Next steps..." />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cs_rating">Satisfaction Rating (0â€“5)</Label>
                  <Input id="cs_rating" type="number" min="0" max="5" step="0.1" value={form.satisfaction_rating} onChange={e => set("satisfaction_rating", e.target.value)} placeholder="e.g. 4.5" />
                </div>
              </div>
            </>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>Cancel</Button>
            <Button type="submit" disabled={loading || !form.title.trim() || !form.service.trim() || !form.client_name.trim() || !form.scheduled_at}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {session ? "Save Changes" : "Schedule Session"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// â”€â”€ Main Page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export default function ConsultingPage() {
  const [data, setData] = useState<ConsultingListResponse | null>(null)
  const [consultantOptions, setConsultantOptions] = useState<TrainingInstructor[]>([])
  const [clientOptions, setClientOptions] = useState<TrainingLookupClient[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // filters
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("all")
  const [sessionType, setSessionType] = useState("all")
  const [page, setPage] = useState(1)

  // dialogs
  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<ConsultingSession | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ConsultingSession | null>(null)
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
      const res = await trainingConsultingApi.list({ search, status, session_type: sessionType, page: p, per_page: 10 })
      setData(res)
    } catch {
      setError("Failed to load consulting sessions. Please try again.")
    } finally {
      setLoading(false)
    }
  }, [search, status, sessionType, page])

  useEffect(() => { load() }, [load])
  useEffect(() => { setPage(1) }, [search, status, sessionType])

  useEffect(() => {
    const loadOptions = async () => {
      try {
        const [consultants, clients] = await Promise.all([
          trainingConsultingApi.consultants(),
          trainingConsultingApi.clients(),
        ])
        setConsultantOptions(consultants)
        setClientOptions(clients)
      } catch {
        // Keep form functional with manual input if lookup requests fail.
      }
    }
    loadOptions()
  }, [])

  function openCreate() { setEditTarget(null); setFormOpen(true) }
  function openEdit(s: ConsultingSession) { setEditTarget(s); setFormOpen(true) }

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleteLoading(true)
    try {
      await trainingConsultingApi.remove(deleteTarget.id)
      setDeleteTarget(null)
      showToast("Session archived successfully.")
      load()
    } catch {
      showToast("Failed to archive session.", "err")
    } finally {
      setDeleteLoading(false)
    }
  }

  const stats = data?.stats
  const sessions = data?.sessions ?? []
  const meta = data?.meta
  const consultants = data?.consultants ?? []
  const upcoming = data?.upcoming ?? []

  return (
    <main className="main-content min-h-screen bg-background">
      {/* Toast */}
      {toast && (
        <div className={cn(
          "fixed top-5 right-5 z-50 px-4 py-3 rounded-lg shadow-lg text-sm font-medium transition-all",
          toast.type === "ok" ? "bg-green-600 text-white" : "bg-destructive text-destructive-foreground"
        )}>
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <header className="border-b bg-card px-6 py-4 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Users className="h-6 w-6 text-primary" />
              Consulting Sessions
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">One-on-one client consultations and expert workshops</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => load()} disabled={loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              Schedule Session
            </Button>
          </div>
        </div>
      </header>

      <div className="p-6 space-y-6">
        {/* Stats Cards */}
        <div className="grid gap-4 grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
          {[
            { icon: Calendar,   label: "Total Sessions",    value: stats?.total_sessions ?? "â€”",      color: "text-blue-600" },
            { icon: Clock,      label: "Scheduled",         value: stats?.scheduled_sessions ?? "â€”",  color: "text-sky-600" },
            { icon: CheckCircle2, label: "Completed",       value: stats?.completed_sessions ?? "â€”",  color: "text-green-600" },
            { icon: XCircle,    label: "Cancelled",         value: stats?.cancelled_sessions ?? "â€”",  color: "text-red-500" },
            { icon: DollarSign, label: "Total Revenue",     value: stats ? formatCurrency(stats.total_revenue) : "â€”", color: "text-emerald-600" },
            { icon: BarChart3,  label: "Billable Hours",    value: stats ? `${stats.billable_hours}h` : "â€”", color: "text-violet-600" },
            { icon: TrendingUp, label: "Avg Rate",          value: stats ? formatCurrency(stats.avg_rate) : "â€”", color: "text-amber-600" },
          ].map(({ icon: Icon, label, value, color }) => (
            <Card key={label} className="col-span-1">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <Icon className={cn("h-4 w-4", color)} />
                </div>
                <p className="text-xl font-bold">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-52">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search sessions..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-36"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              {Object.entries(STATUS_CONFIG).map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sessionType} onValueChange={setSessionType}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Session Type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {Object.entries(SESSION_TYPE_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Sessions List */}
          <div className="lg:col-span-2 space-y-4">
            {loading && (
              <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
                <Loader2 className="h-8 w-8 animate-spin" />
                <span className="text-sm">Loading sessions...</span>
              </div>
            )}
            {!loading && error && (
              <div className="flex flex-col items-center justify-center py-20 gap-3">
                <AlertCircle className="h-8 w-8 text-destructive" />
                <p className="text-sm text-muted-foreground">{error}</p>
                <Button variant="outline" size="sm" onClick={() => load()}>Retry</Button>
              </div>
            )}
            {!loading && !error && sessions.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
                <Calendar className="h-10 w-10 opacity-30" />
                <p className="text-sm">No consulting sessions found.</p>
                <Button size="sm" onClick={openCreate}><Plus className="mr-2 h-4 w-4" />Schedule First Session</Button>
              </div>
            )}
            {!loading && !error && sessions.map(session => (
              <Card key={session.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-5">
                  <div className="flex items-start gap-4">
                    <div className="flex-1 min-w-0">
                      {/* Title row */}
                      <div className="flex items-center flex-wrap gap-2 mb-1">
                        <h3 className="font-semibold text-base leading-tight">{session.title}</h3>
                        <StatusBadge status={session.status} />
                        {session.session_type && (
                          <span className="text-xs bg-secondary px-2 py-0.5 rounded-full text-secondary-foreground">
                            {SESSION_TYPE_LABELS[session.session_type] ?? session.session_type}
                          </span>
                        )}
                      </div>

                      {/* Service */}
                      <p className="text-sm text-muted-foreground mb-3">{session.service}</p>

                      {/* Meta grid */}
                      <div className="grid grid-cols-4 gap-3 text-sm mb-3">
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">Client</p>
                          <p className="font-medium truncate">{session.client_name}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">Consultant</p>
                          <p className="font-medium truncate">{session.consultant?.name ?? "â€”"}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">Duration</p>
                          <p className="font-medium flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                            {session.duration_minutes}m
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">Rate</p>
                          <p className="font-semibold text-primary">{formatCurrency(session.rate)}</p>
                        </div>
                      </div>

                      {/* Secondary info */}
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mb-3">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {new Date(session.scheduled_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </span>
                        {session.location && (
                          <span className="flex items-center gap-1">
                            {session.meeting_link ? <Video className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
                            {session.location}
                          </span>
                        )}
                        {session.satisfaction_rating && (
                          <span className="flex items-center gap-1">
                            <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                            {Number(session.satisfaction_rating).toFixed(1)}
                          </span>
                        )}
                      </div>

                      {/* Notes */}
                      {session.notes && (
                        <p className="text-xs text-muted-foreground bg-muted/50 rounded px-2 py-1.5 mb-3 line-clamp-2">
                          {session.notes}
                        </p>
                      )}

                      {/* Actions */}
                      <div className="flex items-center justify-end gap-2">
                        {session.meeting_link && session.status === "scheduled" && (
                          <Button variant="outline" size="sm" asChild>
                            <a href={session.meeting_link} target="_blank" rel="noopener noreferrer">
                              <Video className="mr-1.5 h-3.5 w-3.5" />
                              Join
                            </a>
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => openEdit(session)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" className="h-8 px-2 text-destructive hover:text-destructive" onClick={() => setDeleteTarget(session)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}

            {/* Pagination */}
            {meta && meta.last_page > 1 && (
              <div className="flex items-center justify-between mt-4 text-sm text-muted-foreground">
                <span>Page {meta.current_page} of {meta.last_page} Â· {meta.total} total</span>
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

          {/* Right sidebar */}
          <div className="space-y-5">
            {/* Upcoming Sessions */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">Upcoming Sessions</CardTitle>
              </CardHeader>
              <CardContent>
                {upcoming.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No upcoming sessions.</p>
                ) : (
                  <div className="space-y-3">
                    {upcoming.map(s => (
                      <div key={s.id} className="p-3 rounded-lg border bg-muted/30">
                        <p className="text-xs text-muted-foreground mb-1">
                          {new Date(s.scheduled_at).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </p>
                        <p className="text-sm font-medium leading-tight">{s.title}</p>
                        <div className="flex items-center justify-between mt-1">
                          <p className="text-xs text-muted-foreground">{s.client_name}</p>
                          <p className="text-xs text-muted-foreground">{s.consultant_name ?? "â€”"}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Top Consultants */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">Top Consultants</CardTitle>
              </CardHeader>
              <CardContent>
                {consultants.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No consultant data.</p>
                ) : (
                  <div className="space-y-3">
                    {consultants.map(c => (
                      <div key={c.id} className="p-3 rounded-lg border bg-card">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <p className="text-sm font-medium">{c.name}</p>
                            <p className="text-xs text-muted-foreground">{c.position ?? "Consultant"}</p>
                          </div>
                          {c.avg_rating > 0 && (
                            <span className="text-xs flex items-center gap-0.5 text-muted-foreground">
                              <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                              {c.avg_rating.toFixed(1)}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-3 gap-1 text-xs">
                          <div>
                            <p className="text-muted-foreground">Sessions</p>
                            <p className="font-semibold">{c.sessions}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Completed</p>
                            <p className="font-semibold">{c.completed_sessions}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Revenue</p>
                            <p className="font-semibold">{formatCurrency(c.revenue)}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Revenue summary */}
            {stats && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold">Revenue Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {[
                    { label: "Completed Revenue", value: formatCurrency(stats.total_revenue) },
                    { label: "Billable Hours", value: `${stats.billable_hours}h` },
                    { label: "Avg Rate / Session", value: formatCurrency(stats.avg_rate) },
                    { label: "Completion Rate", value: stats.total_sessions > 0 ? `${Math.round((stats.completed_sessions / stats.total_sessions) * 100)}%` : "â€”" },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex items-center justify-between">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-semibold">{value}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* Form Dialog */}
      <SessionFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        session={editTarget}
        consultantOptions={consultantOptions}
        clientOptions={clientOptions}
        onSuccess={() => { showToast(editTarget ? "Session updated." : "Session scheduled."); load() }}
      />

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive Session?</AlertDialogTitle>
            <AlertDialogDescription>
              This will archive <strong>{deleteTarget?.title}</strong>. It can be restored later if needed.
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
