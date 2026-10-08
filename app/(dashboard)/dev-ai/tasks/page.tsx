"use client"

import { useState, useCallback, useEffect, useMemo } from "react"
import { workApi } from "@/lib/work-api"
import { DEV_AI_PROJECT, TASK_TYPES, type DevTask, type DevSubtask } from "@/lib/dev-ai-api"
import { useAuth } from "@/contexts/auth-context"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { TaskCommentThread } from "@/components/work/TaskCommentThread"
import { AttachmentZone } from "@/components/work/AttachmentZone"
import { PageSkeleton } from "@/components/ui/skeleton-loader"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertTriangle, CalendarDays, CheckCircle2, ChevronRight,
  Circle, FolderOpen, GitBranch, KanbanSquare,
  Layers, ListChecks, Loader2, Plus, RefreshCw, Search, X, Download,
} from "lucide-react"
import { format, isPast, parseISO } from "date-fns"

// â”€â”€â”€ Column / status config â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const COLUMNS = [
  { key: "backlog",     label: "Backlog",     color: "bg-slate-100 text-slate-700",    ring: "border-slate-300",  dot: "bg-slate-400",   emptyColor: "text-slate-400"  },
  { key: "planning",   label: "Planning",    color: "bg-blue-50 text-blue-700",       ring: "border-blue-200",   dot: "bg-blue-400",    emptyColor: "text-blue-300"   },
  { key: "pending",    label: "Pending",     color: "bg-amber-50 text-amber-700",     ring: "border-amber-200",  dot: "bg-amber-400",   emptyColor: "text-amber-300"  },
  { key: "in-progress",label: "In Progress", color: "bg-indigo-50 text-indigo-700",   ring: "border-indigo-200", dot: "bg-indigo-500",  emptyColor: "text-indigo-300" },
  { key: "review",     label: "Review",      color: "bg-violet-50 text-violet-700",   ring: "border-violet-200", dot: "bg-violet-500",  emptyColor: "text-violet-300" },
  { key: "completed",  label: "Completed",   color: "bg-emerald-50 text-emerald-700", ring: "border-emerald-200",dot: "bg-emerald-500", emptyColor: "text-emerald-300"},
] as const

type ColKey = typeof COLUMNS[number]["key"]

const STATUS_BADGE: Record<string, string> = {
  backlog:       "bg-slate-100 text-slate-700 border-slate-200",
  planning:      "bg-blue-50 text-blue-700 border-blue-200",
  pending:       "bg-amber-50 text-amber-700 border-amber-200",
  "in-progress": "bg-indigo-50 text-indigo-700 border-indigo-200",
  review:        "bg-violet-50 text-violet-700 border-violet-200",
  completed:     "bg-emerald-50 text-emerald-700 border-emerald-200",
}

const PRIORITY_CFG: Record<string, { label: string; cls: string }> = {
  urgent: { label: "Urgent", cls: "bg-red-100 text-red-700 border-red-200" },
  high:   { label: "High",   cls: "bg-orange-100 text-orange-700 border-orange-200" },
  medium: { label: "Medium", cls: "bg-amber-100 text-amber-700 border-amber-200" },
  low:    { label: "Low",    cls: "bg-slate-100 text-slate-600 border-slate-200" },
}

const TYPE_CFG: Record<string, { label: string; icon: React.ReactNode; cls: string }> = {
  [TASK_TYPES.TASK]:      { label: "Task",      icon: <CheckCircle2 className="h-3 w-3" />, cls: "bg-blue-50 text-blue-600 border-blue-200"   },
  [TASK_TYPES.MILESTONE]: { label: "Milestone", icon: <GitBranch className="h-3 w-3" />,    cls: "bg-indigo-50 text-indigo-600 border-indigo-200" },
  [TASK_TYPES.AI_TASK]:   { label: "AI Task",   icon: <Layers className="h-3 w-3" />,       cls: "bg-violet-50 text-violet-600 border-violet-200"  },
  [TASK_TYPES.PROJECT]:   { label: "Project",   icon: <FolderOpen className="h-3 w-3" />,   cls: "bg-slate-50 text-slate-600 border-slate-200"     },
}

const ALLOWED_TYPES = [TASK_TYPES.TASK, TASK_TYPES.MILESTONE, TASK_TYPES.AI_TASK]

const NEXT_STATUS: Record<string, string> = {
  backlog: "planning", planning: "pending", pending: "in-progress",
  "in-progress": "review", review: "completed", completed: "backlog",
}

