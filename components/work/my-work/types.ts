import type { ProdDeliverable, ProdTask, TaskStatus, TaskPriority, TaskAttachment } from "@/lib/production-api"

export type FilterMode = "all" | "active" | "overdue" | "done" | "inactive"
export type DueFilter = "all" | "today" | "week" | "month" | "overdue" | "soon"

export const STATUS_BADGE: Record<string, string> = {
  active: "bg-blue-50 text-blue-700 border-blue-200",
  pending: "bg-gray-100 text-gray-600 border-gray-200",
  in_progress: "bg-blue-50 text-blue-700 border-blue-200",
  review: "bg-amber-50 text-amber-700 border-amber-200",
  overdue: "bg-red-50 text-red-700 border-red-200",
  done: "bg-emerald-50 text-emerald-700 border-emerald-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-red-50 text-red-500 border-red-200",
  inactive: "bg-slate-100 text-slate-600 border-slate-200",
  failed: "bg-rose-50 text-rose-700 border-rose-200",
  obs: "bg-purple-50 text-purple-700 border-purple-200",
  delayed: "bg-amber-50 text-amber-700 border-amber-200",
}

export const PRIORITY_BADGE: Record<string, string> = {
  low: "bg-gray-100 text-gray-600",
  medium: "bg-yellow-100 text-yellow-700",
  high: "bg-orange-100 text-orange-700",
  urgent: "bg-red-100 text-red-700",
}

export const NEXT_ACTION: Partial<Record<TaskStatus, { label: string; next: TaskStatus }>> = {
  pending: { label: "Start", next: "in_progress" },
  in_progress: { label: "Mark Done", next: "completed" },
  review: { label: "Mark Done", next: "completed" },
}

export type MyDeliverable = ProdDeliverable & {
  crm_contract_id: number
  contract_title: string
  client_name: string
  is_owner?: boolean
}

export type ParsedFormField = {
  label: string
  value: string
}

export type DeliverableSummary = {
  status: "pending" | "in_progress" | "overdue" | "completed" | "cancelled"
  atRisk: boolean
  openTasks: number
  overdueTasks: number
  totalTasks: number
}

export type WorkspaceTab = "deliverables" | "tasks" | "inbox" | "plan" | "achievements"
export type TaskWorkspaceFilter = "all" | "active" | "overdue" | "done"

export type TaskWorkspaceItem = ProdTask & {
  deliverableId: number
  deliverableName: string
  contractTitle: string
  clientName: string
}

export const COMPANY_NAME = "BG Operation"
