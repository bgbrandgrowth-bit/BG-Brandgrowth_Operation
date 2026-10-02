"use client"

import React, { useState, useEffect, useCallback } from "react"
import {
  X, CheckCircle2, Circle, Clock, AlertTriangle, Calendar,
  Users, Layers, Plus, Pencil, Trash2, ArrowRight, Check,
  ExternalLink, Building2, Package, Tag, Info, FileText,
  Loader2, ChevronRight, Sparkles, User, ShieldAlert,
  KanbanSquare, Flame
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  productionApi,
  type ProdTask, type ProdSubtask,
  type TaskStatus, type TaskPriority, type ProductionBundle
} from "@/lib/production-api"
import { appConfirm } from "@/lib/app-dialog"

interface TaskDetailSidePanelProps {
  task: ProdTask | null
  onClose: () => void
  onUpdated: (updated?: ProdTask) => void
  onDeleted?: (id: number) => void
  users?: { id: number; name: string }[]
  bundles?: ProductionBundle[]
}

const STATUS_OPTS: { value: TaskStatus; label: string; dot: string; badge: string }[] = [
  { value: "pending",     label: "Pending",     dot: "bg-gray-400",    badge: "bg-gray-100 text-gray-600 border-gray-200" },
  { value: "in_progress", label: "In Progress", dot: "bg-blue-500",    badge: "bg-blue-50 text-blue-700 border-blue-200" },
  { value: "review",      label: "In Review",   dot: "bg-amber-500",   badge: "bg-amber-50 text-amber-700 border-amber-200" },
  { value: "done",        label: "Delivered",   dot: "bg-emerald-500", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { value: "cancelled",   label: "Cancelled",   dot: "bg-red-400",     badge: "bg-red-50 text-red-600 border-red-200" },
]

const PRIORITY_OPTS: { value: TaskPriority; label: string; dot: string; badge: string }[] = [
  { value: "urgent", label: "Urgent", dot: "bg-red-500",    badge: "bg-red-50 text-red-700 border-red-200" },
  { value: "high",   label: "High",   dot: "bg-orange-500", badge: "bg-orange-50 text-orange-700 border-orange-200" },
  { value: "medium", label: "Medium", dot: "bg-yellow-500", badge: "bg-yellow-50 text-yellow-700 border-yellow-200" },
  { value: "low",    label: "Low",    dot: "bg-slate-400",  badge: "bg-slate-50 text-slate-600 border-slate-200" },
]

const AVATAR_COLORS = [
  "bg-rose-600", "bg-teal-600", "bg-violet-600",
  "bg-blue-700", "bg-amber-600", "bg-emerald-600", "bg-indigo-600", "bg-slate-700",
]

const colorFor = (s: string) => {
  let h = 0
  for (const c of s || "") h += c.charCodeAt(0)
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

const initials = (s: string) =>
  (s || "").split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "?"

export default function TaskDetailSidePanel({
  task,
  onClose,
  onUpdated,
  onDeleted,
  users = [],
  bundles = [],
}: TaskDetailSidePanelProps) {
  const [localTask, setLocalTask] = useState<ProdTask | null>(task)
  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [editedTitle, setEditedTitle] = useState("")
  const [savingTitle, setSavingTitle] = useState(false)

  // Subtask management
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("")
  const [addingSubtask, setAddingSubtask] = useState(false)

  // Description / notes
  const [description, setDescription] = useState("")
  const [savingDesc, setSavingDesc] = useState(false)
  const [descDirty, setDescDirty] = useState(false)

  // Sync with prop
  useEffect(() => {
    setLocalTask(task)
    if (task) {
      setEditedTitle(task.title || "")
      setDescription(task.description || "")
      setDescDirty(false)
      setIsEditingTitle(false)
    }
  }, [task])

  if (!localTask) return null

  const isOverdue = (() => {
    if (!localTask.due_date) return false
    if (["done", "completed", "cancelled"].includes(localTask.status)) return false
    const due = new Date(localTask.due_date.slice(0, 10))
    const now = new Date()
    now.setHours(0, 0, 0, 0)
    return due.getTime() < now.getTime()
  })()

  // ── Inline Title Save ──
  const handleSaveTitle = async () => {
    if (!editedTitle.trim() || editedTitle === localTask.title) {
      setIsEditingTitle(false)
      return
    }
    setSavingTitle(true)
    try {
      await productionApi.updateTask(localTask.id, { title: editedTitle.trim() })
      const updated = { ...localTask, title: editedTitle.trim() }
      setLocalTask(updated)
      setIsEditingTitle(false)
      onUpdated(updated)
    } catch (e) {
      console.error(e)
    } finally {
      setSavingTitle(false)
    }
  }

  // ── Status Change ──
  const handleStatusChange = async (newStatus: TaskStatus) => {
    const updated = { ...localTask, status: newStatus }
    setLocalTask(updated)
    onUpdated(updated)
    try {
      await productionApi.updateTask(localTask.id, { status: newStatus })
    } catch (e) {
      console.error(e)
    }
  }

  // ── Priority Change ──
  const handlePriorityChange = async (newPriority: TaskPriority) => {
    const updated = { ...localTask, priority: newPriority }
    setLocalTask(updated)
    onUpdated(updated)
    try {
      await productionApi.updateTask(localTask.id, { priority: newPriority })
    } catch (e) {
      console.error(e)
    }
  }

  // ── Due Date Change ──
  const handleDueDateChange = async (dateVal: string) => {
    const updated = { ...localTask, due_date: dateVal || null }
    setLocalTask(updated)
    onUpdated(updated)
    try {
      await productionApi.updateTask(localTask.id, { due_date: dateVal || null })
    } catch (e) {
      console.error(e)
    }
  }

  // ── Assignee Toggle ──
  const handleToggleAssignee = async (userId: number) => {
    const currentAssignees = localTask.assignees ?? (localTask.assignee_id && localTask.assignee_name ? [{ id: localTask.assignee_id, name: localTask.assignee_name }] : [])
    const exists = currentAssignees.some(a => a.id === userId)
    let nextAssignees: { id: number; name: string }[] = []
    if (exists) {
      nextAssignees = currentAssignees.filter(a => a.id !== userId)
    } else {
      const u = users.find(x => x.id === userId)
      if (u) nextAssignees = [...currentAssignees, { id: u.id, name: u.name }]
    }

    const leadId = nextAssignees[0]?.id ?? null
    const leadName = nextAssignees[0]?.name ?? null
    const updated: ProdTask = {
      ...localTask,
      assignees: nextAssignees,
      assignee_id: leadId,
      assignee_name: leadName,
    }
    setLocalTask(updated)
    onUpdated(updated)

    try {
      await productionApi.updateTask(localTask.id, { assignee_ids: nextAssignees.map(a => a.id) })
    } catch (e) {
      console.error(e)
    }
  }

  // ── Description Save ──
  const handleSaveDescription = async () => {
    setSavingDesc(true)
    try {
      await productionApi.updateTask(localTask.id, { description })
      const updated = { ...localTask, description }
      setLocalTask(updated)
      setDescDirty(false)
      onUpdated(updated)
    } catch (e) {
      console.error(e)
    } finally {
      setSavingDesc(false)
    }
  }

  // ── Subtask Handlers ──
  const handleAddSubtask = async () => {
    if (!newSubtaskTitle.trim() || addingSubtask) return
    setAddingSubtask(true)
    try {
      const res = await productionApi.createSubtask(localTask.id, { title: newSubtaskTitle.trim() })
      const created = (res as any)?.data as ProdSubtask | undefined
      const subtasks = [...(localTask.subtasks ?? [])]
      if (created) {
        subtasks.push(created)
      } else {
        subtasks.push({
          id: Date.now(),
          prod_task_id: localTask.id,
          title: newSubtaskTitle.trim(),
          completed: false,
          completed_at: null,
          completed_by: null,
          sort_order: subtasks.length + 1,
          assignee_id: null,
          assignee_name: null,
        } as ProdSubtask)
      }
      const updated = {
        ...localTask,
        subtasks,
        subtask_count: subtasks.length,
        subtask_done: subtasks.filter(s => s.completed).length,
      }
      setLocalTask(updated)
      setNewSubtaskTitle("")
      onUpdated(updated)
    } catch (e) {
      console.error(e)
    } finally {
      setAddingSubtask(false)
    }
  }

  const handleToggleSubtask = async (subtaskId: number, currentCompleted: boolean) => {
    const nextCompleted = !currentCompleted
    const subtasks = (localTask.subtasks ?? []).map(s =>
      s.id === subtaskId ? { ...s, completed: nextCompleted } : s
    )
    const updated = {
      ...localTask,
      subtasks,
      subtask_done: subtasks.filter(s => s.completed).length,
    }
    setLocalTask(updated)
    onUpdated(updated)

    try {
      await productionApi.updateSubtask(subtaskId, { completed: nextCompleted })
    } catch (e) {
      console.error(e)
    }
  }

  const handleDeleteSubtask = async (subtaskId: number) => {
    const subtasks = (localTask.subtasks ?? []).filter(s => s.id !== subtaskId)
    const updated = {
      ...localTask,
      subtasks,
      subtask_count: subtasks.length,
      subtask_done: subtasks.filter(s => s.completed).length,
    }
    setLocalTask(updated)
    onUpdated(updated)

    try {
      await productionApi.deleteSubtask(subtaskId)
    } catch (e) {
      console.error(e)
    }
  }

  // ── Delete Task ──
  const handleDeleteTask = async () => {
    if (!(await appConfirm(`Are you sure you want to delete task "${localTask.title}"?`))) return
    try {
      await productionApi.deleteTask(localTask.id)
      onDeleted?.(localTask.id)
      onClose()
    } catch (e) {
      console.error(e)
    }
  }

  const subtasks = localTask.subtasks ?? []
  const subtasksDone = subtasks.filter(s => s.completed).length
  const subtasksPct = subtasks.length > 0 ? Math.round((subtasksDone / subtasks.length) * 100) : 0
  const assignees = localTask.assignees ?? (localTask.assignee_id && localTask.assignee_name ? [{ id: localTask.assignee_id, name: localTask.assignee_name }] : [])

  return (
    <aside className="w-[440px] xl:w-[480px] flex-shrink-0 bg-white border-l border-slate-200/80 flex flex-col h-full z-20 shadow-2xl overflow-hidden animate-in slide-in-from-right duration-200">
      {/* ── Top Header ── */}
      <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50/70">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold text-slate-400 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
            #T-{localTask.id}
          </span>
          {/* Status Dropdown */}
          <Select value={localTask.status} onValueChange={v => handleStatusChange(v as TaskStatus)}>
            <SelectTrigger className="h-7 text-xs font-semibold rounded-full border-0 px-2.5 py-0 shadow-none gap-1.5 bg-white border border-slate-200">
              <span className={`w-2 h-2 rounded-full ${STATUS_OPTS.find(s => s.value === localTask.status)?.dot || "bg-gray-400"}`} />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTS.map(o => (
                <SelectItem key={o.value} value={o.value} className="text-xs">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${o.dot}`} />
                    <span>{o.label}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <button
          onClick={onClose}
          className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
          title="Close detail panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* ── Scrollable Body ── */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6 text-sm">
        {/* Title Section (Inline Editable) */}
        <div>
          {isEditingTitle ? (
            <div className="space-y-2">
              <Input
                autoFocus
                value={editedTitle}
                onChange={e => setEditedTitle(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter") handleSaveTitle()
                  if (e.key === "Escape") setIsEditingTitle(false)
                }}
                className="text-base font-bold text-slate-900 border-blue-400 focus:ring-2 focus:ring-blue-500/20"
                placeholder="Task title…"
              />
              <div className="flex items-center gap-1.5">
                <Button size="sm" className="h-7 text-xs px-2.5" onClick={handleSaveTitle} disabled={savingTitle}>
                  {savingTitle ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Check className="w-3 h-3 mr-1" />} Save
                </Button>
                <Button variant="ghost" size="sm" className="h-7 text-xs px-2" onClick={() => setIsEditingTitle(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="group flex items-start justify-between gap-2">
              <h1 className="text-base font-bold text-slate-900 leading-snug break-words">
                {localTask.title}
              </h1>
              <button
                onClick={() => setIsEditingTitle(true)}
                className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-blue-600 rounded transition-opacity"
                title="Edit title"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* ── Key Properties Card ── */}
        <div className="grid grid-cols-2 gap-3 p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl">
          {/* Priority */}
          <div>
            <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
              Priority
            </label>
            <Select value={localTask.priority || "medium"} onValueChange={v => handlePriorityChange(v as TaskPriority)}>
              <SelectTrigger className="h-8 text-xs bg-white border-slate-200 font-medium">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORITY_OPTS.map(p => (
                  <SelectItem key={p.value} value={p.value} className="text-xs">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${p.dot}`} />
                      <span>{p.label}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Due Date */}
          <div>
            <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
              Due Date {isOverdue && <span className="text-red-500 font-bold">(Overdue)</span>}
            </label>
            <input
              type="date"
              value={localTask.due_date ? String(localTask.due_date).slice(0, 10) : ""}
              onChange={e => handleDueDateChange(e.target.value)}
              className={`w-full h-8 text-xs px-2.5 bg-white border rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                isOverdue ? "border-red-300 text-red-700 bg-red-50/50" : "border-slate-200 text-slate-700"
              }`}
            />
          </div>

          {/* Type */}
          {localTask.type && (
            <div>
              <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Category
              </label>
              <div className="text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-md px-2.5 py-1.5 capitalize">
                {localTask.type}
              </div>
            </div>
          )}

          {/* Deliverable ID */}
          {localTask.prod_deliverable_id && (
            <div>
              <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Deliverable Ref
              </label>
              <div className="text-xs font-mono text-slate-600 bg-white border border-slate-200 rounded-md px-2.5 py-1.5 truncate">
                #{localTask.prod_deliverable_id}
              </div>
            </div>
          )}
        </div>

        {/* ── Context & Contract Info ── */}
        {(localTask.deliverable_name || localTask.client_name || localTask.contract_title) && (
          <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-xl space-y-1.5">
            <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block">Context & Contract</span>
            {localTask.client_name && (
              <div className="flex items-center gap-2 text-xs text-slate-800">
                <Building2 className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                <span className="font-semibold">{localTask.client_name}</span>
              </div>
            )}
            {localTask.contract_title && (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <Package className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                <span>{localTask.contract_title}</span>
              </div>
            )}
            {localTask.deliverable_name && (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <Layers className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                <span>{localTask.deliverable_name}</span>
              </div>
            )}
          </div>
        )}

        {/* ── Assignees Section ── */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" /> Assigned Team Members
            </label>
            <span className="text-[11px] text-slate-400 font-mono">
              {assignees.length} assigned
            </span>
          </div>

          <div className="space-y-2">
            {/* Current assignees badges */}
            <div className="flex items-center gap-1.5 flex-wrap min-h-[32px] p-2 bg-slate-50 border border-slate-200/80 rounded-xl">
              {assignees.length === 0 ? (
                <span className="text-xs text-slate-400 italic">No staff assigned</span>
              ) : (
                assignees.map(a => (
                  <span
                    key={a.id}
                    className="inline-flex items-center gap-1.5 bg-white border border-slate-200 px-2 py-1 rounded-lg text-xs font-medium text-slate-700 shadow-2xs"
                  >
                    <span className={`w-4 h-4 rounded-full text-[9px] font-bold text-white flex items-center justify-center ${colorFor(a.name)}`}>
                      {initials(a.name)}
                    </span>
                    <span>{a.name}</span>
                    <button
                      onClick={() => handleToggleAssignee(a.id)}
                      className="text-slate-400 hover:text-red-500 ml-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))
              )}
            </div>

            {/* Quick assign staff selector */}
            <Select
              value="__placeholder__"
              onValueChange={v => {
                if (v && v !== "__placeholder__") handleToggleAssignee(Number(v))
              }}
            >
              <SelectTrigger className="h-8 text-xs border-dashed text-slate-500">
                <span className="flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5" /> Add or remove assignee…
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__placeholder__" disabled>Select staff member</SelectItem>
                {users.map(u => {
                  const isAssigned = assignees.some(a => a.id === u.id)
                  return (
                    <SelectItem key={u.id} value={String(u.id)} className="text-xs">
                      <div className="flex items-center justify-between w-full gap-3">
                        <div className="flex items-center gap-2">
                          <span className={`w-4 h-4 rounded-full text-[9px] font-bold text-white flex items-center justify-center ${colorFor(u.name)}`}>
                            {initials(u.name)}
                          </span>
                          <span>{u.name}</span>
                        </div>
                        {isAssigned && <Check className="w-3.5 h-3.5 text-blue-600" />}
                      </div>
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* ── Subtasks Interactive Checklist ── */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Subtasks Checklist
            </label>
            <span className="text-[11px] text-slate-500 font-mono">
              {subtasksDone} / {subtasks.length} ({subtasksPct}%)
            </span>
          </div>

          {/* Progress bar */}
          {subtasks.length > 0 && (
            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden mb-3">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-300"
                style={{ width: `${subtasksPct}%` }}
              />
            </div>
          )}

          <div className="space-y-1.5 border border-slate-200/80 rounded-xl p-2.5 bg-slate-50/50">
            {subtasks.map(s => (
              <div
                key={s.id}
                className="group flex items-center gap-2.5 p-2 bg-white border border-slate-100 rounded-lg hover:border-slate-200 transition-colors shadow-2xs"
              >
                <button
                  onClick={() => handleToggleSubtask(s.id, s.completed)}
                  className="flex-shrink-0 text-slate-300 hover:text-emerald-600 transition-colors"
                  title={s.completed ? "Mark incomplete" : "Mark complete"}
                >
                  {s.completed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 fill-emerald-50" />
                  ) : (
                    <Circle className="w-4 h-4" />
                  )}
                </button>
                <span className={`flex-1 text-xs break-words ${s.completed ? "line-through text-slate-400" : "text-slate-800"}`}>
                  {s.title}
                </span>
                <button
                  onClick={() => handleDeleteSubtask(s.id)}
                  className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-500 transition-opacity"
                  title="Delete subtask"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}

            {/* Add subtask input */}
            <div className="flex items-center gap-2 pt-1">
              <Input
                className="h-8 text-xs bg-white"
                placeholder="Add new subtask… (Press Enter)"
                value={newSubtaskTitle}
                onChange={e => setNewSubtaskTitle(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter") handleAddSubtask()
                }}
              />
              <Button
                size="sm"
                className="h-8 text-xs px-3"
                onClick={handleAddSubtask}
                disabled={!newSubtaskTitle.trim() || addingSubtask}
              >
                {addingSubtask ? <Loader2 className="w-3 h-3 animate-spin" /> : "Add"}
              </Button>
            </div>
          </div>
        </div>

        {/* ── Notes / Description Section ── */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" /> Description & Notes
            </label>
            {descDirty && (
              <span className="text-[10px] text-amber-600 font-medium">Unsaved changes</span>
            )}
          </div>
          <div className="space-y-2">
            <textarea
              className="w-full min-h-[90px] text-xs p-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 text-slate-800 placeholder:text-slate-400 resize-y"
              placeholder="Add details, instructions, or meeting notes for this task…"
              value={description}
              onChange={e => {
                setDescription(e.target.value)
                setDescDirty(true)
              }}
            />
            {descDirty && (
              <div className="flex justify-end">
                <Button size="sm" className="h-7 text-xs px-3" onClick={handleSaveDescription} disabled={savingDesc}>
                  {savingDesc ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Check className="w-3 h-3 mr-1" />} Save Notes
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Bottom Action Footer ── */}
      <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between">
        <button
          onClick={handleDeleteTask}
          className="text-xs text-red-500 hover:text-red-700 hover:bg-red-50 px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 font-medium"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete Task</span>
        </button>
        <Button variant="outline" size="sm" className="text-xs h-8" onClick={onClose}>
          Close
        </Button>
      </div>
    </aside>
  )
}
