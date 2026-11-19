"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import {
  ChevronDown, ChevronRight, Plus, Trash2, Loader2,
  Check, Circle, Clock, PlayCircle, CheckCircle2,
  UserCircle, Calendar, Layers, Search, AlertTriangle,
  Square, CheckSquare, X, User,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogTitle,
} from "@/components/ui/dialog"
import { taskGroupApi, type ProdTaskGroup, type ProdGroupTask, type ProdGroupSubtask, type GroupStatus } from "@/lib/task-group-api"
import { productionApi, type TaskStatus } from "@/lib/production-api"
import { deliverableTemplateApi, type DeliverableTemplate } from "@/lib/deliverable-template-api"
import { serviceCategoriesApi, type ServiceCategory } from "@/lib/admin-api"
import { appConfirm } from "@/lib/app-dialog"
import { normalizeTaskStatus, type CanonTaskStatus } from "@/lib/work-status"
import { TaskIdBadge } from "./TaskIdBadge"

// ─── Types ────────────────────────────────────────────────────────────────────

interface StaffUser { id: number; name: string; email?: string }

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_CYCLE: CanonTaskStatus[] = ["pending", "in_progress", "review", "completed"]

const STATUS_ICONS: Record<CanonTaskStatus, React.ReactNode> = {
  pending:     <Circle className="w-4 h-4 text-gray-400" />,
  in_progress: <PlayCircle className="w-4 h-4 text-blue-500" />,
  review:      <Clock className="w-4 h-4 text-amber-500" />,
  completed:   <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
  cancelled:   <Circle className="w-4 h-4 text-red-400" />,
  failed:      <Circle className="w-4 h-4 text-red-500" />,
  obs:         <Clock className="w-4 h-4 text-purple-500" />,
  delayed:     <Clock className="w-4 h-4 text-amber-500" />,
}

const STATUS_LABEL: Record<CanonTaskStatus, string> = {
  pending:     "Pending",
  in_progress: "In Progress",
  review:      "Review",
  completed:   "Completed",
  cancelled:   "Cancelled",
  failed:      "Failed",
  obs:         "OBS",
  delayed:     "Delayed",
}

const GROUP_STATUS_STYLE: Record<GroupStatus, string> = {
  pending:     "bg-gray-100 text-gray-500",
  in_progress: "bg-blue-100 text-blue-700",
  done:        "bg-emerald-100 text-emerald-700",
}

const ROLE_BADGE_STYLE: Record<string, string> = {
  designer:          "bg-violet-100 text-violet-700",
  art_director:      "bg-purple-100 text-purple-700",
  account_manager:   "bg-blue-100 text-blue-700",
  content_creator:   "bg-green-100 text-green-700",
  social_media_manager: "bg-pink-100 text-pink-700",
  copywriter:        "bg-teal-100 text-teal-700",
  video_editor:      "bg-red-100 text-red-700",
  photographer:      "bg-orange-100 text-orange-700",
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function roleLabel(role: string | null): string {
  if (!role) return ""
  return role.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())
}

/** Flatten nested assignee relation → flat fields the component expects */
function normalizeTask(t: any): ProdGroupTask {
  return {
    ...t,
    assignee_id:   t.assignee_id   ?? t.assignee?.id   ?? null,
    assignee_name: t.assignee_name ?? t.assignee?.name ?? null,
    subtasks: (t.subtasks ?? []).map((s: any) => ({
      ...s,
      assignee_id:   s.assignee_id   ?? s.assignee?.id   ?? null,
      assignee_name: s.assignee_name ?? s.assignee?.name ?? null,
    })),
  }
}

// ─── User Avatar ───────────────────────────────────────────────────────────────────────────

const AVATAR_COLORS = [
  "bg-blue-500","bg-violet-500","bg-emerald-500",
  "bg-amber-500","bg-rose-500","bg-teal-500","bg-indigo-500",
]