// â”€â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function parseTaskMeta(task: DevTask): { project_id?: number } {
  try {
    const parsed = JSON.parse(task.description ?? "{}")
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

function isSubtaskDone(sub: DevSubtask) {
  return sub.status === "completed" || sub.completed === true
}

function statusLabel(status: string) {
  return status.replace(/-/g, " ")
}

function taskDescriptionText(task: DevTask): string {
  if (!task.description) return ""
  try {
    const parsed = JSON.parse(task.description)
    if (parsed && typeof parsed === "object" && "note" in parsed) {
      return parsed.note || ""
    }
  } catch {}
  return task.description
}

function projectNameFor(task: DevTask, projects: DevTask[]) {
  if (task.project) return task.project
  const meta = parseTaskMeta(task)
  if (!meta.project_id) return ""
  return projects.find(p => p.id === meta.project_id)?.title ?? ""
}

// â”€â”€â”€ Task Card (Kanban) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function TaskCard({
  task, projects, onStatusChange, active, onSelect,
}: {
  task: DevTask
  projects: DevTask[]
  onStatusChange: (id: number, status: string) => void
  active: boolean
  onSelect: (id: number) => void
}) {
  const overdue   = !!task.due_date && isPast(parseISO(task.due_date)) && task.status !== "completed"
  const pCfg      = PRIORITY_CFG[task.priority ?? "medium"] ?? PRIORITY_CFG.medium
  const tCfg      = TYPE_CFG[task.task_type ?? TASK_TYPES.TASK] ?? TYPE_CFG[TASK_TYPES.TASK]
  const projName  = projectNameFor(task, projects)
  const doneSubs  = (task.subtasks ?? []).filter(s => isSubtaskDone(s)).length
  const totalSubs = (task.subtasks ?? []).length

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(task.id)}
      onKeyDown={e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onSelect(task.id)
        }
      }}
      className={cn(
        "w-full text-left bg-white border rounded-xl p-3 space-y-2 shadow-sm hover:shadow-md transition-shadow group cursor-pointer",
        overdue ? "border-red-200 ring-1 ring-red-100" : "border-gray-200",
        active  && "ring-2 ring-indigo-300 border-indigo-300"
      )}
    >
      {/* Type + priority + advance */}
      <div className="flex items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1 border rounded-full px-2 py-0.5 text-[10px] font-medium ${tCfg.cls}`}>
          {tCfg.icon}{tCfg.label}
        </span>
        <div className="flex items-center gap-1 ml-auto">
          <span className={`border rounded-full px-2 py-0.5 text-[10px] font-medium ${pCfg.cls}`}>{pCfg.label}</span>
          <button
            type="button"
            onClick={e => { e.stopPropagation(); onStatusChange(task.id, NEXT_STATUS[task.status] ?? "planning") }}
            title="Advance status"
            className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-indigo-600 rounded p-0.5"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Title */}
      <p className="text-xs font-semibold text-gray-800 leading-snug line-clamp-2">{task.title}</p>

      {/* Short Description */}
      {taskDescriptionText(task) && (
        <p className="text-[10px] text-gray-500 line-clamp-2 leading-relaxed whitespace-pre-wrap">
          {taskDescriptionText(task)}
        </p>
      )}

      {/* Project */}
      {projName && (
        <div className="flex items-center gap-1">
          <FolderOpen className="h-2.5 w-2.5 text-indigo-400" />
          <span className="text-[10px] text-indigo-600 font-medium truncate">{projName}</span>
        </div>
      )}

      {/* Subtask progress */}
      {totalSubs > 0 && (
        <div className="flex items-center gap-2">
          <div className="flex-1 bg-gray-100 rounded-full h-1">
            <div
              className="h-1 rounded-full bg-indigo-500 transition-all"
              style={{ width: `${Math.round((doneSubs / totalSubs) * 100)}%` }}
            />
          </div>
          <span className="text-[10px] text-gray-400 shrink-0">{doneSubs}/{totalSubs}</span>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-gray-50">
        <div className="flex items-center gap-1 min-w-0">
          {(task as any).assigner?.name ? (
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[9px] text-gray-400 font-medium uppercase shrink-0">By:</span>
              <span className="text-[10px] text-slate-600 font-bold truncate">{(task as any).assigner.name}</span>
            </div>
          ) : (
            task.user?.name && (
              <div className="flex items-center gap-1 min-w-0">
                <div className="h-4 w-4 rounded-full bg-indigo-100 flex items-center justify-center shrink-0">
                  <span className="text-[9px] font-bold text-indigo-600">{task.user.name[0]}</span>
                </div>
                <span className="text-[10px] text-gray-500 truncate">{task.user.name}</span>
              </div>
            )
          )}
        </div>
        {task.due_date && (
          <div className={`flex items-center gap-1 ml-auto shrink-0 ${overdue ? "text-red-600" : "text-gray-400"}`}>
            {overdue ? <AlertTriangle className="h-3 w-3" /> : <CalendarDays className="h-3 w-3" />}
            <span className="text-[10px] font-medium">{format(parseISO(task.due_date), "MMM d")}</span>
          </div>
        )}
      </div>
    </div>
  )
}

// ————————————————————————————————————————————————————————————————————————————————

type ViewMode = "kanban" | "list"

interface NewTaskState {
  title: string
  description: string
  task_type: string
  priority: string
  status: string
  due_date: string
  assigned_to: string | number
  project_id: string | number
}

