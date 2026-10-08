"use client"

import { useState, useCallback, useEffect, useMemo } from "react"
import { workApi } from "@/lib/work-api"
import { DEV_AI_PROJECT, TASK_TYPES, type DevTask } from "@/lib/dev-ai-api"
import { useAuth } from "@/contexts/auth-context"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { PageSkeleton } from "@/components/ui/skeleton-loader"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertTriangle, CheckCircle2, Clock, ExternalLink, FlaskConical,
  Loader2, Plus, RefreshCw, Search, Trash2, X,
} from "lucide-react"
import { format, isPast, parseISO, startOfDay, differenceInDays } from "date-fns"
import { getInitials } from "@/lib/utils"

// ─── Constants ────────────────────────────────────────────────────────────────

const RESEARCH_TYPES = [
  { value: "spike",               label: "Spike",               color: "bg-blue-50 text-blue-700"     },
  { value: "poc",                 label: "Proof of Concept",    color: "bg-violet-50 text-violet-700" },
  { value: "benchmark",           label: "Benchmark",           color: "bg-amber-50 text-amber-700"   },
  { value: "competitor-analysis", label: "Competitor Analysis", color: "bg-orange-50 text-orange-700" },
  { value: "ai-experiment",       label: "AI Experiment",       color: "bg-indigo-50 text-indigo-700" },
  { value: "literature-review",   label: "Literature Review",   color: "bg-teal-50 text-teal-700"     },
]

const RESEARCH_STATUSES = [
  { key: "backlog",       label: "Backlog",       cls: "bg-gray-50 border-gray-200"     },
  { key: "pending",       label: "In Progress",   cls: "bg-blue-50 border-blue-200"     },
  { key: "review",        label: "Under Review",  cls: "bg-violet-50 border-violet-200" },
  { key: "completed",     label: "Concluded",     cls: "bg-emerald-50 border-emerald-200"},
  { key: "cancelled",     label: "Archived",      cls: "bg-gray-100 border-gray-300"    },
] as const

const OUTCOMES = [
  { value: "pending",              label: "Pending",             cls: "bg-gray-100 text-gray-500"       },
  { value: "adopted",              label: "Adopted",             cls: "bg-emerald-100 text-emerald-700"  },
  { value: "rejected",             label: "Rejected",            cls: "bg-red-100 text-red-700"          },
  { value: "needs-more-research",  label: "Needs More Research", cls: "bg-amber-100 text-amber-700"      },
]

const PRIORITY_CFG = {
  urgent: { label: "Urgent", tag: "bg-red-50 text-red-600 ring-1 ring-red-200"           },
  high:   { label: "High",   tag: "bg-orange-50 text-orange-700 ring-1 ring-orange-200"  },
  medium: { label: "Medium", tag: "bg-yellow-50 text-yellow-700 ring-1 ring-yellow-200"  },
  low:    { label: "Low",    tag: "bg-slate-100 text-slate-500 ring-1 ring-slate-200"    },
} as const

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmtDate(d?: string | null) {
  if (!d) return null
  try { return format(parseISO(d), "MMM d, yyyy") } catch { return d }
}

function daysInProgress(t: DevTask) {
  if (t.status !== "pending") return null
  const ref = t.updated_at ?? t.created_at
  if (!ref) return null
  try { return differenceInDays(new Date(), parseISO(ref)) } catch { return null }
}

// ─── Alert Banner ─────────────────────────────────────────────────────────────