function UserAvatar({ name, px = 20 }: { name?: string | null; px?: number }) {
  if (!name) return (
    <UserCircle style={{ width: px, height: px }} className="text-gray-300 shrink-0" />
  )
  const initials = name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()
  const color    = AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length]
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full ${color} text-white font-semibold shrink-0 select-none`}
      style={{ width: px, height: px, fontSize: px <= 16 ? 8 : 10 }}
    >
      {initials}
    </span>
  )
}

// ─── Assignee Picker ────────────────────────────────────────────────────────────────────
/**
 * Click-to-assign inline popover.
 * Shows the assignee avatar; click → searchable dropdown; one-click to assign.
 */
function AssigneePicker({
  assigneeId, assigneeName, users, onAssign, px = 20,
}: {
  assigneeId:   number | null
  assigneeName: string | null
  users:        StaffUser[]
  onAssign:     (id: number | null) => void
  px?:          number
}) {
  const [open,   setOpen]   = useState(false)
  const [search, setSearch] = useState("")
  const ref                 = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) { setOpen(false); setSearch("") }
    }
    document.addEventListener("mousedown", h)
    return () => document.removeEventListener("mousedown", h)
  }, [open])

  const filtered = users.filter(u => u.name.toLowerCase().includes(search.toLowerCase()))

  const pick = (id: number | null) => { onAssign(id); setOpen(false); setSearch("") }

  return (
    <div ref={ref} className="relative shrink-0">
      {/* Trigger: avatar button */}
      <button
        onClick={e => { e.stopPropagation(); setOpen(o => !o) }}
        title={assigneeName ?? "Assign to…"}
        className="flex items-center gap-1 rounded-full transition-all hover:ring-2 hover:ring-primary/30"
      >
        <UserAvatar name={assigneeName} px={px} />
        {assigneeName && px >= 24 && (
          <span className="text-[11px] text-gray-500 max-w-[72px] truncate">{assigneeName.split(" ")[0]}</span>
        )}
      </button>

      {open && (
        <div
          className="absolute z-50 right-0 top-full mt-1.5 w-52 bg-white rounded-xl
            border border-gray-200 shadow-xl overflow-hidden"
          onClick={e => e.stopPropagation()}
        >
          {/* Search */}
          <div className="p-2 border-b border-gray-100">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400" />
              <input
                autoFocus
                className="w-full h-7 pl-6 pr-2 text-xs rounded-md border border-gray-200
                  focus:outline-none focus:border-primary/50"
                placeholder="Search team…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>
          {/* Options */}
          <div className="max-h-52 overflow-y-auto py-1">
            <button
              onClick={() => pick(null)}
              className={[
                "flex items-center gap-2 w-full px-3 py-1.5 text-xs hover:bg-gray-50 transition-colors",
                !assigneeId ? "font-medium" : "text-gray-500",
              ].join(" ")}
            >
              <UserCircle className="w-4 h-4 text-gray-300 shrink-0" />
              <span className="flex-1 text-left">Unassigned</span>
              {!assigneeId && <Check className="w-3 h-3 text-primary" />}
            </button>
            {filtered.map(u => (
              <button
                key={u.id}
                onClick={() => pick(u.id)}
                className={[
                  "flex items-center gap-2 w-full px-3 py-1.5 text-xs hover:bg-blue-50 transition-colors",
                  assigneeId === u.id ? "bg-blue-50 font-medium text-blue-700" : "text-gray-700",
                ].join(" ")}
              >
                <UserAvatar name={u.name} px={16} />
                <span className="flex-1 text-left truncate">{u.name}</span>
                {assigneeId === u.id && <Check className="w-3 h-3 text-primary shrink-0" />}
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="text-center text-[11px] text-gray-400 py-3">No team members found</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Subtask Row ────────────────────────────────────────────────────────────────────────────
function SubtaskRow({
  subtask, users, readOnly, onToggle, onDelete, onAssign,
}: {
  subtask:  ProdGroupSubtask
  users:    StaffUser[]
  readOnly: boolean
  onToggle: (id: number, completed: boolean) => void
  onDelete: (id: number) => void
  onAssign: (id: number, assigneeId: number | null) => void
}) {
  return (
    <div className="flex items-center gap-2 py-1 pl-9 pr-2 group/sub
      hover:bg-gray-50/80 rounded-lg transition-colors">
      {/* Complete toggle */}
      <button
        disabled={readOnly}
        onClick={() => onToggle(subtask.id, !subtask.completed)}
        className="shrink-0 disabled:cursor-default"
      >
        {subtask.completed
          ? <CheckSquare className="w-3.5 h-3.5 text-emerald-500" />
          : <Square className="w-3.5 h-3.5 text-gray-300 hover:text-gray-500" />}
      </button>

      {/* Title */}
      <span className={`flex-1 text-[12px] min-w-0 truncate ${
        subtask.completed ? "line-through text-gray-400" : "text-gray-700"
      }`}>
        {subtask.title}
      </span>

      {/* Assignee first name (compact) */}
      {subtask.assignee_name && (
        <span className="text-[10px] text-gray-400 hidden sm:block shrink-0">
          {subtask.assignee_name.split(" ")[0]}
        </span>
      )}

      {/* Assignee picker */}
      {!readOnly && (
        <AssigneePicker
          assigneeId={subtask.assignee_id}
          assigneeName={subtask.assignee_name}
          users={users}
          px={16}
          onAssign={id => onAssign(subtask.id, id)}
        />
      )}

      {/* Delete */}
      {!readOnly && (
        <button
          onClick={() => onDelete(subtask.id)}
          className="opacity-0 group-hover/sub:opacity-100 transition-opacity
            text-gray-300 hover:text-red-500 shrink-0"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  )
}

// ─── Task Row ───────────────────────────────────────────────────────────────────────────────

function TaskRow({
  task, users, readOnly,
  onStatusCycle, onDelete, onAssign,
  onAddSubtask, onToggleSubtask, onDeleteSubtask, onAssignSubtask,
}: {
  task:            ProdGroupTask
  users:           StaffUser[]
  readOnly:        boolean
  onStatusCycle:   (id: number, current: TaskStatus) => void
  onDelete:        (id: number) => void
  onAssign:        (taskId: number, assigneeId: number | null) => void
  onAddSubtask:    (taskId: number, title: string) => void
  onToggleSubtask: (subtaskId: number, completed: boolean) => void
  onDeleteSubtask: (subtaskId: number) => void
  onAssignSubtask: (subtaskId: number, assigneeId: number | null) => void
}) {
  const [expanded,    setExpanded]   = useState(task.subtasks.length > 0)
  const [addingSub,   setAddingSub]  = useState(false)
  const [newSubTitle, setNewSubTitle] = useState("")

  const doneCount = task.subtasks.filter(s => s.completed).length
  const totalSubs = task.subtasks.length
  const normalizedStatus = normalizeTaskStatus(task.status)

  const handleAddSub = () => {
    if (!newSubTitle.trim()) return
    onAddSubtask(task.id, newSubTitle.trim())
    setNewSubTitle("")
    setAddingSub(false)
  }

  return (
    <div>
      {/* ── Main task row ────────────────────────────────────────── */}
      <div className="flex items-center gap-2 py-1.5 px-2 rounded-lg hover:bg-gray-50 group/task">
        {/* Status icon - click to cycle */}
        <button
          disabled={readOnly}
          className="flex-shrink-0 disabled:cursor-default"
          onClick={() => onStatusCycle(task.id, task.status)}
          title={STATUS_LABEL[normalizedStatus]}
        >
          {STATUS_ICONS[normalizedStatus]}
        </button>

        {/* Subtask expand arrow */}
        {totalSubs > 0 ? (
          <button
            onClick={() => setExpanded(v => !v)}
            className="flex-shrink-0 text-gray-400 hover:text-gray-600"
          >
            {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
        ) : (
          <span className="w-3.5 h-3.5 flex-shrink-0" />
        )}

        {/* Title */}
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          <TaskIdBadge id={task.id} taskCode={task.task_code} size="xs" />
          <span className={`text-sm min-w-0 truncate ${
            task.status === "done" ? "line-through text-gray-400" : "text-gray-800"
          }`}>
            {task.title}
          </span>
        </div>

        {/* Subtask progress badge */}
        {totalSubs > 0 && (
          <span className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded-full shrink-0 ${
            doneCount === totalSubs
              ? "bg-emerald-100 text-emerald-600"
              : "bg-gray-100 text-gray-500"
          }`}>
            {doneCount}/{totalSubs}
          </span>
        )}

        {/* Due date */}
        {task.due_date && (
          <span className="flex items-center gap-0.5 text-[11px] text-gray-400 shrink-0">
            <Calendar className="w-3 h-3" />
            {new Date(task.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </span>
        )}

        {/* Assignee picker - always visible, easy to click */}
        {!readOnly ? (
          <AssigneePicker
            assigneeId={task.assignee_id}
            assigneeName={task.assignee_name}
            users={users}
            px={20}
            onAssign={id => onAssign(task.id, id)}
          />
        ) : task.assignee_name ? (
          <span className="flex items-center gap-1 text-[11px] text-gray-400 shrink-0">
            <UserAvatar name={task.assignee_name} px={16} />
            {task.assignee_name.split(" ")[0]}
          </span>
        ) : null}

        {/* Add subtask (hover) */}
        {!readOnly && (
          <button
            onClick={() => { setAddingSub(true); setExpanded(true) }}
            title="Add subtask"
            className="opacity-0 group-hover/task:opacity-100 transition-opacity
              text-gray-300 hover:text-blue-500 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Delete task (hover) */}
        {!readOnly && (
          <button
            onClick={() => onDelete(task.id)}
            className="opacity-0 group-hover/task:opacity-100 transition-opacity
              text-gray-300 hover:text-red-500 shrink-0 ml-0.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* ── Subtasks ───────────────────────────────────────────── */}
      {expanded && (totalSubs > 0 || addingSub) && (
        <div className="ml-4 border-l-2 border-gray-100 mt-0.5 mb-1 pb-0.5">
          {task.subtasks.map(sub => (
            <SubtaskRow
              key={sub.id}
              subtask={sub}
              users={users}
              readOnly={readOnly}
              onToggle={onToggleSubtask}
              onDelete={onDeleteSubtask}
              onAssign={onAssignSubtask}
            />
          ))}

          {!readOnly && (
            addingSub ? (
              <div className="flex items-center gap-1.5 pl-9 pr-2 py-1">
                <Square className="w-3.5 h-3.5 text-gray-200 shrink-0" />
                <Input
                  autoFocus
                  className="h-6 text-xs flex-1 border-0 border-b border-gray-300 rounded-none
                    px-0 focus-visible:ring-0 bg-transparent shadow-none"
                  placeholder="Subtask title…"
                  value={newSubTitle}
                  onChange={e => setNewSubTitle(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter")  handleAddSub()
                    if (e.key === "Escape") { setAddingSub(false); setNewSubTitle("") }
                  }}
                />
                <button onClick={handleAddSub}
                  className="text-emerald-500 hover:text-emerald-700 shrink-0">
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => { setAddingSub(false); setNewSubTitle("") }}
                  className="text-gray-400 hover:text-red-400 shrink-0">
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAddingSub(true)}
                className="flex items-center gap-1 text-[11px] text-gray-400
                  hover:text-blue-600 pl-9 py-1 transition-colors"
              >
                <Plus className="w-3 h-3" /> Add subtask
              </button>
            )
          )}
        </div>
      )}
    </div>
  )
}

