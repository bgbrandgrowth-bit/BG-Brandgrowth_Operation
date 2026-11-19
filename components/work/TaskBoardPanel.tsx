"use client"

import React, { useEffect, useState, useCallback, useRef, useMemo } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import {
  Search, LayoutList, Kanban,
  RefreshCw, Loader2, Pencil, Trash2,
  User, Calendar, ListChecks, ChevronDown, ChevronRight,
  Check, Plus, X, AlertTriangle, Clock, CalendarClock,
  TrendingUp, KanbanSquare, Table as TableIcon, Filter,
  Building2, Package, Tag, Users, UserCheck
} from "lucide-react"
import {
  productionApi, type ProdTask, type ProdSubtask, type TaskStatus, type TaskPriority,
  type ProductionBundle,
} from "@/lib/production-api"
import { getPageCache, PAGE_KEYS } from "@/lib/page-cache"
import { appConfirm, appAlert } from "@/lib/app-dialog"
import { useAuth } from "@/contexts/auth-context"
import TaskDetailSidePanel from "./TaskDetailSidePanel"
import { TaskIdBadge } from "./TaskIdBadge"
import type { TaskBoardSidebarStats } from "./TaskBoardFunctionSidebar"

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const fmtMonthKey = (key: string) => {
  const [y, m] = key.split("-").map(Number)
  if (y && m && MONTH_NAMES[m - 1]) {
    return `${MONTH_NAMES[m - 1]} ${y}`
  }
  return key
}

// ─── Constants ────────────────────────────────────────────────────────────────

const TYPE_COLORS: Record<string, string> = {
  design                 : "bg-violet-100 text-violet-700",
  video                  : "bg-red-100    text-red-700",
  production             : "bg-red-100    text-red-700",
  post                   : "bg-blue-100   text-blue-700",
  "content-creation"     : "bg-blue-100   text-blue-700",
  "social-media"         : "bg-blue-100   text-blue-700",
  ads                    : "bg-amber-100  text-amber-700",
  "digital-marketing"    : "bg-amber-100  text-amber-700",
  copy                   : "bg-green-100  text-green-700",
  "it-support"           : "bg-slate-100  text-slate-700",
  other                  : "bg-gray-100   text-gray-600",
}

const TASK_STATUS_BADGE: Record<string, string> = {
  pending     : "bg-gray-100    text-gray-500",
  in_progress : "bg-blue-100   text-blue-700",
  review      : "bg-amber-100  text-amber-700",
  done        : "bg-emerald-100 text-emerald-700",
  cancelled   : "bg-red-50      text-red-400",
}

const PRIORITY_BADGE: Record<string, string> = {
  low    : "bg-gray-100    text-gray-500",
  medium : "bg-blue-100   text-blue-700",
  high   : "bg-orange-100 text-orange-700",
  urgent : "bg-red-100    text-red-700",
}

const normalizeTaskType = (value: string | null | undefined) =>
  String(value ?? "").trim().toLowerCase().replace(/_/g, "-")

const formatTaskTypeLabel = (value: string) =>
  value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")

const parseLocalDate = (dateStr: string | null | undefined) => {
  if (!dateStr) return null
  const raw = String(dateStr).slice(0, 10)
  const [y, m, d] = raw.split("-").map(Number)
  if (y && m && d) {
    return new Date(y, m - 1, d)
  }
  const parsed = new Date(dateStr)
  parsed.setHours(0, 0, 0, 0)
  return parsed
}

const isTaskOverdue = (task: Pick<ProdTask, "due_date" | "status">) => {
  if (!task.due_date) return false
  if (["done", "completed", "cancelled"].includes(task.status)) return false
  const due = parseLocalDate(task.due_date)
  if (!due) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return due.getTime() < today.getTime()
}

const getOverdueDays = (dueDate: string | null | undefined): number => {
  if (!dueDate) return 0
  const due = parseLocalDate(dueDate)
  if (!due) return 0
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diffTime = today.getTime() - due.getTime()
  if (diffTime <= 0) return 0
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
}

const KANBAN_COLS: { key: TaskStatus; label: string; dotColor: string }[] = [
  { key: "pending",     label: "Pending",     dotColor: "bg-gray-400"    },
  { key: "in_progress", label: "In Progress", dotColor: "bg-blue-500"   },
  { key: "review",      label: "Review",      dotColor: "bg-amber-500"  },
  { key: "done",        label: "Done",        dotColor: "bg-emerald-500" },
]

const AVATAR_COLORS = [
  "bg-blue-500","bg-purple-500","bg-amber-500","bg-emerald-500",
  "bg-rose-500","bg-teal-500","bg-indigo-500","bg-pink-500",
]

function UserAvatar({ name, px = 20 }: { name: string; px?: number }) {
  const idx = name.charCodeAt(0) % AVATAR_COLORS.length
  const initials = name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()
  return (
    <span
      className={`${AVATAR_COLORS[idx]} text-white rounded-full flex items-center justify-center font-semibold shrink-0`}
      style={{ width: px, height: px, fontSize: Math.round(px * 0.4) }}
    >
      {initials}
    </span>
  )
}

