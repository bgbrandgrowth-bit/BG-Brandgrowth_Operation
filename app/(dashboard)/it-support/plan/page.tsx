"use client"

import { useState, useCallback, useEffect, useMemo } from "react"
import { useAuth } from "@/contexts/auth-context"
import { workApi } from "@/lib/work-api"
import { usersApi } from "@/lib/admin-api"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { PageSkeleton } from "@/components/ui/skeleton-loader"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import {
  AlertTriangle, BookOpen, CalendarDays, Copy, FileText,
  FolderOpen, Layers, ListChecks, Loader2, Pencil, Plus,
  RefreshCw, Search, Trash2, X,
} from "lucide-react"
import { format, isPast, parseISO, differenceInDays, startOfDay } from "date-fns"

// ─── Constants ────────────────────────────────────────────────────────────────

const IT_PROJECT = "IT Support"

const IT_TYPES = [
  { value: "it_support",     label: "General IT Support" },
  { value: "access_request", label: "Access / Permissions" },
  { value: "hardware",       label: "Hardware Issue" },
  { value: "software",       label: "Software / App" },
  { value: "network",        label: "Network / Internet" },
  { value: "infrastructure", label: "Infrastructure" },
  { value: "bug_fix",        label: "Bug / Data Fix" },
  { value: "other",          label: "Other" },
]

const PRIORITY_CFG: Record<string, { label: string; dot: string; tag: string; bar: string }> = {
  urgent: { label: "Urgent", dot: "bg-red-500",    tag: "bg-red-50 text-red-600 ring-1 ring-red-200",         bar: "bg-red-500"    },
  high:   { label: "High",   dot: "bg-orange-500", tag: "bg-orange-50 text-orange-700 ring-1 ring-orange-200", bar: "bg-orange-500" },
  medium: { label: "Medium", dot: "bg-yellow-400", tag: "bg-yellow-50 text-yellow-700 ring-1 ring-yellow-200", bar: "bg-yellow-400" },
  low:    { label: "Low",    dot: "bg-slate-300",  tag: "bg-slate-100 text-slate-500 ring-1 ring-slate-200",   bar: "bg-slate-300"  },
}