function AlertBanner({ items, onDismiss }: { items: DevTask[]; onDismiss: () => void }) {
  const overdue14 = items.filter(t => (daysInProgress(t) ?? 0) > 14)
  const overdueDeadline = items.filter(t =>
    t.due_date && isPast(startOfDay(parseISO(t.due_date))) &&
    t.status !== "completed" && t.status !== "cancelled"
  )
  if (!overdue14.length && !overdueDeadline.length) return null
  const msgs: string[] = []
  if (overdueDeadline.length) msgs.push(`${overdueDeadline.length} overdue deadline${overdueDeadline.length > 1 ? "s" : ""}`)
  if (overdue14.length) msgs.push(`${overdue14.length} stalled ${overdue14.length > 1 ? "items" : "item"} > 14 days`)

  return (
    <div className="mx-5 mt-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 flex items-start gap-3 flex-shrink-0">
      <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-amber-700">{msgs.join(" · ")}</p>
        <p className="text-[10px] text-amber-500 mt-0.5">Review research items that need attention or a conclusion.</p>
      </div>
      <button onClick={onDismiss} className="p-1 rounded hover:bg-amber-100 text-amber-400 shrink-0">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

// ─── Research Card ────────────────────────────────────────────────────────────

interface ResearchMeta {
  research_type?: string
  outcome?: string
  findings?: string
  links?: string[]
  related_project?: string
}

function ResearchCard({ item, users, onUpdate, onDelete }: {
  item: DevTask
  users: { id: number; name: string }[]
  onUpdate: (id: number, changes: Partial<DevTask> & { description?: string }) => void
  onDelete: (id: number) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [editMode, setEditMode] = useState(false)
  const [findings, setFindings] = useState("")
  const [saving,   setSaving]   = useState(false)

  let meta: ResearchMeta = {}
  try { meta = JSON.parse(item.description ?? "{}") } catch { meta = {} }

  const researchType = RESEARCH_TYPES.find(t => t.value === meta.research_type)
  const outcome      = OUTCOMES.find(o  => o.value === (meta.outcome ?? "pending") )
  const priority     = PRIORITY_CFG[item.priority as keyof typeof PRIORITY_CFG] ?? PRIORITY_CFG.medium
  const overdue      = item.due_date && isPast(startOfDay(parseISO(item.due_date))) && item.status !== "completed" && item.status !== "cancelled"
  const dip          = daysInProgress(item)

  function startEdit() { setFindings(meta.findings ?? ""); setEditMode(true) }

  async function saveFindings() {
    setSaving(true)
    try {
      const newMeta: ResearchMeta = { ...meta, findings }
      await onUpdate(item.id, { description: JSON.stringify(newMeta) })
      setEditMode(false)
    } finally { setSaving(false) }
  }

  async function setOutcome(value: string) {
    const newMeta: ResearchMeta = { ...meta, outcome: value }
    onUpdate(item.id, { description: JSON.stringify(newMeta) })
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
      {/* Header */}
      <div className="p-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <div className="p-1 rounded bg-indigo-100 shrink-0 mt-0.5">
              <FlaskConical className="h-3 w-3 text-indigo-600" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[12px] font-bold text-gray-900 leading-snug">{item.title}</h3>
              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                {researchType && (
                  <span className={`text-[9px] px-1.5 py-0.5 rounded font-semibold ${researchType.color}`}>
                    {researchType.label}
                  </span>
                )}
                <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-semibold ${priority.tag}`}>
                  {priority.label}
                </span>
              </div>
            </div>
          </div>
          <button onClick={() => onDelete(item.id)} className="p-1 rounded hover:bg-red-50 text-gray-300 hover:text-red-400 transition-colors shrink-0">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Outcome + Status selects */}
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={item.status} onValueChange={v => onUpdate(item.id, { status: v })}>
            <SelectTrigger className="h-5 text-[10px] px-1.5 py-0 border border-gray-200 gap-0.5 w-auto">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RESEARCH_STATUSES.map(s => (
                <SelectItem key={s.key} value={s.key} className="text-xs">{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={meta.outcome ?? "pending"} onValueChange={setOutcome}>
            <SelectTrigger className={`h-5 text-[10px] px-1.5 py-0 border-0 gap-0.5 w-auto ${outcome?.cls ?? ""}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OUTCOMES.map(o => (
                <SelectItem key={o.value} value={o.value} className="text-xs">{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Meta row */}
        <div className="flex items-center gap-3 text-[10px] text-gray-400 flex-wrap">
          {item.due_date && (
            <span className={`flex items-center gap-0.5 ${overdue ? "text-red-500 font-semibold" : ""}`}>
              {overdue && <AlertTriangle className="h-3 w-3" />}
              {fmtDate(item.due_date)}
            </span>
          )}
          {dip !== null && dip > 7 && (
            <span className={`flex items-center gap-0.5 ${dip > 14 ? "text-amber-600 font-semibold" : ""}`}>
              <Clock className="h-3 w-3" /> {dip}d active
            </span>
          )}
          {(item.assigned_to_name ?? item.user?.name) && (
            <span className="flex items-center gap-1 ml-auto">
              <div className="w-4 h-4 rounded-full bg-indigo-100 flex items-center justify-center text-[8px] font-bold text-indigo-700">
                {getInitials(item.assigned_to_name ?? item.user?.name ?? "?")}
              </div>
              <span>{item.assigned_to_name ?? item.user?.name}</span>
            </span>
          )}
        </div>
      </div>

      {/* Expand findings */}
      <div className="border-t border-gray-100">
        <button onClick={() => setExpanded(!expanded)}
          className="w-full flex items-center justify-between px-3 py-2 text-[10px] text-gray-400 hover:text-indigo-600 hover:bg-indigo-50/30 transition-colors">
          <span>{expanded ? "Hide" : "Show"} findings & notes</span>
          <span>{expanded ? "▲" : "▼"}</span>
        </button>

        {expanded && (
          <div className="px-3 pb-3 space-y-2 border-t border-gray-100">
            {editMode ? (
              <div className="space-y-2 pt-2">
                <Textarea autoFocus value={findings} onChange={e => setFindings(e.target.value)}
                  rows={4} className="text-xs resize-none" placeholder="Add findings, observations, references…" />
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={saveFindings} disabled={saving} className="h-6 text-[10px] px-2.5">
                    {saving && <Loader2 className="h-3 w-3 animate-spin mr-1" />} Save
                  </Button>
                  <button onClick={() => setEditMode(false)} className="text-[11px] text-gray-400 hover:text-gray-600">Cancel</button>
                </div>
              </div>
            ) : (
              <div className="pt-2">
                <p className="text-[11px] text-gray-600 leading-relaxed whitespace-pre-wrap">
                  {meta.findings || <span className="text-gray-300 italic">No findings yet.</span>}
                </p>
                <button onClick={startEdit} className="mt-1.5 text-[10px] text-indigo-600 hover:underline">Edit findings</button>
              </div>
            )}

            {/* Links */}
            {(meta.links ?? []).length > 0 && (
              <div className="space-y-1">
                <p className="text-[10px] font-semibold text-gray-400">References</p>
                {(meta.links ?? []).map((link, i) => (
                  <a key={i} href={link} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1 text-[10px] text-indigo-600 hover:underline">
                    <ExternalLink className="h-3 w-3" /> {link}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Create Research Dialog ───────────────────────────────────────────────────

function CreateResearchDialog({ users, onClose, onCreated }: {
  users: { id: number; name: string }[]
  onClose: () => void
  onCreated: (task: DevTask) => void
}) {
  const { user } = useAuth()
  const [title,        setTitle]        = useState("")
  const [researchType, setResearchType] = useState("spike")
  const [priority,     setPriority]     = useState("medium")
  const [dueDate,      setDueDate]      = useState("")
  const [assignedTo,   setAssignedTo]   = useState(String(user?.id ?? ""))
  const [findings,     setFindings]     = useState("")
  const [links,        setLinks]        = useState("")
  const [saving,       setSaving]       = useState(false)
  const [err,          setErr]          = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setErr(null); setSaving(true)
    try {
      const meta: ResearchMeta = {
        research_type: researchType,
        outcome:       "pending",
        findings:      findings.trim() || undefined,
        links:         links.split("\n").map(l => l.trim()).filter(Boolean),
      }
      const created = await workApi.createWorkTask({
        title:       title.trim(),
        description: JSON.stringify(meta),
        project:     DEV_AI_PROJECT,
        task_type:   TASK_TYPES.RESEARCH,
        priority,
        status:      "backlog",
        ...(dueDate    ? { due_date:    dueDate }             : {}),
        ...(assignedTo ? { assigned_to: Number(assignedTo) }  : {}),
      }) as any
      onCreated(created?.data ?? created)
    } catch (e: any) {
      setErr(e?.message ?? "Failed to create research item.")
    } finally { setSaving(false) }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-sm font-bold flex items-center gap-2">
            <div className="p-1 rounded bg-indigo-100"><FlaskConical className="h-3.5 w-3.5 text-indigo-600" /></div>
            New Research Item
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3 mt-1">
          <div>
            <label className="text-[11px] font-medium text-gray-600 mb-1 block">Title <span className="text-red-500">*</span></label>
            <Input autoFocus value={title} onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Evaluate vector DB options for RAG pipeline" className="h-8 text-xs" required />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-medium text-gray-600 mb-1 block">Type</label>
              <Select value={researchType} onValueChange={setResearchType}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {RESEARCH_TYPES.map(t => (
                    <SelectItem key={t.value} value={t.value} className="text-xs">{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[11px] font-medium text-gray-600 mb-1 block">Priority</label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(PRIORITY_CFG).map(([k, v]) => (
                    <SelectItem key={k} value={k} className="text-xs">{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-medium text-gray-600 mb-1 block">Due Date</label>
              <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)}
                className="w-full h-8 rounded-md border border-gray-200 bg-white px-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400" />
            </div>
            <div>
              <label className="text-[11px] font-medium text-gray-600 mb-1 block">Researcher</label>
              <Select value={assignedTo || "none"} onValueChange={v => setAssignedTo(v === "none" ? "" : v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" className="text-xs">Unassigned</SelectItem>
                  {users.map(u => (
                    <SelectItem key={u.id} value={String(u.id)} className="text-xs">{u.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <label className="text-[11px] font-medium text-gray-600 mb-1 block">Initial Findings</label>
            <Textarea value={findings} onChange={e => setFindings(e.target.value)}
              placeholder="Any initial notes or context…" rows={3} className="text-xs resize-none" />
          </div>
          <div>
            <label className="text-[11px] font-medium text-gray-600 mb-1 block">Reference Links (one per line)</label>
            <Textarea value={links} onChange={e => setLinks(e.target.value)}
              placeholder="https://…" rows={2} className="text-xs resize-none font-mono" />
          </div>
          {err && <p className="text-[11px] text-red-600">{err}</p>}
          <DialogFooter className="gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving || !title.trim()}>
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
              Create Research Item
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ResearchPage() {
  const [allTasks,       setAllTasks]       = useState<DevTask[]>([])
  const [users,          setUsers]          = useState<{ id: number; name: string }[]>([])
  const [loading,        setLoading]        = useState(true)
  const [refreshing,     setRefreshing]     = useState(false)
  const [error,          setError]          = useState<string | null>(null)
  const [alertDismissed, setAlertDismissed] = useState(false)
  const [showCreate,     setShowCreate]     = useState(false)
  const [search,         setSearch]         = useState("")
  const [typeFilter,     setTypeFilter]     = useState("all")
  const [outcomeFilter,  setOutcomeFilter]  = useState("all")

  const load = useCallback(async (silent = false) => {
    if (!silent) setError(null)
    try {
      const [tasksRes, usersRes] = await Promise.all([
        workApi.getAllTasks({ project: DEV_AI_PROJECT }),
        workApi.getTeamMembers().catch(() => ({ data: [] })),
      ])
      setAllTasks((tasksRes as any)?.data ?? [])
      setUsers(((usersRes as any)?.data ?? []).map((u: any) => ({ id: u.id, name: u.name })))
    } catch {
      if (!silent) setError("Unable to load research items.")
    } finally { setLoading(false); setRefreshing(false) }
  }, [])

  useEffect(() => { load() }, [load])
  useAutoRefresh(() => load(true), 30_000)

  const researchItems = useMemo(() =>
    allTasks.filter(t => t.task_type === TASK_TYPES.RESEARCH), [allTasks])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return researchItems.filter(t => {
      if (q && !t.title.toLowerCase().includes(q)) return false
      if (typeFilter !== "all") {
        try { if (JSON.parse(t.description ?? "{}").research_type !== typeFilter) return false } catch { return false }
      }
      if (outcomeFilter !== "all") {
        try { const m = JSON.parse(t.description ?? "{}"); if ((m.outcome ?? "pending") !== outcomeFilter) return false } catch { return false }
      }
      return true
    })
  }, [researchItems, search, typeFilter, outcomeFilter])

  async function handleUpdate(id: number, changes: Partial<DevTask> & { description?: string }) {
    try {
      await workApi.updateWorkTask(id, changes as any)
      setAllTasks(prev => prev.map(t => t.id === id ? { ...t, ...changes } : t))
    } catch { /* silent */ }
  }

  async function handleDelete(id: number) {
    if (!confirm("Delete this research item?")) return
    try {
      await workApi.deleteWorkTask(id)
      setAllTasks(prev => prev.filter(t => t.id !== id))
    } catch { /* silent */ }
  }

  if (loading) return <PageSkeleton />

  const hasFilters = search || typeFilter !== "all" || outcomeFilter !== "all"

  return (
    <div className="main-content flex flex-col h-screen overflow-hidden bg-[#F8FAFC]">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="px-5 py-3 border-b border-gray-200 bg-white flex-shrink-0">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-1.5 rounded-lg bg-teal-600">
              <FlaskConical className="h-4 w-4 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-gray-900">Research Board</h1>
              <p className="text-[10px] text-gray-400">{format(new Date(), "EEEE, MMMM d, yyyy")} · {researchItems.length} items</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {error && <span className="text-[10px] text-red-600"><AlertTriangle className="h-3 w-3 inline mr-1" />{error}</span>}
            <button onClick={() => { setRefreshing(true); load() }} disabled={refreshing}
              className="flex items-center gap-1 text-[11px] text-gray-500 hover:text-gray-700 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white transition-all">
              <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} /> Refresh
            </button>
            <Button size="sm" onClick={() => setShowCreate(true)} className="gap-1.5 bg-teal-600 hover:bg-teal-700">
              <Plus className="h-3.5 w-3.5" /> New Research
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-4 mt-3">
          {[
            { label: "Total",      count: researchItems.length },
            { label: "In Progress",count: researchItems.filter(t => t.status === "pending").length },
            { label: "Concluded",  count: researchItems.filter(t => t.status === "completed").length },
            { label: "Adopted",    count: researchItems.filter(t => { try { return JSON.parse(t.description ?? "{}").outcome === "adopted" } catch { return false } }).length },
          ].map(s => (
            <div key={s.label} className="flex items-center gap-1.5">
              <span className="text-base font-black text-gray-600">{s.count}</span>
              <span className="text-[10px] text-gray-400">{s.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Alert */}
      {!alertDismissed && (
        <AlertBanner items={researchItems} onDismiss={() => setAlertDismissed(true)} />
      )}

      {/* ── Filter Bar ─────────────────────────────────────────────────── */}
      <div className="px-5 py-2.5 border-b border-gray-100 bg-white flex-shrink-0 flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search research items…" className="pl-8 h-8 text-xs bg-gray-50" />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="h-8 w-48 text-xs"><SelectValue placeholder="All Types" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-xs">All Types</SelectItem>
            {RESEARCH_TYPES.map(t => (
              <SelectItem key={t.value} value={t.value} className="text-xs">{t.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={outcomeFilter} onValueChange={setOutcomeFilter}>
          <SelectTrigger className="h-8 w-44 text-xs"><SelectValue placeholder="All Outcomes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-xs">All Outcomes</SelectItem>
            {OUTCOMES.map(o => (
              <SelectItem key={o.value} value={o.value} className="text-xs">{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hasFilters && (
          <button onClick={() => { setSearch(""); setTypeFilter("all"); setOutcomeFilter("all") }}
            className="flex items-center gap-1 text-[11px] text-gray-400 hover:text-gray-600 px-2 py-1 rounded border border-gray-200 hover:border-gray-300 transition-colors">
            <X className="h-3 w-3" /> Clear
          </button>
        )}
      </div>

      {/* ── Kanban ─────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden p-4">
        <div className="flex gap-3 h-full min-w-max">
          {RESEARCH_STATUSES.map(col => {
            const colItems = filtered.filter(t => t.status === col.key)
            return (
              <div key={col.key} className={`flex flex-col w-72 rounded-xl border ${col.cls} overflow-hidden`}>
                {/* Column header */}
                <div className="px-3 py-2.5 border-b border-inherit flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-gray-700">{col.label}</span>
                    <span className="text-[9px] bg-white/70 px-1.5 py-0.5 rounded-full font-semibold text-gray-500">
                      {colItems.length}
                    </span>
                  </div>
                </div>

                {/* Cards */}
                <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
                  {colItems.length === 0 && (
                    <div className="flex items-center justify-center h-20 border-2 border-dashed border-gray-200 rounded-lg">
                      <p className="text-[10px] text-gray-300">No items</p>
                    </div>
                  )}
                  {colItems.map(item => (
                    <ResearchCard key={item.id} item={item} users={users} onUpdate={handleUpdate} onDelete={handleDelete} />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Create Dialog */}
      {showCreate && (
        <CreateResearchDialog
          users={users}
          onClose={() => setShowCreate(false)}
          onCreated={task => {
            setAllTasks(prev => [...prev, task])
            setShowCreate(false)
          }}
        />
      )}
    </div>
  )
}