function AssigneePicker({
  assignees, users, onToggle, px = 20, disabled = false
}: {
  assignees: { id: number; name: string }[]
  users: { id: number; name: string }[]
  onToggle: (newAssignees: { id: number; name: string }[]) => void
  px?: number
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [dropPos, setDropPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const triggerRef = useRef<HTMLDivElement>(null)
  const MAX_SHOW = 3
  const shown = assignees.slice(0, MAX_SHOW)
  const extra = assignees.length - MAX_SHOW

  const toggle = (u: { id: number; name: string }) => {
    const alreadyIn = assignees.some(a => a.id === u.id)
    onToggle(alreadyIn ? assignees.filter(a => a.id !== u.id) : [...assignees, u])
  }

  const openPicker = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (disabled) return
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect()
      setDropPos({ top: rect.bottom + 4, left: rect.left })
    }
    setOpen(o => !o)
  }

  const portal = open && typeof document !== 'undefined' && createPortal(
    <>
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 99998 }}
        onClick={() => setOpen(false)}
      />
      <div
        style={{ position: 'fixed', top: dropPos.top, left: dropPos.left, zIndex: 99999 }}
        className="bg-white border border-gray-200 rounded-xl shadow-xl py-1 min-w-[180px] text-sm"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-3 py-1 mb-0.5">
          <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Assign</span>
          {assignees.length > 0 && (
            <button onClick={() => onToggle([])} className="text-[10px] text-red-400 hover:text-red-600">
              Clear
            </button>
          )}
        </div>
        <div className="max-h-52 overflow-y-auto">
          {users.map(u => {
            const assigned = assignees.some(a => a.id === u.id)
            return (
              <button
                key={u.id}
                onMouseDown={e => e.preventDefault()}
                className={`w-full flex items-center gap-2 px-3 py-1.5 hover:bg-blue-50 ${
                  assigned ? "text-blue-600 font-medium" : "text-gray-700"
                }`}
                onClick={() => toggle(u)}
              >
                <UserAvatar name={u.name} px={16} />{u.name}
                {assigned && <Check className="w-3 h-3 ml-auto" />}
              </button>
            )
          })}
        </div>
        <div className="border-t border-gray-100 mt-0.5 pt-0.5">
          <button
            onClick={() => setOpen(false)}
            className="w-full px-3 py-1.5 text-[11px] text-gray-400 hover:text-gray-600 text-center"
          >
            Done
          </button>
        </div>
      </div>
    </>,
    document.body
  )

  return (
    <div className="relative inline-block">
      <div
        ref={triggerRef}
        className={`flex items-center -space-x-1 ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
        onClick={openPicker}
      >
        {shown.map(a => <UserAvatar key={a.id} name={a.name} px={px} />)}
        {extra > 0 && (
          <span
            className="rounded-full border-2 border-white bg-gray-200 text-[8px] font-bold text-gray-600 flex items-center justify-center flex-shrink-0"
            style={{ width: px, height: px }}
          >
            +{extra}
          </span>
        )}
        {assignees.length === 0 && (
          <span
            className="rounded-full border-2 border-dashed border-gray-300 text-gray-400 flex items-center justify-center"
            style={{ width: px, height: px }}
          >
            <User className="w-3 h-3" />
          </span>
        )}
      </div>
      {portal}
    </div>
  )
}

// ─── Kanban Card ─────────────────────────────────────────────────────────────

function KanbanCard({
  task,
  users,
  onSelect,
  onDelete,
  onStatusChange,
  onAssign,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
  isSelected,
}: {
  task: ProdTask
  users: { id: number; name: string }[]
  onSelect: (t: ProdTask) => void
  onDelete: (id: number) => void
  onStatusChange: (id: number, status: TaskStatus) => void
  onAssign: (taskId: number, newAssignees: { id: number; name: string }[]) => void
  onAddSubtask: (taskId: number, title: string) => Promise<void>
  onToggleSubtask: (subtaskId: number, completed: boolean) => Promise<void>
  onDeleteSubtask: (subtaskId: number, taskId: number) => Promise<void>
  isSelected?: boolean
}) {
  const [showSubs, setShowSubs] = useState(false)
  const [newTitle, setNewTitle] = useState("")
  const [adding, setAdding] = useState(false)
  const isOverdue = isTaskOverdue(task)

  const handleAdd = async () => {
    if (!newTitle.trim()) return
    setAdding(true)
    await onAddSubtask(task.id, newTitle.trim())
    setNewTitle("")
    setAdding(false)
  }

  return (
    <div
      onClick={() => onSelect(task)}
      className={`bg-white border rounded-xl p-3 shadow-2xs hover:shadow-md transition-all group cursor-pointer ${
        isSelected
          ? "border-blue-500 ring-2 ring-blue-500/20 shadow-xs"
          : "border-slate-200 hover:border-slate-300"
      }`}
    >
      <div className="flex items-start justify-between gap-1 mb-2">
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          <TaskIdBadge id={task.id} taskCode={task.task_code} size="xs" />
          <p className={`text-sm font-semibold leading-tight break-words truncate ${isSelected ? "text-blue-900" : "text-slate-800"}`}>
            {task.title}
          </p>
        </div>
        <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" onClick={e => e.stopPropagation()}>
          <button
            className="p-1 text-slate-400 hover:text-blue-600 rounded"
            title="View details side panel"
            onClick={() => onSelect(task)}
          >
            <Pencil className="w-3 h-3" />
          </button>
          <button
            className="p-1 text-slate-400 hover:text-red-500 rounded"
            title="Delete task"
            onClick={() => onDelete(task.id)}
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="space-y-1">
        {task.client_name && (
          <p className="text-[11px] font-medium text-slate-500 truncate flex items-center gap-1">
            <Building2 className="w-3 h-3 text-slate-400" />
            <span>{task.client_name}</span>
          </p>
        )}
        {task.deliverable_name && (
          <p className="text-[11px] text-slate-400 truncate flex items-center gap-1">
            <Package className="w-3 h-3 text-slate-400" />
            <span>{task.deliverable_name}</span>
          </p>
        )}

        <div className="flex items-center gap-1.5 flex-wrap mt-2">
          {task.type && (
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${TYPE_COLORS[task.type] ?? "bg-slate-100 text-slate-600"}`}>
              {formatTaskTypeLabel(task.type)}
            </span>
          )}
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold capitalize ${PRIORITY_BADGE[task.priority] ?? "bg-slate-100 text-slate-600"}`}>
            {task.priority}
          </span>
        </div>

        <div className="flex items-center gap-2 mt-2.5 pt-1 border-t border-slate-100" onClick={e => e.stopPropagation()}>
          <AssigneePicker
            assignees={task.assignees ?? (task.assignee_id && task.assignee_name ? [{ id: task.assignee_id, name: task.assignee_name }] : [])}
            users={users}
            onToggle={newAssignees => onAssign(task.id, newAssignees)}
            px={20}
            disabled={task.status === "done"}
          />
          {task.due_date && (
            <span className={`flex items-center gap-1 text-[11px] ${isOverdue ? "text-red-600 font-bold bg-red-50 px-1.5 py-0.5 rounded" : "text-slate-500"}`}>
              <Calendar className="w-3 h-3" />
              {new Date(task.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
              {isOverdue && ` (${getOverdueDays(task.due_date)}d)`}
            </span>
          )}
          <button
            className="ml-auto flex items-center gap-0.5 text-[11px] text-slate-400 hover:text-slate-700 bg-slate-50 px-1.5 py-0.5 rounded"
            onClick={(e) => { e.stopPropagation(); setShowSubs(s => !s) }}
          >
            {showSubs ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            {task.subtask_count > 0
              ? <span>{task.subtask_done}/{task.subtask_count}</span>
              : <span>subtasks</span>
            }
          </button>
        </div>
      </div>

      {/* Subtask checklist drawer */}
      {showSubs && (
        <div className="mt-2.5 border-t border-slate-100 pt-2 space-y-1" onClick={e => e.stopPropagation()}>
          {(task.subtasks ?? []).map(s => (
            <div key={s.id} className="flex items-center gap-1.5 group/sub">
              <button
                className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                  s.completed ? "bg-emerald-500 border-emerald-500 text-white" : "border-slate-300 hover:border-blue-400"
                }`}
                onClick={() => onToggleSubtask(s.id, !s.completed)}
              >
                {s.completed && <Check className="w-2 h-2" />}
              </button>
              <span className={`flex-1 text-[11px] break-words ${s.completed ? "line-through text-slate-400" : "text-slate-700"}`}>
                {s.title}
              </span>
              <button
                className="opacity-0 group-hover/sub:opacity-100 p-0.5 text-slate-400 hover:text-red-500 transition-opacity"
                onClick={() => onDeleteSubtask(s.id, task.id)}
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
          ))}
          <div className="flex items-center gap-1 mt-1.5">
            <input
              className="flex-1 text-[11px] border border-slate-200 rounded px-2 py-0.5 placeholder:text-slate-400 bg-slate-50 focus:bg-white"
              placeholder="Add subtask…"
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") handleAdd() }}
            />
            <button
              disabled={!newTitle.trim() || adding}
              onClick={handleAdd}
              className="p-1 text-blue-600 hover:text-blue-800 disabled:opacity-40"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Add Task Modal ──────────────────────────────────────────────────────────

