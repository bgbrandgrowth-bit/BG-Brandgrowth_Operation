"use client"

import { useEffect, useState, useCallback } from "react"
import { productionApi, type ProdTask, type TaskStatus } from "@/lib/production-api"
import { normalizeTaskStatus } from "@/lib/work-status"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Loader2, RefreshCw, Search, AlertTriangle, CheckCircle2 } from "lucide-react"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_LABELS: Record<string, string> = {
  pending:     "To Do",
  in_progress: "In Progress",
  review:      "In Review",
  completed:   "Done",
  cancelled:   "Cancelled",
}

const STATUS_COLOR: Record<string, string> = {
  pending:     "bg-slate-100 text-slate-700",
  in_progress: "bg-blue-100 text-blue-700",
  review:      "bg-amber-100 text-amber-700",
  completed:   "bg-emerald-100 text-emerald-700",
  cancelled:   "bg-red-100 text-red-700",
}

const PRIORITY_COLOR: Record<string, string> = {
  urgent: "border-l-red-500",
  high:   "border-l-orange-400",
  medium: "border-l-yellow-400",
  low:    "border-l-slate-300",
}

// ─── Board Card ───────────────────────────────────────────────────────────────

function BoardCard({
  task,
  onStatusChange,
}: {
  task: ProdTask
  onStatusChange: (id: number, status: TaskStatus) => void
}) {
  const taskStatus = normalizeTaskStatus(task.status)
  const isOverdue =
    task.due_date && taskStatus !== "completed" && taskStatus !== "cancelled"
      ? new Date(task.due_date) < new Date(new Date().toDateString())
      : false

  return (
    <div className={`bg-white rounded-lg border border-l-4 ${PRIORITY_COLOR[task.priority] ?? "border-l-slate-300"} shadow-sm p-3 space-y-1.5`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium leading-snug">{task.title}</p>
        <select
          value={taskStatus}
          onChange={e => onStatusChange(task.id, e.target.value as TaskStatus)}
          className="shrink-0 text-xs border rounded px-1 py-0.5 bg-background"
        >
          {Object.entries(STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </div>

      {/* Priority dot + age on one line */}
      <div className="flex items-center justify-between">
        <span className={`flex items-center gap-1 text-[10px] font-semibold ${
          task.priority === "urgent" ? "text-red-600" :
          task.priority === "high"   ? "text-orange-500" :
          task.priority === "medium" ? "text-yellow-600" : "text-gray-400"
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full ${
            PRIORITY_COLOR[task.priority]?.replace("border-l-","bg-") ?? "bg-slate-300"
          }`} />
          {task.priority}
        </span>
        {task.assigned_at && taskStatus !== "completed" && taskStatus !== "cancelled" && (() => {
          const d = Math.floor((Date.now() - new Date(task.assigned_at).getTime()) / 86_400_000)
          const lbl = d < 1 ? "today" : d < 7 ? `${d}d` : d < 30 ? `${Math.floor(d/7)}w` : `${Math.floor(d/30)}mo`
          return <span className="text-[10px] text-gray-300">{lbl} old</span>
        })()}
      </div>

      {task.task_group_name && (
        <span className="text-xs px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600 font-medium">
          {task.task_group_name}
        </span>
      )}

      <p className="text-xs text-muted-foreground truncate">
        {task.contract_title ?? "—"}
        {task.deliverable_name ? ` › ${task.deliverable_name}` : ""}
      </p>

      <div className="flex items-center justify-between">
        <Badge className={`text-xs ${STATUS_COLOR[taskStatus] ?? ""}`} variant="outline">
          {STATUS_LABELS[taskStatus] ?? taskStatus}
        </Badge>
        <span className={`text-xs ${isOverdue ? "text-red-600 font-semibold" : "text-muted-foreground"}`}>
          {isOverdue && <AlertTriangle className="w-3 h-3 inline mr-0.5" />}
          {task.due_date ?? "—"}
        </span>
      </div>

      {/* Assignees */}
      {task.assignees.length > 0 && (
        <div className="flex items-center gap-1 flex-wrap">
          {task.assignees.map(a => (
            <span key={a.id}
              className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
              {a.name}
            </span>
          ))}
        </div>
      )}

      {/* Subtask mini progress bar */}
      {task.subtask_count > 0 && (
        <div className="flex items-center gap-1.5">
          <div className="flex-1 h-1.5 rounded-full bg-gray-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${task.subtask_done === task.subtask_count ? "bg-emerald-500" : "bg-blue-500"}`}
              style={{ width: `${Math.round((task.subtask_done / task.subtask_count) * 100)}%` }}
            />
          </div>
          <span className="text-[10px] text-muted-foreground tabular-nums">{task.subtask_done}/{task.subtask_count}</span>
        </div>
      )}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function BoardPage() {
  const [tasks,       setTasks]       = useState<ProdTask[]>([])
  const [loading,     setLoading]     = useState(true)
  const [search,      setSearch]      = useState("")
  const [statusFilter,setStatusFilter]= useState("__all__")
  const [assigneeFilter, setAssigneeFilter] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await productionApi.getAllTasks({
        status:      statusFilter === "__all__" ? undefined : statusFilter,
        search:      search       || undefined,
        assignee_id: assigneeFilter ? Number(assigneeFilter) : undefined,
      })
      setTasks((res as any)?.data ?? [])
    } finally {
      setLoading(false)
    }
  }, [statusFilter, search, assigneeFilter])

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => load(), 400)
    return () => clearTimeout(t)
  }, [load])
  useAutoRefresh(load, 30_000)

  const handleStatusChange = async (id: number, status: TaskStatus) => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, status } : t))
    try {
      await productionApi.updateTask(id, { status })
    } catch {
      load()
    }
  }

  // Group by assignee
  const grouped: Record<string, ProdTask[]> = {}
  for (const task of tasks) {
    const key = task.assignees.length > 0
      ? task.assignees.map(a => a.name).join(", ")
      : task.assignee_name ?? "Unassigned"
    if (!grouped[key]) grouped[key] = []
    grouped[key].push(task)
  }

  const assigneeKeys = Object.keys(grouped).sort()

  return (
    <main className="main-content">
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Team Board</h1>
          <p className="text-sm text-muted-foreground">All tasks grouped by assignee</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search tasks..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-7 h-8 w-48"
            />
          </div>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-8 w-36">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All statuses</SelectItem>
              {Object.entries(STATUS_LABELS).map(([v, l]) => (
                <SelectItem key={v} value={v}>{l}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button size="sm" variant="ghost" onClick={load} className="gap-1 h-8">
            <RefreshCw className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : assigneeKeys.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">No tasks found.</div>
      ) : (
        <div className="space-y-8">
          {assigneeKeys.map(assignee => (
            <div key={assignee} className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 text-sm font-bold flex items-center justify-center">
                  {assignee[0]?.toUpperCase() ?? "?"}
                </span>
                <h3 className="font-semibold text-sm">{assignee}</h3>
                <span className="text-xs text-muted-foreground">({grouped[assignee].length})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {grouped[assignee].map(task => (
                  <BoardCard key={task.id} task={task} onStatusChange={handleStatusChange} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
    </main>
  )
}
