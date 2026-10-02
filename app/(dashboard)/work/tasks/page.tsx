"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  CheckSquare, Square, User, Calendar, Flag, Loader2, RefreshCw,
  X, Plus, Layers, Building2,
} from "lucide-react"
import { formatDate } from "@/lib/utils"
import { workApi } from "@/lib/work-api"
import { cn } from "@/lib/utils"

// ── Types ─────────────────────────────────────────────────────────────────────

type Priority = "high" | "medium" | "low"
type Status   = "pending" | "in-progress" | "review" | "completed" | "cancelled"

interface Subtask {
  id: number
  title: string
  status: Status
  priority: Priority
  due_date: string | null
  user: { id: number; name: string } | null
}

interface Task {
  id: number
  title: string
  description: string | null
  project: string | null
  client: string | null
  priority: Priority
  status: Status
  due_date: string | null
  task_type: string | null
  progress: number
  project_model: { id: number; name: string } | null
  user: { id: number; name: string } | null
  subtasks: Subtask[]
}

interface Stats {
  total: number; pending: number; in_progress: number
  review: number; completed: number; cancelled: number
}

interface ClientSummary {
  name: string
  total: number
  pending: number
  in_progress: number
  review: number
  completed: number
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildClientSummaries(tasks: Task[]): ClientSummary[] {
  const map = new Map<string, ClientSummary>()
  for (const t of tasks) {
    if (!t.client) continue
    const e = map.get(t.client) ?? { name: t.client, total: 0, pending: 0, in_progress: 0, review: 0, completed: 0 }
    e.total++
    if (t.status === "pending")     e.pending++
    if (t.status === "in-progress") e.in_progress++
    if (t.status === "review")      e.review++
    if (t.status === "completed")   e.completed++
    map.set(t.client, e)
  }
  return Array.from(map.values()).sort((a, b) => b.total - a.total)
}

// ── Client Summary Bar ────────────────────────────────────────────────────────

function ClientSummaryBar({
  summaries, activeClient, onSelect,
}: { summaries: ClientSummary[]; activeClient: string | null; onSelect: (n: string | null) => void }) {
  if (summaries.length === 0) return null
  return (
    <div className="mt-4 border rounded-xl bg-muted/30 p-3">
      <div className="flex items-center gap-2 mb-2">
        <Building2 className="h-4 w-4 text-muted-foreground" />
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Clients &amp; Request Status</span>
        {activeClient && (
          <button onClick={() => onSelect(null)} className="ml-auto text-xs text-primary hover:underline flex items-center gap-1">
            <X className="h-3 w-3" />Clear filter
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {summaries.map(c => (
          <button
            key={c.name}
            onClick={() => onSelect(activeClient === c.name ? null : c.name)}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-lg border text-left transition-all text-xs",
              activeClient === c.name
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-card hover:border-primary/50 hover:bg-muted"
            )}
          >
            <div className="h-5 w-5 rounded-full bg-primary/20 flex items-center justify-center text-[10px] font-bold text-primary shrink-0">
              {c.name[0].toUpperCase()}
            </div>
            <span className="font-medium max-w-[100px] truncate">{c.name}</span>
            <div className="flex items-center gap-1">
              {c.pending > 0     && <span className="bg-slate-200 text-slate-700 rounded-full px-1.5 font-medium">{c.pending}P</span>}
              {c.in_progress > 0 && <span className="bg-blue-100 text-blue-700 rounded-full px-1.5 font-medium">{c.in_progress}IP</span>}
              {c.review > 0      && <span className="bg-yellow-100 text-yellow-700 rounded-full px-1.5 font-medium">{c.review}R</span>}
              {c.completed > 0   && <span className="bg-green-100 text-green-700 rounded-full px-1.5 font-medium">{c.completed}✓</span>}
            </div>
            <span className="bg-muted text-muted-foreground rounded-full px-1.5 font-medium">{c.total}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

// ── Constants ─────────────────────────────────────────────────────────────────

const STATUS_COLS: { key: Status; label: string; color: string }[] = [
  { key: "pending",     label: "Pending",     color: "bg-slate-400"  },
  { key: "in-progress", label: "In Progress", color: "bg-blue-500"   },
  { key: "review",      label: "Review",      color: "bg-yellow-500" },
  { key: "completed",   label: "Completed",   color: "bg-green-500"  },
]

const priorityVariant = (p: Priority) =>
  p === "high" ? "destructive" : p === "medium" ? "warning" : "secondary"

// ── Subtask row ───────────────────────────────────────────────────────────────

function SubtaskRow({
  sub, taskId, onUpdated,
}: { sub: Subtask; taskId: number; onUpdated: (updated: Subtask & { parent_progress?: number }) => void }) {
  const [busy, setBusy] = useState(false)
  const done = sub.status === "completed"

  const toggle = async () => {
    setBusy(true)
    try {
      const res = await workApi.updateSubtask(taskId, sub.id, {
        status: done ? "pending" : "completed",
        progress: done ? 0 : 100,
      })
      if (res?.success) onUpdated({ ...sub, status: done ? "pending" : "completed", parent_progress: res.parent_progress })
    } finally { setBusy(false) }
  }

  return (
    <div className={cn(
      "flex items-start gap-3 py-2 px-3 rounded-lg hover:bg-muted/50 transition-colors",
      done && "opacity-60"
    )}>
      <button onClick={toggle} className="mt-0.5 shrink-0" disabled={busy}>
        {busy
          ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          : done
            ? <CheckSquare className="h-4 w-4 text-green-500" />
            : <Square className="h-4 w-4 text-muted-foreground" />
        }
      </button>
      <div className="flex-1 min-w-0">
        <p className={cn("text-sm leading-tight", done && "line-through text-muted-foreground")}>
          {sub.title}
        </p>
        <div className="flex items-center gap-2 mt-1 flex-wrap">
          <Badge variant={priorityVariant(sub.priority)} className="text-xs h-4 px-1">{sub.priority}</Badge>
          {sub.due_date && (
            <span className="text-xs text-muted-foreground">{formatDate(new Date(sub.due_date))}</span>
          )}
          {sub.user && (
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <User className="h-3 w-3" />{sub.user.name.split(" ")[0]}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Task Detail Panel ─────────────────────────────────────────────────────────

function TaskDetailPanel({
  task, onClose, onTaskUpdated,
}: {
  task: Task
  onClose: () => void
  onTaskUpdated: (t: Task) => void
}) {
  const [subtasks, setSubtasks]       = useState<Subtask[]>(task.subtasks ?? [])
  const [newSubtitle, setNewSubtitle] = useState("")
  const [addingSub, setAddingSub]     = useState(false)
  const [showAddSub, setShowAddSub]   = useState(false)
  const [updatingStatus, setUpdating] = useState(false)
  const [progress, setProgress]       = useState(task.progress ?? 0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setSubtasks(task.subtasks ?? [])
    setProgress(task.progress ?? 0)
  }, [task])

  const handleStatusChange = async (status: string) => {
    setUpdating(true)
    try {
      const res = await workApi.updateWorkTask(task.id, { status: status as Status })
      if (res?.success) onTaskUpdated({ ...task, status: status as Status })
    } finally { setUpdating(false) }
  }

  const handleSubUpdated = (updated: Subtask & { parent_progress?: number }) => {
    setSubtasks(prev => prev.map(s => s.id === updated.id ? updated : s))
    if (typeof updated.parent_progress === "number") {
      setProgress(updated.parent_progress)
      onTaskUpdated({ ...task, progress: updated.parent_progress })
    }
  }

  const handleAddSubtask = async () => {
    if (!newSubtitle.trim()) return
    setAddingSub(true)
    try {
      const res = await workApi.addSubtask(task.id, { title: newSubtitle.trim() })
      if (res?.success) {
        const newSub = res.data as Subtask
        setSubtasks(prev => [...prev, newSub])
        setNewSubtitle("")
        setShowAddSub(false)
        onTaskUpdated({ ...task, subtasks: [...subtasks, newSub] })
      }
    } finally { setAddingSub(false) }
  }

  const doneCount  = subtasks.filter(s => s.status === "completed").length
  const totalCount = subtasks.length

  return (
    <div className="fixed inset-0 z-40 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/20" />
      <div
        className="relative z-50 w-full max-w-md h-full bg-card shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Panel header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-4 border-b shrink-0">
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-semibold leading-snug">{task.title}</h2>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <Badge variant={priorityVariant(task.priority)}>
                <Flag className="h-2.5 w-2.5 mr-1" />{task.priority}
              </Badge>
              {task.task_type && <Badge variant="outline">{task.task_type}</Badge>}
            </div>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground shrink-0 mt-0.5">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">

          {/* Status */}
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground w-20 shrink-0">Status</span>
            <Select value={task.status} onValueChange={handleStatusChange} disabled={updatingStatus}>
              <SelectTrigger className="h-8 text-xs flex-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="in-progress">In Progress</SelectItem>
                <SelectItem value="review">Review</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {(task.project_model?.name || task.project) && (
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground w-20 shrink-0">Project</span>
              <span className="text-sm font-medium">{task.project_model?.name ?? task.project}</span>
            </div>
          )}
          {task.client && (
            <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-blue-50 border border-blue-100">
              <Building2 className="h-4 w-4 text-blue-500 shrink-0" />
              <div>
                <p className="text-[10px] text-blue-400 font-medium uppercase tracking-wide">Client</p>
                <p className="text-sm font-semibold text-blue-700">{task.client}</p>
              </div>
            </div>
          )}
          {task.user && (
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground w-20 shrink-0">Assignee</span>
              <div className="flex items-center gap-1.5">
                <div className="h-5 w-5 rounded-full bg-primary/20 flex items-center justify-center text-[10px] font-bold text-primary">
                  {task.user.name[0].toUpperCase()}
                </div>
                <span className="text-sm">{task.user.name}</span>
              </div>
            </div>
          )}
          {task.due_date && (
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground w-20 shrink-0">Due</span>
              <span className="text-sm">{formatDate(new Date(task.due_date))}</span>
            </div>
          )}

          {/* Progress */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Progress</span>
              <span className="text-xs font-medium">{progress}%</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className={cn("h-full rounded-full transition-all", progress === 100 ? "bg-green-500" : "bg-primary")}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Description */}
          {task.description && (
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground">Description</span>
              <p className="text-sm text-foreground/80 leading-relaxed">{task.description}</p>
            </div>
          )}

          {/* Divider */}
          <div className="border-t" />

          {/* Subtasks */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Subtasks</span>
                {totalCount > 0 && (
                  <span className="text-xs text-muted-foreground">{doneCount}/{totalCount}</span>
                )}
              </div>
              <button
                onClick={() => { setShowAddSub(v => !v); setTimeout(() => inputRef.current?.focus(), 50) }}
                className="text-xs flex items-center gap-1 text-primary hover:underline"
              >
                <Plus className="h-3 w-3" />Add
              </button>
            </div>

            {totalCount > 0 && (
              <div className="h-1 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-green-500 rounded-full transition-all"
                  style={{ width: `${Math.round((doneCount / totalCount) * 100)}%` }}
                />
              </div>
            )}

            <div className="space-y-0.5">
              {subtasks.length === 0 && !showAddSub && (
                <p className="text-xs text-muted-foreground py-3 text-center">
                  No subtasks yet — click Add to create one
                </p>
              )}
              {subtasks.map(sub => (
                <SubtaskRow key={sub.id} sub={sub} taskId={task.id} onUpdated={handleSubUpdated} />
              ))}
            </div>

            {showAddSub && (
              <div className="flex items-center gap-2 pt-1">
                <Input
                  ref={inputRef}
                  value={newSubtitle}
                  onChange={e => setNewSubtitle(e.target.value)}
                  placeholder="Subtask title…"
                  className="h-8 text-sm"
                  onKeyDown={e => {
                    if (e.key === "Enter") handleAddSubtask()
                    if (e.key === "Escape") { setShowAddSub(false); setNewSubtitle("") }
                  }}
                />
                <Button size="sm" className="h-8 px-3 shrink-0" onClick={handleAddSubtask} disabled={addingSub}>
                  {addingSub ? <Loader2 className="h-3 w-3 animate-spin" /> : "Add"}
                </Button>
                <button onClick={() => { setShowAddSub(false); setNewSubtitle("") }} className="shrink-0">
                  <X className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Task Card ─────────────────────────────────────────────────────────────────

function TaskCard({ task, onClick }: { task: Task; onClick: () => void }) {
  const total = task.subtasks?.length ?? 0
  const done  = task.subtasks?.filter(s => s.status === "completed").length ?? 0

  return (
    <div
      onClick={onClick}
      className="bg-card border rounded-xl p-3.5 hover:shadow-md hover:border-primary/30 transition-all cursor-pointer space-y-2.5"
    >
      <div className="flex items-start gap-2">
        <p className="flex-1 text-sm font-medium leading-snug line-clamp-2">{task.title}</p>
        <Badge variant={priorityVariant(task.priority)} className="text-[10px] shrink-0 h-5">
          {task.priority[0].toUpperCase()}
        </Badge>
      </div>

      {task.client && (
        <div className="flex items-center gap-1.5">
          <Building2 className="h-3 w-3 text-blue-500 shrink-0" />
          <span className="text-xs font-semibold text-blue-600 truncate">{task.client}</span>
        </div>
      )}
      {(task.project_model?.name || task.project) && (
        <p className="text-xs font-medium text-foreground/70 truncate">{task.project_model?.name ?? task.project}</p>
      )}

      {task.task_type && <Badge variant="outline" className="text-xs">{task.task_type}</Badge>}

      {task.progress > 0 && (
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className={cn("h-full rounded-full", task.progress === 100 ? "bg-green-500" : "bg-primary")}
            style={{ width: `${task.progress}%` }}
          />
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t">
        <div className="flex items-center gap-2">
          {task.user && (
            <div className="flex items-center gap-1">
              <div className="h-4 w-4 rounded-full bg-primary/20 flex items-center justify-center text-[9px] font-bold text-primary">
                {task.user.name[0]}
              </div>
              <span>{task.user.name.split(" ")[0]}</span>
            </div>
          )}
          {total > 0 && (
            <div className={cn("flex items-center gap-1", done === total ? "text-green-600 font-medium" : "")}>
              <Layers className="h-3 w-3" />{done}/{total}
            </div>
          )}
        </div>
        {task.due_date && (
          <div className="flex items-center gap-1">
            <Calendar className="h-3 w-3" />
            {formatDate(new Date(task.due_date))}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function TasksPage() {
  const [tasks, setTasks]       = useState<Task[]>([])
  const [stats, setStats]       = useState<Stats | null>(null)
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState<string | null>(null)
  const [selected, setSelected] = useState<Task | null>(null)

  const [search, setSearch]           = useState("")
  const [statusFilter, setStatus]     = useState("all")
  const [priorityFilter, setPriority] = useState("all")
  const [clientFilter, setClientFilter] = useState<string | null>(null)

  const loadTasks = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await workApi.getAllTasks({
        status:   statusFilter !== "all" ? statusFilter : undefined,
        priority: priorityFilter !== "all" ? priorityFilter : undefined,
        search:   search || undefined,
      })
      if (res?.success) { setTasks(res.data ?? []); setStats(res.stats ?? null) }
      else setError("Failed to load tasks")
    } catch { setError("Failed to load tasks") }
    finally { setLoading(false) }
  }, [statusFilter, priorityFilter, search])

  useEffect(() => { loadTasks() }, [loadTasks])

  const clientSummaries = buildClientSummaries(tasks)
  const visibleTasks = clientFilter ? tasks.filter(t => t.client === clientFilter) : tasks
  const byStatus = (s: Status) => visibleTasks.filter(t => t.status === s)

  const handleTaskUpdated = (updated: Task) => {
    setTasks(prev => prev.map(t => t.id === updated.id ? { ...t, ...updated } : t))
    setSelected(prev => prev?.id === updated.id ? { ...prev, ...updated } : prev)
  }

  return (
    <div className="flex min-h-screen bg-background">
      <main className="main-content">

        {/* Header */}
        <header className="border-b bg-card px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">Work Tasks</h1>
              <p className="text-sm text-muted-foreground">Project &amp; client deliverable tasks</p>
            </div>
            <Button variant="outline" size="sm" onClick={loadTasks} disabled={loading}>
              <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} />Refresh
            </Button>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-2 mt-4 flex-wrap">
            <Input
              placeholder="Search tasks, projects, clients…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-64 h-8 text-sm"
            />
            <Select value={statusFilter} onValueChange={setStatus}>
              <SelectTrigger className="w-36 h-8 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="in-progress">In Progress</SelectItem>
                <SelectItem value="review">Review</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            <Select value={priorityFilter} onValueChange={setPriority}>
              <SelectTrigger className="w-36 h-8 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All priorities</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
            {(search || statusFilter !== "all" || priorityFilter !== "all" || clientFilter) && (
              <Button variant="ghost" size="sm" className="h-8"
                onClick={() => { setSearch(""); setStatus("all"); setPriority("all"); setClientFilter(null) }}>
                <X className="h-3.5 w-3.5 mr-1" />Clear
              </Button>
            )}
          </div>

          {/* Stat chips */}
          {stats && (
            <div className="flex gap-2 mt-3 flex-wrap">
              {[
                { l: "Total",       v: stats.total,       cls: "bg-muted text-muted-foreground"   },
                { l: "Pending",     v: stats.pending,     cls: "bg-slate-100 text-slate-700"       },
                { l: "In Progress", v: stats.in_progress, cls: "bg-blue-50 text-blue-700"          },
                { l: "Review",      v: stats.review,      cls: "bg-yellow-50 text-yellow-700"      },
                { l: "Completed",   v: stats.completed,   cls: "bg-green-50 text-green-700"        },
              ].map(({ l, v, cls }) => (
                <span key={l} className={cn("text-xs font-medium px-2.5 py-1 rounded-full", cls)}>
                  {v} {l}
                </span>
              ))}
            </div>
          )}

          {/* Client Summary Bar */}
          {!loading && (
            <ClientSummaryBar
              summaries={clientSummaries}
              activeClient={clientFilter}
              onSelect={setClientFilter}
            />
          )}
        </header>

        {/* Body */}
        <div className="p-6">
          {/* Active client filter banner */}
          {clientFilter && (
            <div className="mb-4 flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-sm">
              <Building2 className="h-4 w-4 shrink-0" />
              <span>Showing tasks for <strong>{clientFilter}</strong></span>
              <button onClick={() => setClientFilter(null)} className="ml-auto">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-destructive/10 border border-destructive text-destructive text-sm">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-32">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : visibleTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-32 text-center">
              <CheckSquare className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold">
                {clientFilter ? `No tasks for ${clientFilter}` : "No work tasks found"}
              </h3>
              <p className="text-sm text-muted-foreground mt-1">
                {clientFilter
                  ? "Try clearing the client filter above."
                  : "Work tasks are created inside Projects. Personal to-dos live in My Day."}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-4">
              {STATUS_COLS.map(({ key, label, color }) => {
                const col = byStatus(key)
                return (
                  <div key={key} className="flex flex-col gap-3">
                    <div className="flex items-center gap-2 px-0.5">
                      <span className={cn("h-2.5 w-2.5 rounded-full", color)} />
                      <span className="text-sm font-semibold">{label}</span>
                      <span className="ml-auto text-xs bg-muted text-muted-foreground rounded-full px-2 py-0.5 font-medium">
                        {col.length}
                      </span>
                    </div>
                    <div className="space-y-2.5">
                      {col.length === 0 ? (
                        <div className="border border-dashed border-muted rounded-xl py-8 flex items-center justify-center">
                          <p className="text-xs text-muted-foreground">No tasks</p>
                        </div>
                      ) : (
                        col.map(task => (
                          <TaskCard key={task.id} task={task} onClick={() => setSelected(task)} />
                        ))
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </main>

      {/* Task Detail Panel */}
      {selected && (
        <TaskDetailPanel
          task={selected}
          onClose={() => setSelected(null)}
          onTaskUpdated={handleTaskUpdated}
        />
      )}
    </div>
  )
}