function AddTaskDialog({
  bundles, users, open, defaultContractId, onClose, onCreated,
}: {
  bundles: ProductionBundle[]
  users: { id: number; name: string }[]
  open: boolean
  defaultContractId?: number | null
  onClose: () => void
  onCreated: () => void
}) {
  const [form, setForm] = useState<{
    contract_id: number | null
    deliverable_id: number | null
    title: string
    type: string
    priority: TaskPriority
    due_date: string
    assignee_id: string
  }>({
    contract_id: defaultContractId ?? null,
    deliverable_id: null,
    title: "",
    type: "design",
    priority: "medium",
    due_date: "",
    assignee_id: "",
  })

  const [saving, setSaving] = useState(false)
  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }))

  useEffect(() => {
    if (defaultContractId) setForm(f => ({ ...f, contract_id: defaultContractId }))
  }, [defaultContractId])

  const selectedBundle = bundles.find(b => b.id === form.contract_id)
  const deliverables = selectedBundle?.deliverables ?? []

  const handleSave = async () => {
    if (!form.deliverable_id || !form.title.trim()) return
    setSaving(true)
    try {
      await productionApi.createTask(form.deliverable_id, {
        title: form.title.trim(),
        type: form.type,
        priority: form.priority,
        due_date: form.due_date || undefined,
        assignee_id: form.assignee_id ? Number(form.assignee_id) : undefined,
      })
      onCreated()
      onClose()
    } catch (e) {
      console.error(e)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add New Task</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-1">
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Contract</label>
            <Select
              value={form.contract_id ? String(form.contract_id) : ""}
              onValueChange={v => {
                const cid = Number(v)
                setForm(f => ({ ...f, contract_id: cid, deliverable_id: null }))
              }}
            >
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select contract…" /></SelectTrigger>
              <SelectContent>
                {bundles.map(b => (
                  <SelectItem key={b.id} value={String(b.id)}>{b.client_name} — {b.package_name ?? b.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Deliverable</label>
            <Select
              value={form.deliverable_id ? String(form.deliverable_id) : ""}
              onValueChange={v => set("deliverable_id", Number(v))}
              disabled={!form.contract_id || deliverables.length === 0}
            >
              <SelectTrigger className="h-8 text-sm">
                <SelectValue placeholder={!form.contract_id ? "Select contract first" : deliverables.length === 0 ? "No deliverables in contract" : "Select deliverable…"} />
              </SelectTrigger>
              <SelectContent>
                {deliverables.map(d => (
                  <SelectItem key={d.id} value={String(d.id)}>{d.name} ({d.type})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Task Title</label>
            <Input
              className="h-8 text-sm"
              placeholder="e.g. Design hero illustration"
              value={form.title}
              onChange={e => set("title", e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Priority</label>
              <Select value={form.priority} onValueChange={v => set("priority", v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Due Date</label>
              <Input className="h-8 text-sm" type="date" value={form.due_date} onChange={e => set("due_date", e.target.value)} />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Assignee</label>
            <Select value={form.assignee_id || "none"} onValueChange={v => set("assignee_id", v === "none" ? "" : v)}>
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Unassigned" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unassigned</SelectItem>
                {users.map(u => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving || !form.deliverable_id || !form.title.trim()}>
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />} Create Task
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── TaskBoardPanel ───────────────────────────────────────────────────────────

interface TaskBoardPanelProps {
  contractId?: number | null
  hideContractFilter?: boolean
  initialDueFilter?: "" | "overdue" | "today" | "week"
  initialViewMode?: "kanban" | "list"
  className?: string
  initialBundles?: ProductionBundle[]
  initialUsers?: { id: number; name: string }[]
  externalQueue?: string
  externalClient?: string
  externalPriority?: string
  externalAssignee?: string
  onStatsCalculated?: (stats: TaskBoardSidebarStats) => void
  onQueueChange?: (queue: string) => void
  onAddTaskClick?: () => void
  refreshKey?: number
}

export default function TaskBoardPanel({
  contractId,
  hideContractFilter,
  initialDueFilter = "",
  initialViewMode = "list",
  className,
  initialBundles,
  initialUsers,
  externalQueue = "in_progress",
  externalClient = "",
  externalPriority = "",
  externalAssignee = "",
  onStatsCalculated,
  onQueueChange,
  onAddTaskClick,
  refreshKey,
}: TaskBoardPanelProps) {
  const { user } = useAuth()
  const [tasks, setTasks] = useState<ProdTask[]>([])
  const [users, setUsers] = useState<{ id: number; name: string }[]>(() => {
    if (initialUsers && initialUsers.length > 0) return initialUsers
    const cached = getPageCache<{ users?: { id: number; name: string }[] }>(PAGE_KEYS.WORK_CONTRACTS)
    return cached?.users ?? []
  })

  const normalizeTasks = (raw: ProdTask[]) => raw.map(t => ({
    ...t,
    assignees: t.assignees?.length
      ? t.assignees
      : (t.assignee_id && t.assignee_name ? [{ id: t.assignee_id, name: t.assignee_name }] : []),
  }))

  const [bundles, setBundles] = useState<ProductionBundle[]>(() => {
    if (initialBundles && initialBundles.length > 0) return initialBundles
    const cached = getPageCache<{ bundles?: ProductionBundle[] }>(PAGE_KEYS.WORK_CONTRACTS)
    return cached?.bundles ?? []
  })

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const [refreshing, setRefreshing] = useState(false)
  const [viewMode, setViewMode] = useState<"kanban" | "list">(initialViewMode)

  // Side detail view state (no popups)
  const [selectedTask, setSelectedTask] = useState<ProdTask | null>(null)
  const [showAddTask, setShowAddTask] = useState(false)

  // Scope filter (mirroring DeliverablePanel)
  const [scopeFilter, setScopeFilter] = useState<string>(() => {
    if (externalQueue) return externalQueue
    return "in_progress"
  })

  // Filters
  const [fStatus, setFStatus] = useState<string>(() => {
    if (externalQueue === "in_progress") return "in_progress"
    return ""
  })
  const [fAssignee, setFAssignee] = useState<string>(externalAssignee || "")
  const [fContract, setFContract] = useState<string>(contractId ? String(contractId) : "")
  const [fClient, setFClient] = useState<string>(externalClient || "")
  const [fPriority, setFPriority] = useState<string>(externalPriority || "")
  const [fType, setFType] = useState<string>("")
  const [fDue, setFDue] = useState<string>(initialDueFilter)
  const [fMonth, setFMonth] = useState<string>("")
  const [search, setSearch] = useState("")
  const [expandedTasks, setExpandedTasks] = useState<Set<number>>(new Set())
  const [newSubtaskText, setNewSubtaskText] = useState<Record<number, string>>({})

  // Sync external filters from function sidebar
  useEffect(() => {
    if (externalClient !== undefined) setFClient(externalClient || "")
  }, [externalClient])

  useEffect(() => {
    if (externalPriority !== undefined) setFPriority(externalPriority || "")
  }, [externalPriority])

  useEffect(() => {
    if (externalAssignee !== undefined) setFAssignee(externalAssignee || "")
  }, [externalAssignee])

  useEffect(() => {
    if (!externalQueue) return
    if (externalQueue === "all") {
      setScopeFilter("all")
      setFStatus("")
      setFDue("")
    } else if (externalQueue === "my_tasks") {
      setScopeFilter("my_tasks")
      setFStatus("")
      setFDue("")
    } else if (externalQueue === "in_progress") {
      setScopeFilter("in_progress")
      setFStatus("in_progress")
      setFDue("")
    } else if (externalQueue === "overdue") {
      setScopeFilter("overdue")
      setFDue("overdue")
      setFStatus("")
    } else if (externalQueue === "week") {
      setScopeFilter("week")
      setFDue("week")
      setFStatus("")
    } else if (externalQueue === "review") {
      setScopeFilter("review")
      setFStatus("review")
      setFDue("")
    } else if (externalQueue === "unassigned") {
      setScopeFilter("unassigned")
      setFAssignee("unassigned")
    } else if (externalQueue === "done") {
      setScopeFilter("done")
      setFStatus("done")
      setFDue("")
    }
  }, [externalQueue])

  const monthOptions = useMemo(() => {
    const defaultMonths = ["2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10"]
    const keys = new Set<string>(defaultMonths)
    tasks.forEach(t => {
      if (t.due_date) keys.add(t.due_date.slice(0, 7))
      if (t.created_at) keys.add(t.created_at.slice(0, 7))
    })
    return Array.from(keys).sort().reverse()
  }, [tasks])

  useEffect(() => {
    setFContract(contractId ? String(contractId) : "")
  }, [contractId])

  useEffect(() => {
    if (initialBundles && initialBundles.length > 0) setBundles(initialBundles)
  }, [initialBundles])

  useEffect(() => {
    if (initialUsers && initialUsers.length > 0) setUsers(initialUsers)
  }, [initialUsers])

  const metadataLoadedRef = useRef(false)

  const loadMetadata = useCallback(async () => {
    if (metadataLoadedRef.current) return
    if (bundles.length > 0 && users.length > 0) {
      metadataLoadedRef.current = true
      return
    }
    try {
      const [bundlesRes, usersRes] = await Promise.allSettled([
        bundles.length === 0 ? productionApi.getBundles({ status: "active,pending,draft,completed" }) : Promise.resolve(null),
        users.length === 0 ? productionApi.getUsers({ internal: true }) : Promise.resolve(null),
      ])
      if (bundlesRes.status === "fulfilled" && bundlesRes.value)
        setBundles((bundlesRes.value as any).data ?? [])
      if (usersRes.status === "fulfilled" && usersRes.value)
        setUsers(((usersRes.value as any).data ?? []).map((u: any) => ({ id: u.id, name: u.name })))
      metadataLoadedRef.current = true
    } catch {}
  }, [bundles.length, users.length])

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true); else setRefreshing(true)
    setLoadError("")
    try {
      if (!metadataLoadedRef.current) {
        await loadMetadata()
      }

      const activeContract = contractId ? String(contractId) : (fContract || undefined)
      const tasksRes = await productionApi.getTasks({
        contract_id : activeContract ? Number(activeContract) : undefined,
      })
      const taskList = normalizeTasks((tasksRes as any).data ?? [])
      setTasks(taskList)
      setSelectedTask(prev => prev ? (taskList.find(t => t.id === prev.id) ?? prev) : null)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load tasks")
    } finally {
      setLoading(false); setRefreshing(false)
    }
  }, [contractId, fContract, loadMetadata])

  useEffect(() => { load() }, [load, refreshKey])

  // Auto-refresh when switching back to tab
  useEffect(() => {
    const handleVisible = () => { if (document.visibilityState === 'visible') load(true) }
    document.addEventListener('visibilitychange', handleVisible)
    return () => document.removeEventListener('visibilitychange', handleVisible)
  }, [load])

  // Calculate and push stats to external Function Sidebar
  useEffect(() => {
    if (!onStatsCalculated || tasks.length === 0) return

    const nowD = new Date()
    nowD.setHours(0, 0, 0, 0)
    const todayEndD = new Date(nowD); todayEndD.setHours(23, 59, 59, 999)
    const weekEndD = new Date(nowD); weekEndD.setDate(weekEndD.getDate() + 7)

    const total = tasks.length
    const done = tasks.filter(t => ["done", "completed"].includes(t.status)).length
    const inProgress = tasks.filter(t => ["in_progress", "in-progress"].includes(t.status)).length
    const review = tasks.filter(t => t.status === "review").length
    const unassigned = tasks.filter(t => !t.assignee_id && (!t.assignees || t.assignees.length === 0)).length
    const overdue = tasks.filter(t => isTaskOverdue(t)).length
    const week = tasks.filter(t => {
      if (["done", "completed", "cancelled"].includes(t.status)) return false
      const due = parseLocalDate(t.due_date)
      return due && due > todayEndD && due <= weekEndD
    }).length

    const currentUserId = user?.id
    const myTasks = tasks.filter(t => {
      if (!currentUserId) return false
      return t.assignee_id === currentUserId || (t.assignees ?? []).some(a => a.id === currentUserId)
    }).length

    // Priority breakdown
    const priorityMap: Record<string, number> = {}
    for (const t of tasks) {
      const p = (t.priority || "medium").toLowerCase()
      priorityMap[p] = (priorityMap[p] || 0) + 1
    }
    const priorities = Object.entries(priorityMap).map(([priority, count]) => ({ priority, count }))

    // Client breakdown
    const clientMap: Record<string, number> = {}
    for (const t of tasks) {
      const c = t.client_name || "Unassigned"
      clientMap[c] = (clientMap[c] || 0) + 1
    }
    const clients = Object.entries(clientMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)

    // Assignees breakdown
    const assigneeMap: Record<number, { name: string; count: number }> = {}
    for (const t of tasks) {
      const assList = t.assignees?.length ? t.assignees : (t.assignee_id && t.assignee_name ? [{ id: t.assignee_id, name: t.assignee_name }] : [])
      for (const a of assList) {
        if (!assigneeMap[a.id]) assigneeMap[a.id] = { name: a.name, count: 0 }
        assigneeMap[a.id].count++
      }
    }
    const assignees = Object.entries(assigneeMap)
      .map(([idStr, data]) => ({ id: Number(idStr), name: data.name, count: data.count }))
      .sort((a, b) => b.count - a.count)

    onStatsCalculated({
      total,
      done,
      inProgress,
      overdue,
      week,
      review,
      unassigned,
      myTasks,
      priorities,
      clients,
      assignees,
    })
  }, [tasks, onStatsCalculated, user?.id])

  const handleDelete = async (id: number) => {
    if (!(await appConfirm("Delete this task?"))) return
    await productionApi.deleteTask(id)
    if (selectedTask?.id === id) setSelectedTask(null)
    await load(true)
  }

  const handleStatusChange = async (id: number, status: TaskStatus) => {
    await productionApi.updateTask(id, { status })
    await load(true)
  }

  const handleAssignTask = async (taskId: number, newAssignees: { id: number; name: string }[]) => {
    const leadId = newAssignees[0]?.id ?? null
    const leadName = newAssignees[0]?.name ?? null
    setTasks(prev => prev.map(t => t.id === taskId
      ? { ...t, assignees: newAssignees, assignee_id: leadId, assignee_name: leadName }
      : t))
    if (selectedTask?.id === taskId) {
      setSelectedTask(prev => prev ? { ...prev, assignees: newAssignees, assignee_id: leadId, assignee_name: leadName } : prev)
    }
    try {
      await productionApi.updateTask(taskId, { assignee_ids: newAssignees.map(a => a.id) })
      await load(true)
    } catch {}
  }

  const handleAddSubtask = async (taskId: number, title: string) => {
    await productionApi.createSubtask(taskId, { title })
    await load(true)
  }

  const handleToggleSubtask = async (subtaskId: number, completed: boolean) => {
    setTasks(prev => prev.map(t => ({
      ...t,
      subtasks: (t.subtasks ?? []).map(s => s.id === subtaskId ? { ...s, completed } : s),
      subtask_done: (t.subtasks ?? []).some(s => s.id === subtaskId)
        ? (t.subtasks ?? []).filter(s => (s.id === subtaskId ? completed : s.completed)).length
        : t.subtask_done,
    })))
    await productionApi.updateSubtask(subtaskId, { completed })
    await load(true)
  }

  const handleDeleteSubtask = async (subtaskId: number, _taskId: number) => {
    setTasks(prev => prev.map(t => ({
      ...t,
      subtasks: (t.subtasks ?? []).filter(s => s.id !== subtaskId),
      subtask_count: (t.subtasks ?? []).some(s => s.id === subtaskId) ? (t.subtask_count || 1) - 1 : t.subtask_count,
    })))
    await productionApi.deleteSubtask(subtaskId)
    await load(true)
  }

  // ─── Filtered Tasks with Memoization ────────────────────────────────────────
  const filteredTasks = useMemo(() => {
    const nowD = new Date()
    nowD.setHours(0, 0, 0, 0)
    const todayEndD = new Date(nowD); todayEndD.setHours(23, 59, 59, 999)
    const weekEndD = new Date(nowD); weekEndD.setDate(weekEndD.getDate() + 7)

    return tasks.filter(task => {
      // Search
      if (search) {
        const q = search.toLowerCase()
        const matchesTitle = task.title.toLowerCase().includes(q)
        const matchesClient = (task.client_name ?? "").toLowerCase().includes(q)
        const matchesDeliverable = (task.deliverable_name ?? "").toLowerCase().includes(q)
        if (!matchesTitle && !matchesClient && !matchesDeliverable) return false
      }

      // Scope filter from chips/queues
      if (scopeFilter === "my_tasks") {
        if (!user?.id) return false
        const isAssigned = task.assignee_id === user.id || (task.assignees ?? []).some(a => a.id === user.id)
        if (!isAssigned) return false
      } else if (scopeFilter === "in_progress") {
        if (!["in_progress", "in-progress"].includes(task.status)) return false
      } else if (scopeFilter === "overdue") {
        if (!isTaskOverdue(task)) return false
      } else if (scopeFilter === "review") {
        if (task.status !== "review") return false
      } else if (scopeFilter === "done") {
        if (!["done", "completed"].includes(task.status)) return false
      } else if (scopeFilter === "unassigned") {
        if (task.assignee_id || (task.assignees && task.assignees.length > 0)) return false
      }

      // Individual filter overrides
      if (fStatus && task.status !== fStatus) return false
      if (fClient && (task.client_name ?? "").toLowerCase() !== fClient.toLowerCase()) return false
      if (fPriority && (task.priority ?? "medium").toLowerCase() !== fPriority.toLowerCase()) return false
      if (fType && normalizeTaskType(task.type) !== normalizeTaskType(fType)) return false
      if (fContract && String(task.crm_contract_id) !== fContract) return false

      if (fAssignee) {
        if (fAssignee === "unassigned") {
          if (task.assignee_id || (task.assignees && task.assignees.length > 0)) return false
        } else {
          const aId = Number(fAssignee)
          const matched = task.assignee_id === aId || (task.assignees ?? []).some(a => a.id === aId)
          if (!matched) return false
        }
      }

      if (fMonth) {
        const m = task.due_date ? task.due_date.slice(0, 7) : task.created_at?.slice(0, 7)
        if (m !== fMonth) return false
      }

      if (fDue) {
        const isDone = ["done", "completed", "cancelled"].includes(task.status)
        if (isDone) return false
        const due = parseLocalDate(task.due_date)
        if (fDue === "overdue") { if (!due || due >= nowD) return false }
        if (fDue === "today")   { if (!due || due < nowD || due > todayEndD) return false }
        if (fDue === "week")    { if (!due || due <= todayEndD || due > weekEndD) return false }
      }

      return true
    })
  }, [tasks, search, scopeFilter, fStatus, fClient, fPriority, fType, fContract, fAssignee, fMonth, fDue, user?.id])

  const kanbanCols = useMemo(() => {
    return KANBAN_COLS.map(col => ({
      ...col,
      tasks: filteredTasks.filter(t => t.status === col.key),
    }))
  }, [filteredTasks])

  const typeOptions = useMemo(() => {
    return [...new Set(tasks.map(task => normalizeTaskType(task.type)).filter(Boolean))].sort()
  }, [tasks])

  // Summary counts for KPI cards (from all tasks)
  const totalCount = tasks.length
  const doneCount = tasks.filter(t => ["done", "completed"].includes(t.status)).length
  const inProgressCount = tasks.filter(t => ["in_progress", "in-progress"].includes(t.status)).length
  const overdueCount = tasks.filter(t => isTaskOverdue(t)).length

  const hasFilters = !!(
    fContract ||
    (fStatus && fStatus !== "in_progress") ||
    fAssignee ||
    fPriority ||
    fType ||
    fDue ||
    fMonth ||
    fClient ||
    search ||
    scopeFilter !== "in_progress"
  )

  return (
    <div className={`flex flex-col h-full overflow-hidden ${className ?? ""}`}>
      {/* ── Executive Command Center KPI Cards ────────────────────── */}
      {!loading && !contractId && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-5 pt-3.5 pb-2.5 bg-slate-50/60 border-b border-gray-100 flex-shrink-0">
          {/* Total Tasks */}
          <div
            onClick={() => { setScopeFilter("all"); setFDue(""); setFStatus(""); onQueueChange?.("all") }}
            className={`p-3 rounded-xl border transition-all cursor-pointer ${
              scopeFilter === "all" && !fDue && !fStatus
                ? "bg-white border-blue-500 shadow-xs ring-1 ring-blue-500/20"
                : "bg-white/80 border-gray-200 hover:border-gray-300 hover:bg-white"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Total Tasks</span>
              <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
                <KanbanSquare className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-xl font-bold text-gray-900">{totalCount}</div>
            <p className="text-[11px] text-gray-400 mt-0.5">Across all deliverables</p>
          </div>

          {/* In Progress */}
          <div
            onClick={() => { setScopeFilter("in_progress"); setFStatus(fStatus === "in_progress" ? "" : "in_progress"); onQueueChange?.("in_progress") }}
            className={`p-3 rounded-xl border transition-all cursor-pointer ${
              scopeFilter === "in_progress" || fStatus === "in_progress"
                ? "bg-white border-blue-500 shadow-xs ring-1 ring-blue-500/20"
                : "bg-white/80 border-gray-200 hover:border-gray-300 hover:bg-white"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">In Progress</span>
              <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
                <Clock className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-xl font-bold text-gray-900">{inProgressCount}</div>
            <p className="text-[11px] text-indigo-600 font-medium mt-0.5">Currently active</p>
          </div>

          {/* Past Deadline */}
          <div
            onClick={() => { setScopeFilter("overdue"); setFDue(fDue === "overdue" ? "" : "overdue"); onQueueChange?.("overdue") }}
            className={`p-3 rounded-xl border transition-all cursor-pointer ${
              scopeFilter === "overdue" || fDue === "overdue"
                ? "bg-red-50/50 border-red-500 shadow-xs ring-1 ring-red-500/20"
                : overdueCount > 0
                  ? "bg-white border-red-200 hover:border-red-300 hover:bg-red-50/20"
                  : "bg-white/80 border-gray-200 hover:border-gray-300"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Past Deadline</span>
              <div className={`p-1.5 rounded-lg ${overdueCount > 0 ? "bg-red-100 text-red-600" : "bg-gray-100 text-gray-400"}`}>
                <AlertTriangle className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className={`text-xl font-bold ${overdueCount > 0 ? "text-red-600" : "text-gray-900"}`}>{overdueCount}</div>
            <p className={`text-[11px] font-medium mt-0.5 ${overdueCount > 0 ? "text-red-500" : "text-gray-400"}`}>
              {overdueCount > 0 ? "Requires urgent attention" : "All tasks on schedule"}
            </p>
          </div>

          {/* Velocity */}
          <div
            onClick={() => { setScopeFilter("done"); setFStatus(fStatus === "done" ? "" : "done"); onQueueChange?.("done") }}
            className={`p-3 rounded-xl border transition-all cursor-pointer ${
              scopeFilter === "done" || fStatus === "done"
                ? "bg-white border-emerald-500 shadow-xs ring-1 ring-emerald-500/20"
                : "bg-white/80 border-gray-200 hover:border-gray-300 hover:bg-white"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Completion Velocity</span>
              <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
                <TrendingUp className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-gray-900">{totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0}%</span>
              <span className="text-xs text-gray-400 font-medium">({doneCount}/{totalCount})</span>
            </div>
            <p className="text-[11px] text-emerald-600 font-medium mt-0.5">Finished & verified</p>
          </div>
        </div>
      )}

      {/* ── Toolbar ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 px-5 py-2.5 bg-white border-b border-gray-100 flex-shrink-0 flex-wrap">
        {/* Scope Filter Chips */}
        <div className="flex items-center gap-1 bg-gray-100/80 p-0.5 rounded-lg mr-1">
          <button
            onClick={() => { setScopeFilter("all"); setFDue(""); setFStatus(""); onQueueChange?.("all") }}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
              scopeFilter === "all" && !fDue && !fStatus ? "bg-white text-gray-900 shadow-2xs" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            All Tasks
          </button>
          <button
            onClick={() => { setScopeFilter("my_tasks"); setFDue(""); setFStatus(""); onQueueChange?.("my_tasks") }}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors flex items-center gap-1 ${
              scopeFilter === "my_tasks" ? "bg-white text-blue-700 shadow-2xs" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            <UserCheck className="w-3 h-3" />
            <span>Assigned to Me</span>
          </button>
          <button
            onClick={() => { setScopeFilter("in_progress"); setFStatus("in_progress"); onQueueChange?.("in_progress") }}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
              scopeFilter === "in_progress" || fStatus === "in_progress" ? "bg-white text-indigo-700 shadow-2xs font-semibold" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            In Progress
          </button>
          <button
            onClick={() => { setScopeFilter("overdue"); setFDue("overdue"); onQueueChange?.("overdue") }}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors flex items-center gap-1 ${
              scopeFilter === "overdue" || fDue === "overdue" ? "bg-red-50 text-red-700 shadow-2xs font-bold" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
            Overdue
          </button>
          <button
            onClick={() => { setScopeFilter("review"); setFStatus("review"); onQueueChange?.("review") }}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors flex items-center gap-1 ${
              scopeFilter === "review" || fStatus === "review" ? "bg-amber-50 text-amber-700 shadow-2xs font-bold" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Review
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <Input
            className="h-8 pl-8 text-sm w-44" placeholder="Search tasks…"
            value={search} onChange={e => setSearch(e.target.value)}
          />
        </div>

        {/* Priority Filter */}
        <Select value={fPriority || "all"} onValueChange={v => setFPriority(v === "all" ? "" : v)}>
          <SelectTrigger className={`h-8 text-sm w-28 ${fPriority ? "border-blue-400 text-blue-700" : ""}`}>
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Priority: All</SelectItem>
            <SelectItem value="urgent">Urgent</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
          </SelectContent>
        </Select>

        {/* Type / Category Filter */}
        <Select value={fType || "all"} onValueChange={v => setFType(v === "all" ? "" : v)}>
          <SelectTrigger className={`h-8 text-sm w-28 ${fType ? "border-blue-400 text-blue-700" : ""}`}>
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Type: All</SelectItem>
            {typeOptions.map(t => <SelectItem key={t} value={t}>{formatTaskTypeLabel(t)}</SelectItem>)}
          </SelectContent>
        </Select>

        {/* Assignee Filter */}
        <Select value={fAssignee || "all"} onValueChange={v => setFAssignee(v === "all" ? "" : v)}>
          <SelectTrigger className={`h-8 text-sm w-32 ${fAssignee ? "border-blue-400 text-blue-700" : ""}`}>
            <SelectValue placeholder="Assignee" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Assignee: All</SelectItem>
            <SelectItem value="unassigned">Unassigned</SelectItem>
            {users.map(u => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
          </SelectContent>
        </Select>

        {/* Contract filter */}
        {!hideContractFilter && (
          <Select value={fContract || "all"} onValueChange={v => setFContract(v === "all" ? "" : v)}>
            <SelectTrigger className={`h-8 text-sm w-44 ${fContract ? "border-blue-400 text-blue-700" : ""}`}>
              <SelectValue placeholder="Contract" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Contract: All</SelectItem>
              {bundles.map(b => (
                <SelectItem key={b.id} value={String(b.id)}>{b.client_name} — {b.package_name ?? b.title}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Clear Filters Button */}
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs text-gray-500 hover:text-gray-900 px-2"
            onClick={() => {
              setFStatus("in_progress")
              setFClient("")
              setFPriority("")
              setFType("")
              setFContract(contractId ? String(contractId) : "")
              setFAssignee("")
              setFDue("")
              setFMonth("")
              setSearch("")
              setScopeFilter("in_progress")
              onQueueChange?.("in_progress")
            }}
          >
            Clear Filters
          </Button>
        )}

        {/* View Mode Switcher + Actions */}
        <div className="ml-auto flex items-center gap-2">
          {/* View mode toggle */}
          <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded-lg border border-gray-200">
            <button
              onClick={() => setViewMode("kanban")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                viewMode === "kanban"
                  ? "bg-white text-blue-700 shadow-2xs font-semibold"
                  : "text-gray-600 hover:text-gray-900"
              }`}
              title="Kanban Board View"
            >
              <Kanban className="w-3.5 h-3.5" />
              <span>Kanban</span>
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                viewMode === "list"
                  ? "bg-white text-blue-700 shadow-2xs font-semibold"
                  : "text-gray-600 hover:text-gray-900"
              }`}
              title="Table View"
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>

          <Button
            size="sm"
            className="h-8 text-xs gap-1.5 bg-blue-600 hover:bg-blue-700"
            onClick={onAddTaskClick || (() => setShowAddTask(true))}
          >
            <Plus className="w-3.5 h-3.5" /> Add Task
          </Button>

          <Button variant="ghost" size="sm" onClick={() => load(true)} disabled={refreshing} className="h-8 w-8 p-0">
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* ── Main Content Area + Side Detail Panel ── */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        <div className="flex-1 overflow-y-auto px-5 py-4 min-w-0">
          {loading ? (
            <div className="flex items-center justify-center h-48">
              <Loader2 className="w-7 h-7 animate-spin text-gray-300" />
            </div>
          ) : loadError ? (
            <div className="text-center py-16">
              <ListChecks className="w-10 h-10 mx-auto mb-3 opacity-30 text-red-300" />
              <p className="text-sm font-medium text-red-500">Failed to load tasks</p>
              <p className="text-xs text-gray-400 mt-1">{loadError}</p>
              <button onClick={() => load()} className="mt-3 text-xs text-blue-600 underline">Retry</button>
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <ListChecks className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm font-medium">
                {hasFilters ? "No tasks match the current filters" : "No tasks yet"}
              </p>
              {!hasFilters && (
                <p className="text-xs text-gray-400 mt-1">
                  Create tasks from the Add Task button or within Deliverables
                </p>
              )}
            </div>
          ) : viewMode === "list" ? (
            /* ── Table / List View ── */
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-2xs">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/70">
                    {["Task", "Client", "Deliverable", "Type", "Status", "Assignees", "Priority", "Due Date", ""].map(h => (
                      <th key={h} className="text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wide px-4 py-2.5 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredTasks.map(task => {
                    const isOverdue = isTaskOverdue(task)
                    const isSelected = selectedTask?.id === task.id
                    const taskAssignees = task.assignees ?? (task.assignee_id && task.assignee_name ? [{ id: task.assignee_id, name: task.assignee_name }] : [])

                    return (
                      <tr
                        key={task.id}
                        onClick={() => setSelectedTask(task)}
                        className={`hover:bg-blue-50/40 transition-colors cursor-pointer ${
                          isSelected ? "bg-blue-50/60" : ""
                        }`}
                      >
                        {/* Task Title */}
                        <td className="px-4 py-3 min-w-[180px]">
                          <div className="flex items-center gap-2">
                            <TaskIdBadge id={task.id} taskCode={task.task_code} size="xs" />
                            <span className={`text-xs font-semibold ${task.status === "done" ? "line-through text-gray-400" : "text-gray-800"}`}>
                              {task.title}
                            </span>
                          </div>
                        </td>

                        {/* Client */}
                        <td className="px-4 py-3 text-xs text-gray-600 whitespace-nowrap">
                          {task.client_name ? (
                            <span className="font-medium text-slate-700">{task.client_name}</span>
                          ) : (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>

                        {/* Deliverable */}
                        <td className="px-4 py-3 text-xs text-gray-500 truncate max-w-[160px]">
                          {task.deliverable_name || "—"}
                        </td>

                        {/* Type */}
                        <td className="px-4 py-3 whitespace-nowrap">
                          {task.type ? (
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${TYPE_COLORS[task.type] ?? "bg-gray-100 text-gray-600"}`}>
                              {formatTaskTypeLabel(task.type)}
                            </span>
                          ) : (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="px-4 py-3 whitespace-nowrap" onClick={e => e.stopPropagation()}>
                          <Select value={task.status} onValueChange={v => handleStatusChange(task.id, v as TaskStatus)}>
                            <SelectTrigger className={`h-6 text-[11px] font-semibold border-0 shadow-none px-2 py-0 rounded-full gap-1 w-auto ${TASK_STATUS_BADGE[task.status] ?? "bg-gray-100 text-gray-600"}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="pending">Pending</SelectItem>
                              <SelectItem value="in_progress">In Progress</SelectItem>
                              <SelectItem value="review">Review</SelectItem>
                              <SelectItem value="done">Done</SelectItem>
                              <SelectItem value="cancelled">Cancelled</SelectItem>
                            </SelectContent>
                          </Select>
                        </td>

                        {/* Assignees */}
                        <td className="px-4 py-3 whitespace-nowrap" onClick={e => e.stopPropagation()}>
                          <AssigneePicker
                            assignees={taskAssignees}
                            users={users}
                            onToggle={newAssignees => handleAssignTask(task.id, newAssignees)}
                            px={20}
                            disabled={task.status === "done"}
                          />
                        </td>

                        {/* Priority */}
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold capitalize ${PRIORITY_BADGE[task.priority] ?? "bg-gray-100 text-gray-600"}`}>
                            {task.priority}
                          </span>
                        </td>

                        {/* Due Date */}
                        <td className="px-4 py-3 whitespace-nowrap">
                          {task.due_date ? (
                            <span className={`inline-flex items-center gap-1 text-[11px] ${isOverdue ? "text-red-600 font-bold bg-red-50 px-1.5 py-0.5 rounded" : "text-gray-500"}`}>
                              <Calendar className="w-3 h-3" />
                              {new Date(task.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                            </span>
                          ) : (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="px-4 py-3 whitespace-nowrap text-right" onClick={e => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            <button
                              className="p-1 text-gray-400 hover:text-blue-600 rounded"
                              title="View details"
                              onClick={() => setSelectedTask(task)}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              className="p-1 text-gray-400 hover:text-red-500 rounded"
                              title="Delete"
                              onClick={() => handleDelete(task.id)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            /* ── Kanban View ── */
            <div className="flex gap-4 overflow-x-auto pb-4 h-full items-start">
              {kanbanCols.map(col => (
                <div key={col.key} className="flex-shrink-0 w-72 bg-slate-50/70 border border-slate-200/80 rounded-2xl p-3 flex flex-col max-h-full">
                  <div className="flex items-center gap-2 mb-3 px-1">
                    <span className={`w-2.5 h-2.5 rounded-full ${col.dotColor}`} />
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">{col.label}</span>
                    <span className="ml-auto bg-white border border-slate-200 text-slate-600 font-mono text-xs px-2 py-0.5 rounded-full shadow-2xs">
                      {col.tasks.length}
                    </span>
                  </div>
                  <div className="space-y-2.5 overflow-y-auto pr-0.5">
                    {col.tasks.map(task => (
                      <KanbanCard
                        key={task.id}
                        task={task}
                        users={users}
                        onSelect={t => setSelectedTask(t)}
                        onDelete={handleDelete}
                        onStatusChange={handleStatusChange}
                        onAssign={handleAssignTask}
                        onAddSubtask={handleAddSubtask}
                        onToggleSubtask={handleToggleSubtask}
                        onDeleteSubtask={handleDeleteSubtask}
                        isSelected={selectedTask?.id === task.id}
                      />
                    ))}
                    {col.tasks.length === 0 && (
                      <div className="border-2 border-dashed border-slate-200 rounded-xl py-10 text-center text-xs text-slate-400">
                        No tasks
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Sliding Detail View Side Panel (No Popups!) ── */}
        {selectedTask && (
          <TaskDetailSidePanel
            task={selectedTask}
            onClose={() => setSelectedTask(null)}
            onUpdated={(updated) => {
              if (updated) setSelectedTask(updated)
              load(true)
            }}
            onDeleted={(id) => {
              setSelectedTask(null)
              load(true)
            }}
            users={users}
            bundles={bundles}
          />
        )}
      </div>

      {/* Add Task Modal */}
      <AddTaskDialog
        bundles={bundles}
        users={users}
        open={showAddTask}
        defaultContractId={contractId}
        onClose={() => setShowAddTask(false)}
        onCreated={() => load(true)}
      />
    </div>
  )
}