const STATUS_CFG: Record<string, { label: string; cls: string; dot: string }> = {
  pending:       { label: "Open",         dot: "bg-blue-400",    cls: "bg-blue-50 text-blue-700 ring-1 ring-blue-200"          },
  "in-progress": { label: "In Progress",  dot: "bg-amber-400",   cls: "bg-amber-50 text-amber-700 ring-1 ring-amber-200"      },
  review:        { label: "Under Review", dot: "bg-violet-400",  cls: "bg-violet-50 text-violet-700 ring-1 ring-violet-200"   },
  completed:     { label: "Resolved",     dot: "bg-emerald-400", cls: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" },
  cancelled:     { label: "Cancelled",    dot: "bg-gray-300",    cls: "bg-gray-100 text-gray-500 ring-1 ring-gray-200"        },
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface ITTask {
  id: number
  title: string
  description?: string | null
  status: string
  priority: string
  due_date?: string | null
  task_type?: string | null
  project?: string | null
  user?: { id: number; name: string } | null
  assigned_to?: number | null
  assigned_to_name?: string | null
}

interface TemplateTask { title: string; priority: string; description: string }
interface ITTemplate   { id: number; name: string; description?: string; tasks: TemplateTask[] }
interface UserOpt      { id: number; name: string }

type Tab = "plans" | "projects" | "tasks" | "templates"

type DialogMode =
  | { type: "none" }
  | { type: "plan";     item?: ITTask }
  | { type: "project";  item?: ITTask }
  | { type: "task";     item?: ITTask }
  | { type: "template" }

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmtDate(d?: string | null) {
  if (!d) return null
  try { return format(parseISO(d), "MMM d, yyyy") } catch { return d }
}

function daysLeft(d?: string | null): { text: string; urgent: boolean } | null {
  if (!d) return null
  try {
    const diff = differenceInDays(parseISO(d), startOfDay(new Date()))
    if (diff < 0)   return { text: `${Math.abs(diff)}d overdue`, urgent: true  }
    if (diff === 0) return { text: "Due today",                   urgent: true  }
    if (diff === 1) return { text: "Due tomorrow",                urgent: true  }
    if (diff <= 3)  return { text: `${diff}d left`,               urgent: true  }
    return                  { text: `${diff}d left`,              urgent: false }
  } catch { return null }
}

function typeLabel(v?: string | null) {
  return IT_TYPES.find(t => t.value === v)?.label ?? "IT Support"
}

// ─── AlertBanner ─────────────────────────────────────────────────────────────

function AlertBanner({ items, onDismiss }: { items: ITTask[]; onDismiss: () => void }) {
  const overdue = items.filter(t =>
    t.due_date &&
    isPast(startOfDay(parseISO(t.due_date))) &&
    t.status !== "completed" && t.status !== "cancelled",
  )
  const urgent = items.filter(t =>
    t.priority === "urgent" && t.status !== "completed" && t.status !== "cancelled",
  )
  if (!overdue.length && !urgent.length) return null
  return (
    <div className="mx-5 mt-3 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 flex items-start gap-3 flex-shrink-0">
      <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-red-700">
          {overdue.length > 0 && `${overdue.length} overdue item${overdue.length !== 1 ? "s" : ""}`}
          {overdue.length > 0 && urgent.length > 0 && " · "}
          {urgent.length > 0 && `${urgent.length} urgent item${urgent.length !== 1 ? "s" : ""} need attention`}
        </p>
        <p className="text-[10px] text-red-500 mt-0.5">
          Review Plans, Projects, and Tasks tabs for items requiring immediate action.
        </p>
      </div>
      <button
        onClick={onDismiss}
        className="p-1 rounded hover:bg-red-100 text-red-400 hover:text-red-600 transition-colors shrink-0"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

// ─── ItemCard (Plans & Projects) ──────────────────────────────────────────────

function ItemCard({ item, onEdit, onDelete, onStatusChange }: {
  item: ITTask
  onEdit: () => void
  onDelete: (id: number) => Promise<void>
  onStatusChange: (id: number, status: string) => Promise<void>
}) {
  const [deleting, setDeleting] = useState(false)
  const priority = PRIORITY_CFG[item.priority] ?? PRIORITY_CFG.medium
  const status   = STATUS_CFG[item.status]     ?? STATUS_CFG.pending
  const cd       = daysLeft(item.due_date)
  const done     = item.status === "completed"

  return (
    <div className={`bg-white border border-gray-200 rounded-xl overflow-hidden hover:shadow-sm hover:border-gray-300 transition-all group ${done ? "opacity-60" : ""}`}>
      <div className={`h-1 w-full ${priority.bar}`} />
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className={`text-[12px] font-bold text-gray-900 leading-snug flex-1 min-w-0 ${done ? "line-through text-gray-400" : ""}`}>
            {item.title}
          </h3>
          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
            <button
              onClick={onEdit}
              className="p-1 rounded hover:bg-slate-100 text-gray-300 hover:text-gray-600 transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => { setDeleting(true); onDelete(item.id).finally(() => setDeleting(false)) }}
              disabled={deleting}
              className="p-1 rounded hover:bg-red-50 text-gray-300 hover:text-red-500 transition-colors"
            >
              {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {item.description && (
          <p className="text-[10px] text-gray-500 line-clamp-2">{item.description}</p>
        )}

        <div className="flex flex-wrap gap-1.5">
          <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-semibold ${priority.tag}`}>{priority.label}</span>
          <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-semibold ${status.cls}`}>{status.label}</span>
        </div>

        <div className="flex items-center justify-between gap-2 text-[10px] text-gray-400">
          <span className="truncate">{item.assigned_to_name ?? item.user?.name ?? "Unassigned"}</span>
          {item.due_date && cd && (
            <span className={`shrink-0 flex items-center gap-0.5 font-medium ${cd.urgent ? "text-red-500" : "text-gray-400"}`}>
              <CalendarDays className="h-3 w-3" />
              {fmtDate(item.due_date)}
            </span>
          )}
        </div>

        <div className="pt-1 border-t border-gray-100">
          <Select value={item.status} onValueChange={v => onStatusChange(item.id, v)}>
            <SelectTrigger className="h-6 text-[10px] border-none bg-transparent p-0 shadow-none focus:ring-0 text-gray-400 hover:text-gray-600">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(STATUS_CFG).map(([k, v]) => (
                <SelectItem key={k} value={k} className="text-xs">{v.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  )
}

// ─── TaskRow ─────────────────────────────────────────────────────────────────

function TaskRow({ item, onEdit, onDelete, onStatusChange }: {
  item: ITTask
  onEdit: () => void
  onDelete: (id: number) => Promise<void>
  onStatusChange: (id: number, status: string) => Promise<void>
}) {
  const [deleting, setDeleting] = useState(false)
  const priority = PRIORITY_CFG[item.priority] ?? PRIORITY_CFG.medium
  const status   = STATUS_CFG[item.status]     ?? STATUS_CFG.pending
  const cd       = daysLeft(item.due_date)

  return (
    <div className="group flex items-center gap-3 px-4 py-3 border-b border-gray-100 last:border-b-0 hover:bg-gray-50 transition-colors">
      <span className={`w-2 h-2 rounded-full shrink-0 ${status.dot}`} />
      <p className="flex-1 text-[12px] font-medium text-gray-800 truncate min-w-0">{item.title}</p>
      <span className="text-[9px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 whitespace-nowrap hidden sm:block">
        {typeLabel(item.task_type)}
      </span>
      <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-semibold whitespace-nowrap ${priority.tag}`}>
        {priority.label}
      </span>
      <span className="text-[10px] text-gray-400 whitespace-nowrap hidden md:block truncate max-w-[100px]">
        {item.assigned_to_name ?? item.user?.name ?? "—"}
      </span>
      {cd ? (
        <span className={`text-[9px] font-medium whitespace-nowrap flex items-center gap-0.5 ${cd.urgent ? "text-red-500" : "text-gray-400"}`}>
          <CalendarDays className="h-3 w-3" />{fmtDate(item.due_date)}
        </span>
      ) : (
        <span className="text-[10px] text-gray-300 whitespace-nowrap">—</span>
      )}
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
        <Select value={item.status} onValueChange={v => onStatusChange(item.id, v)}>
          <SelectTrigger className="h-6 w-28 text-[10px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            {Object.entries(STATUS_CFG).map(([k, v]) => (
              <SelectItem key={k} value={k} className="text-xs">{v.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <button onClick={onEdit} className="p-1 rounded hover:bg-slate-100 text-gray-300 hover:text-gray-600">
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => { setDeleting(true); onDelete(item.id).finally(() => setDeleting(false)) }}
          disabled={deleting}
          className="p-1 rounded hover:bg-red-50 text-gray-300 hover:text-red-500"
        >
          {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  )
}

// ─── TemplateCard ─────────────────────────────────────────────────────────────

function TemplateCard({ tpl, onApply, onDelete, applying }: {
  tpl: ITTemplate
  onApply: (id: number) => void
  onDelete: (id: number) => Promise<void>
  applying: boolean
}) {
  const [deleting, setDeleting] = useState(false)
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-sm hover:border-gray-300 transition-all group space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-purple-100 shrink-0">
            <BookOpen className="h-3.5 w-3.5 text-purple-600" />
          </div>
          <h3 className="text-[12px] font-bold text-gray-900 leading-snug">{tpl.name}</h3>
        </div>
        <button
          onClick={() => { setDeleting(true); onDelete(tpl.id).finally(() => setDeleting(false)) }}
          disabled={deleting}
          className="p-1 rounded hover:bg-red-50 text-gray-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100 shrink-0"
        >
          {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
        </button>
      </div>

      {tpl.description && (
        <p className="text-[10px] text-gray-500 line-clamp-2">{tpl.description}</p>
      )}

      <div className="space-y-1">
        {tpl.tasks.slice(0, 3).map((t, i) => (
          <div key={i} className="flex items-center gap-1.5 text-[10px] text-gray-500">
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${PRIORITY_CFG[t.priority]?.dot ?? "bg-gray-300"}`} />
            <span className="truncate">{t.title}</span>
          </div>
        ))}
        {tpl.tasks.length > 3 && (
          <p className="text-[9px] text-gray-400 pl-3">+{tpl.tasks.length - 3} more tasks</p>
        )}
        {tpl.tasks.length === 0 && (
          <p className="text-[10px] text-gray-300 italic">No tasks defined</p>
        )}
      </div>

      <div className="pt-1 border-t border-gray-100 flex items-center justify-between">
        <span className="text-[10px] text-gray-400">{tpl.tasks.length} task{tpl.tasks.length !== 1 ? "s" : ""}</span>
        <Button size="sm" variant="outline" className="h-6 text-[10px]" onClick={() => onApply(tpl.id)} disabled={applying}>
          {applying ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Copy className="h-3 w-3 mr-1" />}
          Apply as IT Tasks
        </Button>
      </div>
    </div>
  )
}

// ─── EmptyState ───────────────────────────────────────────────────────────────

function EmptyState({ icon: Icon, heading, sub, onNew, newLabel }: {
  icon: React.ElementType; heading: string; sub: string; onNew: () => void; newLabel: string
}) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="p-5 rounded-full bg-gray-100 mb-4">
        <Icon className="h-10 w-10 text-gray-300" />
      </div>
      <p className="text-sm font-semibold text-gray-500">{heading}</p>
      <p className="text-xs text-gray-400 mt-1 mb-4">{sub}</p>
      <Button size="sm" variant="outline" onClick={onNew} className="gap-1.5">
        <Plus className="h-3.5 w-3.5" /> {newLabel}
      </Button>
    </div>
  )
}

// ─── CreateEditDialog ─────────────────────────────────────────────────────────

function CreateEditDialog({ mode, users, onClose, onSave }: {
  mode: Exclude<DialogMode, { type: "none" }>
  users: UserOpt[]
  onClose: () => void
  onSave: (data: SavePayload) => Promise<void>
}) {
  const isTemplate  = mode.type === "template"
  const editItem    = (mode.type === "plan" || mode.type === "project" || mode.type === "task") ? mode.item : undefined

  const [title,      setTitle]      = useState(editItem?.title            ?? "")
  const [desc,       setDesc]       = useState(editItem?.description      ?? "")
  const [priority,   setPriority]   = useState(editItem?.priority         ?? "medium")
  const [status,     setStatus]     = useState(editItem?.status           ?? "pending")
  const [dueDate,    setDueDate]    = useState(editItem?.due_date         ?? "")
  const [assignedTo, setAssignedTo] = useState(String(editItem?.assigned_to ?? editItem?.user?.id ?? ""))
  const [taskType,   setTaskType]   = useState(editItem?.task_type        ?? "it_support")
  const [tplTasks,   setTplTasks]   = useState<TemplateTask[]>([{ title: "", priority: "medium", description: "" }])
  const [saving,     setSaving]     = useState(false)
  const [err,        setErr]        = useState<string | null>(null)

  const titleLabel: Record<string, string> = {
    plan: editItem ? "Edit Plan" : "New Plan",
    project: editItem ? "Edit Project" : "New Project",
    task: editItem ? "Edit Task" : "New Task",
    template: "New Template",
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim() && !isTemplate) return
    setErr(null); setSaving(true)
    try {
      await onSave({
        mode:        mode.type,
        id:          editItem?.id,
        title:       title.trim(),
        description: desc.trim() || undefined,
        priority,
        status,
        due_date:    dueDate || undefined,
        assigned_to: assignedTo ? Number(assignedTo) : undefined,
        task_type:   mode.type === "plan" ? "it-plan" : mode.type === "project" ? "it-project" : taskType,
        tplTasks:    isTemplate ? tplTasks.filter(t => t.title.trim()) : undefined,
      })
      onClose()
    } catch (e: any) {
      setErr(e?.message ?? "Failed to save. Try again.")
    } finally { setSaving(false) }
  }

  function addTplTask() { setTplTasks(p => [...p, { title: "", priority: "medium", description: "" }]) }
  function removeTplTask(i: number) { setTplTasks(p => p.filter((_, j) => j !== i)) }
  function updateTplTask(i: number, f: keyof TemplateTask, v: string) {
    setTplTasks(p => p.map((t, j) => j === i ? { ...t, [f]: v } : t))
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-sm font-bold">{titleLabel[mode.type]}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3 mt-1">
          {/* Title / Name */}
          <div>
            <label className="text-[11px] font-medium text-gray-600 mb-1 block">
              {isTemplate ? "Template Name" : "Title"} <span className="text-red-500">*</span>
            </label>
            <Input
              autoFocus value={title} onChange={e => setTitle(e.target.value)}
              placeholder={isTemplate ? "e.g. New Employee Setup" : "Enter title…"}
              required className="h-8 text-xs"
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-[11px] font-medium text-gray-600 mb-1 block">Description</label>
            <Textarea
              value={desc} onChange={e => setDesc(e.target.value)}
              placeholder="Optional description…" rows={2} className="text-xs resize-none"
            />
          </div>

          {/* Task type (Tasks tab only) */}
          {mode.type === "task" && (
            <div>
              <label className="text-[11px] font-medium text-gray-600 mb-1 block">Type</label>
              <Select value={taskType} onValueChange={setTaskType}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {IT_TYPES.map(t => (
                    <SelectItem key={t.value} value={t.value} className="text-xs">{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Priority + Status */}
          {!isTemplate && (
            <div className="grid grid-cols-2 gap-2">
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
              <div>
                <label className="text-[11px] font-medium text-gray-600 mb-1 block">Status</label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(STATUS_CFG).map(([k, v]) => (
                      <SelectItem key={k} value={k} className="text-xs">{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Due date + Assignee */}
          {!isTemplate && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-medium text-gray-600 mb-1 block">Due Date</label>
                <input
                  type="date" value={dueDate} onChange={e => setDueDate(e.target.value)}
                  className="w-full h-8 rounded-md border border-gray-200 bg-white px-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-gray-600 mb-1 block">Assign To</label>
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
          )}

          {/* Template task builder */}
          {isTemplate && (
            <div>
              <label className="text-[11px] font-medium text-gray-600 mb-1.5 block">Tasks</label>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {tplTasks.map((t, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <Input
                      value={t.title}
                      onChange={e => updateTplTask(i, "title", e.target.value)}
                      placeholder={`Task ${i + 1}…`}
                      className="h-7 text-xs flex-1"
                    />
                    <Select value={t.priority} onValueChange={v => updateTplTask(i, "priority", v)}>
                      <SelectTrigger className="h-7 w-20 text-[10px] shrink-0"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(PRIORITY_CFG).map(([k, v]) => (
                          <SelectItem key={k} value={k} className="text-xs">{v.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <button
                      type="button" onClick={() => removeTplTask(i)}
                      className="p-1 rounded hover:bg-red-50 text-gray-300 hover:text-red-500 shrink-0"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button" onClick={addTplTask}
                className="mt-2 flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-700"
              >
                <Plus className="h-3 w-3" /> Add task
              </button>
            </div>
          )}

          {err && <p className="text-[11px] text-red-600">{err}</p>}

          <DialogFooter className="gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving || (!isTemplate && !title.trim())}>
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
              {editItem ? "Save Changes" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ─── Save payload type ────────────────────────────────────────────────────────

interface SavePayload {
  mode: string
  id?: number
  title: string
  description?: string
  priority: string
  status: string
  due_date?: string
  assigned_to?: number
  task_type: string
  tplTasks?: TemplateTask[]
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ITplanPage() {
  const { roles } = useAuth()

  const [tasks,      setTasks]      = useState<ITTask[]>([])
  const [templates,  setTemplates]  = useState<ITTemplate[]>([])
  const [users,      setUsers]      = useState<UserOpt[]>([])
  const [loading,    setLoading]    = useState(true)
  const [error,      setError]      = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const [tab,            setTab]            = useState<Tab>("plans")
  const [dialog,         setDialog]         = useState<DialogMode>({ type: "none" })
  const [alertDismissed, setAlertDismissed] = useState(false)
  const [applyingTpl,    setApplyingTpl]    = useState<number | null>(null)

  // ── Filters ──────────────────────────────────────────────────────────────
  const [search,         setSearch]         = useState("")
  const [statusFilter,   setStatusFilter]   = useState("all")
  const [priorityFilter, setPriorityFilter] = useState("all")
  const [typeFilter,     setTypeFilter]     = useState("all")

  // ── Load ─────────────────────────────────────────────────────────────────
  const load = useCallback(async (silent = false) => {
    if (!silent) setError(null)
    try {
      const [tasksRes, tplRes, usersRes] = await Promise.all([
        workApi.getAllTasks({ project: IT_PROJECT }),
        workApi.getTemplates().catch(() => ({ data: [] })),
        usersApi.getAll().catch(() => ({ data: [] })),
      ])
      setTasks((tasksRes as any)?.data ?? [])
      const rawTpls = (tplRes as any)?.data ?? (Array.isArray(tplRes) ? tplRes : [])
      setTemplates(rawTpls)
      setUsers(((usersRes as any)?.data ?? []).map((u: any) => ({ id: u.id, name: u.name })))
    } catch {
      if (!silent) setError("Unable to load data. Please refresh.")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useAutoRefresh(() => load(true), 30_000)

  // ── Derived ──────────────────────────────────────────────────────────────
  const plans    = useMemo(() => tasks.filter(t => t.task_type === "it-plan"),    [tasks])
  const projects = useMemo(() => tasks.filter(t => t.task_type === "it-project"), [tasks])
  const itTasks  = useMemo(
    () => tasks.filter(t => t.task_type !== "it-plan" && t.task_type !== "it-project"),
    [tasks],
  )

  function applyBaseFilters(list: ITTask[]) {
    const q = search.trim().toLowerCase()
    return list
      .filter(t => !q || t.title.toLowerCase().includes(q) || (t.description ?? "").toLowerCase().includes(q))
      .filter(t => statusFilter   === "all" || t.status   === statusFilter)
      .filter(t => priorityFilter === "all" || t.priority === priorityFilter)
  }

  const visiblePlans    = useMemo(() => applyBaseFilters(plans),    [plans,    search, statusFilter, priorityFilter])
  const visibleProjects = useMemo(() => applyBaseFilters(projects), [projects, search, statusFilter, priorityFilter])
  const visibleTasks    = useMemo(
    () => applyBaseFilters(itTasks).filter(t => typeFilter === "all" || t.task_type === typeFilter),
    [itTasks, search, statusFilter, priorityFilter, typeFilter],
  )

  const allTracked = useMemo(() => [...plans, ...projects, ...itTasks], [plans, projects, itTasks])

  // ── CRUD ─────────────────────────────────────────────────────────────────
  async function handleSave(data: SavePayload) {
    if (data.mode === "template") {
      const created = await workApi.createTemplate({
        name:        data.title,
        description: data.description,
        tasks:       data.tplTasks ?? [],
      }) as any
      setTemplates(prev => [...prev, created?.data ?? created])
      return
    }

    const payload: any = {
      title:       data.title,
      description: data.description,
      project:     IT_PROJECT,
      task_type:   data.task_type,
      priority:    data.priority,
      status:      data.status,
      ...(data.due_date    ? { due_date:    data.due_date }    : {}),
      ...(data.assigned_to ? { assigned_to: data.assigned_to } : {}),
    }

    if (data.id) {
      await workApi.updateWorkTask(data.id, payload)
      setTasks(prev => prev.map(t => t.id === data.id ? { ...t, ...payload } : t))
    } else {
      const created = await workApi.createWorkTask(payload) as any
      const newItem: ITTask = { ...payload, id: created?.data?.id ?? created?.id ?? Date.now(), ...created?.data }
      setTasks(prev => [...prev, newItem])
    }
  }

  async function handleDelete(id: number) {
    await workApi.deleteWorkTask(id)
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  async function handleStatusChange(id: number, status: string) {
    await workApi.updateWorkTask(id, { status })
    setTasks(prev => prev.map(t => t.id === id ? { ...t, status } : t))
  }

  async function handleDeleteTemplate(id: number) {
    await workApi.deleteTemplate(id)
    setTemplates(prev => prev.filter(t => t.id !== id))
  }

  async function handleApplyTemplate(id: number) {
    const tpl = templates.find(t => t.id === id)
    if (!tpl?.tasks.length) return
    setApplyingTpl(id)
    try {
      const results = await Promise.all(
        tpl.tasks.map(t =>
          workApi.createWorkTask({
            title:       t.title,
            description: t.description || undefined,
            project:     IT_PROJECT,
            task_type:   "it_support",
            priority:    t.priority ?? "medium",
            status:      "pending",
          }),
        ),
      )
      const newTasks = results.map((r: any) => r?.data ?? r).filter(Boolean)
      setTasks(prev => [...prev, ...newTasks])
    } finally { setApplyingTpl(null) }
  }

  const hasFilters = search || statusFilter !== "all" || priorityFilter !== "all" || typeFilter !== "all"

  // ── Tab config ────────────────────────────────────────────────────────────
  const TABS: { key: Tab; label: string; icon: React.ElementType; count: number }[] = [
    { key: "plans",     label: "Plans",     icon: ListChecks, count: plans.length    },
    { key: "projects",  label: "Projects",  icon: FolderOpen, count: projects.length },
    { key: "tasks",     label: "Tasks",     icon: Layers,     count: itTasks.length  },
    { key: "templates", label: "Templates", icon: FileText,   count: templates.length },
  ]

  const newBtnLabel: Record<Tab, string> = {
    plans: "New Plan", projects: "New Project", tasks: "New Task", templates: "New Template",
  }
  const openDialog: Record<Tab, DialogMode> = {
    plans:     { type: "plan" },
    projects:  { type: "project" },
    tasks:     { type: "task" },
    templates: { type: "template" },
  }

  // ── Render ────────────────────────────────────────────────────────────────
  if (loading) return <PageSkeleton />

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#F8FAFC]">

      {/* ── Header ────────────────────────────────────────────────────────── */}
      <div className="px-5 py-3 border-b border-gray-200 bg-white flex-shrink-0">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-1.5 rounded-lg bg-blue-600">
              <Layers className="h-4 w-4 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-gray-900 leading-tight">IT Planning Hub</h1>
              <p className="text-[10px] text-gray-400">{format(new Date(), "EEEE, MMMM d, yyyy")}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {error && (
              <span className="text-[10px] text-red-600 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" />{error}
              </span>
            )}
            <button
              onClick={() => { setRefreshing(true); load() }}
              disabled={refreshing}
              className="flex items-center gap-1 text-[11px] text-gray-500 hover:text-gray-700 px-2.5 py-1.5 rounded-lg border border-gray-200 hover:border-gray-300 bg-white transition-all"
            >
              <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <Button size="sm" onClick={() => setDialog(openDialog[tab])} className="h-8 text-xs gap-1.5">
              <Plus className="h-3.5 w-3.5" />
              {newBtnLabel[tab]}
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 mt-3">
          {TABS.map(({ key, label, icon: Icon, count }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                tab === key
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-gray-500 hover:bg-gray-100 hover:text-gray-700"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
              {count > 0 && (
                <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                  tab === key ? "bg-blue-500 text-white" : "bg-gray-200 text-gray-600"
                }`}>{count}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ── Alert Banner ──────────────────────────────────────────────────── */}
      {!alertDismissed && (
        <AlertBanner items={allTracked} onDismiss={() => setAlertDismissed(true)} />
      )}

      {/* ── Filter Bar (Plans / Projects / Tasks only) ─────────────────── */}
      {tab !== "templates" && (
        <div className="px-5 py-2.5 border-b border-gray-100 bg-white flex-shrink-0 flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
            <Input
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search…" className="pl-8 h-8 text-xs bg-gray-50"
            />
          </div>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-8 w-36 text-xs"><SelectValue placeholder="All Statuses" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">All Statuses</SelectItem>
              {Object.entries(STATUS_CFG).map(([k, v]) => (
                <SelectItem key={k} value={k} className="text-xs">{v.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="h-8 w-32 text-xs"><SelectValue placeholder="All Priorities" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">All Priorities</SelectItem>
              {Object.entries(PRIORITY_CFG).map(([k, v]) => (
                <SelectItem key={k} value={k} className="text-xs">{v.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {tab === "tasks" && (
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="h-8 w-40 text-xs"><SelectValue placeholder="All Types" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">All Types</SelectItem>
                {IT_TYPES.map(t => (
                  <SelectItem key={t.value} value={t.value} className="text-xs">{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {hasFilters && (
            <button
              onClick={() => { setSearch(""); setStatusFilter("all"); setPriorityFilter("all"); setTypeFilter("all") }}
              className="flex items-center gap-1 text-[11px] text-gray-400 hover:text-gray-600 px-2 py-1 rounded border border-gray-200 hover:border-gray-300 transition-colors"
            >
              <X className="h-3 w-3" /> Clear
            </button>
          )}
        </div>
      )}

      {/* ── Content ───────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto px-5 py-4">

        {/* Plans */}
        {tab === "plans" && (
          visiblePlans.length === 0 ? (
            <EmptyState
              icon={ListChecks}
              heading={plans.length === 0 ? "No plans yet" : "No plans match filters"}
              sub={plans.length === 0 ? "Create your first IT plan to get started." : "Try adjusting your search or filters."}
              onNew={() => setDialog({ type: "plan" })}
              newLabel="New Plan"
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {visiblePlans.map(item => (
                <ItemCard
                  key={item.id} item={item}
                  onEdit={() => setDialog({ type: "plan", item })}
                  onDelete={handleDelete}
                  onStatusChange={handleStatusChange}
                />
              ))}
            </div>
          )
        )}

        {/* Projects */}
        {tab === "projects" && (
          visibleProjects.length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              heading={projects.length === 0 ? "No projects yet" : "No projects match filters"}
              sub={projects.length === 0 ? "Create an IT project to organize related work items." : "Try adjusting your search or filters."}
              onNew={() => setDialog({ type: "project" })}
              newLabel="New Project"
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {visibleProjects.map(item => (
                <ItemCard
                  key={item.id} item={item}
                  onEdit={() => setDialog({ type: "project", item })}
                  onDelete={handleDelete}
                  onStatusChange={handleStatusChange}
                />
              ))}
            </div>
          )
        )}

        {/* Tasks */}
        {tab === "tasks" && (
          visibleTasks.length === 0 ? (
            <EmptyState
              icon={Layers}
              heading={itTasks.length === 0 ? "No tasks yet" : "No tasks match filters"}
              sub={itTasks.length === 0 ? "Create IT tasks to track work items." : "Try adjusting your search or filters."}
              onNew={() => setDialog({ type: "task" })}
              newLabel="New Task"
            />
          ) : (
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="grid grid-cols-[1fr_auto_auto_auto_auto_auto] items-center gap-3 px-4 py-2 border-b border-gray-100 bg-gray-50/80">
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Title</span>
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide hidden sm:block">Type</span>
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Priority</span>
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide hidden md:block">Assignee</span>
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Due</span>
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Actions</span>
              </div>
              {visibleTasks.map(item => (
                <TaskRow
                  key={item.id} item={item}
                  onEdit={() => setDialog({ type: "task", item })}
                  onDelete={handleDelete}
                  onStatusChange={handleStatusChange}
                />
              ))}
            </div>
          )
        )}

        {/* Templates */}
        {tab === "templates" && (
          templates.length === 0 ? (
            <EmptyState
              icon={FileText}
              heading="No templates yet"
              sub="Create reusable templates to quickly set up IT tasks."
              onNew={() => setDialog({ type: "template" })}
              newLabel="New Template"
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {templates.map(tpl => (
                <TemplateCard
                  key={tpl.id} tpl={tpl}
                  onApply={handleApplyTemplate}
                  onDelete={handleDeleteTemplate}
                  applying={applyingTpl === tpl.id}
                />
              ))}
            </div>
          )
        )}
      </div>

      {/* ── Dialog ────────────────────────────────────────────────────────── */}
      {dialog.type !== "none" && (
        <CreateEditDialog
          mode={dialog as Exclude<DialogMode, { type: "none" }>}
          users={users}
          onClose={() => setDialog({ type: "none" })}
          onSave={handleSave}
        />
      )}
    </div>
  )
}
