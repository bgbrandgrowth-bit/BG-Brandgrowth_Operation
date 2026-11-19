"use client"

import React, { useState, useEffect, useCallback } from "react"
import {
  X, CheckCircle2, Circle, Clock, AlertTriangle, Calendar,
  Users, Layers, Plus, Pencil, Trash2, ArrowRight, Check,
  ExternalLink, Building2, Package, Tag, Info, FileText,
  Loader2, ChevronRight, Sparkles, User, ShieldAlert
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  productionApi,
  type ProdDeliverable, type ProdTask, type DeliverableStatus,
  type TaskStatus, type TaskPriority, type DeliverableType
} from "@/lib/production-api"
import { serviceCategoriesApi, serviceRequestFieldsApi, type ServiceCategory } from "@/lib/admin-api"
import { appConfirm } from "@/lib/app-dialog"
import { CompleteOverdueDeliverableModal } from "@/components/work/CompleteOverdueDeliverableModal"
import { TaskIdBadge } from "@/components/work/TaskIdBadge"
import { DeliverableIdBadge } from "@/components/work/DeliverableIdBadge"

export interface FlatDeliverableItem extends ProdDeliverable {
  client_name: string
  contract_title: string
  contract_id: number
  priority?: string
}

interface DeliverableDetailSidePanelProps {
  deliverable: FlatDeliverableItem | null
  onClose: () => void
  onUpdated: (updated?: FlatDeliverableItem) => void
  onDeleted?: (id: number) => void
  staffList?: { id: number; name: string }[]
  canAssign?: boolean
}

