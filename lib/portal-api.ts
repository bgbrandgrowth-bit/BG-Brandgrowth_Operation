// ─── Client Portal API Helper ────────────────────────────────────────────────
export const PORTAL_KEY = "client_portal_token"

export function getPortalToken(): string | null {
  if (typeof window === "undefined") return null
  return localStorage.getItem(PORTAL_KEY)
}

export function setPortalToken(token: string) {
  if (typeof window !== "undefined") localStorage.setItem(PORTAL_KEY, token)
}

export function clearPortalToken() {
  if (typeof window !== "undefined") localStorage.removeItem(PORTAL_KEY)
}

async function pFetch(endpoint: string, options?: RequestInit) {
  const token = getPortalToken()
  const serverBase = (process.env.BACKEND_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:7000")
    .replace(/\/+$/, "")
    .replace(/\/api$/, "")
  const base =
    typeof window !== "undefined"
      ? window.location.origin + "/api"
      : `${serverBase}/api`
  const res = await fetch(`${base}${endpoint}`, {
    cache: "no-store",
    ...options,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Pragma": "no-cache",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  })
  if (res.status === 401) {
    clearPortalToken()
    if (typeof window !== "undefined") {
      window.location.href = "/client-portal"
    }
    throw new Error("Session expired. Please log in again.")
  }
  return res.json()
}

// ─── Types ────────────────────────────────────────────────────────────────────
export interface PortalClient {
  id: number
  company_name: string
  contact_name: string | null
  email: string | null
  telegram_chat_id: string | null
}

export interface PortalTask {
  id: number
  title: string
  task_type: string | null
  status: "pending" | "in-progress" | "review" | "completed" | "cancelled"
  priority: "high" | "medium" | "low"
  progress: number
  due_date: string | null
  assigned_to_name: string | null
}

export interface PortalProject {
  id: number
  name: string
  description: string | null
  type: "monthly" | "one-time"
  status: "active" | "on-hold" | "completed"
  contract_start: string | null
  contract_end: string | null
  monthly_revenue: string | null
  total_budget: string
  spent: string
  budget_pct: number
  tasks: PortalTask[]
  task_stats: { total: number; pending: number; in_progress: number; review: number; completed: number }
}

export interface PortalContract {
  id: number
  title: string
  service: string | null
  service_name: string | null
  package_name: string | null
  contract_type: string | null
  status: "active" | "pending" | "completed" | "cancelled"
  start_date: string | null
  end_date: string | null
  value: number
  currency: string
  progress: number
  services: { id: number; name: string; category: string }[]
}

export interface PortalInvoice {
  id: number
  invoice_number: string | null
  service: string | null
  amount: number
  tax_amount: number
  total_amount: number
  currency: string
  status: string
  issue_date: string | null
  due_date: string | null
  paid_date: string | null
  notes: string | null
}

export interface PortalReport {
  id: number
  name: string
  type: string
  status: string
  contract_start: string | null
  contract_end: string | null
  total_budget: number
  spent: number
  budget_pct: number
  avg_progress: number
  completion_pct: number
  task_stats: { total: number; completed: number; in_progress: number; review: number; pending: number }
  recent_tasks: { id: number; title: string; status: string; progress: number; due_date: string | null }[]
}

export interface PortalUser {
  id: number
  name: string
  email: string
  is_primary: boolean
  created_at: string
}

export interface PortalService {
  id: number
  name: string
  category: string | null
  description: string | null
  pricing_type: string | null
  pricing_amount: number
  deliverables: string[]
}

export interface PortalPackage {
  id: number
  name: string
  description: string | null
  price: number
  duration: string | null
  discount: number | null
  is_popular: boolean
  services: { id: number; name: string; category: string | null }[]
}

export interface PortalContractDeliveryAttachment {
  id: number
  filename: string
  created_at: string | null
}

export interface PortalContractDelivery {
  id: number
  name: string
  type: string | null
  status: string
  due_date: string | null
  request_date: string | null
  assigned_to: number | null
  attachments_count: number
  attachments: PortalContractDeliveryAttachment[]
}

// ─── API Methods ──────────────────────────────────────────────────────────────
export const portalApi = {
  auth: (body: Record<string, string>) =>
    pFetch("/client-portal/auth", { method: "POST", body: JSON.stringify(body) }),

  me: () => pFetch("/client-portal/me"),

  contracts: () => pFetch("/client-portal/contracts"),

  contractDeliveries: (contractId: number): Promise<{
    success: boolean
    contract?: { id: number; title: string }
    deliveries: PortalContractDelivery[]
  }> => pFetch(`/client-portal/contracts/${contractId}/deliveries`),

  reports: () => pFetch("/client-portal/reports"),

  invoices: () => pFetch("/client-portal/invoices"),

  invoiceDetail: (id: number) => pFetch(`/client-portal/invoices/${id}`),

  markInvoicePaid: (id: number) =>
    pFetch(`/client-portal/invoices/${id}/mark-paid`, { method: "POST" }),

  respondToTask: (taskId: number, action: "approve" | "revision", comment?: string) =>
    pFetch(`/client-portal/tasks/${taskId}/respond`, {
      method: "POST",
      body: JSON.stringify({ action, comment }),
    }),

  submitRequest: (body: Record<string, unknown>) =>
    pFetch("/client-portal/request", { method: "POST", body: JSON.stringify(body) }),

  updateRequest: (id: number, body: Record<string, unknown>) =>
    pFetch(`/client-portal/request/${id}`, { method: "PUT", body: JSON.stringify(body) }),

  deleteRequest: (id: number) =>
    pFetch(`/client-portal/request/${id}`, { method: "DELETE" }),

  myRequests: () => pFetch(`/client-portal/my-requests?_t=${Date.now()}`),

  reservedDates: () => pFetch("/client-portal/reserved-dates"),

  // Settings / user management
  getPortalUsers: () => pFetch("/client-portal/users"),

  addPortalUser: (name: string, email: string, password?: string) =>
    pFetch("/client-portal/users", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    }),

  removePortalUser: (userId: number) =>
    pFetch(`/client-portal/users/${userId}`, { method: "DELETE" }),
  catalog: () => pFetch('/client-portal/catalog'),

  purchase: (body: { type: 'service' | 'package'; item_id: number; start_date?: string; notes?: string }) =>
    pFetch('/client-portal/purchase', { method: 'POST', body: JSON.stringify(body) }),

  getRequestFields: () => pFetch('/client-portal/request-fields'),
  getCategories: () => pFetch('/client-portal/categories'),

  wallet: (): Promise<{
    success: boolean
    month: string
    wallets: Array<{
      contract_id: number
      contract_title: string
      package_name: string | null
      topup_rate: number
      credit_rollover: boolean
      period_month: string
      credits_total: number
      credits_used: number
      credits_remaining: number
      period_exists: boolean
    }>
  }> => pFetch('/client-portal/my-wallet'),

  requestTopup: (body: { crm_contract_id: number; credits: number; reason?: string }) =>
    pFetch('/client-portal/topup-request', { method: 'POST', body: JSON.stringify(body) }),
}
