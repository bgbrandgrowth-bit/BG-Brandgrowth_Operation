"use client"

import { useState, useCallback, useEffect, useMemo } from "react"
import { useParams, useRouter } from "next/navigation"
import { workApi } from "@/lib/work-api"
import { DEV_AI_PROJECT, TASK_TYPES, devAiApi, AI_TOOLS, type DevTask, type DevSubtask, type AiTool } from "@/lib/dev-ai-api"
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
  AlertTriangle, ArrowLeft, CheckCircle2, ChevronDown, ChevronRight,
  Code2, FileText, Flag, FolderOpen, Layers, Loader2, Milestone,
  MoreHorizontal, Pencil, Plus, RefreshCw, StickyNote, Sparkles, Trash2, X,
} from "lucide-react"
import { format, isPast, parseISO, startOfDay } from "date-fns"
import { getInitials } from "@/lib/utils"
import Link from "next/link"

// ─── Config ───────────────────────────────────────────────────────────────────

const PRIORITY_CFG = {
  urgent: { label: "Urgent", bar: "bg-red-500",    tag: "bg-red-50 text-red-600 ring-1 ring-red-200"         },
  high:   { label: "High",   bar: "bg-orange-500", tag: "bg-orange-50 text-orange-700 ring-1 ring-orange-200" },
  medium: { label: "Medium", bar: "bg-yellow-400", tag: "bg-yellow-50 text-yellow-700 ring-1 ring-yellow-200" },
  low:    { label: "Low",    bar: "bg-slate-300",  tag: "bg-slate-100 text-slate-500 ring-1 ring-slate-200"   },
} as const

const STATUS_CFG = {
  planning:     { label: "Planning",     cls: "bg-slate-100 text-slate-600",   next: "pending"      },
  pending:      { label: "Active",       cls: "bg-blue-50 text-blue-700",      next: "in-progress"  },
  "in-progress":{ label: "In Progress",  cls: "bg-amber-50 text-amber-700",    next: "review"       },
  review:       { label: "Review",       cls: "bg-violet-50 text-violet-700",  next: "completed"    },
  completed:    { label: "Completed",    cls: "bg-emerald-50 text-emerald-700",next: null           },
  cancelled:    { label: "Cancelled",    cls: "bg-gray-100 text-gray-500",     next: null           },
} as const

const TABS = [
  { key: "milestones", label: "Milestones",  icon: Milestone   },
  { key: "tasks",      label: "Tasks",        icon: Layers      },
  { key: "notes",      label: "Notes",        icon: StickyNote  },
  { key: "ai",         label: "AI Assist",    icon: Sparkles    },
] as const
type Tab = (typeof TABS)[number]["key"]

const PROJECT_TYPES = [
  { value: "feature",           label: "Feature Development" },
  { value: "infra",             label: "Infrastructure"      },
  { value: "ai-implementation", label: "AI Implementation"   },
  { value: "research",          label: "Research Project"    },
  { value: "bugfix",            label: "Bug Fix Sprint"      },
  { value: "migration",         label: "Migration"           },
]

const TECH_TAGS = [
  "React", "Next.js", "Laravel", "PHP", "Python", "TypeScript", "Node.js",
  "AI/ML", "OpenAI", "PostgreSQL", "MySQL", "Docker", "Redis", "REST API", "GraphQL",
]

function fmtDate(d?: string | null) {
  if (!d) return null
  try { return format(parseISO(d), "MMM d, yyyy") } catch { return d }
}

function isOverdue(d?: string | null, status?: string) {
  if (!d || status === "completed" || status === "cancelled") return false
  try { return isPast(startOfDay(parseISO(d))) } catch { return false }
}

// ─── Subtask row ─────────────────────────────────────────────────────────────

function SubtaskRow({ parentId, sub, onToggle, onDelete }: {
  parentId: number
  sub: DevSubtask
  onToggle: (s: DevSubtask) => void
  onDelete: (s: DevSubtask) => void
}) {
  return (
    <div className="flex items-center gap-2 py-1.5 pl-8 border-t border-gray-100 group/sub">
      <button
        onClick={() => onToggle(sub)}
        className={`flex-shrink-0 w-4 h-4 rounded border-2 flex items-center justify-center transition-all ${
          sub.status === "completed" || sub.completed
            ? "bg-emerald-500 border-emerald-500"
            : "border-gray-300 hover:border-indigo-400"
        }`}
      >
        {(sub.status === "completed" || sub.completed) && (
          <CheckCircle2 className="h-3 w-3 text-white" />
        )}
      </button>
      <span className={`text-[11px] flex-1 ${(sub.status === "completed" || sub.completed) ? "line-through text-gray-400" : "text-gray-700"}`}>
        {sub.title}
      </span>
      <button onClick={() => onDelete(sub)} className="opacity-0 group-hover/sub:opacity-100 p-0.5 rounded hover:bg-red-50 text-gray-300 hover:text-red-500 transition-all">
        <X className="h-3 w-3" />
      </button>
    </div>
  )
}

