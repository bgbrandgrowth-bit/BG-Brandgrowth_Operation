"use client"

import { useEffect, useState, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import {
  ArrowLeft, Plus, Loader2, RefreshCw, Layers, ListChecks,
  Inbox, ChevronDown, ChevronRight, Pencil, Trash2, Check, X,
  User, Calendar, LayoutGrid, LayoutList, Search,
} from "lucide-react"
import {
  productionApi,
  type ProductionBundle, type ProdDeliverable, type ProdTask,
  type ProdSubtask, type DeliverableType, type DeliverableStatus,
  type TaskStatus, type TaskPriority, type QuotaUsage,
} from "@/lib/production-api"
import { serviceCategoriesApi, type ServiceCategory } from "@/lib/admin-api"
import { deliverableTemplateApi, type DeliverableTemplate } from "@/lib/deliverable-template-api"
import { apiClient } from "@/lib/api-client"
import { appConfirm } from "@/lib/app-dialog"
import DeliverableTaskBoard from "@/components/work/deliverable-task-board"
import CompleteOverdueDeliverableModal from "@/components/work/CompleteOverdueDeliverableModal"
import { TaskIdBadge } from "@/components/work/TaskIdBadge"

// ─── Constants ────────────────────────────────────────────────────────────────

const TYPE_COLORS: Record<string, string> = {
  design : "bg-violet-100 text-violet-700",
  video  : "bg-red-100    text-red-700",
  post   : "bg-blue-100   text-blue-700",
  ads    : "bg-amber-100  text-amber-700",
  copy   : "bg-green-100  text-green-700",
  other  : "bg-gray-100   text-gray-600",
}
const TYPE_BAR: Record<string, string> = {
  design : "bg-violet-500",
  video  : "bg-red-500",
  post   : "bg-blue-500",
  ads    : "bg-amber-500",
  copy   : "bg-emerald-500",
  other  : "bg-gray-400",
}
const STATUS_BADGE: Record<string, string> = {
  active    : "bg-emerald-100 text-emerald-700 border-emerald-200",
  pending   : "bg-amber-100   text-amber-700   border-amber-200",
  draft     : "bg-gray-100    text-gray-500    border-gray-200",
  completed : "bg-blue-100    text-blue-700    border-blue-200",
  cancelled : "bg-red-50      text-red-500     border-red-200",
}
const DELIVERABLE_STATUS_OPTS: { value: DeliverableStatus; label: string }[] = [
  { value: "pending",     label: "Pending"     },
  { value: "in_progress", label: "In Progress" },
  { value: "review",      label: "Review"      },
  { value: "done",        label: "Done"        },
  { value: "cancelled",   label: "Cancelled"   },
]
const TASK_STATUS_OPTS: { value: TaskStatus; label: string }[] = [
  { value: "pending",     label: "Pending"     },
  { value: "in_progress", label: "In Progress" },
  { value: "review",      label: "Review"      },
  { value: "done",        label: "Done"        },
  { value: "cancelled",   label: "Cancelled"   },
]
const TASK_STATUS_BADGE: Record<string, string> = {
  pending     : "bg-gray-100   text-gray-500",
  in_progress : "bg-blue-100  text-blue-700",
  review      : "bg-amber-100 text-amber-700",
  done        : "bg-emerald-100 text-emerald-700",
  cancelled   : "bg-red-50    text-red-400",
}
const PRIORITY_BADGE: Record<string, string> = {
  low    : "bg-gray-100   text-gray-500",
  medium : "bg-blue-100  text-blue-700",
  high   : "bg-orange-100 text-orange-700",
  urgent : "bg-red-100   text-red-700",
}
const TYPE_OPTS = ["design","video","post","ads","copy","other"]
const PRIORITY_OPTS: { value: TaskPriority; label: string }[] = [
  { value: "low",    label: "Low"    },
  { value: "medium", label: "Medium" },
  { value: "high",   label: "High"   },
  { value: "urgent", label: "Urgent" },
]

// ─── Quota Bar ────────────────────────────────────────────────────────────────

function QuotaBar({ q }: { q: QuotaUsage }) {
  const pct   = Math.min(q.pct, 100)
  const color = pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : (TYPE_BAR[q.type] ?? "bg-blue-500")
  return (
    <div className="flex items-center gap-2 min-w-0">
      <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium uppercase ${TYPE_COLORS[q.type] ?? "bg-gray-100 text-gray-600"}`} style={{ minWidth: 40 }}>
        {q.type}
      </span>
      <div className="flex-1 bg-gray-100 rounded-full h-1.5 overflow-hidden">
        <div className={`h-1.5 rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[11px] text-gray-500 tabular-nums">{q.used}/{q.total}</span>
    </div>
  )
}

// ─── Subtask Row ─────────────────────────────────────────────────────────────

function SubtaskRow({
  subtask, onToggle, onDelete,
}: {
  subtask: ProdSubtask
  onToggle: () => void
  onDelete: () => void
}) {
  return (
    <div className="flex items-center gap-2 py-1 group">
      <button
        onClick={onToggle}
        className={`w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center transition-colors ${
          subtask.completed ? "bg-emerald-500 border-emerald-500" : "border-gray-300 hover:border-emerald-500"
        }`}
      >
        {subtask.completed && <Check className="w-2.5 h-2.5 text-white" />}
      </button>
      <span className={`flex-1 text-xs ${subtask.completed ? "line-through text-gray-400" : "text-gray-700"}`}>
        {subtask.title}
      </span>
      <button
        onClick={onDelete}
        className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-red-500"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  )
}

// ─── Task Card ────────────────────────────────────────────────────────────────

function TaskCard({
  task, users, onUpdate, onDelete, onSubtaskToggle, onSubtaskAdd, onSubtaskDelete,
}: {
  task: ProdTask
  users: { id: number; name: string }[]
  onUpdate: (id: number, data: Partial<ProdTask>) => Promise<void>
  onDelete: (id: number) => Promise<void>
  onSubtaskToggle: (taskId: number, subtaskId: number, completed: boolean) => Promise<void>
  onSubtaskAdd: (taskId: number, title: string) => Promise<void>
  onSubtaskDelete: (taskId: number, subtaskId: number) => Promise<void>
}) {
  const [expanded, setExpanded]       = useState(false)
  const [newSubtask, setNewSubtask]   = useState("")
  const [addingSub, setAddingSub]     = useState(false)
  const [editing, setEditing]         = useState(false)
  const [editForm, setEditForm]       = useState<Partial<ProdTask>>(task)
  const [saving, setSaving]           = useState(false)

  const doneCount  = (task.subtasks || []).filter(s => s.completed).length
  const totalCount = (task.subtasks || []).length

  const handleSave = async () => {
    setSaving(true)
    await onUpdate(task.id, editForm)
    setEditing(false)
    setSaving(false)
  }

  const handleAddSub = async () => {
    if (!newSubtask.trim()) return
    setAddingSub(true)
    await onSubtaskAdd(task.id, newSubtask.trim())
    setNewSubtask("")
    setAddingSub(false)
  }

  return (
    <div className="border border-gray-200 rounded-lg bg-white shadow-sm">
      <div className="p-3">
        {editing ? (
          <div className="space-y-2">
            <Input
              className="h-7 text-sm"
              value={editForm.title ?? ""}
              onChange={e => setEditForm(f => ({ ...f, title: e.target.value }))}
              placeholder="Task title"
            />
            <div className="flex gap-2">
              <Select value={editForm.status ?? "pending"} onValueChange={v => setEditForm(f => ({ ...f, status: v as TaskStatus }))}>
                <SelectTrigger className="h-7 text-xs flex-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TASK_STATUS_OPTS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={editForm.priority ?? "medium"} onValueChange={v => setEditForm(f => ({ ...f, priority: v as TaskPriority }))}>
                <SelectTrigger className="h-7 text-xs flex-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRIORITY_OPTS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2">
              <Select
                value={editForm.assignee_id ? String(editForm.assignee_id) : "unassigned"}
                onValueChange={v => setEditForm(f => ({ ...f, assignee_id: v === "unassigned" ? null : Number(v) }))}
              >
                <SelectTrigger className="h-7 text-xs flex-1"><SelectValue placeholder="Assignee…" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {users.map(u => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input
                type="date"
                className="h-7 text-xs flex-1"
                value={editForm.due_date ?? ""}
                onChange={e => setEditForm(f => ({ ...f, due_date: e.target.value || null }))}
              />
            </div>
            <div className="flex gap-1.5 justify-end">
              <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => setEditing(false)}>Cancel</Button>
              <Button size="sm" className="h-6 text-xs" onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : "Save"}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-start gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800 leading-tight">{task.title}</p>
                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${TASK_STATUS_BADGE[task.status] ?? "bg-gray-100 text-gray-500"}`}>
                    {task.status.replace(/_/g, " ")}
                  </span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${PRIORITY_BADGE[task.priority] ?? "bg-gray-100 text-gray-500"}`}>
                    {task.priority}
                  </span>
                  {task.type && (
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${TYPE_COLORS[task.type] ?? "bg-gray-100 text-gray-500"}`}>
                      {task.type}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 mt-1.5">
                  {task.assignee_name && (
                    <span className="flex items-center gap-1 text-[11px] text-gray-500">
                      <User className="w-3 h-3" />{task.assignee_name}
                    </span>
                  )}
                  {task.due_date && (
                    <span className="flex items-center gap-1 text-[11px] text-gray-500">
                      <Calendar className="w-3 h-3" />
                      {new Date(task.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </span>
                  )}
                  {totalCount > 0 && (
                    <span className="text-[11px] text-gray-500">{doneCount}/{totalCount} subtasks</span>
                  )}
                </div>
              </div>
              <div className="flex gap-0.5 flex-shrink-0">
                <button className="p-1 text-gray-400 hover:text-blue-600 transition-colors" onClick={() => { setEditForm(task); setEditing(true) }}>
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button className="p-1 text-gray-400 hover:text-red-500 transition-colors" onClick={() => onDelete(task.id)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button className="p-1 text-gray-400 hover:text-gray-600 transition-colors" onClick={() => setExpanded(v => !v)}>
                  {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {expanded && !editing && (
        <div className="px-3 pb-3 border-t border-gray-100 pt-2">
          {(task.subtasks || []).map(s => (
            <SubtaskRow
              key={s.id}
              subtask={s}
              onToggle={() => onSubtaskToggle(task.id, s.id, !s.completed)}
              onDelete={() => onSubtaskDelete(task.id, s.id)}
            />
          ))}
          <div className="flex gap-1.5 mt-2">
            <Input
              className="h-6 text-xs flex-1"
              placeholder="Add subtask…"
              value={newSubtask}
              onChange={e => setNewSubtask(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") handleAddSub() }}
            />
            <Button size="sm" className="h-6 text-xs px-2" onClick={handleAddSub} disabled={addingSub || !newSubtask.trim()}>
              {addingSub ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Deliverable Section ──────────────────────────────────────────────────────

function DeliverableSection({
  deliverable, users, onUpdateDeliverable, onDeleteDeliverable,
  onUpdateTask, onDeleteTask, onAddTask,
  onSubtaskToggle, onSubtaskAdd, onSubtaskDelete,
}: {
  deliverable: ProdDeliverable
  users: { id: number; name: string }[]
  onUpdateDeliverable: (id: number, data: Partial<ProdDeliverable>) => Promise<void>
  onDeleteDeliverable: (id: number) => Promise<void>
  onUpdateTask: (id: number, data: Partial<ProdTask>) => Promise<void>
  onDeleteTask: (id: number) => Promise<void>
  onAddTask: (deliverableId: number, data: Partial<ProdTask>) => Promise<void>
  onSubtaskToggle: (taskId: number, subtaskId: number, completed: boolean) => Promise<void>
  onSubtaskAdd: (taskId: number, title: string) => Promise<void>
  onSubtaskDelete: (taskId: number, subtaskId: number) => Promise<void>
}) {
  const [expanded, setExpanded]       = useState(true)
  const [editingStatus, setEditingStatus] = useState(false)
  const [showOverdueModal, setShowOverdueModal] = useState(false)
  const [showAddTask, setShowAddTask] = useState(false)
  const [newTask, setNewTask]         = useState<Partial<ProdTask>>({ status: "pending", priority: "medium" })
  const [addingTask, setAddingTask]   = useState(false)
  const [view, setView]               = useState<"tasks" | "groups">("tasks")

  const DSTATUS_BADGE: Record<string, string> = {
    pending     : "bg-gray-100   text-gray-500",
    in_progress : "bg-blue-100  text-blue-700",
    review      : "bg-amber-100 text-amber-700",
    done        : "bg-emerald-100 text-emerald-700",
    cancelled   : "bg-red-50    text-red-400",
  }

  const handleAddTask = async () => {
    if (!newTask.title?.trim()) return
    setAddingTask(true)
    await onAddTask(deliverable.id, newTask)
    setNewTask({ status: "pending", priority: "medium" })
    setShowAddTask(false)
    setAddingTask(false)
  }

  return (
    <div className="border border-gray-200 rounded-xl bg-white">
      {/* Deliverable Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100">
        <button className="text-gray-400 hover:text-gray-600" onClick={() => setExpanded(v => !v)}>
          {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
        <span className={`text-[11px] px-1.5 py-0.5 rounded font-medium uppercase ${TYPE_COLORS[deliverable.type] ?? "bg-gray-100 text-gray-600"}`}>
          {deliverable.type}
        </span>
        <h3 className="flex-1 text-sm font-semibold text-gray-800">{deliverable.name}</h3>
        {editingStatus ? (
          <Select
            value={deliverable.status}
            onValueChange={async v => {
              const isPastDue = deliverable.due_date && new Date(deliverable.due_date).getTime() < new Date().setHours(0,0,0,0) && deliverable.status !== "done" && deliverable.status !== "cancelled"
              const activeTasks = (deliverable.tasks ?? []).filter(t => t.status !== "cancelled")
              const allTasksDone = activeTasks.length > 0 && activeTasks.every(t => t.status === "done" || (t.status as any) === "completed")
              if ((v === "done" || v === "completed") && isPastDue && !allTasksDone) {
                setShowOverdueModal(true)
                setEditingStatus(false)
                return
              }
              await onUpdateDeliverable(deliverable.id, { status: v as DeliverableStatus })
              setEditingStatus(false)
            }}
          >
            <SelectTrigger className="h-6 w-32 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {DELIVERABLE_STATUS_OPTS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              className={`text-[11px] px-2 py-0.5 rounded font-medium ${DSTATUS_BADGE[deliverable.status] ?? "bg-gray-100 text-gray-500"}`}
              onClick={() => setEditingStatus(true)}
            >
              {deliverable.status.replace(/_/g, " ")}
            </button>
            {(deliverable.is_completed_late || (deliverable.status === "done" && deliverable.overdue_reason)) && (
              <span
                className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300"
                title={deliverable.overdue_reason ? `Completed late: ${deliverable.overdue_reason}` : "Completed after original due date"}
              >
                Completed Late
              </span>
            )}
          </div>
        )}
        {deliverable.due_date && (
          <span className="text-[11px] text-gray-400">
            Due {new Date(deliverable.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </span>
        )}
        <span className="text-[11px] text-gray-400">×{deliverable.quota_consumed}</span>
        {/* View toggle */}
        <div className="flex items-center border border-gray-200 rounded-md overflow-hidden">
          <button
            onClick={() => setView("tasks")}
            className={`flex items-center gap-1 px-2 py-1 text-[10px] transition-colors ${
              view === "tasks" ? "bg-blue-600 text-white" : "text-gray-400 hover:bg-gray-50"
            }`}
            title="Tasks view"
          >
            <ListChecks className="w-3 h-3" /> Tasks
          </button>
          <button
            onClick={() => setView("groups")}
            className={`flex items-center gap-1 px-2 py-1 text-[10px] transition-colors ${
              view === "groups" ? "bg-blue-600 text-white" : "text-gray-400 hover:bg-gray-50"
            }`}
            title="Task Groups view"
          >
            <Layers className="w-3 h-3" /> Groups
          </button>
        </div>
        <button
          className="text-gray-400 hover:text-red-500 transition-colors"
          onClick={() => onDeleteDeliverable(deliverable.id)}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Tasks / Task Groups */}
      {expanded && view === "tasks" && (
        <div className="p-3 space-y-2">
          {(deliverable.tasks || []).map(task => (
            <TaskCard
              key={task.id}
              task={task}
              users={users}
              onUpdate={onUpdateTask}
              onDelete={onDeleteTask}
              onSubtaskToggle={onSubtaskToggle}
              onSubtaskAdd={onSubtaskAdd}
              onSubtaskDelete={onSubtaskDelete}
            />
          ))}

          {showAddTask ? (
            <div className="border border-dashed border-gray-300 rounded-lg p-3 space-y-2 bg-gray-50">
              <Input
                className="h-7 text-sm"
                placeholder="Task title *"
                value={newTask.title ?? ""}
                onChange={e => setNewTask(f => ({ ...f, title: e.target.value }))}
                autoFocus
              />
              <div className="flex gap-2">
                <Select value={newTask.status ?? "pending"} onValueChange={v => setNewTask(f => ({ ...f, status: v as TaskStatus }))}>
                  <SelectTrigger className="h-7 text-xs flex-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TASK_STATUS_OPTS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={newTask.priority ?? "medium"} onValueChange={v => setNewTask(f => ({ ...f, priority: v as TaskPriority }))}>
                  <SelectTrigger className="h-7 text-xs flex-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PRIORITY_OPTS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2">
                <Select
                  value={newTask.assignee_id ? String(newTask.assignee_id) : "unassigned"}
                  onValueChange={v => setNewTask(f => ({ ...f, assignee_id: v === "unassigned" ? undefined : Number(v) }))}
                >
                  <SelectTrigger className="h-7 text-xs flex-1"><SelectValue placeholder="Assignee…" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {users.map(u => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Input
                  type="date"
                  className="h-7 text-xs flex-1"
                  value={newTask.due_date ?? ""}
                  onChange={e => setNewTask(f => ({ ...f, due_date: e.target.value || undefined }))}
                />
              </div>
              <div className="flex gap-1.5 justify-end">
                <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => { setShowAddTask(false); setNewTask({ status: "pending", priority: "medium" }) }}>
                  Cancel
                </Button>
                <Button size="sm" className="h-6 text-xs" onClick={handleAddTask} disabled={addingTask || !newTask.title?.trim()}>
                  {addingTask ? <Loader2 className="w-3 h-3 animate-spin" /> : "Add"}
                </Button>
              </div>
            </div>
          ) : (
            <button
              className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-blue-600 transition-colors py-1 px-2"
              onClick={() => setShowAddTask(true)}
            >
              <Plus className="w-3.5 h-3.5" /> Add task
            </button>
          )}
        </div>
      )}

      {expanded && view === "groups" && (
        <div className="p-4">
          <DeliverableTaskBoard
            deliverableId={deliverable.id}
            deliverableName={deliverable.name}
          />
        </div>
      )}

      <CompleteOverdueDeliverableModal
        open={showOverdueModal}
        deliverable={deliverable}
        onClose={() => setShowOverdueModal(false)}
        onConfirm={async (reason) => {
          await onUpdateDeliverable(deliverable.id, { status: "done" as DeliverableStatus, overdue_reason: reason } as any)
          setShowOverdueModal(false)
        }}
      />
    </div>
  )
}

// ─── Add Deliverable Dialog ───────────────────────────────────────────────────

function AddDeliverableDialog({
  open, contractId, onClose, onCreated,
}: {
  open: boolean
  contractId: number
  onClose: () => void
  onCreated: () => void
}) {
  const [form, setForm] = useState({
    name: "", type: "design" as DeliverableType,
    status: "pending" as DeliverableStatus,
    due_date: "", assigned_team: "", notes: "",
    quota_consumed: "1",
  })
  const [saving,        setSaving]        = useState(false)
  const [error,         setError]         = useState("")
  const [categories,    setCategories]    = useState<ServiceCategory[]>([])
  const [templates,     setTemplates]     = useState<DeliverableTemplate[]>([])
  const [selectedTplId, setSelectedTplId] = useState<number | null>(null)
  const [catLoading,    setCatLoading]    = useState(false)

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  // Load categories + templates when dialog opens
  useEffect(() => {
    if (!open) return
    setCatLoading(true)
    setTemplates([])
    setSelectedTplId(null)
    Promise.all([
      serviceCategoriesApi.getList(true),
      deliverableTemplateApi.getAll(),
    ]).then(([catsRes, tplRes]) => {
      const cats = (catsRes as any)?.data ?? (catsRes as any) ?? []
      setCategories(Array.isArray(cats) ? cats : [])
      if (tplRes?.success) setTemplates((tplRes.data ?? []).filter((t: DeliverableTemplate) => t.is_active))
    }).catch(() => {}).finally(() => setCatLoading(false))
  }, [open])

  const handleSubmit = async () => {
    if (!form.name.trim()) { setError("Name is required."); return }
    setSaving(true); setError("")
    try {
      await productionApi.createDeliverable(contractId, {
        name                    : form.name,
        type                    : form.type,
        status                  : form.status,
        due_date                : form.due_date || undefined,
        assigned_team           : form.assigned_team || undefined,
        notes                   : form.notes || undefined,
        quota_consumed          : Number(form.quota_consumed) || 1,
        deliverable_template_id : selectedTplId ?? undefined,
      })
      onCreated(); onClose()
      setForm({ name: "", type: "design", status: "pending", due_date: "", assigned_team: "", notes: "", quota_consumed: "1" })
      setSelectedTplId(null)
    } catch { setError("Failed to create deliverable.") }
    finally { setSaving(false) }
  }

  const matchingTemplates = templates.filter(t => t.category === form.type)
  const selectedTpl = matchingTemplates.find(t => t.id === selectedTplId) ?? null

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Add Deliverable</DialogTitle></DialogHeader>
        <div className="space-y-3 py-1">
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Name *</label>
            <Input className="h-8 text-sm" value={form.name} onChange={e => set("name", e.target.value)} placeholder="e.g. Monthly Instagram Posts" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Type</label>
              {catLoading ? (
                <div className="flex items-center gap-1.5 h-8 text-xs text-gray-400"><Loader2 className="w-3 h-3 animate-spin" /> Loading…</div>
              ) : (
                <Select value={form.type} onValueChange={v => { set("type", v); setSelectedTplId(null) }}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {categories.length > 0
                      ? categories.map(c => (
                          <SelectItem key={c.id} value={c.slug}>
                            <span className="flex items-center gap-2">
                              <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ background: c.colour }} />
                              {c.name}
                            </span>
                          </SelectItem>
                        ))
                      : TYPE_OPTS.map(t => <SelectItem key={t} value={t}>{t.charAt(0).toUpperCase()+t.slice(1)}</SelectItem>)
                    }
                  </SelectContent>
                </Select>
              )}
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Quota</label>
              <Input className="h-8 text-sm" type="number" min={1} value={form.quota_consumed} onChange={e => set("quota_consumed", e.target.value)} />
            </div>
          </div>

          {/* Task template picker — only shows if matching templates exist */}
          {matchingTemplates.length > 0 && (
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-primary" /> Task Template <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <Select
                value={selectedTplId ? String(selectedTplId) : "__none__"}
                onValueChange={v => setSelectedTplId(v === "__none__" ? null : Number(v))}
              >
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— No template (start blank) —</SelectItem>
                  {matchingTemplates.map(t => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      <span className="flex items-center gap-2">
                        <Layers className="w-3 h-3 text-primary/60" />
                        {t.name}
                        <span className="text-[10px] text-gray-400">
                          {t.groups?.length ?? 0}g
                          {' · '}{t.groups?.reduce((a,g)=>a+(g.tasks?.length??0),0)??0}t
                          {' · '}{t.groups?.reduce((a,g)=>a+g.tasks?.reduce((b,tk)=>b+(tk.subtasks?.length??0),0),0)??0}s
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedTpl && (
                <div className="mt-1.5 rounded-md bg-primary/5 border border-primary/20 px-2.5 py-2 text-xs text-primary/80 space-y-0.5">
                  {(selectedTpl.groups ?? []).map((g, i) => (
                  <div key={i} className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary/40 shrink-0" />
                      <span className="font-medium">{g.name}</span>
                      <span className="text-gray-400">· {g.tasks?.length ?? 0} tasks</span>
                    </div>
                    {(g.tasks ?? []).map((tk, ti) => (
                      <div key={ti} className="flex items-center gap-1.5 pl-3">
                        <span className="w-1 h-1 rounded-full bg-primary/20 shrink-0" />
                        <span className="text-primary/60">{tk.title}</span>
                        {(tk.subtasks?.length ?? 0) > 0 && (
                          <span className="text-gray-400">· {tk.subtasks!.length} subtask{tk.subtasks!.length !== 1 ? 's' : ''}</span>
                        )}
                      </div>
                    ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Due Date</label>
            <Input className="h-8 text-sm" type="date" value={form.due_date} onChange={e => set("due_date", e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Assigned Team</label>
            <Input className="h-8 text-sm" value={form.assigned_team} onChange={e => set("assigned_team", e.target.value)} placeholder="e.g. Design Team" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Notes</label>
            <textarea
              className="w-full border border-gray-200 rounded-lg text-sm px-3 py-2 min-h-[60px] resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={form.notes} onChange={e => set("notes", e.target.value)} placeholder="Optional notes…"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSubmit} disabled={saving}>
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
            Add Deliverable
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function BundleDetailPage() {
  const params    = useParams()
  const router    = useRouter()
  const id        = Number(params.id)

  const [bundle, setBundle]           = useState<ProductionBundle | null>(null)
  const [allBundles, setAllBundles]   = useState<ProductionBundle[]>([])
  const [users, setUsers]             = useState<{ id: number; name: string }[]>([])
  const [loading, setLoading]         = useState(true)
  const [refreshing, setRefreshing]   = useState(false)
  const [showAddDel, setShowAddDel]   = useState(false)
  const [activeTab, setActiveTab]     = useState<"deliverables" | "tasks">("deliverables")
  const [sidebarSearch, setSidebarSearch] = useState("")
  const [sidebarFilter, setSidebarFilter] = useState<"all" | "active" | "completed">("all")
  const [delSearch,     setDelSearch]     = useState("")
  const [delStatusFilter, setDelStatusFilter] = useState("all")
  const [delTypeFilter,   setDelTypeFilter]   = useState("all")

  // ── Optimistic-update helpers ─────────────────────────────────────────
  const patchTask = useCallback((taskId: number, patch: Partial<ProdTask>) => {
    setBundle(prev => {
      if (!prev) return prev
      return {
        ...prev,
        deliverables: (prev.deliverables ?? []).map(d => ({
          ...d,
          tasks: (d.tasks ?? []).map(t => t.id === taskId ? { ...t, ...patch } : t),
        })),
      } as ProductionBundle
    })
  }, [])

  const patchSubtask = useCallback((subtaskId: number, patch: Partial<ProdSubtask>) => {
    setBundle(prev => {
      if (!prev) return prev
      return {
        ...prev,
        deliverables: (prev.deliverables ?? []).map(d => ({
          ...d,
          tasks: (d.tasks ?? []).map(t => ({
            ...t,
            subtasks: (t.subtasks ?? []).map(s => s.id === subtaskId ? { ...s, ...patch } : s),
          })),
        })),
      } as ProductionBundle
    })
  }, [])

  const patchDeliverable = useCallback((deliverableId: number, patch: Partial<ProdDeliverable>) => {
    setBundle(prev => {
      if (!prev) return prev
      return {
        ...prev,
        deliverables: (prev.deliverables ?? []).map(d => d.id === deliverableId ? { ...d, ...patch } : d),
      } as ProductionBundle
    })
  }, [])

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true); else setRefreshing(true)
    try {
      const [bundleRes, usersRes, allRes] = await Promise.all([
        productionApi.getBundle(id),
        productionApi.getUsers(),
        productionApi.getBundles(),
      ])
      setBundle((bundleRes as any).data)
      setUsers((usersRes as any).data ?? [])
      setAllBundles((allRes as any).data ?? [])
    } catch { /* silent */ }
    finally { setLoading(false); setRefreshing(false) }
  }, [id])

  useEffect(() => { load() }, [load])

  // ── Deliverable mutations
  const handleUpdateDeliverable = async (dId: number, data: Partial<ProdDeliverable>) => {
    patchDeliverable(dId, data)
    try {
      await productionApi.updateDeliverable(dId, data as any)
    } catch {
      await load(true) // revert on error
    }
  }
  const handleDeleteDeliverable = async (dId: number) => {
    if (!(await appConfirm("Delete this deliverable and all its tasks?"))) return
    await productionApi.deleteDeliverable(dId)
    apiClient.clearCacheFor('bundles')
    await load(true)
  }

  // ── Task mutations
  const handleAddTask = async (deliverableId: number, data: Partial<ProdTask>) => {
    await productionApi.createTask(deliverableId, { title: data.title!, ...(data as any) })
    apiClient.clearCacheFor('bundles')
    await load(true)
  }
  const handleUpdateTask = async (tId: number, data: Partial<ProdTask>) => {
    // Optimistic update including assignee_name lookup when assignee changes
    const optimistic: Partial<ProdTask> = { ...data }
    if ('assignee_id' in data) {
      optimistic.assignee_name = data.assignee_id
        ? (users.find(u => u.id === data.assignee_id)?.name ?? null)
        : null
    }
    patchTask(tId, optimistic)
    try {
      await productionApi.updateTask(tId, data as any)
    } catch {
      await load(true) // revert on error
    }
  }
  const handleDeleteTask = async (tId: number) => {
    if (!(await appConfirm("Delete this task?"))) return
    // Optimistic removal
    setBundle(prev => {
      if (!prev) return prev
      return {
        ...prev,
        deliverables: (prev.deliverables ?? []).map(d => ({
          ...d,
          tasks: (d.tasks ?? []).filter(t => t.id !== tId),
        })),
      } as ProductionBundle
    })
    try {
      await productionApi.deleteTask(tId)
    } catch {
      apiClient.clearCacheFor('bundles')
      await load(true) // revert on error
    }
  }

  // ── Subtask mutations
  const handleSubtaskToggle = async (taskId: number, subtaskId: number, completed: boolean) => {
    patchSubtask(subtaskId, { completed })
    try {
      const res = await productionApi.updateSubtask(subtaskId, { completed })
      if (res) {
        if (res.checklist_item || res.data) {
          patchSubtask(subtaskId, res.checklist_item || res.data)
        }
        if (res.task_status) {
          patchTask(taskId, { status: res.task_status as any })
        }
        if (res.deliverable_status) {
          setBundle(prev => {
            if (!prev) return prev
            return {
              ...prev,
              deliverables: (prev.deliverables ?? []).map(d => {
                const hasTask = (d.tasks ?? []).some(t => t.id === taskId)
                return hasTask ? { ...d, status: res.deliverable_status as any } : d
              }),
            } as ProductionBundle
          })
        }
      }
    } catch {
      patchSubtask(subtaskId, { completed: !completed }) // revert toggle
    }
  }
  const handleSubtaskAdd = async (taskId: number, title: string) => {
    await productionApi.createSubtask(taskId, { title })
    apiClient.clearCacheFor('bundles')
    await load(true)
  }
  const handleSubtaskDelete = async (taskId: number, subtaskId: number) => {
    // Optimistic removal
    patchSubtask(subtaskId, { _removing: true } as any)
    setBundle(prev => {
      if (!prev) return prev
      return {
        ...prev,
        deliverables: (prev.deliverables ?? []).map(d => ({
          ...d,
          tasks: (d.tasks ?? []).map(t => ({
            ...t,
            subtasks: (t.subtasks ?? []).filter(s => s.id !== subtaskId),
          })),
        })),
      } as ProductionBundle
    })
    try {
      await productionApi.deleteSubtask(subtaskId)
    } catch {
      apiClient.clearCacheFor('bundles')
      await load(true) // revert on error
    }
  }

  const sidebarFiltered = allBundles.filter(b => {
    const hasWork = (b.stats?.total_tasks ?? 0) > 0 || (b.stats?.new_requests ?? 0) > 0 || (b.deliverables && b.deliverables.length > 0)
    if (!sidebarSearch && !hasWork) return false
    const matchSearch = !sidebarSearch ||
      b.title.toLowerCase().includes(sidebarSearch.toLowerCase()) ||
      b.client_name.toLowerCase().includes(sidebarSearch.toLowerCase())
    const matchFilter =
      sidebarFilter === "all" ||
      (sidebarFilter === "active"    && b.status === "active") ||
      (sidebarFilter === "completed" && b.status === "completed")
    return matchSearch && matchFilter
  })

  const sidebarClients = Array.from(
    sidebarFiltered.reduce((map, b) => {
      if (!map.has(b.client_name)) map.set(b.client_name, [])
      map.get(b.client_name)!.push(b)
      return map
    }, new Map<string, ProductionBundle[]>())
  )

  if (loading) {
    return (
      <div className="main-content flex h-screen overflow-hidden bg-[#F8FAFC] items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-gray-300" />
      </div>
    )
  }

  if (!bundle) {
    return (
      <div className="main-content flex h-screen overflow-hidden bg-[#F8FAFC] flex-col items-center justify-center gap-3">
        <p className="text-gray-500">Bundle not found.</p>
        <Button variant="outline" size="sm" onClick={() => router.push("/work/contracts")}>
          <ArrowLeft className="w-4 h-4 mr-1.5" /> Back
        </Button>
      </div>
    )
  }

  const allTasks = (bundle.deliverables ?? []).flatMap(d => d.tasks ?? [])

  const allDeliverables     = bundle.deliverables ?? []
  const delTypeOptions      = [...new Set(allDeliverables.map(d => d.type))].sort()
  const filteredDeliverables = allDeliverables.filter(d => {
    const matchSearch = !delSearch || d.name.toLowerCase().includes(delSearch.toLowerCase())
    const matchStatus = delStatusFilter === "all" || d.status === delStatusFilter
    const matchType   = delTypeFilter   === "all" || d.type   === delTypeFilter
    return matchSearch && matchStatus && matchType
  })

  return (
    <div className="main-content flex h-screen overflow-hidden bg-[#F8FAFC]">

      {/* ── LEFT SIDEBAR ──────────────────────────────────────────────── */}
      <aside className="w-[272px] flex-shrink-0 flex flex-col bg-white border-r border-gray-200 h-full">
        {/* Sidebar Header */}
        <div className="px-4 pt-4 pb-2 flex items-center justify-between">
          <span className="text-sm font-semibold text-gray-800">Contracts</span>
          <span className="text-[11px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-full tabular-nums">
            {sidebarFiltered.length}
          </span>
        </div>

        {/* Search */}
        <div className="px-3 pb-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input
              className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
              placeholder="Search contracts…"
              value={sidebarSearch}
              onChange={e => setSidebarSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Filter tabs */}
        <div className="px-3 pb-2 flex gap-1">
          {(["all", "active", "completed"] as const).map(f => (
            <button
              key={f}
              onClick={() => setSidebarFilter(f)}
              className={`flex-1 py-1 rounded-md text-[11px] font-medium capitalize transition-colors ${
                sidebarFilter === f
                  ? "bg-blue-600 text-white"
                  : "text-gray-500 hover:bg-gray-100"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Contract list */}
        <div className="flex-1 overflow-y-auto px-2 pb-2">
          {sidebarClients.length === 0 ? (
            <p className="text-xs text-gray-400 text-center mt-8">No contracts found</p>
          ) : (
            sidebarClients.map(([clientName, contracts]) => (
              <div key={clientName} className="mb-3">
                {/* Client group header */}
                <div className="flex items-center gap-2 px-2 py-1.5">
                  <div className="w-5 h-5 rounded-full bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0">
                    {clientName.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide truncate flex-1">
                    {clientName}
                  </span>
                  <span className="text-[10px] bg-blue-50 text-blue-600 px-1.5 rounded-full">
                    {contracts.filter(b => b.status === "active").length}
                  </span>
                </div>

                {/* Contract rows */}
                {contracts.map(b => {
                  const isSelected = b.id === id
                  const doneTasks  = b.stats?.done_tasks ?? 0
                  const totalTasks = b.stats?.total_tasks ?? 0
                  const isOverdue  = (b.stats?.overdue_tasks ?? 0) > 0
                  const hasReqs    = (b.stats?.new_requests ?? 0) > 0
                  const value      = b.value ?? 0

                  return (
                    <button
                      key={b.id}
                      onClick={() => router.push(`/work/contracts/${b.id}`)}
                      className={`w-full text-left rounded-lg px-2 py-2 mb-0.5 transition-all group ${
                        isSelected
                          ? "bg-blue-50 border-l-[3px] border-blue-500 pl-[5px]"
                          : "hover:bg-gray-50 border-l-[3px] border-transparent"
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <span className={`mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                          b.status === "active" ? "bg-emerald-400" :
                          b.status === "completed" ? "bg-blue-400" : "bg-gray-300"
                        }`} />
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs font-medium truncate ${isSelected ? "text-blue-700" : "text-gray-700"}`}>
                            {b.title}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {totalTasks > 0 && (
                              <span className="text-[10px] text-gray-400">
                                {doneTasks}/{totalTasks}
                              </span>
                            )}
                            {isOverdue && (
                              <span className="text-[9px] bg-red-100 text-red-600 px-1 rounded font-medium">overdue</span>
                            )}
                            {hasReqs && (
                              <span className="text-[9px] bg-amber-100 text-amber-600 px-1 rounded font-medium">req</span>
                            )}
                          </div>
                        </div>
                        {value > 0 && (
                          <span className="text-[10px] text-gray-400 tabular-nums flex-shrink-0">
                            ${value.toLocaleString()}
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer stats */}
        <div className="border-t border-gray-100 px-4 py-2 flex items-center justify-around text-center">
          <div>
            <p className="text-xs font-semibold text-gray-700">{allBundles.filter(b => b.status === "active").length}</p>
            <p className="text-[10px] text-gray-400">Active</p>
          </div>
          <div>
            <p className={`text-xs font-semibold ${allBundles.reduce((acc, b) => acc + (b.stats?.overdue_tasks ?? 0), 0) > 0 ? "text-red-600" : "text-gray-700"}`}>
              {allBundles.reduce((acc, b) => acc + (b.stats?.overdue_tasks ?? 0), 0)}
            </p>
            <p className="text-[10px] text-gray-400">Overdue</p>
          </div>
          <div>
            <p className={`text-xs font-semibold ${allBundles.reduce((acc, b) => acc + (b.stats?.new_requests ?? 0), 0) > 0 ? "text-amber-600" : "text-gray-700"}`}>
              {allBundles.reduce((acc, b) => acc + (b.stats?.new_requests ?? 0), 0)}
            </p>
            <p className="text-[10px] text-gray-400">Requests</p>
          </div>
        </div>
      </aside>

      {/* ── RIGHT PANEL ───────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-6 py-3 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-xs text-gray-400 font-medium">{bundle.client_name}</p>
              <h1 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                {bundle.title}
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${STATUS_BADGE[bundle.status] ?? "bg-gray-100 text-gray-500 border-gray-200"}`}>
                  {bundle.status}
                </span>
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => load(true)} disabled={refreshing} className="h-8">
                <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              </Button>
              <Button size="sm" className="h-8 gap-1.5" onClick={() => setShowAddDel(true)}>
                <Plus className="w-3.5 h-3.5" /> Add Deliverable
              </Button>
            </div>
          </div>

          {/* Sub-nav tabs */}
          <div className="flex items-center gap-1 mt-2">
            {[
              { href: "/work/contracts",            icon: LayoutGrid, label: "All Contracts" },
              { href: "/work/contracts/task-board", icon: ListChecks, label: "Task Board"    },
              { href: "/work/contracts/inbox",      icon: Inbox,      label: "Inbox"         },
            ].map(({ href, icon: Icon, label }) => (
              <Link key={href} href={href}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-gray-500 hover:text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <Icon className="w-3.5 h-3.5" />{label}
              </Link>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
        {/* ── Bundle meta row ──────────────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
          {/* Stats */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-4">
            <div className="grid grid-cols-5 gap-3">
              {[
                { label: "Total Tasks",  val: bundle.stats.total_tasks   },
                { label: "Done",         val: bundle.stats.done_tasks,   green: true },
                { label: "Overdue",      val: bundle.stats.overdue_tasks, red: bundle.stats.overdue_tasks > 0 },
                { label: "In Review",    val: bundle.stats.in_review     },
                { label: "New Requests", val: bundle.stats.new_requests, amber: bundle.stats.new_requests > 0 },
              ].map(({ label, val, green, red, amber }) => (
                <div key={label} className="text-center">
                  <p className={`text-2xl font-semibold tabular-nums ${red ? "text-red-600" : amber ? "text-amber-600" : green ? "text-emerald-600" : "text-gray-800"}`}>
                    {val}
                  </p>
                  <p className="text-[11px] text-gray-400 mt-0.5">{label}</p>
                </div>
              ))}
            </div>
            {bundle.package_name && (
              <div className="mt-3 pt-3 border-t border-gray-100 flex items-center gap-2 text-xs text-gray-500">
                <span className="bg-gray-100 border border-gray-200 rounded px-1.5 py-0.5">{bundle.package_name}</span>
                <span className="capitalize">{bundle.contract_type}</span>
                {bundle.end_date && (
                  <span className="ml-auto">
                    Due <span className="font-medium text-gray-700">
                      {new Date(bundle.end_date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                    </span>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Quota */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Quota Usage</p>
            {bundle.quota_usage.length > 0 ? (
              <div className="space-y-2.5">
                {bundle.quota_usage.map(q => <QuotaBar key={q.type} q={q} />)}
              </div>
            ) : (
              <p className="text-xs text-gray-400 italic">No quota config for this package.</p>
            )}
          </div>
        </div>

        {/* ── Tabs ─────────────────────────────────────────────────────── */}
        <div className="flex items-center gap-1 mb-4 border-b border-gray-200 pb-0">
          {(["deliverables", "tasks"] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 text-sm font-medium capitalize border-b-2 transition-colors -mb-px ${
                activeTab === tab
                  ? "border-blue-600 text-blue-700"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              {tab}
              <span className="ml-1.5 bg-gray-100 text-gray-500 text-[10px] px-1.5 rounded-full">
                {tab === "deliverables" ? (bundle.deliverables ?? []).length : allTasks.length}
              </span>
            </button>
          ))}
        </div>

        {/* ── Deliverables Tab ─────────────────────────────────────────── */}
        {activeTab === "deliverables" && (
          <div className="space-y-4">
            {/* Search & Filter bar */}
            {allDeliverables.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                  <input
                    value={delSearch}
                    onChange={e => setDelSearch(e.target.value)}
                    placeholder="Search deliverables…"
                    className="w-full h-8 pl-8 pr-3 text-sm border border-gray-200 rounded-lg focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none bg-white"
                  />
                </div>
                <Select value={delStatusFilter} onValueChange={setDelStatusFilter}>
                  <SelectTrigger className="h-8 text-sm w-36">
                    <SelectValue placeholder="Status: All" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Status: All</SelectItem>
                    {DELIVERABLE_STATUS_OPTS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={delTypeFilter} onValueChange={setDelTypeFilter}>
                  <SelectTrigger className="h-8 text-sm w-32">
                    <SelectValue placeholder="Type: All" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Type: All</SelectItem>
                    {delTypeOptions.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
                  </SelectContent>
                </Select>
                {(delSearch || delStatusFilter !== "all" || delTypeFilter !== "all") && (
                  <button onClick={() => { setDelSearch(""); setDelStatusFilter("all"); setDelTypeFilter("all") }} className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1">
                    <X className="w-3 h-3" /> Clear
                  </button>
                )}
              </div>
            )}

            {allDeliverables.length === 0 ? (
              <div className="text-center py-16 text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
                <Layers className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm font-medium">No deliverables yet</p>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => setShowAddDel(true)}>
                  <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Deliverable
                </Button>
              </div>
            ) : filteredDeliverables.length === 0 ? (
              <div className="text-center py-10 text-gray-400">
                <p className="text-sm">No deliverables match your filters.</p>
              </div>
            ) : (
              filteredDeliverables.map(d => (
                <DeliverableSection
                  key={d.id}
                  deliverable={d}
                  users={users}
                  onUpdateDeliverable={handleUpdateDeliverable}
                  onDeleteDeliverable={handleDeleteDeliverable}
                  onUpdateTask={handleUpdateTask}
                  onDeleteTask={handleDeleteTask}
                  onAddTask={handleAddTask}
                  onSubtaskToggle={handleSubtaskToggle}
                  onSubtaskAdd={handleSubtaskAdd}
                  onSubtaskDelete={handleSubtaskDelete}
                />
              ))
            )}
          </div>
        )}

        {/* ── Tasks Tab ────────────────────────────────────────────────── */}
        {activeTab === "tasks" && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            {allTasks.length === 0 ? (
              <div className="text-center py-16 text-gray-400">
                <p className="text-sm font-medium">No tasks yet</p>
                <p className="text-xs mt-1">Add deliverables and tasks from the Deliverables tab</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    {["Task","Deliverable","Type","Status","Priority","Assignee","Due Date"].map(h => (
                      <th key={h} className="text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wide px-4 py-2.5">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {allTasks.map(task => (
                    <tr key={task.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-2.5 font-medium text-gray-800">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <TaskIdBadge id={task.id} taskCode={task.task_code} size="xs" />
                          <span className="truncate">{task.title}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-gray-500">
                        {(bundle.deliverables ?? []).find(d => (d.tasks ?? []).some(t => t.id === task.id))?.name ?? "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        {task.type && (
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${TYPE_COLORS[task.type] ?? "bg-gray-100 text-gray-500"}`}>
                            {task.type}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${TASK_STATUS_BADGE[task.status] ?? "bg-gray-100 text-gray-500"}`}>
                          {task.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${PRIORITY_BADGE[task.priority] ?? "bg-gray-100 text-gray-500"}`}>
                          {task.priority}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-gray-500">{task.assignee_name ?? "—"}</td>
                      <td className="px-4 py-2.5 text-gray-500">
                        {task.due_date
                          ? new Date(task.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      <AddDeliverableDialog
        open={showAddDel}
        contractId={id}
        onClose={() => setShowAddDel(false)}
        onCreated={() => load(true)}
      />
    </div>
  </div>
  )
}