const STATUS_OPTS: { value: DeliverableStatus; label: string; dot: string; badge: string }[] = [
  { value: "pending",     label: "Pending",     dot: "bg-gray-400",    badge: "bg-gray-100 text-gray-600" },
  { value: "in_progress", label: "In Progress", dot: "bg-blue-500",    badge: "bg-blue-50 text-blue-700 border-blue-200" },
  { value: "review",      label: "In Review",   dot: "bg-amber-500",   badge: "bg-amber-50 text-amber-700 border-amber-200" },
  { value: "done",        label: "Delivered",   dot: "bg-emerald-500", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { value: "cancelled",   label: "Cancelled",   dot: "bg-red-400",     badge: "bg-red-50 text-red-600 border-red-200" },
]

const TYPE_BADGE: Record<string, string> = {
  design                 : "bg-violet-100 text-violet-700",
  video                  : "bg-red-100    text-red-700",
  production             : "bg-red-100    text-red-700",
  post                   : "bg-blue-100   text-blue-700",
  "content-creation"     : "bg-blue-100   text-blue-700",
  "social-media"         : "bg-blue-100   text-blue-700",
  ads                    : "bg-amber-100  text-amber-700",
  "digital-marketing"    : "bg-amber-100  text-amber-700",
  "performance-marketing": "bg-amber-100 text-amber-700",
  copy                   : "bg-green-100  text-green-700",
  "it-support"           : "bg-slate-100  text-slate-700",
  it_support             : "bg-slate-100  text-slate-700",
  other                  : "bg-gray-100   text-gray-600",
}

const PRIORITY_STRIPE: Record<string, string> = {
  urgent: "bg-red-500", high: "bg-orange-400", medium: "bg-yellow-400", low: "bg-slate-300",
}

function parseNotes(notes: string): { label: string; value: string }[] {
  return notes.split("\n").map(line => {
    const idx = line.indexOf(": ")
    if (idx === -1) return null
    return { label: line.slice(0, idx).trim(), value: line.slice(idx + 2).trim() }
  }).filter(Boolean) as { label: string; value: string }[]
}

export default function DeliverableDetailSidePanel({
  deliverable,
  onClose,
  onUpdated,
  onDeleted,
  staffList = [],
  canAssign = true,
}: DeliverableDetailSidePanelProps) {
  const [item, setItem] = useState<FlatDeliverableItem | null>(deliverable)
  const [tasks, setTasks] = useState<ProdTask[]>(deliverable?.tasks ?? [])
  const [newTaskTitle, setNewTaskTitle] = useState("")
  const [addingTask, setAddingTask] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [activeTab, setActiveTab] = useState<"overview" | "tasks" | "specs">("overview")
  const [isEditingNotes, setIsEditingNotes] = useState(false)
  const [notesDraft, setNotesDraft] = useState(deliverable?.notes ?? "")
  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState(deliverable?.name ?? "")
  const [savingTitle, setSavingTitle] = useState(false)

  // Sync prop changes
  useEffect(() => {
    setItem(deliverable)
    setTasks(deliverable?.tasks ?? [])
    setNotesDraft(deliverable?.notes ?? "")
    setTitleDraft(deliverable?.name ?? "")
  }, [deliverable])

  // Escape key handler to close panel
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [onClose])

  const handleSaveTitle = async () => {
    if (!item || !titleDraft.trim()) return
    setSavingTitle(true)
    try {
      await productionApi.updateDeliverable(item.id, { name: titleDraft.trim() })
      const updated = { ...item, name: titleDraft.trim() }
      setItem(updated)
      setIsEditingTitle(false)
      onUpdated(updated)
    } catch {}
    finally {
      setSavingTitle(false)
    }
  }

  if (!item) return null

  const isDone = item.status === "done"
  const isCancelled = item.status === "cancelled"
  const isPastDue = item.due_date && new Date(item.due_date).getTime() < new Date().setHours(0,0,0,0) && !isDone && !isCancelled
  const doneTasks = tasks.filter(t => t.status === "done").length
  const totalTasks = tasks.length
  const taskPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0
  const parsedSpecs = item.notes ? parseNotes(item.notes) : []

  const [showOverdueModal, setShowOverdueModal] = useState(false)

  // Status Change Handler
  const handleStatusChange = async (newStatus: DeliverableStatus) => {
    if (!item) return
    const activeTasks = tasks.filter(t => t.status !== "cancelled")
    const allTasksDone = activeTasks.length > 0 && activeTasks.every(t => t.status === "done")
    if ((newStatus === "done" || (newStatus as any) === "completed") && isPastDue && !allTasksDone) {
      setShowOverdueModal(true)
      return
    }
    setUpdatingStatus(true)
    try {
      const res = await productionApi.updateDeliverable(item.id, { status: newStatus })
      const data = (res as any)?.data
      const updated = {
        ...item,
        status: newStatus,
        overdue_reason: newStatus === "done" ? item.overdue_reason : null,
        completed_at: data?.completed_at || (newStatus === "done" ? new Date().toISOString() : null),
        completed_by_name: data?.completed_by_name || (newStatus === "done" ? item.completed_by_name : null),
      }
      setItem(updated)
      onUpdated(updated)
    } catch {
      // Revert if error
    } finally {
      setUpdatingStatus(false)
    }
  }

  const handleConfirmOverdue = async (reason: string) => {
    if (!item) return
    setUpdatingStatus(true)
    try {
      const res = await productionApi.updateDeliverable(item.id, {
        status: "done",
        overdue_reason: reason,
      } as any)
      const data = (res as any)?.data
      const updated = {
        ...item,
        status: "done" as DeliverableStatus,
        overdue_reason: reason,
        completed_at: data?.completed_at || new Date().toISOString(),
        completed_by_name: data?.completed_by_name || item.completed_by_name,
        is_completed_late: true,
      }
      setItem(updated)
      onUpdated(updated)
      setShowOverdueModal(false)
    } finally {
      setUpdatingStatus(false)
    }
  }

  // Assignee Change Handler
  const handleAssigneeChange = async (val: string) => {
    if (!item) return
    const isNone = val === "__none__"
    const isNum = !isNaN(Number(val)) && !isNone
    const patch = isNum
      ? { assigned_to: Number(val), assigned_team: "" }
      : { assigned_to: null, assigned_team: isNone ? "" : val }

    try {
      await productionApi.updateDeliverable(item.id, patch as any)
      const assignedName = isNum ? staffList.find(s => s.id === Number(val))?.name ?? null : null
      const updated = { ...item, ...patch, assigned_to_name: assignedName }
      setItem(updated)
      onUpdated(updated)
    } catch {}
  }

  // Quick Add Subtask Handler
  const handleAddTask = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    const trimmed = newTaskTitle.trim()
    if (!trimmed || !item || addingTask) return

    setAddingTask(true)
    try {
      const res = await productionApi.createTask(item.id, {
        title: trimmed,
        status: "pending",
        priority: "medium",
      })
      const created = (res as any)?.data as ProdTask
      if (created) {
        const next = [...tasks, created]
        setTasks(next)
        const updated = { ...item, tasks: next }
        setItem(updated)
        onUpdated(updated)
      }
      setNewTaskTitle("")
    } catch {
    } finally {
      setAddingTask(false)
    }
  }

  // Toggle Task Status Handler
  const handleToggleTask = async (taskId: number, currentStatus: TaskStatus) => {
    const nextStatus: TaskStatus = currentStatus === "done" ? "in_progress" : "done"
    // Optimistic update
    const nextTasks = tasks.map(t => (t.id === taskId ? { ...t, status: nextStatus } : t))
    setTasks(nextTasks)

    try {
      await productionApi.updateTask(taskId, { status: nextStatus })
      const updated = { ...item, tasks: nextTasks }
      setItem(updated)
      onUpdated(updated)
    } catch {
      // Revert on failure
      setTasks(tasks)
    }
  }

  // Delete Task Handler
  const handleDeleteTask = async (taskId: number) => {
    if (!(await appConfirm("Delete this subtask?"))) return
    try {
      await productionApi.deleteTask(taskId)
      const nextTasks = tasks.filter(t => t.id !== taskId)
      setTasks(nextTasks)
      const updated = { ...item, tasks: nextTasks }
      setItem(updated)
      onUpdated(updated)
    } catch {}
  }

  // Save Notes Handler
  const handleSaveNotes = async () => {
    if (!item) return
    try {
      await productionApi.updateDeliverable(item.id, { notes: notesDraft })
      const updated = { ...item, notes: notesDraft }
      setItem(updated)
      setIsEditingNotes(false)
      onUpdated(updated)
    } catch {}
  }

  // Carry Over Handler
  const handleCarryOver = async () => {
    if (!item) return
    if (!(await appConfirm(`Carry over "${item.name}" to the next month?`))) return
    try {
      await productionApi.carryOverDeliverable(item.id)
      onUpdated()
      onClose()
    } catch {}
  }

  // Delete Deliverable Handler
  const handleDeleteDeliverable = async () => {
    if (!item) return
    if (!(await appConfirm(`Delete deliverable "${item.name}"? This cannot be undone.`))) return
    try {
      await productionApi.deleteDeliverable(item.id)
      if (onDeleted) onDeleted(item.id)
      else onUpdated()
      onClose()
    } catch {}
  }

  return (
    <aside className="w-full sm:w-[420px] lg:w-[460px] flex-shrink-0 bg-white border-l border-slate-200/90 shadow-xl flex flex-col h-full z-20 animate-in slide-in-from-right duration-200 select-none">
      {/* ── Header ── */}
      <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold flex-shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Deliverable Inspector
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <DeliverableIdBadge id={item.id} size="xs" showCopyIcon={true} />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => { setTitleDraft(item.name); setIsEditingTitle(prev => !prev) }}
            className={`p-1.5 rounded-lg transition-colors ${
              isEditingTitle ? "bg-blue-100 text-blue-700 font-bold" : "text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
            }`}
            title="Edit Title"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
            title="Close Panel (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ── Title & Status Ribbon ── */}
      <div className="p-4 border-b border-slate-100 bg-white space-y-2.5">
        {isEditingTitle ? (
          <div className="flex items-center gap-1.5">
            <Input
              value={titleDraft}
              onChange={e => setTitleDraft(e.target.value)}
              className="h-8 text-sm font-semibold flex-1"
              disabled={savingTitle}
              autoFocus
              onKeyDown={e => {
                if (e.key === "Enter") handleSaveTitle()
                if (e.key === "Escape") {
                  setTitleDraft(item.name)
                  setIsEditingTitle(false)
                }
              }}
            />
            <Button
              size="sm"
              className="h-8 px-2.5 text-xs bg-blue-600 hover:bg-blue-700 text-white flex-shrink-0"
              onClick={handleSaveTitle}
              disabled={savingTitle}
            >
              {savingTitle ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-8 px-2 text-xs flex-shrink-0"
              onClick={() => {
                setTitleDraft(item.name)
                setIsEditingTitle(false)
              }}
            >
              <X className="w-3.5 h-3.5" />
            </Button>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-3 group">
            <h2 className={`text-base font-bold leading-snug flex-1 ${isDone ? "line-through text-slate-400" : "text-slate-900"}`}>
              {item.name}
            </h2>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${TYPE_BADGE[item.type] ?? "bg-slate-100 text-slate-600"}`}>
                {item.type}
              </span>
              {(item.is_completed_late || (isDone && item.overdue_reason)) && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                  Completed Late
                </span>
              )}
            </div>
          </div>
        )}

        {/* Status Dropdown Picker */}
        <div className="flex items-center gap-2">
          <div className="flex-1">
            <Select
              value={item.status}
              onValueChange={v => handleStatusChange(v as DeliverableStatus)}
              disabled={updatingStatus}
            >
              <SelectTrigger className="h-8 text-xs font-semibold border-slate-200 rounded-lg">
                <div className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${STATUS_OPTS.find(s => s.value === item.status)?.dot ?? "bg-slate-400"}`} />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTS.map(o => (
                  <SelectItem key={o.value} value={o.value}>
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${o.dot}`} />
                      <span>{o.label}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Quick Mark Complete Button */}
          {item.status !== "done" ? (
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-xs font-semibold gap-1 text-emerald-700 bg-emerald-50/60 border-emerald-200 hover:bg-emerald-100 hover:text-emerald-800"
              onClick={() => handleStatusChange("done")}
              disabled={updatingStatus}
            >
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span>Mark Done</span>
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-xs font-semibold gap-1 text-blue-700 bg-blue-50/60 border-blue-200 hover:bg-blue-100 hover:text-blue-800"
              onClick={() => handleStatusChange("in_progress")}
              disabled={updatingStatus}
            >
              <span>Reopen</span>
            </Button>
          )}
        </div>
      </div>

      {/* ── Navigation Tabs ── */}
      <div className="flex items-center border-b border-slate-100 px-4 gap-4 text-xs font-semibold bg-slate-50/40">
        <button
          onClick={() => setActiveTab("overview")}
          className={`py-2.5 border-b-2 transition-colors ${
            activeTab === "overview"
              ? "border-blue-600 text-blue-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Properties
        </button>
        <button
          onClick={() => setActiveTab("tasks")}
          className={`py-2.5 border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === "tasks"
              ? "border-blue-600 text-blue-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <span>Subtasks</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-600">
            {doneTasks}/{totalTasks}
          </span>
        </button>
        <button
          onClick={() => setActiveTab("specs")}
          className={`py-2.5 border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === "specs"
              ? "border-blue-600 text-blue-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <span>Notes & Specs</span>
          {item.notes && <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />}
        </button>
      </div>

      {/* ── Tab Content ── */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
        {activeTab === "overview" && (
          <div className="space-y-4">
            {/* Meta Property Grid */}
            <div className="bg-slate-50/80 rounded-xl p-3 border border-slate-100 space-y-3">
              {/* Client & Contract */}
              <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200/60">
                <div className="flex items-center gap-2 text-slate-500 text-xs">
                  <Building2 className="w-4 h-4 text-slate-400" />
                  <span>Client & Contract</span>
                </div>
                <div className="text-right">
                  <div className="text-xs font-bold text-slate-900">
                    {item.client_name || "Client"}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {item.contract_title || `Contract #${item.contract_id}`}
                  </div>
                </div>
              </div>

              {/* Assignee */}
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/60">
                <div className="flex items-center gap-2 text-slate-500 text-xs">
                  <User className="w-4 h-4 text-slate-400" />
                  <span>Assignee</span>
                </div>
                <div className="w-44">
                  <Select
                    value={item.assigned_to ? String(item.assigned_to) : (item.assigned_team || "__none__")}
                    onValueChange={handleAssigneeChange}
                    disabled={!canAssign}
                  >
                    <SelectTrigger className="h-7 text-xs border-slate-200 bg-white">
                      <SelectValue placeholder="Unassigned" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Unassigned</SelectItem>
                      {staffList.map(s => (
                        <SelectItem key={s.id} value={String(s.id)}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Due Date */}
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/60">
                <div className="flex items-center gap-2 text-slate-500 text-xs">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  <span>Deadline</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={item.due_date ? String(item.due_date).slice(0, 10) : ""}
                    onChange={async e => {
                      const newDue = e.target.value
                      try {
                        await productionApi.updateDeliverable(item.id, { due_date: newDue })
                        const updated = { ...item, due_date: newDue }
                        setItem(updated)
                        onUpdated(updated)
                      } catch {}
                    }}
                    className="h-7 text-xs border border-slate-200 rounded px-1.5 bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  {isPastDue && (
                    <span className="text-[10px] font-bold text-red-600 bg-red-100/80 px-1 py-0.5 rounded">
                      OVERDUE
                    </span>
                  )}
                </div>
              </div>

              {/* Sprint / Period */}
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/60">
                <div className="flex items-center gap-2 text-slate-500 text-xs">
                  <Clock className="w-4 h-4 text-slate-400" />
                  <span>Period Sprint</span>
                </div>
                <div className="text-xs font-medium text-slate-800">
                  {item.period_month || "Ongoing"}
                </div>
              </div>

              {/* Quota Consumed */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-slate-500 text-xs">
                  <Package className="w-4 h-4 text-slate-400" />
                  <span>Quota Units</span>
                </div>
                <div className="text-xs font-bold text-slate-800">
                  {item.quota_consumed ?? 1} unit
                </div>
              </div>
            </div>

            {/* Subtask Preview Card */}
            <div className="border border-slate-200 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                  <span>Subtasks Progress</span>
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  {doneTasks} of {totalTasks} ({taskPct}%)
                </span>
              </div>

              {/* Progress Bar */}
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                  style={{ width: `${taskPct}%` }}
                />
              </div>

              <div className="pt-1 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  {totalTasks === 0 ? "No subtasks created yet" : `${totalTasks - doneTasks} tasks remaining`}
                </span>
                <button
                  onClick={() => setActiveTab("tasks")}
                  className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-0.5 hover:underline"
                >
                  <span>Manage tasks</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Quick Specs Preview */}
            {parsedSpecs.length > 0 && (
              <div className="border border-slate-200 rounded-xl p-3.5 space-y-2">
                <span className="text-xs font-bold text-slate-800 block">Specifications</span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {parsedSpecs.slice(0, 4).map((spec, i) => (
                    <div key={i} className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                        {spec.label}
                      </span>
                      <span className="text-xs font-semibold text-slate-800 truncate block">
                        {spec.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Completion & Historical Audit Record */}
            {(isDone || item.completed_at || item.overdue_reason) && (
              <div className="border border-slate-200 rounded-xl p-3.5 space-y-2.5 bg-slate-50/60">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Completion Record</span>
                  </span>
                  {(item.is_completed_late || item.overdue_reason) && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                      Completed Late
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                  <div className="bg-white p-2 rounded-lg border border-slate-200/80">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                      Original Deadline
                    </span>
                    <span className="text-xs font-semibold text-slate-700">
                      {item.original_due_date || item.due_date || "—"}
                    </span>
                  </div>

                  <div className="bg-white p-2 rounded-lg border border-slate-200/80">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                      Completed At
                    </span>
                    <span className="text-xs font-semibold text-slate-700">
                      {item.completed_at ? new Date(item.completed_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}
                    </span>
                  </div>

                  {item.completed_by_name && (
                    <div className="bg-white p-2 rounded-lg border border-slate-200/80 col-span-2">
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                        Completed By
                      </span>
                      <span className="text-xs font-semibold text-slate-700">
                        {item.completed_by_name}
                      </span>
                    </div>
                  )}
                </div>

                {item.overdue_reason && (
                  <div className="p-2.5 bg-amber-50/90 border border-amber-200/80 rounded-lg text-xs space-y-1">
                    <span className="font-bold text-amber-900 text-[11px] flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 text-amber-600" />
                      Reason for Delay
                    </span>
                    <p className="text-amber-800 italic leading-relaxed text-[11px]">
                      &ldquo;{item.overdue_reason}&rdquo;
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── Subtasks Tab ── */}
        {activeTab === "tasks" && (
          <div className="space-y-3">
            {/* Quick Add Subtask Input */}
            <form onSubmit={handleAddTask} className="flex items-center gap-1.5">
              <Input
                placeholder="Add subtask title and press Enter..."
                value={newTaskTitle}
                onChange={e => setNewTaskTitle(e.target.value)}
                className="h-8 text-xs"
                disabled={addingTask}
              />
              <Button
                type="submit"
                size="sm"
                className="h-8 px-2.5 text-xs bg-blue-600 hover:bg-blue-700 text-white flex-shrink-0"
                disabled={addingTask || !newTaskTitle.trim()}
              >
                {addingTask ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              </Button>
            </form>

            {/* Task list items */}
            {tasks.length === 0 ? (
              <div className="text-center py-10 text-slate-400 border border-dashed border-slate-200 rounded-xl p-4">
                <CheckCircle2 className="w-8 h-8 mx-auto mb-2 opacity-30 text-slate-400" />
                <p className="text-xs font-medium">No subtasks created for this deliverable.</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Use the box above to break this deliverable into actionable tasks.</p>
              </div>
            ) : (
              <div className="space-y-1.5 divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white overflow-hidden">
                {tasks.map(t => {
                  const isTaskDone = t.status === "done"
                  return (
                    <div
                      key={t.id}
                      className="p-2.5 flex items-center gap-2 hover:bg-slate-50 transition-colors group"
                    >
                      <div className={`w-1 h-3 rounded-full flex-shrink-0 ${PRIORITY_STRIPE[t.priority] ?? "bg-slate-200"}`} />
                      <button
                        onClick={() => handleToggleTask(t.id, t.status)}
                        className="flex-shrink-0 hover:scale-110 transition-transform"
                        title={isTaskDone ? "Mark incomplete" : "Mark complete"}
                      >
                        {isTaskDone ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-300 hover:text-blue-500" />
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <TaskIdBadge id={t.id} taskCode={t.task_code} size="xs" />
                          <p className={`text-xs font-medium truncate ${isTaskDone ? "line-through text-slate-400" : "text-slate-800"}`}>
                            {t.title}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                          {t.assignee_name && <span>{t.assignee_name}</span>}
                          {t.due_date && (
                            <span>Due {new Date(t.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => handleDeleteTask(t.id)}
                        className="p-1 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Delete task"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* ── Specs & Notes Tab ── */}
        {activeTab === "specs" && (
          <div className="space-y-4">
            {/* Parsed Specs List */}
            {parsedSpecs.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-800 block uppercase tracking-wider">
                  Service Specifications
                </span>
                <div className="bg-slate-50 rounded-xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
                  {parsedSpecs.map((spec, i) => (
                    <div key={i} className="p-2.5 flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-medium">{spec.label}</span>
                      <span className="font-semibold text-slate-900">{spec.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Raw Notes / Brief Editor */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Deliverable Notes & Brief
                </span>
                {!isEditingNotes && (
                  <button
                    onClick={() => setIsEditingNotes(true)}
                    className="text-xs text-blue-600 hover:underline font-semibold"
                  >
                    Edit
                  </button>
                )}
              </div>

              {isEditingNotes ? (
                <div className="space-y-2">
                  <textarea
                    value={notesDraft}
                    onChange={e => setNotesDraft(e.target.value)}
                    rows={6}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    placeholder="Enter specs or notes for this deliverable..."
                  />
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() => {
                        setNotesDraft(item.notes ?? "")
                        setIsEditingNotes(false)
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      className="h-7 text-xs bg-blue-600 hover:bg-blue-700 text-white"
                      onClick={handleSaveNotes}
                    >
                      Save Notes
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-50 rounded-xl border border-slate-200/80 p-3 text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
                  {item.notes || <span className="text-slate-400 italic">No notes or special instructions provided.</span>}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── Footer Actions Bar ── */}
      <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {item.contract_period_id && item.status !== "done" && item.status !== "cancelled" && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleCarryOver}
              className="h-8 text-xs text-purple-700 border-purple-200 hover:bg-purple-50"
              title="Carry over to next month"
            >
              <ArrowRight className="w-3.5 h-3.5 mr-1" /> Carry Over
            </Button>
          )}

          <Button
            size="sm"
            variant="ghost"
            onClick={handleDeleteDeliverable}
            className="h-8 text-xs text-red-500 hover:text-red-700 hover:bg-red-50"
            title="Delete deliverable"
          >
            <Trash2 className="w-3.5 h-3.5 mr-1" /> Delete
          </Button>
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setTitleDraft(item.name)
            setIsEditingTitle(true)
          }}
          className="h-8 text-xs text-slate-700 hover:text-blue-600"
        >
          <Pencil className="w-3.5 h-3.5 mr-1 text-slate-400" /> Edit Title
        </Button>
      </div>

      <CompleteOverdueDeliverableModal
        open={showOverdueModal}
        deliverable={item}
        onClose={() => setShowOverdueModal(false)}
        onConfirm={handleConfirmOverdue}
      />
    </aside>
  )
}