// ─── Group Card ───────────────────────────────────────────────────────────────

function GroupCard({
  group, users, readOnly,
  onStatusCycle, onDeleteTask, onAddTask, onDeleteGroup,
  onAssignTask, onAddSubtask, onToggleSubtask, onDeleteSubtask, onAssignSubtask,
}: {
  group:           ProdTaskGroup
  users:           StaffUser[]
  readOnly:        boolean
  onStatusCycle:   (taskId: number, current: TaskStatus) => void
  onDeleteTask:    (taskId: number) => void
  onAddTask:       (groupId: number, title: string) => void
  onDeleteGroup:   (groupId: number) => void
  onAssignTask:    (taskId: number, assigneeId: number | null) => void
  onAddSubtask:    (taskId: number, title: string) => void
  onToggleSubtask: (subtaskId: number, completed: boolean) => void
  onDeleteSubtask: (subtaskId: number) => void
  onAssignSubtask: (subtaskId: number, assigneeId: number | null) => void
}) {
  const [expanded, setExpanded] = useState(true)
  const [addingTask, setAddingTask] = useState(false)
  const [newTitle, setNewTitle] = useState("")

  const handleAdd = () => {
    if (!newTitle.trim()) return
    onAddTask(group.id, newTitle.trim())
    setNewTitle("")
    setAddingTask(false)
  }

  const pct = group.progress
  const barColor = pct === 100 ? "bg-emerald-500" : pct > 0 ? "bg-blue-500" : "bg-gray-200"

  return (
    <div className="border border-gray-200 rounded-xl bg-white overflow-hidden">
      {/* Group Header */}
      <div className="flex items-center gap-2 px-4 py-3 bg-gray-50 border-b border-gray-100">
        <button
          className="text-gray-400 hover:text-gray-600"
          onClick={() => setExpanded(v => !v)}
        >
          {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>

        <span className="flex-1 text-sm font-semibold text-gray-800">{group.name}</span>

        {/* Role badge */}
        {group.responsible_role && (
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${ROLE_BADGE_STYLE[group.responsible_role] ?? "bg-gray-100 text-gray-600"}`}>
            {roleLabel(group.responsible_role)}
          </span>
        )}

        {/* Due date */}
        {group.due_date && (
          <span className="text-[11px] text-gray-400 flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            {new Date(group.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </span>
        )}

        {/* Progress fraction */}
        <span className="text-[11px] text-gray-500 tabular-nums whitespace-nowrap">
          {group.tasks_count_done}/{group.tasks_count_total}
        </span>

        {/* Status badge */}
        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${GROUP_STATUS_STYLE[group.status]}`}>
          {group.status.replace(/_/g, " ")}
        </span>

        {/* Delete group */}
        {!readOnly && (
          <button
            onClick={async () => {
              if (await appConfirm(`Delete group "${group.name}" and remove all its tasks?`)) {
                onDeleteGroup(group.id)
              }
            }}
            className="text-gray-300 hover:text-red-500 transition-colors ml-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Progress bar */}
      <div className="h-1 bg-gray-100">
        <div className={`h-1 transition-all duration-300 ${barColor}`} style={{ width: `${pct}%` }} />
      </div>

      {/* Tasks */}
      {expanded && (
        <div className="p-3">
          {group.tasks.length === 0 && !addingTask && (
            <p className="text-xs text-gray-400 italic py-2 px-2">No tasks yet.</p>
          )}

          {group.tasks.map(task => (
            <TaskRow
              key={task.id}
              task={task}
              users={users}
              readOnly={readOnly}
              onStatusCycle={onStatusCycle}
              onDelete={onDeleteTask}
              onAssign={onAssignTask}
              onAddSubtask={onAddSubtask}
              onToggleSubtask={onToggleSubtask}
              onDeleteSubtask={onDeleteSubtask}
              onAssignSubtask={onAssignSubtask}
            />
          ))}

          {/* Add task inline */}
          {!readOnly && (
            addingTask ? (
              <div className="flex gap-1.5 mt-2">
                <Input
                  autoFocus
                  className="h-7 text-xs flex-1"
                  placeholder="Task title…"
                  value={newTitle}
                  onChange={e => setNewTitle(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter") handleAdd()
                    if (e.key === "Escape") { setAddingTask(false); setNewTitle("") }
                  }}
                />
                <Button size="sm" className="h-7 text-xs px-2" onClick={handleAdd} disabled={!newTitle.trim()}>
                  <Check className="w-3 h-3" />
                </Button>
                <Button variant="ghost" size="sm" className="h-7 text-xs px-2" onClick={() => { setAddingTask(false); setNewTitle("") }}>
                  ✕
                </Button>
              </div>
            ) : (
              <button
                onClick={() => setAddingTask(true)}
                className="flex items-center gap-1.5 text-[11px] text-gray-400 hover:text-blue-600 mt-2 px-2 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add task
              </button>
            )
          )}
        </div>
      )}
    </div>
  )
}

// ─── Main Board ───────────────────────────────────────────────────────────────

interface DeliverableTaskBoardProps {
  deliverableId: number
  deliverableName?: string
  deliverableCategory?: string
  readOnly?: boolean
  /** Increment this counter to programmatically open the Apply Template dialog */
  triggerApply?: number
}

export default function DeliverableTaskBoard({
  deliverableId,
  deliverableName,
  deliverableCategory,
  readOnly = false,
  triggerApply = 0,
}: DeliverableTaskBoardProps) {
  const [groups,     setGroups]     = useState<ProdTaskGroup[]>([])
  const [users,      setUsers]      = useState<StaffUser[]>([])
  const [loading,    setLoading]    = useState(true)
  const [addingGroup, setAddingGroup] = useState(false)
  const [newGroupName, setNewGroupName] = useState("")

  // ── Apply Template state ───────────────────────────────────────────────
  const [applyOpen, setApplyOpen]           = useState(false)
  const [templates, setTemplates]           = useState<DeliverableTemplate[]>([])
  const [categories, setCategories]         = useState<ServiceCategory[]>([])
  const [tplLoading, setTplLoading]         = useState(false)
  const [tplSearch, setTplSearch]           = useState("")
  const [expandedTplId, setExpandedTplId]   = useState<number | null>(null)
  const [selectedTplId, setSelectedTplId]   = useState<number | null>(null)
  const [applying, setApplying]             = useState(false)
  const [applyError, setApplyError]         = useState<string | null>(null)
  // Assignment config
  const [defaultAssigneeId, setDefaultAssigneeId] = useState<number | null>(null)
  const [defaultDueDate, setDefaultDueDate]       = useState<string>("")
  const [groupOverrides, setGroupOverrides]       = useState<Array<{ group_index: number; assignee_id: number | null; due_date: string }>>([])

  const selectedTpl = templates.find(t => t.id === selectedTplId) ?? null

  // ── Load ──────────────────────────────────────────────────────────────────

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true)
    try {
      const res = await taskGroupApi.getGroups(deliverableId)
      const rawGroups: any[] = (res as any).data ?? []
      setGroups(rawGroups.map(g => ({
        ...g,
        tasks: (g.tasks ?? []).map(normalizeTask),
      })))
    } catch { /* silent */ }
    finally { setLoading(false) }
  }, [deliverableId])

  useEffect(() => {
    load()
    productionApi.getUsers({ internal: true }).then((res: any) => setUsers(res?.data ?? []))
  }, [load])

  // Auto-open apply dialog when triggerApply counter increments
  useEffect(() => {
    if (triggerApply > 0) openApplyDialog()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerApply])

  // ── Open apply dialog ─────────────────────────────────────────────────
  const openApplyDialog = async () => {
    setApplyOpen(true)
    setSelectedTplId(null)
    setApplyError(null)
    setTplSearch("")
    setExpandedTplId(null)
    setDefaultAssigneeId(null)
    setDefaultDueDate("")
    setGroupOverrides([])
    if (templates.length > 0) return  // already loaded
    setTplLoading(true)
    try {
      const [tplRes, catRes] = await Promise.all([
        deliverableTemplateApi.getAll(),
        serviceCategoriesApi.getList(true),
      ])
      if (tplRes?.success) setTemplates((tplRes.data ?? []).filter((t: DeliverableTemplate) => t.is_active))
      const cats = (catRes as any)?.data ?? []
      setCategories(Array.isArray(cats) ? cats : [])
    } catch { /* silent */ }
    finally { setTplLoading(false) }
  }

  const handleApplyTemplate = async () => {
    if (!selectedTplId) return
    setApplying(true)
    setApplyError(null)
    try {
      const config = {
        default_assignee_id: defaultAssigneeId ?? undefined,
        default_due_date: defaultDueDate || undefined,
        group_overrides: groupOverrides.filter(o => o.assignee_id !== null || o.due_date),
      }
      const res = await deliverableTemplateApi.applyToDeliverable(deliverableId, selectedTplId, config)
      if ((res as any)?.success === false) throw new Error((res as any).message)
      setApplyOpen(false)
      load()
    } catch (e: any) {
      setApplyError(e?.message ?? "Failed to apply template")
    } finally {
      setApplying(false)
    }
  }

  // ── Group override helpers ──────────────────────────────────────────────
  const getGroupOverride = (gi: number) =>
    groupOverrides.find(o => o.group_index === gi) ?? { group_index: gi, assignee_id: null, due_date: "" }

  const setGroupOverride = (gi: number, patch: Partial<{ assignee_id: number | null; due_date: string }>) => {
    setGroupOverrides(prev => {
      const existing = prev.find(o => o.group_index === gi)
      if (existing) return prev.map(o => o.group_index === gi ? { ...o, ...patch } : o)
      return [...prev, { group_index: gi, assignee_id: null, due_date: "", ...patch }]
    })
  }

  // ── Overall progress ──────────────────────────────────────────────────────

  const totalTasks = groups.reduce((s, g) => s + g.tasks_count_total, 0)
  const doneTasks  = groups.reduce((s, g) => s + g.tasks_count_done, 0)
  const overallPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleStatusCycle = async (taskId: number, current: TaskStatus) => {
    const idx     = STATUS_CYCLE.indexOf(normalizeTaskStatus(current))
    const next    = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length]
    // Optimistic update
    setGroups(prev => prev.map(g => ({
      ...g,
      tasks: g.tasks.map(t => t.id === taskId ? { ...t, status: next } : t),
    })))
    try {
      await taskGroupApi.updateTaskStatus(taskId, next)
      // Optimistic state is already correct — no re-fetch needed on success
    } catch {
      load(true) // revert on error
    }
  }

  const handleDeleteTask = async (taskId: number) => {
    if (!(await appConfirm("Delete this task?"))) return
    await taskGroupApi.deleteTask(taskId)
    load(true)
  }

  const handleAddTask = async (groupId: number, title: string) => {
    await taskGroupApi.createTask(groupId, { title })
    load(true)
  }

  const handleDeleteGroup = async (groupId: number) => {
    await taskGroupApi.deleteGroup(groupId)
    load(true)
  }

  const handleAddGroup = async () => {
    if (!newGroupName.trim()) return
    await taskGroupApi.createGroup(deliverableId, { name: newGroupName.trim() })
    setNewGroupName("")
    setAddingGroup(false)
    load(true)
  }

  // ── Assign task ────────────────────────────────────────────────────

  const handleAssignTask = async (taskId: number, assigneeId: number | null) => {
    const user = users.find(u => u.id === assigneeId) ?? null
    // Optimistic UI update
    setGroups(prev => prev.map(g => ({
      ...g,
      tasks: g.tasks.map(t => t.id === taskId
        ? { ...t, assignee_id: assigneeId, assignee_name: user?.name ?? null }
        : t),
    })))
    try {
      await taskGroupApi.updateTask(taskId, { assignee_id: assigneeId } as any)
    } catch {
      load(true) // revert on error
    }
  }

  // ── Subtask handlers ─────────────────────────────────────────────

  const handleAddSubtask = async (taskId: number, title: string) => {
    await taskGroupApi.createSubtask(taskId, { title })
    load(true)
  }

  const handleToggleSubtask = async (subtaskId: number, completed: boolean) => {
    setGroups(prev => prev.map(g => ({
      ...g,
      tasks: g.tasks.map(t => ({
        ...t,
        subtasks: t.subtasks.map(s => s.id === subtaskId ? { ...s, completed } : s),
      })),
    })))
    try {
      await taskGroupApi.updateSubtask(subtaskId, { completed })
    } catch {
      // Revert the optimistic toggle on failure
      load(true)
    }
  }

  const handleDeleteSubtask = async (subtaskId: number) => {
    setGroups(prev => prev.map(g => ({
      ...g,
      tasks: g.tasks.map(t => ({
        ...t,
        subtasks: t.subtasks.filter(s => s.id !== subtaskId),
      })),
    })))
    try {
      await taskGroupApi.deleteSubtask(subtaskId)
    } catch {
      load(true) // revert on error
    }
  }

  const handleAssignSubtask = async (subtaskId: number, assigneeId: number | null) => {
    const user = users.find(u => u.id === assigneeId) ?? null
    setGroups(prev => prev.map(g => ({
      ...g,
      tasks: g.tasks.map(t => ({
        ...t,
        subtasks: t.subtasks.map(s => s.id === subtaskId
          ? { ...s, assignee_id: assigneeId, assignee_name: user?.name ?? null }
          : s),
      })),
    })))
    try {
      await taskGroupApi.updateSubtask(subtaskId, { assignee_id: assigneeId })
    } catch {
      load(true) // revert on error
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="w-6 h-6 animate-spin text-gray-300" />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* Overall header */}
      <div className="flex items-center gap-3 px-1">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
          Task Groups
        </span>
        <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <div
            className={`h-1.5 rounded-full transition-all duration-300 ${overallPct === 100 ? "bg-emerald-500" : "bg-blue-500"}`}
            style={{ width: `${overallPct}%` }}
          />
        </div>
        <span className="text-xs text-gray-500 tabular-nums">
          {doneTasks}/{totalTasks}
        </span>
      </div>

      {/* Group cards */}
      {groups.length === 0 && !readOnly && (
        <div className="text-center py-10 text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
          <Layers className="w-8 h-8 mx-auto mb-2 opacity-30" />
          <p className="text-sm font-medium">No task groups yet</p>
          <p className="text-xs mt-1 mb-3">Start from scratch or apply a deliverable template</p>
          <Button size="sm" variant="outline" className="text-xs gap-1.5" onClick={openApplyDialog}>
            <Layers className="w-3.5 h-3.5" /> Apply Template
          </Button>
        </div>
      )}

      {groups.map(group => (
        <GroupCard
          key={group.id}
          group={group}
          users={users}
          readOnly={readOnly}
          onStatusCycle={handleStatusCycle}
          onDeleteTask={handleDeleteTask}
          onAddTask={handleAddTask}
          onDeleteGroup={handleDeleteGroup}
          onAssignTask={handleAssignTask}
          onAddSubtask={handleAddSubtask}
          onToggleSubtask={handleToggleSubtask}
          onDeleteSubtask={handleDeleteSubtask}
          onAssignSubtask={handleAssignSubtask}
        />
      ))}

      {/* Add group toolbar */}
      {!readOnly && (
        <div className="pt-1 space-y-1.5">
          {addingGroup ? (
            <div className="flex gap-1.5">
              <Input
                autoFocus
                className="h-8 text-sm flex-1"
                placeholder="Group name (e.g. Production, Review)…"
                value={newGroupName}
                onChange={e => setNewGroupName(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter") handleAddGroup()
                  if (e.key === "Escape") { setAddingGroup(false); setNewGroupName("") }
                }}
              />
              <Button size="sm" className="h-8 text-xs" onClick={handleAddGroup} disabled={!newGroupName.trim()}>
                Add
              </Button>
              <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => { setAddingGroup(false); setNewGroupName("") }}>
                Cancel
              </Button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="text-xs h-8 border-dashed flex-1 text-gray-500 hover:text-blue-600"
                onClick={() => setAddingGroup(true)}
              >
                <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Task Group
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-xs h-8 gap-1.5 text-gray-500 hover:text-primary border-dashed"
                onClick={openApplyDialog}
              >
                <Layers className="w-3.5 h-3.5" /> Apply Template
              </Button>
            </div>
          )}
        </div>
      )}

      {/* ── Apply Template Dialog ───────────────────────────────────────── */}
      <Dialog open={applyOpen} onOpenChange={v => { setApplyOpen(v); if (!v) setSelectedTplId(null) }}>
        <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">

          {/* Header */}
          <div className="px-6 py-4 border-b bg-white flex items-start justify-between gap-4 shrink-0">
            <div>
              <DialogTitle className="flex items-center gap-2 text-base font-semibold">
                <Layers className="w-4 h-4 text-blue-600" />
                Apply Deliverable Template
              </DialogTitle>
              {deliverableName && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  Applying to: <span className="font-medium text-gray-700">{deliverableName}</span>
                  {deliverableCategory && (
                    <span className="ml-1.5 text-[10px] bg-blue-50 text-blue-600 border border-blue-200 rounded px-1.5 py-0.5 font-semibold uppercase">
                      {deliverableCategory}
                    </span>
                  )}
                </p>
              )}
            </div>
          </div>

          {/* Existing groups warning */}
          {groups.length > 0 && (
            <div className="mx-6 mt-3 flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs text-amber-700 shrink-0">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>This deliverable already has <strong>{groups.length}</strong> task group{groups.length !== 1 ? "s" : ""}. The template will <strong>add</strong> new groups on top.</span>
            </div>
          )}

          {/* 2-panel body */}
          <div className="flex flex-1 min-h-0 overflow-hidden">

            {/* ── Left: Template list ── */}
            <div className="w-72 shrink-0 border-r flex flex-col bg-gray-50/60">
              {/* Search */}
              <div className="p-3 border-b bg-white">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input
                    className="h-8 pl-8 text-xs"
                    placeholder="Search templates…"
                    value={tplSearch}
                    onChange={e => setTplSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-3">
                {tplLoading ? (
                  <div className="flex items-center justify-center py-10 text-muted-foreground">
                    <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading…
                  </div>
                ) : (() => {
                  const searchLower = tplSearch.toLowerCase()
                  const allFiltered = templates.filter(t =>
                    t.name.toLowerCase().includes(searchLower) ||
                    (t.description ?? "").toLowerCase().includes(searchLower)
                  )
                  const suggested = allFiltered.filter(t => deliverableCategory && t.category === deliverableCategory)
                  const others    = allFiltered.filter(t => !(deliverableCategory && t.category === deliverableCategory))

                  if (allFiltered.length === 0) return (
                    <div className="text-center py-10 text-xs text-muted-foreground">
                      <Layers className="w-7 h-7 mx-auto mb-2 opacity-25" />
                      No templates found
                    </div>
                  )

                  const TemplateItem = ({ tpl }: { tpl: DeliverableTemplate }) => {
                    const cat = categories.find(c => c.slug === tpl.category)
                    const isSelected = selectedTplId === tpl.id
                    const totalTasks = tpl.groups?.reduce((a, g) => a + (g.tasks?.length ?? 0), 0) ?? 0
                    return (
                      <button
                        key={tpl.id}
                        onClick={() => {
                          setSelectedTplId(isSelected ? null : tpl.id)
                          setGroupOverrides([])
                          setExpandedTplId(null)
                        }}
                        className={[
                          "w-full text-left rounded-lg border px-3 py-2.5 transition-all",
                          isSelected
                            ? "border-blue-500 bg-blue-50 shadow-sm"
                            : "border-gray-200 bg-white hover:border-blue-300 hover:bg-blue-50/40",
                        ].join(" ")}
                      >
                        <div className="flex items-start gap-2">
                          <div className={[
                            "mt-0.5 w-3.5 h-3.5 rounded-full border-2 shrink-0 flex items-center justify-center",
                            isSelected ? "border-blue-600 bg-blue-600" : "border-gray-300",
                          ].join(" ")}>
                            {isSelected && <Check className="w-2 h-2 text-white" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`text-xs font-semibold truncate ${isSelected ? "text-blue-800" : "text-gray-800"}`}>
                              {tpl.name}
                            </p>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              {cat && (
                                <span
                                  className="text-[9px] px-1 py-0.5 rounded font-bold uppercase tracking-wide"
                                  style={{ background: cat.colour + "22", color: cat.colour }}
                                >
                                  {cat.name}
                                </span>
                              )}
                              <span className="text-[10px] text-gray-400">
                                {tpl.groups?.length ?? 0}g · {totalTasks}t
                              </span>
                            </div>
                            {tpl.description && (
                              <p className="text-[10px] text-gray-400 truncate mt-0.5">{tpl.description}</p>
                            )}
                          </div>
                        </div>
                      </button>
                    )
                  }

                  return (
                    <>
                      {suggested.length > 0 && (
                        <div>
                          <p className="text-[10px] text-blue-600 font-semibold uppercase tracking-widest px-1 mb-1.5 flex items-center gap-1">
                            <span>⭐</span> Suggested for {deliverableCategory}
                          </p>
                          <div className="space-y-1.5">
                            {suggested.map(tpl => <TemplateItem key={tpl.id} tpl={tpl} />)}
                          </div>
                        </div>
                      )}
                      {others.length > 0 && (
                        <div>
                          {suggested.length > 0 && (
                            <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-widest px-1 mb-1.5 mt-1">
                              Other Templates
                            </p>
                          )}
                          <div className="space-y-1.5">
                            {others.map(tpl => <TemplateItem key={tpl.id} tpl={tpl} />)}
                          </div>
                        </div>
                      )}
                    </>
                  )
                })()}
              </div>
            </div>

            {/* ── Right: Preview + Assignment ── */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
              {!selectedTpl ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-8 text-muted-foreground">
                  <Layers className="w-12 h-12 mb-3 opacity-15" />
                  <p className="text-sm font-medium text-gray-500">Select a template</p>
                  <p className="text-xs text-gray-400 mt-1">Choose from the list on the left to preview and configure</p>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto">
                  {/* Template name + stats bar */}
                  <div className="px-5 py-3 border-b bg-white sticky top-0 z-10">
                    <div className="flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800 truncate">{selectedTpl.name}</p>
                        {selectedTpl.description && (
                          <p className="text-xs text-gray-400 truncate mt-0.5">{selectedTpl.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] bg-gray-100 text-gray-600 rounded px-2 py-0.5">
                          {selectedTpl.groups?.length ?? 0} groups
                        </span>
                        <span className="text-[11px] bg-gray-100 text-gray-600 rounded px-2 py-0.5">
                          {selectedTpl.groups?.reduce((a, g) => a + (g.tasks?.length ?? 0), 0) ?? 0} tasks
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="p-5 space-y-5">

                    {/* ── Assignment section ── */}
                    <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
                      <p className="text-xs font-bold text-blue-700 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5" /> Default Assignment
                        <span className="text-[10px] font-normal text-blue-400 normal-case tracking-normal ml-1">
                          — applies to all tasks unless overridden per group
                        </span>
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[11px] font-medium text-gray-500 block mb-1">Assign to</label>
                          <Select
                            value={defaultAssigneeId ? String(defaultAssigneeId) : "__none__"}
                            onValueChange={v => setDefaultAssigneeId(v === "__none__" ? null : Number(v))}
                          >
                            <SelectTrigger className="h-8 text-xs bg-white">
                              <SelectValue placeholder="Unassigned" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__none__">— Unassigned —</SelectItem>
                              {users.map(u => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-gray-500 block mb-1">Due date</label>
                          <Input
                            type="date"
                            className="h-8 text-xs bg-white"
                            value={defaultDueDate}
                            onChange={e => setDefaultDueDate(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>

                    {/* ── Groups preview + per-group overrides ── */}
                    <div>
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5" /> Task Groups Preview
                        <span className="text-[10px] font-normal text-gray-400 normal-case tracking-normal ml-1">
                          — optionally override assignment per group
                        </span>
                      </p>
                      <div className="space-y-3">
                        {(selectedTpl.groups ?? []).map((g, gi) => {
                          const override   = getGroupOverride(gi)
                          const isExpanded = expandedTplId === gi
                          const taskCount  = g.tasks?.length ?? 0
                          return (
                            <div key={gi} className="rounded-lg border border-gray-200 bg-white overflow-hidden">
                              {/* Group header */}
                              <div className="flex items-center gap-2 px-3 py-2.5 bg-gray-50/70 border-b border-gray-100">
                                <button onClick={() => setExpandedTplId(isExpanded ? null : gi)} className="text-gray-400 hover:text-gray-600 shrink-0">
                                  {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                </button>
                                <span className="text-xs font-semibold text-gray-700 flex-1 truncate">{g.name}</span>
                                {g.responsible_role && (
                                  <span className="text-[10px] text-gray-400 bg-gray-100 rounded px-1.5 py-0.5">{g.responsible_role}</span>
                                )}
                                <span className="text-[10px] text-gray-400 shrink-0">{taskCount} task{taskCount !== 1 ? "s" : ""}</span>
                              </div>

                              {/* Per-group override inline */}
                              <div className="px-3 py-2 flex items-center gap-2 border-b border-gray-50 bg-white">
                                <span className="text-[10px] text-gray-400 shrink-0 w-16">Override:</span>
                                <Select
                                  value={override.assignee_id ? String(override.assignee_id) : "__def__"}
                                  onValueChange={v => setGroupOverride(gi, { assignee_id: v === "__def__" ? null : Number(v) })}
                                >
                                  <SelectTrigger className="h-7 text-[11px] flex-1 bg-gray-50 border-gray-200">
                                    <SelectValue placeholder="Default assignee" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="__def__">
                                      {defaultAssigneeId
                                        ? `Default (${users.find(u => u.id === defaultAssigneeId)?.name ?? "..."})`
                                        : "Default (unassigned)"}
                                    </SelectItem>
                                    {users.map(u => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
                                  </SelectContent>
                                </Select>
                                <Input
                                  type="date"
                                  className="h-7 text-[11px] w-36 bg-gray-50 border-gray-200"
                                  value={override.due_date}
                                  placeholder={defaultDueDate || "default"}
                                  onChange={e => setGroupOverride(gi, { due_date: e.target.value })}
                                />
                              </div>

                              {/* Tasks list */}
                              {isExpanded && (
                                <div className="divide-y divide-gray-50">
                                  {(g.tasks ?? []).map((task, ti) => (
                                    <div key={ti} className="px-4 py-2">
                                      <div className="flex items-center gap-2 text-xs">
                                        <Circle className="w-3 h-3 text-gray-300 shrink-0" />
                                        <span className="text-gray-700 flex-1">{task.title}</span>
                                        {task.responsible_role && (
                                          <span className="text-[10px] text-gray-400">{task.responsible_role}</span>
                                        )}
                                        {task.estimated_hours && (
                                          <span className="text-[10px] text-gray-400 bg-gray-100 rounded px-1 py-0.5">{task.estimated_hours}h</span>
                                        )}
                                      </div>
                                      {(task.subtasks ?? []).length > 0 && (
                                        <div className="mt-1 pl-5 space-y-0.5">
                                          {(task.subtasks ?? []).map((sub, si) => (
                                            <div key={si} className="flex items-center gap-1.5 text-[11px] text-gray-400">
                                              <span className="w-1.5 h-1.5 rounded-full bg-gray-200 shrink-0" />
                                              {sub.title}
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>

                  </div>
                </div>
              )}
            </div>

          </div>

          {/* Footer */}
          <div className="px-6 py-3 border-t bg-white flex items-center justify-between gap-3 shrink-0">
            <div className="flex-1">
              {applyError && (
                <p className="text-xs text-red-500 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> {applyError}
                </p>
              )}
              {selectedTpl && (
                <p className="text-xs text-gray-400">
                  Will create <strong className="text-gray-600">{selectedTpl.groups?.length ?? 0}</strong> groups and{" "}
                  <strong className="text-gray-600">{selectedTpl.groups?.reduce((a, g) => a + (g.tasks?.length ?? 0), 0) ?? 0}</strong> tasks
                  {defaultAssigneeId && (
                    <> assigned to <strong className="text-gray-600">{users.find(u => u.id === defaultAssigneeId)?.name}</strong></>
                  )}
                </p>
              )}
            </div>
            <div className="flex gap-2 shrink-0">
              <Button variant="outline" size="sm" onClick={() => setApplyOpen(false)} disabled={applying}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleApplyTemplate}
                disabled={!selectedTplId || applying}
                className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
              >
                {applying
                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  : <Layers className="w-3.5 h-3.5" />}
                Apply Template
              </Button>
            </div>
          </div>

        </DialogContent>
      </Dialog>
    </div>
  )
}