// ─── Task Row ─────────────────────────────────────────────────────────────────

function TaskRow({ task, users, onUpdate, onDelete, onAddSubtask, onToggleSubtask, onDeleteSubtask }: {
  task: DevTask
  users: { id: number; name: string }[]
  onUpdate: (id: number, changes: Partial<DevTask>) => void
  onDelete: (id: number) => void
  onAddSubtask: (taskId: number, title: string) => void
  onToggleSubtask: (parentId: number, sub: DevSubtask) => void
  onDeleteSubtask: (parentId: number, sub: DevSubtask) => void
}) {
  const [expanded,   setExpanded]   = useState(false)
  const [addingSubtask, setAddingSubtask] = useState(false)
  const [subTitle,   setSubTitle]   = useState("")
  const [savingSub,  setSavingSub]  = useState(false)

  const priority = PRIORITY_CFG[task.priority as keyof typeof PRIORITY_CFG] ?? PRIORITY_CFG.medium
  const status   = STATUS_CFG[task.status   as keyof typeof STATUS_CFG]   ?? STATUS_CFG.pending
  const overdue  = isOverdue(task.due_date, task.status)

  const subtasks = task.subtasks ?? []
  const completedSubs = subtasks.filter(s => s.status === "completed" || s.completed).length

  async function saveSubtask() {
    if (!subTitle.trim()) return
    setSavingSub(true)
    try {
      await onAddSubtask(task.id, subTitle.trim())
      setSubTitle(""); setAddingSubtask(false)
    } finally { setSavingSub(false) }
  }

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
      {/* Priority line */}
      <div className={`h-0.5 w-full ${priority.bar}`} />

      <div className="flex items-start gap-2 p-3">
        {/* Expand toggle */}
        <button onClick={() => setExpanded(!expanded)} className="mt-0.5 text-gray-400 hover:text-gray-600 shrink-0">
          {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </button>

        {/* Main content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12px] font-semibold text-gray-800 leading-snug">{task.title}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-semibold ${priority.tag}`}>{priority.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 mt-1.5 flex-wrap">
            {/* Status select */}
            <Select value={task.status} onValueChange={v => onUpdate(task.id, { status: v })}>
              <SelectTrigger className={`h-5 text-[10px] px-1.5 py-0 border-0 gap-0.5 ${status.cls}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(STATUS_CFG).map(([k, v]) => (
                  <SelectItem key={k} value={k} className="text-xs">{v.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Subtask badge */}
            {subtasks.length > 0 && (
              <span className="text-[9px] text-gray-400">{completedSubs}/{subtasks.length} subtasks</span>
            )}

            {/* Due */}
            {task.due_date && (
              <span className={`text-[10px] flex items-center gap-0.5 ${overdue ? "text-red-500 font-semibold" : "text-gray-400"}`}>
                {overdue && <AlertTriangle className="h-3 w-3" />}
                {fmtDate(task.due_date)}
              </span>
            )}

            {/* Assignee */}
            {(task.assigned_to_name ?? task.user?.name) && (
              <span className="flex items-center gap-1 ml-auto">
                <div className="w-4 h-4 rounded-full bg-indigo-100 flex items-center justify-center text-[8px] font-bold text-indigo-700">
                  {getInitials(task.assigned_to_name ?? task.user?.name ?? "?")}
                </div>
                <span className="text-[10px] text-gray-400">{task.assigned_to_name ?? task.user?.name}</span>
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <button onClick={() => onDelete(task.id)} className="p-1 rounded hover:bg-red-50 text-gray-300 hover:text-red-500 transition-colors shrink-0">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Expanded subtasks */}
      {expanded && (
        <div className="border-t border-gray-100">
          {subtasks.map(sub => (
            <SubtaskRow
              key={sub.id}
              parentId={task.id}
              sub={sub}
              onToggle={s => onToggleSubtask(task.id, s)}
              onDelete={s => onDeleteSubtask(task.id, s)}
            />
          ))}

          {addingSubtask ? (
            <div className="flex items-center gap-2 px-4 py-2 border-t border-gray-100 pl-8">
              <Input autoFocus value={subTitle} onChange={e => setSubTitle(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") saveSubtask(); if (e.key === "Escape") setAddingSubtask(false) }}
                placeholder="Subtask title…" className="h-6 text-[11px] flex-1" />
              <Button size="sm" onClick={saveSubtask} disabled={savingSub || !subTitle.trim()} className="h-6 text-[10px] px-2">
                {savingSub ? <Loader2 className="h-3 w-3 animate-spin" /> : "Add"}
              </Button>
              <button onClick={() => setAddingSubtask(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button onClick={() => setAddingSubtask(true)}
              className="w-full text-left flex items-center gap-1.5 px-8 py-2 text-[10px] text-gray-400 hover:text-indigo-600 hover:bg-indigo-50/50 transition-colors border-t border-gray-100">
              <Plus className="h-3 w-3" /> Add subtask
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Milestone Card ───────────────────────────────────────────────────────────

function MilestoneCard({ milestone, tasks, onUpdate, onDelete }: {
  milestone: DevTask
  tasks: DevTask[]
  onUpdate: (id: number, changes: Partial<DevTask>) => void
  onDelete: (id: number) => void
}) {
  const linkedTasks = tasks.filter(t => {
    try { return JSON.parse(t.description ?? "{}").milestone_id === milestone.id } catch { return false }
  })
  const completedTasks = linkedTasks.filter(t => t.status === "completed").length
  const pct = linkedTasks.length ? Math.round((completedTasks / linkedTasks.length) * 100) : 0
  const overdue = isOverdue(milestone.due_date, milestone.status)
  const isComplete = milestone.status === "completed"

  return (
    <div className={`bg-white border rounded-xl p-4 space-y-3 ${isComplete ? "border-emerald-200 bg-emerald-50/20" : "border-gray-200"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => onUpdate(milestone.id, { status: isComplete ? "in-progress" : "completed" })}
            className={`shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
              isComplete ? "bg-emerald-500 border-emerald-500" : "border-gray-300 hover:border-indigo-400"
            }`}
          >
            {isComplete && <CheckCircle2 className="h-3.5 w-3.5 text-white" />}
          </button>
          <span className={`text-[13px] font-bold leading-snug ${isComplete ? "line-through text-gray-400" : "text-gray-900"}`}>
            {milestone.title}
          </span>
        </div>
        <button onClick={() => onDelete(milestone.id)} className="p-1 rounded hover:bg-red-50 text-gray-300 hover:text-red-400 transition-colors shrink-0">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Progress */}
      {linkedTasks.length > 0 && (
        <div>
          <div className="flex items-center justify-between text-[10px] text-gray-400 mb-1">
            <span>{completedTasks}/{linkedTasks.length} tasks done</span>
            <span>{pct}%</span>
          </div>
          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      <div className="flex items-center gap-3 text-[10px] text-gray-400">
        {milestone.due_date && (
          <span className={`flex items-center gap-0.5 ${overdue ? "text-red-500 font-semibold" : ""}`}>
            {overdue && <AlertTriangle className="h-3 w-3" />}
            {fmtDate(milestone.due_date)}
          </span>
        )}
        <Select value={milestone.status} onValueChange={v => onUpdate(milestone.id, { status: v })}>
          <SelectTrigger className="h-5 text-[10px] px-1.5 py-0 border border-gray-200 gap-0.5 w-auto ml-auto">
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
  )
}

// ─── Note Card ────────────────────────────────────────────────────────────────

function NoteCard({ note, onUpdate, onDelete }: {
  note: DevTask
  onUpdate: (id: number, changes: Partial<DevTask>) => void
  onDelete: (id: number) => void
}) {
  const [editing, setEditing] = useState(false)
  const [body, setBody] = useState("")
  const [saving, setSaving] = useState(false)

  let noteMeta = { body: "", pinned: false }
  try { noteMeta = JSON.parse(note.description ?? "{}") } catch { noteMeta.body = note.description ?? "" }

  function startEdit() { setBody(noteMeta.body); setEditing(true) }

  async function saveEdit() {
    setSaving(true)
    try {
      const newMeta = JSON.stringify({ ...noteMeta, body })
      await onUpdate(note.id, { description: newMeta })
      setEditing(false)
    } finally { setSaving(false) }
  }

  async function togglePin() {
    const newMeta = JSON.stringify({ ...noteMeta, pinned: !noteMeta.pinned })
    onUpdate(note.id, { description: newMeta })
  }

  return (
    <div className={`bg-white border rounded-xl p-4 space-y-2 group ${noteMeta.pinned ? "border-amber-300 ring-1 ring-amber-100" : "border-gray-200"}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <StickyNote className={`h-3.5 w-3.5 ${noteMeta.pinned ? "text-amber-500" : "text-gray-400"}`} />
          <h4 className="text-[12px] font-semibold text-gray-800">{note.title}</h4>
          {noteMeta.pinned && <span className="text-[9px] bg-amber-50 text-amber-600 px-1.5 py-0.5 rounded-full font-medium">Pinned</span>}
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button onClick={togglePin} className="p-1 rounded hover:bg-amber-50 text-gray-300 hover:text-amber-500 transition-colors" title="Pin note">
            <Flag className="h-3 w-3" />
          </button>
          <button onClick={startEdit} className="p-1 rounded hover:bg-indigo-50 text-gray-300 hover:text-indigo-500 transition-colors">
            <Pencil className="h-3 w-3" />
          </button>
          <button onClick={() => onDelete(note.id)} className="p-1 rounded hover:bg-red-50 text-gray-300 hover:text-red-500 transition-colors">
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {editing ? (
        <div className="space-y-2">
          <Textarea autoFocus value={body} onChange={e => setBody(e.target.value)}
            rows={4} className="text-xs resize-none" />
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={saveEdit} disabled={saving} className="h-6 text-[10px] px-2.5">
              {saving && <Loader2 className="h-3 w-3 animate-spin mr-1" />} Save
            </Button>
            <button onClick={() => setEditing(false)} className="text-[11px] text-gray-400 hover:text-gray-600">Cancel</button>
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-gray-600 leading-relaxed whitespace-pre-wrap">
          {noteMeta.body || <span className="text-gray-300 italic">No content yet. Click edit to add.</span>}
        </p>
      )}

      <p className="text-[9px] text-gray-300">{fmtDate(note.created_at)}</p>
    </div>
  )
}

// ─── AI Assist Panel ──────────────────────────────────────────────────────────

function AiAssistPanel({ project }: { project: DevTask }) {
  const [selectedTool, setSelectedTool] = useState<AiTool>("task-breakdown")
  const [context,      setContext]      = useState("")
  const [result,       setResult]       = useState<string | null>(null)
  const [loading,      setLoading]      = useState(false)
  const [err,          setErr]          = useState<string | null>(null)

  const tool = AI_TOOLS.find(t => t.key === selectedTool)!

  // Build project context automatically
  let projectType = ""; let techTags: string[] = []
  try {
    const meta = JSON.parse(project.description ?? "{}")
    projectType = meta.project_type ?? ""
    techTags    = meta.tech_tags ?? []
  } catch {}
  const projectContext = `Project: ${project.title}. Type: ${projectType}. Stack: ${techTags.join(", ")}. Status: ${project.status}.`

  async function runPrompt() {
    if (!context.trim()) return
    setErr(null); setLoading(true); setResult(null)
    try {
      const res = await devAiApi.prompt(selectedTool, context, projectContext)
      setResult(res.result)
    } catch (e: any) {
      setErr(e?.message ?? "AI request failed. Please try again.")
    } finally { setLoading(false) }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Tool grid */}
      <div className="lg:col-span-1 space-y-2">
        <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">AI Tools</p>
        {AI_TOOLS.map(t => (
          <button
            key={t.key}
            onClick={() => { setSelectedTool(t.key); setResult(null); setErr(null) }}
            className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all ${
              selectedTool === t.key
                ? "border-indigo-400 bg-indigo-50 shadow-sm"
                : "border-gray-200 bg-white hover:border-indigo-200 hover:bg-indigo-50/30"
            }`}
          >
            <p className="text-[12px] font-semibold text-gray-800">{t.label}</p>
            <p className="text-[10px] text-gray-400 mt-0.5 leading-relaxed">{t.description}</p>
          </button>
        ))}
      </div>

      {/* Prompt area */}
      <div className="lg:col-span-2 space-y-3">
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            <p className="text-[12px] font-bold text-gray-800">{tool.label}</p>
          </div>

          <div className="bg-indigo-50/60 border border-indigo-100 rounded-lg px-3 py-2">
            <p className="text-[10px] text-indigo-600 font-medium mb-0.5">Project Context (auto-injected)</p>
            <p className="text-[10px] text-indigo-500">{projectContext}</p>
          </div>

          <Textarea
            value={context}
            onChange={e => setContext(e.target.value)}
            placeholder={tool.placeholder}
            rows={5}
            className="text-xs resize-none"
          />

          <Button onClick={runPrompt} disabled={loading || !context.trim()} className="w-full gap-2 bg-indigo-600 hover:bg-indigo-700">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? "Generating…" : "Run AI Tool"}
          </Button>
        </div>

        {/* Result */}
        {(result || err) && (
          <div className={`border rounded-xl p-4 ${err ? "border-red-200 bg-red-50" : "border-gray-200 bg-white"}`}>
            {err
              ? <p className="text-xs text-red-600">{err}</p>
              : (
                <div>
                  <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide mb-2">Result</p>
                  <pre className="text-[11px] text-gray-700 whitespace-pre-wrap leading-relaxed font-sans">{result}</pre>
                </div>
              )
            }
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Create Item Dialog ───────────────────────────────────────────────────────

function CreateItemDialog({ type, projectId, milestones, users, onClose, onCreated }: {
  type: "milestone" | "task" | "note"
  projectId: number
  milestones: DevTask[]
  users: { id: number; name: string }[]
  onClose: () => void
  onCreated: (task: DevTask) => void
}) {
  const { user } = useAuth()
  const [title,       setTitle]       = useState("")
  const [body,        setBody]        = useState("")
  const [priority,    setPriority]    = useState("medium")
  const [status,      setStatus]      = useState("pending")
  const [dueDate,     setDueDate]     = useState("")
  const [assignedTo,  setAssignedTo]  = useState(String(user?.id ?? ""))
  const [milestoneId, setMilestoneId] = useState("none")
  const [saving,      setSaving]      = useState(false)
  const [err,         setErr]         = useState<string | null>(null)

  const typeLabel = type === "milestone" ? "Milestone" : type === "task" ? "Task" : "Note"
  const taskType  = type === "milestone" ? TASK_TYPES.MILESTONE : type === "note" ? TASK_TYPES.NOTE : TASK_TYPES.TASK

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setErr(null); setSaving(true)
    try {
      let description: string
      if (type === "note") {
        description = JSON.stringify({ body, pinned: false, project_id: projectId })
      } else {
        const meta: Record<string, any> = { project_id: projectId }
        if (milestoneId !== "none") meta.milestone_id = Number(milestoneId)
        if (body) meta.notes = body
        description = JSON.stringify(meta)
      }

      const created = await workApi.createWorkTask({
        title:            title.trim(),
        description,
        project:          DEV_AI_PROJECT,
        task_type:        taskType,
        priority:         type !== "note" ? priority : "low",
        status:           type !== "note" ? status   : "pending",
        ...(dueDate    && type !== "note" ? { due_date: dueDate }           : {}),
        ...(assignedTo && type !== "note" ? { assigned_to: Number(assignedTo) } : {}),
      }) as any
      onCreated(created?.data ?? created)
    } catch (e: any) {
      setErr(e?.message ?? `Failed to create ${typeLabel.toLowerCase()}.`)
    } finally { setSaving(false) }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-sm font-bold">New {typeLabel}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3 mt-1">
          <div>
            <label className="text-[11px] font-medium text-gray-600 mb-1 block">{typeLabel} Name <span className="text-red-500">*</span></label>
            <Input autoFocus value={title} onChange={e => setTitle(e.target.value)}
              placeholder={type === "note" ? "Note title…" : `${typeLabel} name…`} className="h-8 text-xs" required />
          </div>

          {type === "note" && (
            <div>
              <label className="text-[11px] font-medium text-gray-600 mb-1 block">Content</label>
              <Textarea value={body} onChange={e => setBody(e.target.value)} rows={4} className="text-xs resize-none" placeholder="Note content…" />
            </div>
          )}

          {type !== "note" && (
            <>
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
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-medium text-gray-600 mb-1 block">Due Date</label>
                  <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)}
                    className="w-full h-8 rounded-md border border-gray-200 bg-white px-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-gray-600 mb-1 block">Assignee</label>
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
              {type === "task" && milestones.length > 0 && (
                <div>
                  <label className="text-[11px] font-medium text-gray-600 mb-1 block">Milestone</label>
                  <Select value={milestoneId} onValueChange={setMilestoneId}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="No milestone" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none" className="text-xs">No milestone</SelectItem>
                      {milestones.map(m => (
                        <SelectItem key={m.id} value={String(m.id)} className="text-xs">{m.title}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </>
          )}

          {err && <p className="text-[11px] text-red-600">{err}</p>}
          <DialogFooter className="gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving || !title.trim()}>
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
              Create {typeLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ─── Edit Project Dialog ─────────────────────────────────────────────────────

function EditProjectDialog({ project, users, onClose, onSaved }: {
  project: DevTask
  users: { id: number; name: string }[]
  onClose: () => void
  onSaved: (changes: Partial<DevTask>) => void
}) {
  const { user } = useAuth()

  let meta: { project_type?: string; tech_tags?: string[]; description?: string } = {}
  try { meta = JSON.parse(project.description ?? "{}") } catch {}

  const [name,        setName]        = useState(project.title)
  const [description, setDescription] = useState(meta.description ?? "")
  const [projectType, setProjectType] = useState(meta.project_type ?? "feature")
  const [priority,    setPriority]    = useState(project.priority)
  const [status,      setStatus]      = useState(project.status)
  const [dueDate,     setDueDate]     = useState(project.due_date?.slice(0, 10) ?? "")
  const [assignedTo,  setAssignedTo]  = useState(
    String(project.assigned_to ?? project.user?.id ?? user?.id ?? "")
  )
  const [techTags,    setTechTags]    = useState<string[]>(meta.tech_tags ?? [])
  const [saving,      setSaving]      = useState(false)
  const [err,         setErr]         = useState<string | null>(null)

  function toggleTag(tag: string) {
    setTechTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag])
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setErr(null); setSaving(true)
    try {
      const newDescription = JSON.stringify({ project_type: projectType, tech_tags: techTags, description })
      await workApi.updateWorkTask(project.id, {
        title:       name.trim(),
        description: newDescription,
        priority,
        status,
        due_date:    dueDate || undefined,
        ...(assignedTo ? { user_id: Number(assignedTo) } : {}),
      } as any)
      onSaved({
        title:       name.trim(),
        description: newDescription,
        priority,
        status,
        due_date:    dueDate || undefined,
      })
    } catch (e: any) {
      setErr(e?.message ?? "Failed to save changes.")
    } finally { setSaving(false) }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-sm font-bold flex items-center gap-2">
            <div className="p-1 rounded bg-indigo-100"><Pencil className="h-3.5 w-3.5 text-indigo-600" /></div>
            Edit Project
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 mt-1">
          <div>
            <label className="text-[11px] font-medium text-gray-600 mb-1 block">Project Name <span className="text-red-500">*</span></label>
            <Input autoFocus value={name} onChange={e => setName(e.target.value)}
              placeholder="Project name" className="h-8 text-xs" required />
          </div>

          <div>
            <label className="text-[11px] font-medium text-gray-600 mb-1 block">Description</label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)}
              placeholder="What does this project do?" rows={2} className="text-xs resize-none" />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-medium text-gray-600 mb-1 block">Type</label>
              <Select value={projectType} onValueChange={setProjectType}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PROJECT_TYPES.map(t => (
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
            <div>
              <label className="text-[11px] font-medium text-gray-600 mb-1 block">Target Date</label>
              <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)}
                className="w-full h-8 rounded-md border border-gray-200 bg-white px-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400" />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-medium text-gray-600 mb-1 block">Lead / Owner</label>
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

          <div>
            <label className="text-[11px] font-medium text-gray-600 mb-1.5 block">Tech Stack</label>
            <div className="flex flex-wrap gap-1.5">
              {TECH_TAGS.map(tag => (
                <button key={tag} type="button" onClick={() => toggleTag(tag)}
                  className={`text-[10px] px-2 py-0.5 rounded-full border transition-all font-medium ${
                    techTags.includes(tag)
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-gray-500 border-gray-200 hover:border-indigo-300 hover:text-indigo-600"
                  }`}>
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {err && <p className="text-[11px] text-red-600">{err}</p>}

          <DialogFooter className="gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving || !name.trim()}>
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ProjectDetailPage() {
  const params    = useParams()
  const router    = useRouter()
  const projectId = Number(params.id)

  const [allTasks,   setAllTasks]   = useState<DevTask[]>([])
  const [users,      setUsers]      = useState<{ id: number; name: string }[]>([])
  const [loading,    setLoading]    = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error,      setError]      = useState<string | null>(null)
  const [activeTab,  setActiveTab]  = useState<Tab>("milestones")
  const [creating,   setCreating]   = useState<"milestone" | "task" | "note" | null>(null)
  const [showEdit,   setShowEdit]   = useState(false)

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
      if (!silent) setError("Unable to load project data.")
    } finally { setLoading(false); setRefreshing(false) }
  }, [])

  useEffect(() => { load() }, [load])
  useAutoRefresh(() => load(true), 30_000)

  const project = useMemo(() => allTasks.find(t => t.id === projectId && t.task_type === TASK_TYPES.PROJECT), [allTasks, projectId])

  const milestones = useMemo(() =>
    allTasks.filter(t => {
      if (t.task_type !== TASK_TYPES.MILESTONE) return false
      try { return JSON.parse(t.description ?? "{}").project_id === projectId } catch { return false }
    }), [allTasks, projectId])

  const tasks = useMemo(() =>
    allTasks.filter(t => {
      if (t.task_type !== TASK_TYPES.TASK && t.task_type !== TASK_TYPES.AI_TASK) return false
      try { return JSON.parse(t.description ?? "{}").project_id === projectId } catch { return false }
    }), [allTasks, projectId])

  const notes = useMemo(() =>
    allTasks.filter(t => {
      if (t.task_type !== TASK_TYPES.NOTE) return false
      try { return JSON.parse(t.description ?? "{}").project_id === projectId } catch { return false }
    }), [allTasks, projectId])

  // Sort notes: pinned first
  const sortedNotes = useMemo(() => [...notes].sort((a, b) => {
    try {
      const pa = JSON.parse(a.description ?? "{}").pinned ? 1 : 0
      const pb = JSON.parse(b.description ?? "{}").pinned ? 1 : 0
      return pb - pa
    } catch { return 0 }
  }), [notes])

  async function handleUpdate(id: number, changes: Partial<DevTask>) {
    try {
      await workApi.updateWorkTask(id, changes as any)
      setAllTasks(prev => prev.map(t => t.id === id ? { ...t, ...changes } : t))
    } catch { /* silent */ }
  }

  async function handleDelete(id: number) {
    if (!confirm("Delete this item?")) return
    try {
      await workApi.deleteWorkTask(id)
      setAllTasks(prev => prev.filter(t => t.id !== id))
    } catch { /* silent */ }
  }

  async function handleAddSubtask(taskId: number, title: string) {
    try {
      const res = await workApi.addSubtask(taskId, { title }) as any
      const newSub: DevSubtask = res?.data ?? res
      setAllTasks(prev => prev.map(t =>
        t.id === taskId ? { ...t, subtasks: [...(t.subtasks ?? []), newSub] } : t
      ))
    } catch { /* silent */ }
  }

  async function handleToggleSubtask(parentId: number, sub: DevSubtask) {
    const newStatus = (sub.status === "completed" || sub.completed) ? "pending" : "completed"
    try {
      await workApi.updateWorkTask(sub.id, { status: newStatus } as any)
      setAllTasks(prev => prev.map(t =>
        t.id === parentId
          ? { ...t, subtasks: (t.subtasks ?? []).map(s => s.id === sub.id ? { ...s, status: newStatus, completed: newStatus === "completed" } : s) }
          : t
      ))
    } catch { /* silent */ }
  }

  async function handleDeleteSubtask(parentId: number, sub: DevSubtask) {
    try {
      await workApi.deleteWorkTask(sub.id)
      setAllTasks(prev => prev.map(t =>
        t.id === parentId
          ? { ...t, subtasks: (t.subtasks ?? []).filter(s => s.id !== sub.id) }
          : t
      ))
    } catch { /* silent */ }
  }

  async function handleDeleteProject() {
    if (!confirm("Delete this project? This will also delete all milestones, tasks, and notes.")) return
    try {
      await workApi.deleteWorkTask(projectId)
      router.push("/dev-ai/projects")
    } catch { /* silent */ }
  }

  if (loading) return <PageSkeleton />
  if (!project) return (
    <div className="main-content flex flex-col items-center justify-center h-screen gap-4">
      <p className="text-sm text-gray-500">Project not found.</p>
      <Link href="/dev-ai/projects"><Button variant="outline" size="sm"><ArrowLeft className="h-3.5 w-3.5 mr-1.5" />Back to Projects</Button></Link>
    </div>
  )

  let projectType = ""; let techTags: string[] = []
  try { const m = JSON.parse(project.description ?? "{}"); projectType = m.project_type; techTags = m.tech_tags ?? [] } catch {}
  const statusCfg = STATUS_CFG[project.status as keyof typeof STATUS_CFG] ?? STATUS_CFG.pending

  return (
    <div className="main-content flex flex-col h-screen overflow-hidden bg-[#F8FAFC]">

      {/* ── Header ─────────────────────────────────────────────── */}
      <div className="px-5 py-3 border-b border-gray-200 bg-white flex-shrink-0">
        <div className="flex items-center gap-3 mb-2">
          <Link href="/dev-ai/projects" className="text-gray-400 hover:text-indigo-600 transition-colors">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <nav className="flex items-center gap-1.5 text-[11px] text-gray-400">
            <Link href="/dev-ai/projects" className="hover:text-indigo-600">Projects</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-gray-700 font-semibold">{project.title}</span>
          </nav>
        </div>

        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-indigo-600 shrink-0">
              <Code2 className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-black text-gray-900 leading-tight truncate">{project.title}</h1>
              <div className="flex items-center gap-2 mt-0.5">
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${statusCfg.cls}`}>{statusCfg.label}</span>
                {techTags.slice(0, 3).map(tag => (
                  <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">{tag}</span>
                ))}
                {project.due_date && <span className={`text-[10px] ${isOverdue(project.due_date, project.status) ? "text-red-500 font-semibold" : "text-gray-400"}`}>{fmtDate(project.due_date)}</span>}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {error && <span className="text-[10px] text-red-600">{error}</span>}
            <button onClick={() => { setRefreshing(true); load() }} disabled={refreshing}
              className="flex items-center gap-1 text-[11px] text-gray-500 hover:text-gray-700 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white transition-all">
              <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} /> Refresh
            </button>
            <button onClick={() => setShowEdit(true)}
              className="flex items-center gap-1 text-[11px] text-gray-500 hover:text-gray-700 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white transition-all">
              <Pencil className="h-3 w-3" /> Edit
            </button>
            <button onClick={handleDeleteProject}
              className="flex items-center gap-1 text-[11px] text-red-400 hover:text-red-600 px-2.5 py-1.5 rounded-lg border border-red-100 bg-white hover:border-red-300 transition-all">
              <Trash2 className="h-3 w-3" /> Delete
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-5 mt-3 text-[10px]">
          {[
            { label: "Milestones", count: milestones.length,             done: milestones.filter(m => m.status === "completed").length },
            { label: "Tasks",      count: tasks.length,                  done: tasks.filter(t => t.status === "completed").length      },
            { label: "Notes",      count: notes.length,                  done: null                                                     },
          ].map(s => (
            <div key={s.label} className="flex items-center gap-1.5">
              <span className="text-base font-black text-gray-700">{s.count}</span>
              <div>
                <p className="leading-none text-gray-500">{s.label}</p>
                {s.done !== null && <p className="text-gray-300">{s.done} done</p>}
              </div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 mt-3 border-b border-gray-100 -mb-[1px]">
          {TABS.map(tab => {
            const Icon = tab.icon
            const active = activeTab === tab.key
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-1.5 px-3 py-2 text-[11px] font-semibold border-b-2 transition-all -mb-px ${
                  active
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                <span className={`ml-0.5 text-[9px] px-1 rounded-full ${active ? "bg-indigo-100 text-indigo-600" : "bg-gray-100 text-gray-500"}`}>
                  {tab.key === "milestones" ? milestones.length : tab.key === "tasks" ? tasks.length : tab.key === "notes" ? notes.length : ""}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Content ──────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto px-5 py-4">

        {/* Milestones */}
        {activeTab === "milestones" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-gray-500">{milestones.length} milestones</p>
              <Button size="sm" variant="outline" onClick={() => setCreating("milestone")} className="gap-1.5 h-7 text-[11px]">
                <Plus className="h-3.5 w-3.5" /> Add Milestone
              </Button>
            </div>
            {milestones.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 border-2 border-dashed border-gray-200 rounded-xl text-center">
                <Milestone className="h-8 w-8 text-gray-200 mb-2" />
                <p className="text-xs text-gray-400">No milestones yet</p>
                <button onClick={() => setCreating("milestone")} className="text-[11px] text-indigo-600 hover:underline mt-1">Add first milestone</button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {milestones.map(m => (
                  <MilestoneCard key={m.id} milestone={m} tasks={tasks} onUpdate={handleUpdate} onDelete={handleDelete} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tasks */}
        {activeTab === "tasks" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-gray-500">{tasks.length} tasks · {tasks.filter(t => t.status === "completed").length} done</p>
              <Button size="sm" variant="outline" onClick={() => setCreating("task")} className="gap-1.5 h-7 text-[11px]">
                <Plus className="h-3.5 w-3.5" /> Add Task
              </Button>
            </div>
            {tasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 border-2 border-dashed border-gray-200 rounded-xl text-center">
                <Layers className="h-8 w-8 text-gray-200 mb-2" />
                <p className="text-xs text-gray-400">No tasks yet</p>
                <button onClick={() => setCreating("task")} className="text-[11px] text-indigo-600 hover:underline mt-1">Add first task</button>
              </div>
            ) : (
              <div className="space-y-2">
                {tasks.map(task => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    users={users}
                    onUpdate={handleUpdate}
                    onDelete={handleDelete}
                    onAddSubtask={handleAddSubtask}
                    onToggleSubtask={handleToggleSubtask}
                    onDeleteSubtask={handleDeleteSubtask}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Notes */}
        {activeTab === "notes" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-gray-500">{notes.length} notes</p>
              <Button size="sm" variant="outline" onClick={() => setCreating("note")} className="gap-1.5 h-7 text-[11px]">
                <Plus className="h-3.5 w-3.5" /> Add Note
              </Button>
            </div>
            {sortedNotes.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 border-2 border-dashed border-gray-200 rounded-xl text-center">
                <StickyNote className="h-8 w-8 text-gray-200 mb-2" />
                <p className="text-xs text-gray-400">No notes yet</p>
                <button onClick={() => setCreating("note")} className="text-[11px] text-indigo-600 hover:underline mt-1">Add first note</button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {sortedNotes.map(note => (
                  <NoteCard key={note.id} note={note} onUpdate={handleUpdate} onDelete={handleDelete} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* AI Assist */}
        {activeTab === "ai" && (
          <AiAssistPanel project={project} />
        )}
      </div>

      {/* ── Create Dialog ─────────────────────────────────────────────── */}
      {creating && (
        <CreateItemDialog
          type={creating}
          projectId={projectId}
          milestones={milestones}
          users={users}
          onClose={() => setCreating(null)}
          onCreated={task => {
            setAllTasks(prev => [...prev, task])
            setCreating(null)
          }}
        />
      )}

      {showEdit && project && (
        <EditProjectDialog
          project={project}
          users={users}
          onClose={() => setShowEdit(false)}
          onSaved={changes => {
            setAllTasks(prev => prev.map(t => t.id === projectId ? { ...t, ...changes } : t))
            setShowEdit(false)
          }}
        />
      )}
    </div>
  )
}
