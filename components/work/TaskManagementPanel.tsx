"use client"

import React, { useEffect, useState, useCallback } from "react"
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
  Search, RefreshCw, Loader2, Pencil, Trash2,
  User, Calendar, ListChecks, Check, Plus, X, Eye, Download,
  AlertCircle, Briefcase, Info, BadgeAlert
} from "lucide-react"
import { workApi } from "@/lib/work-api"
import { appConfirm, appAlert } from "@/lib/app-dialog"
import { cn } from "@/lib/utils"
import { TaskIdBadge } from "./TaskIdBadge"

// Types matching Backend Task Model
interface UserBrief {
  id: number
  name: string
}

interface ProjectBrief {
  id: number
  name: string
}

interface TaskItem {
  id: number
  task_code?: string | null
  title: string
  description: string | null
  project_id: number | null
  project: string | null
  client: string | null
  priority: "low" | "medium" | "high" | "urgent"
  status: "pending" | "in-progress" | "review" | "completed" | "cancelled" | "planning" | "backlog"
  due_date: string | null
  user_id: number | null
  user: UserBrief | null
  assigned_by: number | null
  assigner?: UserBrief | null
  projectModel?: ProjectBrief | null
  created_at: string
  completed_at?: string | null
}

interface TaskManagementPanelProps {
  contractId: number | null
  contractTitle?: string | null
  clientName?: string | null
  users: UserBrief[]
}

const PRIORITY_BADGES = {
  low: "bg-slate-100 text-slate-700 border-slate-200",
  medium: "bg-blue-50 text-blue-700 border-blue-200",
  high: "bg-amber-50 text-amber-700 border-amber-200",
  urgent: "bg-red-50 text-red-700 border-red-200",
}

const STATUS_BADGES = {
  pending: "bg-slate-100 text-slate-600 border-slate-200",
  "in-progress": "bg-sky-50 text-sky-700 border-sky-200",
  review: "bg-violet-50 text-violet-700 border-violet-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-rose-50 text-rose-600 border-rose-200",
  planning: "bg-zinc-100 text-zinc-600 border-zinc-200",
  backlog: "bg-neutral-100 text-neutral-600 border-neutral-200",
}