const NEW_TASK_DEFAULT: NewTaskState = {
  title: "", description: "", task_type: TASK_TYPES.TASK,
  priority: "medium", status: "planning", due_date: "",
  assigned_to: "", project_id: "",
}

// ————————————————————————————————————————————————————————————————————————————————

export default function DevAiTasksPage() {
  const { user, hasAnyPermission } = useAuth()
  const canManage = hasAnyPermission(["work.tasks.manage"])

  const [allTasks,   setAllTasks]   = useState<DevTask[]>([])
  const [users,      setUsers]      = useState<{ id: number; name: string }[]>([])
  const [loading,    setLoading]    = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error,      setError]      = useState<string | null>(null)
  const [viewMode,   setViewMode]   = useState<ViewMode>("kanban")
  const [activeTab,  setActiveTab]  = useState<"current" | "dev-ai">("current")

  // Selection & detail panel
  const [selectedTaskId,      setSelectedTaskId]      = useState<number | null>(null)
  const [showNewSubtaskInput, setShowNewSubtaskInput] = useState(false)
  const [newSubtaskTitle,     setNewSubtaskTitle]     = useState("")

  // Filters
  const [search,         setSearch]         = useState("")
  const [typeFilter,     setTypeFilter]     = useState("all")
  const [priorityFilter, setPriorityFilter] = useState("all")
  const [projectFilter,  setProjectFilter]  = useState("all")

  // Create dialog
  const [showCreate, setShowCreate] = useState(false)
  const [creating,   setCreating]   = useState(false)
  const [newTask,    setNewTask]    = useState<NewTaskState>(NEW_TASK_DEFAULT)

  // ——— Load —————————————————————————————————————————————————————————————————————

  const load = useCallback(async (silent = false) => {
    if (!silent) setError(null)
    try {
      const [tasksRes, usersRes] = await Promise.all([
        workApi.getAllTasks(),
        workApi.getTeamMembers().catch(() => ({ data: [] })),
      ])
      setAllTasks((tasksRes as any)?.data ?? [])
      setUsers(((usersRes as any)?.data ?? []).map((u: any) => ({ id: u.id, name: u.name })))
    } catch {
      if (!silent) setError("Unable to load tasks. Please refresh.")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useAutoRefresh(() => load(true), 30_000)

  const handleExportCSV = () => {
    const headers = ["Task Title", "Assigned To", "Assigned By", "Due Date", "Priority", "Status", "Created Date", "Description"]
    const rows = tasks.map(t => [
      t.title,
      t.user?.name || t.assigned_to_name || "Unassigned",
      (t as any).assigner?.name || "Admin",
      t.due_date || "—",
      t.priority.toUpperCase(),
      t.status.toUpperCase(),
      t.created_at ? new Date(t.created_at).toLocaleDateString() : "",
      taskDescriptionText(t)
    ])

    const csvContent = [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n")

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `${activeTab === "current" ? "current-tasks" : "dev-ai-tasks"}-export-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  // —— Derived ————————————————————————————————————————————————————————————————

  const projects = useMemo(
    () => allTasks.filter(t => t.task_type === TASK_TYPES.PROJECT),
    [allTasks]
  )

  const tasks = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allTasks.filter(t => {
      // Exclude project containers from columns
      if (t.task_type === TASK_TYPES.PROJECT) return false

      if (activeTab === "current") {
        // "Current Tasks": Only display tasks assigned to the currently logged-in user, and exclude Dev-AI tasks
        if (t.user_id !== user?.id) return false
        if (t.project === DEV_AI_PROJECT) return false
      } else {
        // "Dev-AI Tasks": Display Dev-AI tasks
        if (t.project !== DEV_AI_PROJECT) return false
      }

      if (q && !t.title.toLowerCase().includes(q)) return false
      if (typeFilter !== "all" && t.task_type !== typeFilter) return false
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false
      if (projectFilter !== "all") {
        const meta = parseTaskMeta(t)
        if (String(meta.project_id) !== projectFilter) return false
      }
      return true
    })
  }, [allTasks, user?.id, activeTab, search, typeFilter, priorityFilter, projectFilter])

  const tasksByStatus = useMemo(() => {
    const map: Record<string, DevTask[]> = {}
    COLUMNS.forEach(c => { map[c.key] = [] })
    tasks.forEach(t => {
      if (map[t.status]) map[t.status].push(t)
      else map["backlog"].push(t)
    })
    return map
  }, [tasks])

  const stats = useMemo(() => ({
    total:      tasks.length,
    planning:   tasks.filter(t => t.status === "planning").length,
    inProgress: tasks.filter(t => t.status === "in-progress").length,
    overdue:    tasks.filter(t => !!t.due_date && isPast(parseISO(t.due_date)) && t.status !== "completed").length,
    completed:  tasks.filter(t => t.status === "completed").length,
  }), [tasks])

  const selectedTask = useMemo(() => {
    if (!tasks.length || selectedTaskId == null) return null
    return tasks.find(t => t.id === selectedTaskId) ?? null
  }, [tasks, selectedTaskId])

  // Deselect if task leaves filtered list
  useEffect(() => {
    if (selectedTaskId != null && !tasks.some(t => t.id === selectedTaskId)) {
      setSelectedTaskId(null)
    }
  }, [tasks, selectedTaskId])

  const hasFilters = !!(search || typeFilter !== "all" || priorityFilter !== "all" || projectFilter !== "all")

  // â”€â”€ Actions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  const handleStatusChange = async (id: number, status: string) => {
    setAllTasks(prev => prev.map(t => t.id === id ? { ...t, status } : t))
    try {
      await workApi.updateWorkTask(id, { status })
    } catch {
      load(true)
    }
  }

  const handleDelete = async (id: number) => {
    setAllTasks(prev => prev.filter(t => t.id !== id))
    try {
      await workApi.deleteWorkTask(id)
    } catch {
      load(true)
    }
  }

  const handleSubtaskAdvance = async (taskId: number, subtaskId: number, currentStatus: string) => {
    const nextSt = NEXT_STATUS[currentStatus] ?? "planning"
    setAllTasks(prev => prev.map(task => {
      if (task.id !== taskId) return task
      return {
        ...task,
        subtasks: (task.subtasks ?? []).map(sub =>
          sub.id === subtaskId
            ? { ...sub, status: nextSt, completed: nextSt === "completed" }
            : sub
        ),
      }
    }))
    try {
      await workApi.updateSubtask(taskId, subtaskId, {
        status: nextSt,
        progress: nextSt === "completed" ? 100 : undefined,
      })
    } catch {
      load(true)
    }
  }

  const handleAddSubtask = async () => {
    if (!selectedTask || !newSubtaskTitle.trim()) return
    const title = newSubtaskTitle.trim()
    try {
      await workApi.addSubtask(selectedTask.id, { title })
      setNewSubtaskTitle("")
      setShowNewSubtaskInput(false)
      await load(true)
    } catch {
      setError("Failed to add subtask.")
    }
  }

  const handleCreate = async () => {
    if (!newTask.title.trim()) return
    setCreating(true)
    try {
      let desc = newTask.description
      if (newTask.project_id) {
        const projectMeta = { project_id: Number(newTask.project_id) }
        desc = newTask.description
          ? JSON.stringify({ ...projectMeta, note: newTask.description })
          : JSON.stringify(projectMeta)
      }
      await workApi.createWorkTask({
        title:       newTask.title.trim(),
        description: desc || undefined,
        project:     DEV_AI_PROJECT,
        task_type:   newTask.task_type,
        priority:    newTask.priority,
        status:      newTask.status,
        due_date:    newTask.due_date || undefined,
        assigned_to: newTask.assigned_to ? Number(newTask.assigned_to) : undefined,
      })
      setShowCreate(false)
      setNewTask(NEW_TASK_DEFAULT)
      load(true)
    } catch {
      setError("Failed to create task.")
    } finally {
      setCreating(false)
    }
  }

  if (loading) return <PageSkeleton />

  // â”€â”€ Render â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  return (
    <main className="main-content h-screen bg-slate-50 overflow-hidden">
      <div className="h-full p-4 flex flex-col gap-3">

        {/* â”€â”€ Top header â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
        <div className="grid grid-cols-1 xl:grid-cols-[200px_minmax(0,1fr)] gap-3 flex-shrink-0">

          {/* Title + actions card */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="p-1.5 rounded-lg bg-indigo-600">
                  <ListChecks className="h-3.5 w-3.5 text-white" />
                </div>
                <h1 className="text-sm font-bold text-gray-900">Dev-AI Tasks</h1>
              </div>
              <p className="text-[11px] text-slate-500">{tasks.length} tasks Â· {projects.length} projects</p>

              {/* Segmented Tab Switcher */}
              <div className="mt-2.5 bg-slate-100 p-0.5 rounded-lg flex text-[10px]">
                <button
                  type="button"
                  onClick={() => setActiveTab("current")}
                  className={cn(
                    "flex-1 py-1 rounded-md text-center font-semibold transition-all",
                    activeTab === "current"
                      ? "bg-white text-indigo-700 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  Current Tasks
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("dev-ai")}
                  className={cn(
                    "flex-1 py-1 rounded-md text-center font-semibold transition-all",
                    activeTab === "dev-ai"
                      ? "bg-white text-indigo-700 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  Dev-AI Tasks
                </button>
              </div>
            </div>
            <div className="flex items-center gap-1.5 mt-3 flex-wrap">
              <Button
                size="sm" variant="outline"
                onClick={() => { setRefreshing(true); load() }}
                disabled={refreshing}
                className="gap-1.5 flex-1 min-w-[65px] justify-center text-[10px] h-7 px-2"
              >
                <RefreshCw className={cn("h-3 w-3", refreshing && "animate-spin")} /> Refresh
              </Button>
              <Button
                size="sm" variant="outline"
                onClick={handleExportCSV}
                className="gap-1.5 flex-1 min-w-[65px] justify-center text-[10px] h-7 px-2"
              >
                <Download className="h-3 w-3" /> Export
              </Button>
              {canManage && (
                <Button
                  size="sm"
                  onClick={() => setShowCreate(true)}
                  className="gap-1.5 w-full justify-center bg-indigo-600 hover:bg-indigo-700 text-[10px] h-7 mt-1"
                >
                  <Plus className="h-3 w-3" /> New Task
                </Button>
              )}
            </div>
          </div>

          {/* Stat cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl px-3 py-2.5">
              <p className="text-[10px] text-slate-500">Total</p>
              <p className="text-xl font-bold text-slate-800">{stats.total}</p>
            </div>
            <div className="bg-white border border-blue-200 rounded-xl px-3 py-2.5">
              <p className="text-[10px] text-blue-600">Planning</p>
              <p className="text-xl font-bold text-blue-800">{stats.planning}</p>
            </div>
            <div className="bg-white border border-indigo-200 rounded-xl px-3 py-2.5">
              <p className="text-[10px] text-indigo-600">In Progress</p>
              <p className="text-xl font-bold text-indigo-800">{stats.inProgress}</p>
            </div>
            <div className="bg-white border border-red-200 rounded-xl px-3 py-2.5">
              <p className="text-[10px] text-red-600">Overdue</p>
              <p className="text-xl font-bold text-red-800">{stats.overdue}</p>
            </div>
            <div className="bg-white border border-emerald-200 rounded-xl px-3 py-2.5">
              <p className="text-[10px] text-emerald-600">Completed</p>
              <p className="text-xl font-bold text-emerald-800">{stats.completed}</p>
            </div>
          </div>
        </div>

        {/* â”€â”€ Filter + view toggle bar â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
        <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 flex items-center gap-2 flex-wrap flex-shrink-0">
          <div className="relative flex-1 min-w-44">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search tasksâ€¦"
              className="pl-8 h-8 text-xs bg-gray-50"
            />
          </div>

          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger className="h-8 w-40 text-xs"><SelectValue placeholder="All Projects" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Projects</SelectItem>
              {projects.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.title}</SelectItem>)}
            </SelectContent>
          </Select>

          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-8 w-32 text-xs"><SelectValue placeholder="All Types" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value={TASK_TYPES.TASK}>Task</SelectItem>
              <SelectItem value={TASK_TYPES.MILESTONE}>Milestone</SelectItem>
              <SelectItem value={TASK_TYPES.AI_TASK}>AI Task</SelectItem>
            </SelectContent>
          </Select>

          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="h-8 w-32 text-xs"><SelectValue placeholder="Priority" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priority</SelectItem>
              <SelectItem value="urgent">Urgent</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>

          {hasFilters && (
            <button
              onClick={() => { setSearch(""); setTypeFilter("all"); setPriorityFilter("all"); setProjectFilter("all") }}
              className="flex items-center gap-1 text-[11px] text-gray-400 hover:text-gray-600 px-2 py-1 rounded border border-gray-200 bg-gray-50"
            >
              <X className="h-3 w-3" /> Clear
            </button>
          )}

          {error && <span className="text-[10px] text-red-600 ml-1">{error}</span>}

          {/* View toggle pushed right */}
          <div className="ml-auto flex items-center border border-gray-200 rounded-lg overflow-hidden bg-gray-50">
            <button
              onClick={() => setViewMode("kanban")}
              className={`flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium transition-colors ${viewMode === "kanban" ? "bg-white text-indigo-600 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
            >
              <KanbanSquare className="h-3.5 w-3.5" /> Board
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium transition-colors ${viewMode === "list" ? "bg-white text-indigo-600 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
            >
              <ListChecks className="h-3.5 w-3.5" /> List
            </button>
          </div>
        </div>

        {/* â”€â”€ Main body: board/list + detail panel â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
        <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-3">

          {/* Left panel */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col min-h-0">

            {/* Board view */}
            {viewMode === "kanban" && (
              <div className="flex-1 overflow-x-auto overflow-y-hidden">
                <div className="flex gap-3 p-4 h-full" style={{ minWidth: "max-content" }}>
                  {COLUMNS.map(col => {
                    const colTasks = tasksByStatus[col.key] ?? []
                    return (
                      <div key={col.key} className={`flex flex-col w-64 rounded-xl border ${col.ring} overflow-hidden flex-shrink-0`}>
                        <div className={`px-3 py-2 flex items-center justify-between ${col.color} flex-shrink-0`}>
                          <div className="flex items-center gap-1.5">
                            <div className={`h-2 w-2 rounded-full ${col.dot}`} />
                            <span className="text-[11px] font-bold">{col.label}</span>
                          </div>
                          <span className="text-[10px] font-bold bg-white/60 rounded-full px-2 py-0.5">{colTasks.length}</span>
                        </div>
                        <div className="flex-1 overflow-y-auto p-2.5 space-y-2 bg-gray-50/40">
                          {colTasks.length === 0 ? (
                            <div className={`flex flex-col items-center justify-center py-8 gap-2 ${col.emptyColor}`}>
                              <CheckCircle2 className="h-6 w-6 opacity-25" />
                              <p className="text-[10px] font-medium opacity-50">No tasks</p>
                            </div>
                          ) : (
                            colTasks.map(task => (
                              <TaskCard
                                key={task.id}
                                task={task}
                                projects={projects}
                                onStatusChange={handleStatusChange}
                                active={selectedTask?.id === task.id}
                                onSelect={setSelectedTaskId}
                              />
                            ))
                          )}
                          {canManage && (
                            <button
                              onClick={() => { setNewTask(n => ({ ...n, status: col.key })); setShowCreate(true) }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-[11px] text-gray-400 hover:text-indigo-600 hover:bg-white rounded-lg border border-dashed border-gray-300 hover:border-indigo-300 transition-all"
                            >
                              <Plus className="h-3.5 w-3.5" /> Add task
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* List view */}
            {viewMode === "list" && (
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {tasks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-400">
                    <ListChecks className="h-10 w-10 opacity-25" />
                    <p className="text-sm font-medium">No tasks found</p>
                    {hasFilters && <p className="text-xs opacity-70">Try clearing filters</p>}
                  </div>
                ) : (
                  COLUMNS.map(col => {
                    const colTasks = tasksByStatus[col.key] ?? []
                    if (!colTasks.length) return null
                    return (
                      <div key={col.key}>
                        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg ${col.color} mb-2`}>
                          <div className={`h-2 w-2 rounded-full ${col.dot}`} />
                          <span className="text-[11px] font-bold">{col.label}</span>
                          <span className="text-[10px] ml-1 opacity-60 font-semibold">{colTasks.length}</span>
                        </div>
                        <div className="space-y-1.5 mb-3">
                          {colTasks.map(task => {
                            const overdue  = !!task.due_date && isPast(parseISO(task.due_date)) && task.status !== "completed"
                            const pCfg     = PRIORITY_CFG[task.priority ?? "medium"] ?? PRIORITY_CFG.medium
                            const tCfg     = TYPE_CFG[task.task_type ?? TASK_TYPES.TASK] ?? TYPE_CFG[TASK_TYPES.TASK]
                            const projName = projectNameFor(task, projects)
                            return (
                              <div
                                key={task.id}
                                onClick={() => setSelectedTaskId(task.id)}
                                className={cn(
                                  "flex items-center gap-3 px-3 py-2.5 bg-white border rounded-xl hover:shadow-sm transition-shadow cursor-pointer",
                                  overdue ? "border-red-200" : "border-gray-200",
                                  selectedTask?.id === task.id && "ring-2 ring-indigo-200 border-indigo-300"
                                )}
                              >
                                <span className={`inline-flex items-center gap-1 border rounded-full px-2 py-0.5 text-[10px] font-medium shrink-0 ${tCfg.cls}`}>
                                  {tCfg.icon}{tCfg.label}
                                </span>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-semibold text-gray-800 truncate">{task.title}</p>
                                  {projName && <span className="text-[10px] text-indigo-500">{projName}</span>}
                                </div>
                                <span className={`border rounded-full px-2 py-0.5 text-[10px] font-medium shrink-0 ${pCfg.cls}`}>{pCfg.label}</span>
                                {task.user?.name && (
                                  <div className="h-5 w-5 rounded-full bg-indigo-100 flex items-center justify-center shrink-0">
                                    <span className="text-[9px] font-bold text-indigo-600">{task.user.name[0]}</span>
                                  </div>
                                )}
                                {task.due_date && (
                                  <div className={`flex items-center gap-1 shrink-0 text-[10px] font-medium ${overdue ? "text-red-600" : "text-gray-400"}`}>
                                    {overdue ? <AlertTriangle className="h-3 w-3" /> : <CalendarDays className="h-3 w-3" />}
                                    {format(parseISO(task.due_date), "MMM d")}
                                  </div>
                                )}
                                <Select
                                  value={task.status}
                                  onValueChange={val => handleStatusChange(task.id, val)}
                                >
                                  <SelectTrigger
                                    className="h-6 w-28 text-[10px] border-gray-200 bg-gray-50 shrink-0"
                                    onClick={e => e.stopPropagation()}
                                  >
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {COLUMNS.map(c => <SelectItem key={c.key} value={c.key} className="text-xs">{c.label}</SelectItem>)}
                                  </SelectContent>
                                </Select>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            )}
          </div>

          {/* Right panel — Task detail */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-y-auto flex flex-col">
            {!selectedTask ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-400 px-6 text-center">
                <ListChecks className="h-8 w-8 opacity-25" />
                <p className="text-xs">Select a task to view details and manage subtasks</p>
              </div>
            ) : (
              <div className="p-4 space-y-4">

                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-widest text-slate-400 font-semibold mb-1">Task Detail</p>
                    <h3 className="text-sm font-bold text-slate-900 leading-snug">{selectedTask.title}</h3>
                    {projectNameFor(selectedTask, projects) && (
                      <div className="flex items-center gap-1 mt-1">
                        <FolderOpen className="h-2.5 w-2.5 text-indigo-400" />
                        <span className="text-[10px] text-indigo-600 font-medium">{projectNameFor(selectedTask, projects)}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize", STATUS_BADGE[selectedTask.status] ?? STATUS_BADGE.backlog)}>
                      {statusLabel(selectedTask.status)}
                    </span>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!confirm("Delete this task?")) return
                          void handleDelete(selectedTask.id)
                          setSelectedTaskId(null)
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2 py-1 text-[10px] font-semibold text-red-500 hover:bg-red-50"
                      >
                        <X className="h-3 w-3" /> Delete
                      </button>
                    )}
                  </div>
                </div>

                {/* Description */}
                {taskDescriptionText(selectedTask) && (
                  <div className="bg-slate-50 border border-slate-100 rounded-lg p-2.5">
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Description</p>
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{taskDescriptionText(selectedTask)}</p>
                  </div>
                )}

                {/* Info grid */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2">
                    <p className="text-[10px] text-slate-500">Priority</p>
                    <p className="text-xs font-semibold text-slate-800 capitalize mt-0.5">{selectedTask.priority || "medium"}</p>
                  </div>
                  <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2">
                    <p className="text-[10px] text-slate-500">Due Date</p>
                    <p className="text-xs font-semibold text-slate-800 mt-0.5">
                      {selectedTask.due_date ? format(parseISO(selectedTask.due_date), "MMM d, yyyy") : "—"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2">
                    <p className="text-[10px] text-slate-500">Assigned By</p>
                    <p className="text-xs font-semibold text-slate-800 mt-0.5">
                      {(selectedTask as any).assigner?.name || selectedTask.user?.name || "Admin"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2">
                    <p className="text-[10px] text-slate-500">Assigned Date</p>
                    <p className="text-xs font-semibold text-slate-800 mt-0.5">
                      {selectedTask.created_at ? format(parseISO(selectedTask.created_at), "MMM d, yyyy") : "—"}
                    </p>
                  </div>
                  {selectedTask.user?.name && (
                    <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2 col-span-2">
                      <p className="text-[10px] text-slate-500">Assigned To</p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <div className="h-4 w-4 rounded-full bg-indigo-100 flex items-center justify-center shrink-0">
                          <span className="text-[9px] font-bold text-indigo-600">{selectedTask.user.name[0]}</span>
                        </div>
                        <p className="text-xs font-semibold text-slate-800">{selectedTask.user.name}</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Status changer */}
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 block mb-1.5">Move to Status</label>
                  <Select value={selectedTask.status} onValueChange={val => handleStatusChange(selectedTask.id, val)}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {COLUMNS.map(c => <SelectItem key={c.key} value={c.key} className="text-xs">{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>

                {/* Subtasks */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border-b border-slate-200">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-600">
                      Subtasks
                      {(selectedTask.subtasks ?? []).length > 0 && (
                        <span className="ml-1.5 text-slate-400 normal-case font-medium">
                          ({(selectedTask.subtasks ?? []).filter(s => isSubtaskDone(s)).length}/{(selectedTask.subtasks ?? []).length} done)
                        </span>
                      )}
                    </p>
                    {canManage && (
                      <Button
                        size="sm" variant="ghost"
                        className="h-6 px-2 text-[10px] text-indigo-600 hover:bg-indigo-50"
                        onClick={() => setShowNewSubtaskInput(v => !v)}
                      >
                        <Plus className="h-3 w-3 mr-0.5" /> Add
                      </Button>
                    )}
                  </div>

                  <div className="p-2.5 space-y-1.5">
                    {showNewSubtaskInput && (
                      <div className="flex gap-1.5 mb-2">
                        <Input
                          value={newSubtaskTitle}
                          onChange={e => setNewSubtaskTitle(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === "Enter")  { e.preventDefault(); void handleAddSubtask() }
                            if (e.key === "Escape") { setShowNewSubtaskInput(false); setNewSubtaskTitle("") }
                          }}
                          className="h-7 text-xs flex-1"
                          placeholder="Subtask titleâ€¦"
                          autoFocus
                        />
                        <Button size="sm" className="h-7 text-[11px] bg-indigo-600 hover:bg-indigo-700 px-2.5" onClick={() => void handleAddSubtask()}>Save</Button>
                        <button
                          type="button"
                          className="h-7 w-7 flex items-center justify-center rounded border border-gray-200 text-gray-400 hover:text-gray-600"
                          onClick={() => { setShowNewSubtaskInput(false); setNewSubtaskTitle("") }}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    )}

                    {(selectedTask.subtasks ?? []).length === 0 ? (
                      <p className="text-[11px] text-slate-400 py-2 text-center">No subtasks yet</p>
                    ) : (
                      (selectedTask.subtasks ?? []).map(sub => {
                        const subStatus = sub.status || (sub.completed ? "completed" : "planning")
                        const done = isSubtaskDone(sub)
                        return (
                          <div
                            key={sub.id}
                            className={cn(
                              "flex items-center gap-2 rounded-lg border px-2.5 py-2 transition-colors",
                              done ? "border-emerald-200 bg-emerald-50/50" : "border-slate-200 bg-white hover:bg-slate-50"
                            )}
                          >
                            <button
                              type="button"
                              onClick={() => handleSubtaskAdvance(selectedTask.id, sub.id, subStatus)}
                              title={`Advance to ${NEXT_STATUS[subStatus] ?? "planning"}`}
                              className={cn(
                                "h-5 w-5 rounded-full border flex-shrink-0 flex items-center justify-center transition-colors",
                                done
                                  ? "bg-emerald-500 border-emerald-500 text-white"
                                  : "bg-white border-slate-300 text-slate-300 hover:border-indigo-400 hover:text-indigo-400"
                              )}
                            >
                              {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
                            </button>
                            <p className={cn("text-xs font-medium flex-1 leading-snug", done ? "line-through text-emerald-600" : "text-slate-700")}>
                              {sub.title}
                            </p>
                            <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium shrink-0 capitalize", STATUS_BADGE[subStatus] ?? STATUS_BADGE.planning)}>
                              {statusLabel(subStatus)}
                            </span>
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>

                {/* Attachments Zone */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border-b border-slate-200">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-600">Attachments</p>
                  </div>
                  <div className="p-3">
                    <AttachmentZone taskId={selectedTask.id} currentUserId={user?.id ?? null} compact />
                  </div>
                </div>

                {/* Progress Notes / Comments Zone */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border-b border-slate-200">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-600">Progress Notes & Comments</p>
                  </div>
                  <div className="p-3">
                    <TaskCommentThread taskId={selectedTask.id} taskTitle={selectedTask.title} currentUserId={user?.id ?? null} />
                  </div>
                </div>

              </div>
            )}
          </div>
        </div>
      </div>

      {/* â”€â”€ Create Task Dialog â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2">
              <Plus className="h-4 w-4 text-indigo-600" /> New Dev Task
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-xs font-medium text-gray-700">Title *</label>
              <Input
                value={newTask.title}
                onChange={e => setNewTask(n => ({ ...n, title: e.target.value }))}
                placeholder="Task titleâ€¦"
                className="mt-1 text-xs h-8"
                autoFocus
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-gray-700">Type</label>
                <Select value={newTask.task_type} onValueChange={v => setNewTask(n => ({ ...n, task_type: v }))}>
                  <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={TASK_TYPES.TASK}>Task</SelectItem>
                    <SelectItem value={TASK_TYPES.MILESTONE}>Milestone</SelectItem>
                    <SelectItem value={TASK_TYPES.AI_TASK}>AI Task</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700">Initial Status</label>
                <Select value={newTask.status} onValueChange={v => setNewTask(n => ({ ...n, status: v }))}>
                  <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {COLUMNS.map(c => <SelectItem key={c.key} value={c.key} className="text-xs">{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-gray-700">Priority</label>
                <Select value={newTask.priority} onValueChange={v => setNewTask(n => ({ ...n, priority: v }))}>
                  <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="urgent">Urgent</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700">Due Date</label>
                <Input type="date" value={newTask.due_date}
                  onChange={e => setNewTask(n => ({ ...n, due_date: e.target.value }))}
                  className="mt-1 h-8 text-xs" />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700">Parent Project</label>
              <Select value={String(newTask.project_id) || "none"} onValueChange={v => setNewTask(n => ({ ...n, project_id: v === "none" ? "" : v }))}>
                <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue placeholder="No project" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No project</SelectItem>
                  {projects.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700">Assign To</label>
              <Select value={String(newTask.assigned_to) || "none"} onValueChange={v => setNewTask(n => ({ ...n, assigned_to: v === "none" ? "" : v }))}>
                <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {users.map(u => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700">Notes</label>
              <Textarea
                value={newTask.description}
                onChange={e => setNewTask(n => ({ ...n, description: e.target.value }))}
                placeholder="Optional notesâ€¦"
                rows={2}
                className="mt-1 text-xs resize-none"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button
              size="sm"
              onClick={handleCreate}
              disabled={creating || !newTask.title.trim()}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              {creating
                ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                : <Plus className="h-3.5 w-3.5 mr-1.5" />
              }
              Create Task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}
