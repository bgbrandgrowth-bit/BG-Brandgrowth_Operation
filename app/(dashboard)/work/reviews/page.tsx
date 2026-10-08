"use client"

import { useEffect, useState, useCallback } from "react"
import { productionApi, type ProdTask, type TaskStatus } from "@/lib/production-api"
import { normalizeTaskStatus } from "@/lib/work-status"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Loader2, RefreshCw, CheckCircle2, RotateCcw, AlertTriangle, ThumbsUp } from "lucide-react"

function parseLocalDate(dateStr: string | null | undefined) {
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

// ─── Review Card ──────────────────────────────────────────────────────────────

function ReviewCard({
  task,
  onApprove,
  onRevise,
}: {
  task: ProdTask
  onApprove: (id: number) => void
  onRevise:  (id: number, note: string) => void
}) {
  const [revising, setRevising] = useState(false)
  const [note,     setNote]     = useState("")
  const [busy,     setBusy]     = useState(false)

  const handleApprove = async () => {
    setBusy(true)
    await onApprove(task.id)
    setBusy(false)
  }

  const handleRevise = async () => {
    if (!note.trim()) return
    setBusy(true)
    await onRevise(task.id, note.trim())
    setBusy(false)
    setRevising(false)
    setNote("")
  }

  const dueObj = parseLocalDate(task.due_date)
  const todayObj = parseLocalDate(new Date().toDateString())
  const isOverdue = !!dueObj && !!todayObj && dueObj.getTime() < todayObj.getTime()

  return (
    <div className="bg-white rounded-xl border shadow-sm p-4 space-y-3">
      {/* Title row */}
      {/* Priority dot */}
      <div className="flex items-center gap-1.5">
        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
          task.priority === "urgent" ? "bg-red-500" :
          task.priority === "high"   ? "bg-orange-400" :
          task.priority === "medium" ? "bg-yellow-400" : "bg-slate-300"
        }`} />
        <span className={`text-[11px] font-semibold ${
          task.priority === "urgent" ? "text-red-600" :
          task.priority === "high"   ? "text-orange-500" :
          task.priority === "medium" ? "text-yellow-600" : "text-gray-400"
        }`}>{task.priority?.charAt(0).toUpperCase()+(task.priority?.slice(1)??"")} Priority</span>
      </div>
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          {task.task_group_name && (
            <span className="text-xs px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600 font-medium">
              {task.task_group_name}
            </span>
          )}
          <h3 className="text-sm font-semibold leading-snug">{task.title}</h3>
          <p className="text-xs text-muted-foreground truncate">
            {task.contract_title ?? ""}
            {task.deliverable_name ? ` › ${task.deliverable_name}` : ""}
          </p>
        </div>
        <Badge className="shrink-0 bg-amber-100 text-amber-700 border-amber-200">In Review</Badge>
      </div>

      {/* Assignees */}
      {task.assignees.length > 0 && (
        <div className="flex items-center gap-1 flex-wrap">
          {task.assignees.map(a => (
            <span key={a.id} className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
              {a.name}
            </span>
          ))}
        </div>
      )}

      {/* Due date */}
      {task.due_date && (
        <p className={`text-xs flex items-center gap-1 ${isOverdue ? "text-red-600 font-medium" : "text-muted-foreground"}`}>
          {isOverdue && <AlertTriangle className="w-3 h-3" />}
          Due {task.due_date}
        </p>
      )}

      {/* Subtask progress */}
      {task.subtask_count > 0 && (
        <div className="flex items-center gap-1.5">
          <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full"
              style={{ width: `${Math.round((task.subtask_done / task.subtask_count) * 100)}%` }}
            />
          </div>
          <span className="text-xs text-muted-foreground">
            {task.subtask_done}/{task.subtask_count} subtasks
          </span>
        </div>
      )}

      {/* Actions */}
      {!revising ? (
        <div className="flex items-center gap-2 pt-1">
          <Button size="sm" className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 flex-1"
            onClick={handleApprove} disabled={busy}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ThumbsUp className="w-3.5 h-3.5" />}
            Approve
          </Button>
          <Button size="sm" variant="outline" className="gap-1.5 flex-1"
            onClick={() => setRevising(true)} disabled={busy}>
            <RotateCcw className="w-3.5 h-3.5" />
            Request Revision
          </Button>
        </div>
      ) : (
        <div className="space-y-2 pt-1">
          <Textarea
            autoFocus
            rows={2}
            placeholder="What needs to be revised?"
            value={note}
            onChange={e => setNote(e.target.value)}
            className="text-sm"
          />
          <div className="flex items-center gap-2">
            <Button size="sm" className="flex-1" onClick={handleRevise}
              disabled={!note.trim() || busy}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : null}
              Send Revision
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setRevising(false); setNote("") }}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ReviewsPage() {
  const [tasks,     setTasks]     = useState<ProdTask[]>([])
  const [approved,  setApproved]  = useState<ProdTask[]>([])
  const [loading,   setLoading]   = useState(true)

  const load = useCallback(async (background = false) => {
    if (!background) setLoading(true)
    try {
      const res = await productionApi.getReviewTasks()
      setTasks((res as any)?.data ?? [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useAutoRefresh((background) => load(background), 30_000)

  const handleApprove = async (id: number) => {
    const task = tasks.find(t => t.id === id)
    if (!task) return
    setTasks(prev => prev.filter(t => t.id !== id))
    setApproved(prev => [{ ...task, status: "completed" as TaskStatus }, ...prev])
    try {
      await productionApi.updateTask(id, { status: "completed" })
    } catch {
      load()
    }
  }

  const handleRevise = async (id: number, note: string) => {
    setTasks(prev => prev.filter(t => t.id !== id))
    try {
      await productionApi.updateTask(id, { status: "in_progress", description: note })
    } catch {
      load()
    }
  }

  const pending = tasks.filter(t => normalizeTaskStatus(t.status) === "review")

  return (
    <main className="main-content">
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Reviews</h1>
          <p className="text-sm text-muted-foreground">Tasks awaiting approval</p>
        </div>
        <Button size="sm" variant="ghost" onClick={() => load()} className="gap-1">
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* Pending reviews */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <h2 className="font-semibold">Awaiting Review</h2>
              <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-medium">
                {pending.length}
              </span>
            </div>

            {pending.length === 0 ? (
              <div className="text-center py-12 rounded-xl border-2 border-dashed text-muted-foreground">
                <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-400" />
                <p className="text-sm font-medium">All caught up!</p>
                <p className="text-xs">No tasks are waiting for review.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {pending.map(task => (
                  <ReviewCard
                    key={task.id}
                    task={task}
                    onApprove={handleApprove}
                    onRevise={handleRevise}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Approved today */}
          {approved.length > 0 && (
            <div>
              <h2 className="font-semibold mb-4 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                Approved this session
                <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-medium">
                  {approved.length}
                </span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {approved.map(task => (
                  <div key={task.id}
                    className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 space-y-1 opacity-75">
                    <p className="text-sm font-medium">{task.title}</p>
                    <p className="text-xs text-emerald-700">
                      {task.assignees.map(a => a.name).join(", ") || task.assignee_name || "—"}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
    </main>
  )
}
