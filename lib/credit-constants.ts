export const DEDUCT_TYPES = {
  autoMonthly: "auto_monthly",
  autoOnCreate: "auto_on_delivery_create",
  onRequest: "on_request",
} as const

export type DeductTypeValue = typeof DEDUCT_TYPES[keyof typeof DEDUCT_TYPES]

export const DEDUCT_TYPE_OPTIONS: Array<{ value: DeductTypeValue; label: string; helper: string }> = [
  {
    value: DEDUCT_TYPES.autoMonthly,
    label: "Auto each month (1st day)",
    helper: "Deducted automatically on the 1st each month",
  },
  {
    value: DEDUCT_TYPES.autoOnCreate,
    label: "Auto when deliverable created",
    helper: "Deducted automatically when a deliverable is created",
  },
  {
    value: DEDUCT_TYPES.onRequest,
    label: "On request",
    helper: "Shown to client portal for request-based deliverables",
  },
]

export const DEDUCT_LABELS: Record<DeductTypeValue, string> = {
  [DEDUCT_TYPES.autoMonthly]: "Auto Monthly",
  [DEDUCT_TYPES.autoOnCreate]: "Auto On Create",
  [DEDUCT_TYPES.onRequest]: "On Request",
}

export const DEDUCT_COLORS: Record<DeductTypeValue, string> = {
  [DEDUCT_TYPES.autoMonthly]: "bg-blue-100 text-blue-700 border-blue-200",
  [DEDUCT_TYPES.autoOnCreate]: "bg-violet-100 text-violet-700 border-violet-200",
  [DEDUCT_TYPES.onRequest]: "bg-amber-100 text-amber-700 border-amber-200",
}
