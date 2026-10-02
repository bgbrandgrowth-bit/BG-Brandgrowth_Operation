export type CanonTaskStatus = "pending" | "in_progress" | "review" | "completed" | "cancelled" | "failed" | "obs" | "delayed"
export type CanonDeliverableStatus = "pending" | "in_progress" | "review" | "completed" | "cancelled"
export type CanonRequestStatus = "submitted" | "working" | "in_review" | "completed" | "rejected"

function key(value: string | null | undefined): string {
  return String(value ?? "").trim().toLowerCase().replace(/-/g, "_")
}

export function normalizeTaskStatus(value: string | null | undefined): CanonTaskStatus {
  const v = key(value)
  if (v === "done" || v === "complete") return "completed"
  if (v === "inprogress" || v === "overdue") return "in_progress"
  if (v === "review") return "review"
  if (v === "cancelled" || v === "canceled" || v === "inactive") return "cancelled"
  if (v === "pending") return "pending"
  if (v === "failed") return "failed"
  if (v === "obs") return "obs"
  if (v === "delayed") return "delayed"
  return v === "completed" ? "completed" : "in_progress"
}

export function normalizeDeliverableStatus(value: string | null | undefined): CanonDeliverableStatus {
  const v = key(value)
  if (v === "done" || v === "complete") return "completed"
  if (v === "inprogress" || v === "overdue") return "in_progress"
  if (v === "review") return "review"
  if (v === "cancelled" || v === "canceled" || v === "inactive") return "cancelled"
  if (v === "pending") return "pending"
  return v === "completed" ? "completed" : "in_progress"
}

export function normalizeRequestStatus(value: string | null | undefined): CanonRequestStatus {
  const v = key(value)
  if (v === "new" || v === "pending" || v === "submitted") return "submitted"
  if (v === "approved" || v === "converted" || v === "working" || v === "in_progress" || v === "inprogress") return "working"
  if (v === "in_review") return "in_review"
  if (v === "completed" || v === "done") return "completed"
  if (v === "rejected" || v === "cancelled") return "rejected"
  return "submitted"
}

export function toPortalTaskStatus(value: string | null | undefined): "pending" | "in-progress" | "review" | "completed" | "cancelled" {
  const v = normalizeTaskStatus(value)
  if (v === "failed") return "cancelled"
  if (v === "obs" || v === "delayed") return "in-progress"
  return v === "in_progress" ? "in-progress" : v
}

export function toPortalDeliverableStatus(value: string | null | undefined): "pending" | "in-progress" | "review" | "completed" | "cancelled" {
  const v = normalizeDeliverableStatus(value)
  return v === "in_progress" ? "in-progress" : v
}
