import React from "react"
import type { ProdTask, TaskStatus } from "@/lib/production-api"
import { normalizeDeliverableStatus, normalizeTaskStatus } from "@/lib/work-status"
import type { MyDeliverable, DeliverableSummary, ParsedFormField } from "./types"
export { TaskIdBadge, formatTaskId } from "@/components/work/TaskIdBadge"
export type { TaskIdBadgeProps } from "@/components/work/TaskIdBadge"
export { DeliverableIdBadge, formatDeliverableId } from "@/components/work/DeliverableIdBadge"
export type { DeliverableIdBadgeProps } from "@/components/work/DeliverableIdBadge"

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function parseLocalDate(dateStr: string | null | undefined) {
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

export function isOverdue(date: string | null | undefined, status: string) {
  const s = normalizeTaskStatus(status)
  if (!date) return false
  if (s === "completed" || s === "cancelled") return false
  const due = parseLocalDate(date)
  if (!due) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return due.getTime() < today.getTime()
}

export function getOverdueDays(date: string | null | undefined): number {
  if (!date) return 0
  const due = parseLocalDate(date)
  if (!due) return 0
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diffTime = today.getTime() - due.getTime()
  if (diffTime <= 0) return 0
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
}

export function formatDate(date: string | null | undefined) {
  if (!date) return "No due date"
  return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

export function formatStatusLabel(status: string | null | undefined) {
  const value = String(status ?? "").trim().replace(/_/g, " ")
  if (!value) return "Unknown"
  if (value.toLowerCase() === "obs") return "OBS"
  return value.replace(/\b\w/g, char => char.toUpperCase())
}

export function progress(tasks: ProdTask[]) {
  const active = tasks.filter(t => normalizeTaskStatus(t.status) !== "cancelled")
  if (active.length === 0) return 0
  const done = active.filter(t => normalizeTaskStatus(t.status) === "completed").length
  return Math.round((done / active.length) * 100)
}

export function checklistCounts(task: ProdTask) {
  const fromList = (task.subtasks ?? []).length
  const total = task.subtask_count ?? fromList
  const done = (task.subtasks ?? []).filter((s: any) => s.completed === true || s.completed === 1 || s.status === "completed").length
  return { total, done }
}

export function isOngoingTaskStatus(status: TaskStatus) {
  return status === "pending" || status === "in_progress" || status === "review"
}

export function isDueToday(date: string | null | undefined, status: string) {
  const s = normalizeTaskStatus(status)
  if (!date) return false
  if (s === "completed" || s === "cancelled") return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = parseLocalDate(date)
  if (!due) return false
  return due.getTime() === today.getTime()
}

export function isDueSoon(date: string | null | undefined, status: string, days = 3) {
  const s = normalizeTaskStatus(status)
  if (!date) return false
  if (s === "completed" || s === "cancelled") return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const soonLimit = new Date(today)
  soonLimit.setDate(today.getDate() + days)
  const due = parseLocalDate(date)
  if (!due) return false
  return due.getTime() >= today.getTime() && due.getTime() <= soonLimit.getTime()
}

export function summarizeDeliverable(d: MyDeliverable): DeliverableSummary {
  const normalizedDeliverableStatus = normalizeDeliverableStatus(d.status)
  const tasks = (d.tasks ?? []) as ProdTask[]
  const liveTasks = tasks.filter(t => normalizeTaskStatus(t.status) !== "cancelled")

  // Cancelled deliverables are inactive immediately regardless of tasks
  if (normalizedDeliverableStatus === "cancelled") {
    return { status: "cancelled", atRisk: false, openTasks: 0, overdueTasks: 0, totalTasks: liveTasks.length }
  }

  const overdueTasks = liveTasks.filter(t => isOverdue(t.due_date, t.status)).length
  const soonOpenTasks = liveTasks.filter(t => isDueSoon(t.due_date, t.status, 3)).length
  const doneTasks = liveTasks.filter(t => normalizeTaskStatus(t.status) === "completed").length
  const openTasks = liveTasks.length - doneTasks
  const hasInProgress = liveTasks.some(t => {
    const s = normalizeTaskStatus(t.status)
    return s === "in_progress" || s === "review"
  })
  const atRisk = overdueTasks === 0 && openTasks > 0 && soonOpenTasks >= 2

  // If no task rows are available, fall back to the deliverable's own backend status.
  if (liveTasks.length === 0) {
    if (normalizedDeliverableStatus === "completed") {
      return { status: "completed", atRisk: false, openTasks: 0, overdueTasks: 0, totalTasks: 0 }
    }
    if (normalizedDeliverableStatus === "in_progress" || normalizedDeliverableStatus === "review") {
      return { status: "in_progress", atRisk: false, openTasks: 0, overdueTasks: 0, totalTasks: 0 }
    }
    return { status: "pending", atRisk: false, openTasks: 0, overdueTasks: 0, totalTasks: 0 }
  }

  if (overdueTasks > 0) {
    return { status: "overdue", atRisk: false, openTasks, overdueTasks, totalTasks: liveTasks.length }
  }
  if (liveTasks.length > 0 && openTasks === 0) {
    return { status: "completed", atRisk: false, openTasks: 0, overdueTasks: 0, totalTasks: liveTasks.length }
  }
  if (hasInProgress) {
    return { status: "in_progress", atRisk, openTasks, overdueTasks: 0, totalTasks: liveTasks.length }
  }
  return { status: "pending", atRisk, openTasks, overdueTasks: 0, totalTasks: liveTasks.length }
}

export function getDeliverableStatusUi(summary: DeliverableSummary) {
  if (summary.status === "cancelled") return { key: "cancelled", label: "Cancelled" }
  if (summary.status === "overdue") return { key: "overdue", label: "Overdue" }
  if (summary.status === "completed") return { key: "done", label: "Done" }
  return { key: "active", label: "Active" }
}

let cacheTimer: ReturnType<typeof setTimeout> | null = null

export function saveDeliverablesCache(list: MyDeliverable[]) {
  if (typeof window === "undefined") return
  if (cacheTimer) clearTimeout(cacheTimer)
  cacheTimer = setTimeout(() => {
    try {
      sessionStorage.setItem("cache_my_work_deliverables_v4", JSON.stringify(list))
    } catch { }
  }, 1000)
}

export function parseFormFieldsFromNotes(notes: string | null | undefined): ParsedFormField[] {
  const source = String(notes ?? "").trim()
  if (!source) return []

  const lines = source
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)

  const pairs: ParsedFormField[] = []
  for (const line of lines) {
    const idx = line.indexOf(":")
    if (idx <= 0) continue
    const label = line.slice(0, idx).trim()
    const value = line.slice(idx + 1).trim()
    pairs.push({ label, value })
  }

  return pairs
}

export function renderTextWithClickableLinks(text: string) {
  if (!text) return null
  const urlRegex = /(https?:\/\/[^\s]+)/g
  const parts = text.split(urlRegex)
  return parts.map((part, i) => {
    if (part.match(urlRegex)) {
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 hover:text-blue-800 underline font-medium break-all"
          onClick={e => e.stopPropagation()}
        >
          {part}
        </a>
      )
    }
    return part
  })
}

export function stripScriptHeader(content: string): string {
  const sep = "---------------------------------------"
  const first = content.indexOf(sep)
  if (first === -1) return content
  const second = content.indexOf(sep, first + sep.length)
  if (second === -1) return content
  return content.slice(second + sep.length).replace(/^\n+/, "")
}