export default function TaskManagementPanel({
  contractId,
  contractTitle,
  clientName,
  users
}: TaskManagementPanelProps) {
  const [tasks, setTasks] = useState<TaskItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [filterAssignee, setFilterAssignee] = useState<string>("all")
  const [filterAssigner, setFilterAssigner] = useState<string>("all")
  const [filterDueDate, setFilterDueDate]   = useState<string>("")
  const [showCreateModal, setShowCreateModal] = useState(false)

  // Form states for creating task
  const [newTitle, setNewTitle] = useState("")
  const [newDescription, setNewDescription] = useState("")
  const [newAssignee, setNewAssignee] = useState<string>("unassigned")
  const [newDueDate, setNewDueDate] = useState("")
  const [newPriority, setNewPriority] = useState<"low" | "medium" | "high">("medium")
  const [newStatus, setNewStatus] = useState<"pending" | "in-progress" | "review" | "completed">("pending")
  const [creating, setCreating] = useState(false)

  // Dialog States for view / edit
  const [viewingTask, setViewingTask] = useState<TaskItem | null>(null)
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null)

  // Form states for editing task
  const [editTitle, setEditTitle] = useState("")
  const [editDescription, setEditDescription] = useState("")
  const [editAssignee, setEditAssignee] = useState<string>("unassigned")
  const [editDueDate, setEditDueDate] = useState("")
  const [editPriority, setEditPriority] = useState<"low" | "medium" | "high">("medium")
  const [editStatus, setEditStatus] = useState<"pending" | "in-progress" | "review" | "completed">("pending")
  const [updating, setUpdating] = useState(false)

  const fetchTasks = useCallback(async (bg = false) => {
    if (!bg) setLoading(true)
    else setRefreshing(true)
    try {
      // Query parameters
      const params: any = {}
      const res = await workApi.getAllTasks(params)
      if (res && (res as any).success) {
        setTasks((res as any).data ?? [])
      }
    } catch (err) {
      console.error("Failed to load tasks", err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    fetchTasks()
  }, [fetchTasks])

  // Filter tasks based on search query, contract, assignee, assigner, and due date
  const filteredTasks = tasks.filter(t => {
    // If contractId is selected, show only tasks matching that contract's project_id
    if (contractId && t.project_id !== contractId) {
      return false
    }

    // Filter by Assignee (User)
    if (filterAssignee !== "all" && String(t.user_id) !== filterAssignee) {
      return false
    }

    // Filter by Assigner
    if (filterAssigner !== "all" && String(t.assigned_by) !== filterAssigner) {
      return false
    }

    // Filter by Due Date
    if (filterDueDate) {
      if (t.due_date !== filterDueDate) return false
    }

    if (!searchQuery) return true
    const q = searchQuery.toLowerCase()
    return (
      t.title.toLowerCase().includes(q) ||
      (t.description && t.description.toLowerCase().includes(q)) ||
      (t.user?.name && t.user.name.toLowerCase().includes(q))
    )
  })

  const handleExportCSV = () => {
    const headers = ["Task Title", "Assigned Employee", "Assigned By", "Due Date", "Priority", "Status", "Created Date", "Completed Date", "Description"]
    const rows = filteredTasks.map(t => [
      t.title,
      t.user?.name || "Unassigned",
      t.assigner?.name || t.user?.name || "Admin",
      t.due_date || "—",
      t.priority.toUpperCase(),
      t.status.toUpperCase(),
      t.created_at ? new Date(t.created_at).toLocaleDateString() : "",
      t.status === "completed" && t.completed_at ? new Date(t.completed_at).toLocaleDateString() : "—",
      t.description || ""
    ])

    const csvContent = [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n")

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `task-management-export-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) {
      appAlert("Task title is required")
      return
    }

    setCreating(true)
    try {
      const payload: any = {
        title: newTitle.trim(),
        description: newDescription.trim() || undefined,
        priority: newPriority,
        status: newStatus === "in-progress" ? "in-progress" : newStatus, // normalize
        due_date: newDueDate || undefined,
        assigned_to: newAssignee !== "unassigned" ? Number(newAssignee) : undefined,
        assigned_to_name: newAssignee !== "unassigned" ? users.find(u => u.id === Number(newAssignee))?.name : undefined,
      }

      // If contract is active, associate with it
      if (contractId) {
        payload.project_id = contractId
        payload.project = contractTitle || undefined
        payload.client = clientName || undefined
      }

      const res = await workApi.createWorkTask(payload)
      if (res && (res as any).success) {
        // Reset form
        setNewTitle("")
        setNewDescription("")
        setNewAssignee("unassigned")
        setNewDueDate("")
        setNewPriority("medium")
        setNewStatus("pending")
        setShowCreateModal(false)
        fetchTasks(true)
      } else {
        appAlert((res as any)?.message || "Failed to create task")
      }
    } catch (err: any) {
      appAlert(err.message || "An error occurred")
    } finally {
      setCreating(false)
    }
  }

  const handleOpenEdit = (task: TaskItem) => {
    setEditingTask(task)
    setEditTitle(task.title)
    setEditDescription(task.description || "")
    setEditAssignee(task.user_id ? String(task.user_id) : "unassigned")
    setEditDueDate(task.due_date ? task.due_date.substring(0, 10) : "")
    setEditPriority(task.priority === "urgent" ? "high" : task.priority as any)
    // normalize backend 'in-progress' status to match select values
    setEditStatus(task.status === "in-progress" ? "in-progress" : (task.status as any))
  }

  const handleUpdateTask = async () => {
    if (!editingTask) return
    if (!editTitle.trim()) {
      appAlert("Task title is required")
      return
    }

    setUpdating(true)
    try {
      const payload: any = {
        title: editTitle.trim(),
        description: editDescription.trim(),
        priority: editPriority,
        status: editStatus,
        due_date: editDueDate || null,
        assigned_to: editAssignee !== "unassigned" ? Number(editAssignee) : null,
        assigned_to_name: editAssignee !== "unassigned" ? users.find(u => u.id === Number(editAssignee))?.name : null,
      }

      const res = await workApi.updateWorkTask(editingTask.id, payload)
      if (res && (res as any).success) {
        setEditingTask(null)
        fetchTasks(true)
      } else {
        appAlert((res as any)?.message || "Failed to update task")
      }
    } catch (err: any) {
      appAlert(err.message || "An error occurred")
    } finally {
      setUpdating(false)
    }
  }

  const handleDeleteTask = async (task: TaskItem) => {
    const ok = await appConfirm(`Are you sure you want to delete the task "${task.title}"?`)
    if (!ok) return

    try {
      const res = await workApi.deleteWorkTask(task.id)
      if (res && (res as any).success) {
        fetchTasks(true)
      } else {
        appAlert((res as any)?.message || "Failed to delete task")
      }
    } catch (err: any) {
      appAlert(err.message || "An error occurred")
    }
  }

  const formatStatusLabel = (s: string) => {
    if (s === "in-progress") return "In Progress"
    return s.charAt(0).toUpperCase() + s.slice(1)
  }

  const formatDate = (dStr: string | null) => {
    if (!dStr) return "No due date"
    return new Date(dStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    })
  }

  const formatDateTime = (dStr: string) => {
    return new Date(dStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    })
  }

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      {/* Active Contract Info Banner */}
      {contractId && (
        <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center text-white">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-blue-600 font-medium">Currently Managing Tasks for Contract</p>
              <h3 className="text-sm font-bold text-slate-800">{contractTitle}</h3>
              {clientName && <p className="text-[11px] text-slate-500 mt-0.5">Client: {clientName}</p>}
            </div>
          </div>
          <span className="text-[10px] font-semibold bg-blue-100 text-blue-800 px-2.5 py-1 rounded-full">
            Contract ID: #{contractId}
          </span>
        </div>
      )}

      {/* Task List Section */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col space-y-4 w-full">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-slate-800 text-sm">Task List</h3>
            <span className="text-[10px] bg-slate-100 text-slate-500 font-bold px-2 py-0.5 rounded-full">
              {filteredTasks.length} task{filteredTasks.length !== 1 ? "s" : ""}
            </span>
          </div>

          {/* Actions Bar */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-gray-400" />
              <Input
                type="text"
                placeholder="Search tasks..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-40 h-8 pl-8 text-xs border-slate-200 focus-visible:ring-blue-500"
              />
            </div>

            {/* Employee Assignee Filter */}
            <Select value={filterAssignee} onValueChange={setFilterAssignee}>
              <SelectTrigger className="h-8 w-32 text-[11px] border-slate-200"><SelectValue placeholder="All Assignees" /></SelectTrigger>
              <SelectContent className="bg-white border shadow-md rounded-md z-50">
                <SelectItem value="all" className="text-xs">All Assignees</SelectItem>
                {users.map(u => <SelectItem key={u.id} value={String(u.id)} className="text-xs">{u.name}</SelectItem>)}
              </SelectContent>
            </Select>

            {/* Manager Assigner Filter */}
            <Select value={filterAssigner} onValueChange={setFilterAssigner}>
              <SelectTrigger className="h-8 w-32 text-[11px] border-slate-200"><SelectValue placeholder="All Assigners" /></SelectTrigger>
              <SelectContent className="bg-white border shadow-md rounded-md z-50">
                <SelectItem value="all" className="text-xs">All Assigners</SelectItem>
                {users.map(u => <SelectItem key={u.id} value={String(u.id)} className="text-xs">{u.name}</SelectItem>)}
              </SelectContent>
            </Select>

            {/* Due Date Calendar Picker Filter */}
            <div className="relative">
              <Input
                type="date"
                value={filterDueDate}
                onChange={e => setFilterDueDate(e.target.value)}
                className="h-8 text-xs border-slate-200 focus-visible:ring-blue-500 w-36 pr-7 text-slate-700 font-medium"
              />
              {filterDueDate && (
                <button
                  type="button"
                  onClick={() => setFilterDueDate("")}
                  className="absolute right-7 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                  title="Clear Date"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Export CSV Button */}
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              className="h-8 text-xs border-slate-200 gap-1.5 px-3"
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchTasks(true)}
              disabled={refreshing}
              className="h-8 w-8 p-0 border-slate-200"
            >
              <RefreshCw className={cn("w-3.5 h-3.5 text-slate-500", refreshing && "animate-spin")} />
            </Button>

            <Button
              onClick={() => setShowCreateModal(true)}
              className="h-8 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs rounded-lg transition-colors px-3"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              Create Task
            </Button>
          </div>
        </div>

          {/* Table Container */}
          <div className="overflow-x-auto min-h-[300px]">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <Loader2 className="w-8 h-8 animate-spin text-blue-500 mb-2" />
                <p className="text-xs">Loading tasks...</p>
              </div>
            ) : filteredTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400 text-center">
                <ListChecks className="w-12 h-12 text-slate-200 mb-2" />
                <p className="text-sm font-semibold">No tasks found</p>
                <p className="text-xs text-slate-400 max-w-xs mt-1">
                  {searchQuery ? "Try refining your search filters" : "Create a task using the form on the left to get started"}
                </p>
              </div>
            ) : (
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                    <th className="py-2.5 px-3">Task Title</th>
                    <th className="py-2.5 px-3">Assigned Employee</th>
                    <th className="py-2.5 px-3">Assigned By</th>
                    <th className="py-2.5 px-3">Due Date</th>
                    <th className="py-2.5 px-3">Priority</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Created Date</th>
                    <th className="py-2.5 px-3">Completed Date</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredTasks.map(task => (
                    <tr key={task.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3 px-3 font-semibold text-slate-900 truncate max-w-[220px]" title={task.title}>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <TaskIdBadge id={task.id} taskCode={task.task_code} size="xs" />
                          <span className="truncate">{task.title}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-500">
                        {task.user?.name ? (
                          <div className="flex items-center gap-1.5">
                            <div className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-[10px] text-slate-600 font-bold border border-slate-200">
                              {task.user.name.charAt(0).toUpperCase()}
                            </div>
                            <span className="font-medium text-slate-700">{task.user.name}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-500">
                        {task.assigner?.name ? (
                          <div className="flex items-center gap-1.5">
                            <div className="w-5 h-5 rounded-full bg-blue-50 flex items-center justify-center text-[10px] text-blue-600 font-bold border border-blue-100">
                              {task.assigner.name.charAt(0).toUpperCase()}
                            </div>
                            <span className="font-medium text-slate-700">{task.assigner.name}</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <div className="w-5 h-5 rounded-full bg-blue-50 flex items-center justify-center text-[10px] text-blue-600 font-bold border border-blue-100">
                              {(task.user?.name || "Admin").charAt(0).toUpperCase()}
                            </div>
                            <span className="font-medium text-slate-700">{task.user?.name || "Admin"}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-500 font-medium">
                        {formatDate(task.due_date)}
                      </td>
                      <td className="py-3 px-3">
                        <span className={cn("text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 border rounded-full leading-none", PRIORITY_BADGES[task.priority === "urgent" ? "urgent" : task.priority] || PRIORITY_BADGES.medium)}>
                          {task.priority === "urgent" ? "Urgent" : task.priority.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className={cn("text-[9px] font-semibold px-2 py-0.5 border rounded-full leading-none", STATUS_BADGES[task.status] || STATUS_BADGES.pending)}>
                          {formatStatusLabel(task.status)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-400 font-medium">
                        {task.created_at ? new Date(task.created_at).toLocaleDateString() : ""}
                      </td>
                      <td className="py-3 px-3 text-slate-400 font-medium font-semibold">
                        {task.status === "completed" && task.completed_at ? (
                          new Date(task.completed_at).toLocaleDateString()
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingTask(task)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                            title="View Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(task)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                            title="Edit"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(task)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

      {/* VIEW TASK DIALOG */}
      <Dialog open={!!viewingTask} onOpenChange={() => setViewingTask(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <Info className="w-4 h-4 text-blue-500" />
              Task Details
            </DialogTitle>
          </DialogHeader>

          {viewingTask && (
            <div className="space-y-4 py-2">
              <div className="border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <TaskIdBadge id={viewingTask.id} taskCode={viewingTask.task_code} size="sm" />
                  <h4 className="text-base font-bold text-slate-900">{viewingTask.title}</h4>
                </div>
                <p className="text-xs text-slate-500 mt-1 whitespace-pre-wrap">{viewingTask.description || "No description provided."}</p>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="font-semibold text-slate-400 uppercase text-[10px]">Assigned Employee</p>
                  <p className="mt-1 font-medium text-slate-700">{viewingTask.user?.name || "Unassigned"}</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-400 uppercase text-[10px]">Assigned By</p>
                  <p className="mt-1 font-medium text-slate-700">{viewingTask.assigner?.name || viewingTask.user?.name || "Admin"}</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-400 uppercase text-[10px]">Due Date</p>
                  <p className="mt-1 font-medium text-slate-700">{formatDate(viewingTask.due_date)}</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-400 uppercase text-[10px]">Priority</p>
                  <span className={cn("inline-block mt-1.5 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 border rounded-full leading-none", PRIORITY_BADGES[viewingTask.priority === "urgent" ? "urgent" : viewingTask.priority] || PRIORITY_BADGES.medium)}>
                    {viewingTask.priority}
                  </span>
                </div>
                <div>
                  <p className="font-semibold text-slate-400 uppercase text-[10px]">Status</p>
                  <span className={cn("inline-block mt-1.5 text-[9px] font-semibold px-2 py-0.5 border rounded-full leading-none", STATUS_BADGES[viewingTask.status] || STATUS_BADGES.pending)}>
                    {formatStatusLabel(viewingTask.status)}
                  </span>
                </div>
                {viewingTask.project && (
                  <div className="col-span-2">
                    <p className="font-semibold text-slate-400 uppercase text-[10px]">Associated Project / Contract</p>
                    <p className="mt-1 font-semibold text-blue-700 bg-blue-50 border border-blue-100 rounded px-2 py-1 inline-block">
                      {viewingTask.project} {viewingTask.client ? `(${viewingTask.client})` : ""}
                    </p>
                  </div>
                )}
                <div className="col-span-2 flex gap-4">
                  <div>
                    <p className="font-semibold text-slate-400 uppercase text-[10px]">Task Created</p>
                    <p className="mt-1 text-slate-600">{formatDateTime(viewingTask.created_at)}</p>
                  </div>
                  {viewingTask.status === "completed" && viewingTask.completed_at && (
                    <div>
                      <p className="font-semibold text-slate-400 uppercase text-[10px]">Completed Date</p>
                      <p className="mt-1 text-emerald-600 font-semibold">{formatDateTime(viewingTask.completed_at)}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setViewingTask(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* EDIT TASK DIALOG */}
      <Dialog open={!!editingTask} onOpenChange={() => setEditingTask(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <Pencil className="w-4 h-4 text-blue-500" />
              Edit Task
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Task Title *</label>
              <Input
                type="text"
                placeholder="Enter title..."
                value={editTitle}
                onChange={e => setEditTitle(e.target.value)}
                required
                className="h-9 border-slate-200 text-xs focus-visible:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Description</label>
              <Textarea
                placeholder="Details of the task..."
                value={editDescription}
                onChange={e => setEditDescription(e.target.value)}
                className="text-xs border-slate-200 min-h-[80px] focus-visible:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Assign To</label>
                <Select value={editAssignee} onValueChange={setEditAssignee}>
                  <SelectTrigger className="h-9 border-slate-200 text-xs">
                    <SelectValue placeholder="Select staff" />
                  </SelectTrigger>
                  <SelectContent className="bg-white border border-slate-200 shadow-md rounded-md z-50">
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {users.map(u => (
                      <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Due Date</label>
                <Input
                  type="date"
                  value={editDueDate}
                  onChange={e => setEditDueDate(e.target.value)}
                  className="h-9 border-slate-200 text-xs focus-visible:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Priority</label>
                <Select value={editPriority} onValueChange={val => setEditPriority(val as any)}>
                  <SelectTrigger className="h-9 border-slate-200 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white border border-slate-200 shadow-md rounded-md z-50">
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Status</label>
                <Select value={editStatus} onValueChange={val => setEditStatus(val as any)}>
                  <SelectTrigger className="h-9 border-slate-200 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white border border-slate-200 shadow-md rounded-md z-50">
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="in-progress">In Progress</SelectItem>
                    <SelectItem value="review">Review</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setEditingTask(null)}>Cancel</Button>
            <Button size="sm" onClick={handleUpdateTask} disabled={updating} className="bg-blue-600 hover:bg-blue-700 text-white">
              {updating && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CREATE TASK DIALOG */}
      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <ListChecks className="w-4 h-4 text-blue-500" />
              Create New Task
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateTask} className="space-y-4 text-xs">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Task Title *</label>
              <Input
                type="text"
                placeholder="Enter title..."
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                required
                className="h-9 border-slate-200 text-xs focus-visible:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Description</label>
              <Textarea
                placeholder="Details of the task..."
                value={newDescription}
                onChange={e => setNewDescription(e.target.value)}
                className="text-xs border-slate-200 min-h-[80px] focus-visible:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Assign To</label>
                <Select value={newAssignee} onValueChange={setNewAssignee}>
                  <SelectTrigger className="h-9 border-slate-200 text-xs">
                    <SelectValue placeholder="Select staff" />
                  </SelectTrigger>
                  <SelectContent className="bg-white border border-slate-200 shadow-md rounded-md z-50">
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {users.map(u => (
                      <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Due Date</label>
                <Input
                  type="date"
                  value={newDueDate}
                  onChange={e => setNewDueDate(e.target.value)}
                  className="h-9 border-slate-200 text-xs focus-visible:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Priority</label>
                <Select value={newPriority} onValueChange={val => setNewPriority(val as any)}>
                  <SelectTrigger className="h-9 border-slate-200 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white border border-slate-200 shadow-md rounded-md z-50">
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Status</label>
                <Select value={newStatus} onValueChange={val => setNewStatus(val as any)}>
                  <SelectTrigger className="h-9 border-slate-200 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white border border-slate-200 shadow-md rounded-md z-50">
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="in-progress">In Progress</SelectItem>
                    <SelectItem value="review">Review</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter className="mt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowCreateModal(false)}>Cancel</Button>
              <Button type="submit" disabled={creating} className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs">
                {creating && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
                Create Task
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
