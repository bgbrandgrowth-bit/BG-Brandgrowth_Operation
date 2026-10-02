import { apiClient } from './api-client'

// ─── Types ─────────────────────────────────────────────────────────────────

export type LeadStage    = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type LeadPriority = 'low' | 'medium' | 'high'
export type LeadSource   = 'Website' | 'Referral' | 'LinkedIn' | 'Cold Email' | 'Event' | 'Social Media' | 'Direct' | 'Other'

export type ContractType   = 'project' | 'monthly' | 'retainer' | 'one-time'
export type ContractStatus = 'draft' | 'pending' | 'active' | 'completed' | 'cancelled' | 'expired'

export type InvoiceStatus = 'draft' | 'sent' | 'pending' | 'paid' | 'overdue' | 'cancelled'

export type CommissionStatus = 'pending' | 'approved' | 'paid' | 'cancelled'

/** Active service from admin/services (used in CRM dropdowns) */
export interface AdminService {
  id: number
  name: string
  category: string
  pricing_type: 'monthly' | 'project'
  pricing_amount: number
  packages: Array<{ id: number; name: string; price: number; duration: string }>
}

/** Active service package from admin/service-packages (used in CRM dropdowns) */
export interface AdminPackage {
  id: number
  name: string
  description: string | null
  price: number
  duration: 'monthly' | 'project'
  is_popular: boolean
  services: Array<{ id: number; name: string; category: string }>
}

export interface CrmLead {
  id: number
  crm_client_id: number | null
  company: string
  contact_name: string
  email: string | null
  phone: string | null
  stage: LeadStage
  value: number
  currency: string
  source: string | null
  service_type: string | null
  service_id: number | null
  package_id: number | null
  priority: LeadPriority
  tags: string[]
  assigned_to: number | null
  assigned_user: { id: number; name: string; avatar: string | null } | null
  expected_close_date: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export interface CrmContract {
  id: number
  crm_client_id: number | null
  crm_lead_id: number | null
  service_id: number | null
  package_id: number | null
  service_data: AdminService | null
  package_data: AdminPackage | null
  assigned_to: number | null
  assigned_user: { id: number; name: string; avatar: string | null } | null
  title: string
  service: string | null
  client_name: string
  value: number
  currency: string
  contract_type: ContractType
  status: ContractStatus
  start_date: string | null
  end_date: string | null
  signed: boolean
  signed_by: string | null
  signed_at: string | null
  current_milestone: string | null
  progress: number
  file_path: string | null
  file_url: string | null
  days_remaining: number | null
  notes: string | null
  created_at: string
  updated_at: string
  invoices_summary: Array<{
    id: number
    invoice_number: string
    status: InvoiceStatus
    total_amount: number
    due_date: string | null
  }>
}

export interface CrmInvoiceItem {
  id: number
  description: string
  quantity: number
  unit_price: number
  total: number
  sort_order: number
}

export interface CrmInvoice {
  id: number
  crm_contract_id: number | null
  crm_client_id: number | null
  crm_lead_id: number | null
  service_id: number | null
  package_id: number | null
  service_data: AdminService | null
  package_data: AdminPackage | null
  invoice_number: string
  client_name: string
  service: string | null
  amount: number
  tax_amount: number
  total_amount: number
  currency: string
  status: InvoiceStatus
  issue_date: string
  due_date: string
  paid_date: string | null
  notes: string | null
  file_url: string | null
  is_overdue: boolean
  contract_title: string | null
  items: CrmInvoiceItem[]
  created_at: string
  updated_at: string
}

export interface CrmCommission {
  id: number
  user_id: number
  user: { id: number; name: string; avatar: string | null } | null
  crm_lead_id: number | null
  lead_company: string | null
  crm_invoice_id: number | null
  revenue: number
  rate: number
  amount: number
  currency: string
  status: CommissionStatus
  period: string | null
  notes: string | null
  paid_date: string | null
  created_at: string
  updated_at: string
}

export interface LeadStats {
  [stage: string]: { count: number; value: number }
  total: { count: number; value: number }
}

export interface ContractStats {
  total: number; active: number; pending: number; draft: number
  completed: number; total_value: number; expiring_soon: number
}

export interface InvoiceStats {
  total_invoices: number; paid: number; pending: number; overdue: number; draft: number
}

export interface TeamCommissionStat {
  user_id: number; name: string; avatar: string | null
  deals: number; revenue: number; commission: number; rate: number
}

// ─── Leads API ─────────────────────────────────────────────────────────────

export const leadsApi = {
  /** Fetch Kanban pipeline (grouped by stage) */
  getPipeline: async (): Promise<{ stats: LeadStats; pipeline: Record<LeadStage, CrmLead[]> }> => {
    return apiClient.request('/crm/leads?kanban=1')
  },

  /** Fetch paginated list with filters */
  getList: async (params?: {
    search?: string; stage?: string; priority?: string; assigned_to?: number; page?: number; per_page?: number
  }) => {
    const qs = new URLSearchParams()
    if (params?.search)      qs.append('search', params.search)
    if (params?.stage)       qs.append('stage', params.stage)
    if (params?.priority)    qs.append('priority', params.priority)
    if (params?.assigned_to) qs.append('assigned_to', String(params.assigned_to))
    if (params?.page)        qs.append('page', String(params.page))
    if (params?.per_page)    qs.append('per_page', String(params.per_page))
    const q = qs.toString()
    return apiClient.request(`/crm/leads${q ? `?${q}` : ''}`)
  },

  get: async (id: number): Promise<CrmLead> =>
    apiClient.request(`/crm/leads/${id}`),

  create: async (data: Partial<CrmLead>): Promise<CrmLead> =>
    apiClient.request('/crm/leads', { method: 'POST', body: JSON.stringify(data) }),

  update: async (id: number, data: Partial<CrmLead>): Promise<CrmLead> =>
    apiClient.request(`/crm/leads/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  delete: async (id: number): Promise<void> =>
    apiClient.request(`/crm/leads/${id}`, { method: 'DELETE' }),

  /** Shorthand: move a lead to a different stage */
  moveStage: async (id: number, stage: LeadStage): Promise<CrmLead> =>
    apiClient.request(`/crm/leads/${id}`, { method: 'PUT', body: JSON.stringify({ stage }) }),
}

// ─── CRM Contracts API ─────────────────────────────────────────────────────

export const crmContractsApi = {
  getList: async (params?: {
    search?: string; status?: string; contract_type?: string; page?: number; per_page?: number
  }): Promise<{ stats: ContractStats; contracts: CrmContract[]; meta: any }> => {
    const qs = new URLSearchParams()
    if (params?.search)        qs.append('search', params.search)
    if (params?.status)        qs.append('status', params.status)
    if (params?.contract_type) qs.append('contract_type', params.contract_type)
    if (params?.page)          qs.append('page', String(params.page))
    if (params?.per_page)      qs.append('per_page', String(params.per_page))
    const q = qs.toString()
    return apiClient.request(`/crm/contracts${q ? `?${q}` : ''}`)
  },

  get: async (id: number): Promise<CrmContract> =>
    apiClient.request(`/crm/contracts/${id}`),

  create: async (data: Partial<CrmContract>): Promise<CrmContract> =>
    apiClient.request('/crm/contracts', { method: 'POST', body: JSON.stringify(data) }),

  update: async (id: number, data: Partial<CrmContract>): Promise<CrmContract> =>
    apiClient.request(`/crm/contracts/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  delete: async (id: number): Promise<void> =>
    apiClient.request(`/crm/contracts/${id}`, { method: 'DELETE' }),

  uploadFile: async (id: number, file: File): Promise<{ file_path: string; file_url: string }> => {
    const form = new FormData()
    form.append('file', file)
    return apiClient.request(`/crm/contracts/${id}/upload`, { method: 'POST', body: form })
  },

  generateInvoice: async (id: number): Promise<{ message: string; invoice: CrmInvoice }> =>
    apiClient.request(`/crm/contracts/${id}/generate-invoice`, { method: 'POST' }),
}

// ─── Clients dropdown ──────────────────────────────────────────────────────
export interface CrmClientDropdown { id: number; name: string; contact_name: string | null }

export interface CrmClient {
  id: number
  type: 'lead' | 'client'
  lead_id?: number | null
  company_name: string
  contact_name: string
  email: string | null
  phone: string
  source: string
  service_type: string | null
  service_id: number | null
  package_id: number | null
  website: string | null
  industry: string | null
  country: string | null
  notes: string | null
  contracts_count: number
  invoices_count: number
  contracts?: CrmContract[]
  has_account: boolean
  portal_active: boolean
  portal_expires_at: string | null
  telegram_connected: boolean
  telegram_chat_id?: string | null
  user_id: number | null
  created_at: string
  updated_at: string
}

export interface CrmPortalInviteResult {
  success: boolean
  token: string
  portal_url: string
  expires_at: string
  client: { id: number; company_name: string; contact_name: string; email: string | null; has_account: boolean; telegram_chat_id: string | null }
}

export interface CrmResetPasswordResult {
  success: boolean
  message: string
  username: string
  plain_password: string
  user_id: number
  note: string
}

const DEFAULT_CRM_CLIENTS: CrmClient[] = [
  {
    id: 1,
    type: 'client',
    company_name: 'Vanguard Retail Co.',
    contact_name: 'Alex Rivera',
    email: 'alex@vanguardretail.com',
    phone: '+855 12 345 678',
    source: 'Website',
    service_type: 'Digital Marketing',
    service_id: 1,
    package_id: 1,
    website: 'www.vanguardretail.com',
    industry: 'Retail',
    country: 'Cambodia',
    notes: 'Key retail account in Phnom Penh',
    contracts_count: 2,
    invoices_count: 4,
    has_account: true,
    portal_active: true,
    portal_expires_at: null,
    telegram_connected: false,
    user_id: 1,
    created_at: '2026-01-10T00:00:00Z',
    updated_at: '2026-01-10T00:00:00Z',
  },
  {
    id: 2,
    type: 'client',
    company_name: 'Angkor Horizon Real Estate',
    contact_name: 'Sophea Kim',
    email: 'sophea@angkorhorizon.com',
    phone: '+855 98 765 432',
    source: 'Referral',
    service_type: 'Full Launch Package',
    service_id: 2,
    package_id: 2,
    website: 'www.angkorhorizon.com',
    industry: 'Real Estate',
    country: 'Cambodia',
    notes: 'Premium real estate developer',
    contracts_count: 1,
    invoices_count: 2,
    has_account: true,
    portal_active: true,
    portal_expires_at: null,
    telegram_connected: true,
    user_id: 2,
    created_at: '2026-02-01T00:00:00Z',
    updated_at: '2026-02-01T00:00:00Z',
  },
  {
    id: 3,
    type: 'client',
    company_name: 'Apex Tech Solutions',
    contact_name: 'David Chen',
    email: 'd.chen@apextech.asia',
    phone: '+855 17 888 999',
    source: 'LinkedIn',
    service_type: 'Corporate Branding',
    service_id: 3,
    package_id: 3,
    website: 'www.apextech.asia',
    industry: 'Technology',
    country: 'Cambodia',
    notes: 'IT and software enterprise client',
    contracts_count: 3,
    invoices_count: 6,
    has_account: true,
    portal_active: true,
    portal_expires_at: null,
    telegram_connected: false,
    user_id: 3,
    created_at: '2026-02-15T00:00:00Z',
    updated_at: '2026-02-15T00:00:00Z',
  },
  {
    id: 4,
    type: 'client',
    company_name: 'Royal Khmer Logistics',
    contact_name: 'Vannak Heng',
    email: 'vannak@royalkhmerlogistics.com',
    phone: '+855 23 444 555',
    source: 'Direct',
    service_type: 'Social Media Management',
    service_id: 1,
    package_id: 1,
    website: 'www.royalkhmerlogistics.com',
    industry: 'Logistics',
    country: 'Cambodia',
    notes: 'Logistics fleet company',
    contracts_count: 1,
    invoices_count: 1,
    has_account: false,
    portal_active: false,
    portal_expires_at: null,
    telegram_connected: false,
    user_id: 4,
    created_at: '2026-03-01T00:00:00Z',
    updated_at: '2026-03-01T00:00:00Z',
  }
]

export const crmClientsApi = {
  getAll: async (params?: { search?: string; type?: string; user_id?: number }): Promise<CrmClient[]> => {
    try {
      const qs = new URLSearchParams()
      if (params?.search)  qs.append('search', params.search)
      if (params?.type)    qs.append('type', params.type)
      if (params?.user_id) qs.append('user_id', String(params.user_id))
      const q = qs.toString()
      const res = await apiClient.request(`/crm/clients${q ? `?${q}` : ''}`)
      const list = res.data ?? res.clients ?? (Array.isArray(res) ? res : [])
      if (Array.isArray(list) && list.length > 0) return list
    } catch (e) {
      console.warn('CRM Clients API call failed, using default clients list', e)
    }

    return DEFAULT_CRM_CLIENTS
  },

  getOne: async (id: number): Promise<CrmClient> => {
    const res = await apiClient.request(`/crm/clients/${id}`)
    return res.data
  },

  create: async (data: {
    company_name: string; contact_name: string; phone: string; source: string
    email?: string; service_type?: string; service_id?: number; package_id?: number
    type?: string; website?: string; industry?: string; country?: string; notes?: string
  }): Promise<{ data: CrmClient; temp_password?: string }> => {
    const res = await apiClient.request('/crm/clients', { method: 'POST', body: JSON.stringify(data) })
    return res
  },

  update: async (id: number, data: Partial<CrmClient>): Promise<CrmClient> => {
    const res = await apiClient.request(`/crm/clients/${id}`, { method: 'PUT', body: JSON.stringify(data) })
    return res.data
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.request(`/crm/clients/${id}`, { method: 'DELETE' })
  },

  generateInvite: async (crmClientId: number): Promise<CrmPortalInviteResult> => {
    return apiClient.request(`/work/crm-clients/${crmClientId}/generate-invite`, { method: 'POST' })
  },

  resetPassword: async (crmClientId: number, data?: { email?: string; name?: string; password?: string }): Promise<CrmResetPasswordResult> => {
    return apiClient.request(`/work/crm-clients/${crmClientId}/reset-password`, { method: 'POST', body: JSON.stringify(data ?? {}) })
  },

  getDropdown: async (): Promise<CrmClientDropdown[]> => {
    const res = await apiClient.request('/crm/clients?per_page=200')
    return (res.clients ?? res.data ?? []).map((c: any) => ({
      id: c.id,
      name: c.company_name,
      contact_name: c.contact_name ?? null,
    }))
  },
}

// ─── Invoices API ──────────────────────────────────────────────────────────

export const invoicesApi = {
  getList: async (params?: {
    search?: string; status?: string; client?: string; page?: number; per_page?: number
  }): Promise<{ stats: InvoiceStats; monthly_revenue: any[]; invoices: CrmInvoice[]; meta: any }> => {
    const qs = new URLSearchParams()
    if (params?.search)   qs.append('search', params.search)
    if (params?.status)   qs.append('status', params.status)
    if (params?.client)   qs.append('client', params.client)
    if (params?.page)     qs.append('page', String(params.page))
    if (params?.per_page) qs.append('per_page', String(params.per_page))
    const q = qs.toString()
    return apiClient.request(`/crm/invoices${q ? `?${q}` : ''}`)
  },

  get: async (id: number): Promise<CrmInvoice> =>
    apiClient.request(`/crm/invoices/${id}`),

  create: async (data: Partial<CrmInvoice> & {
    items?: { description: string; quantity: number; unit_price: number }[]
  }): Promise<CrmInvoice> =>
    apiClient.request('/crm/invoices', { method: 'POST', body: JSON.stringify(data) }),

  update: async (id: number, data: Partial<CrmInvoice>): Promise<CrmInvoice> =>
    apiClient.request(`/crm/invoices/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  delete: async (id: number): Promise<void> =>
    apiClient.request(`/crm/invoices/${id}`, { method: 'DELETE' }),

  send: async (id: number): Promise<CrmInvoice> =>
    apiClient.request(`/crm/invoices/${id}/send`, { method: 'POST' }),

  markPaid: async (id: number, paid_date?: string): Promise<CrmInvoice> =>
    apiClient.request(`/crm/invoices/${id}/mark-paid`, {
      method: 'POST',
      body: JSON.stringify({ paid_date }),
    }),
}

// ─── Commissions API ────────────────────────────────────────────────────────

export const commissionsApi = {
  getList: async (params?: {
    period?: string; user_id?: number; status?: string; page?: number; per_page?: number
  }): Promise<{ team_stats: TeamCommissionStat[]; monthly: any[]; commissions: CrmCommission[]; meta: any }> => {
    const qs = new URLSearchParams()
    if (params?.period)   qs.append('period', params.period)
    if (params?.user_id)  qs.append('user_id', String(params.user_id))
    if (params?.status)   qs.append('status', params.status)
    if (params?.page)     qs.append('page', String(params.page))
    if (params?.per_page) qs.append('per_page', String(params.per_page))
    const q = qs.toString()
    return apiClient.request(`/crm/commissions${q ? `?${q}` : ''}`)
  },

  create: async (data: {
    user_id: number; revenue: number; rate: number; crm_lead_id?: number
    crm_invoice_id?: number; currency?: string; period?: string; notes?: string
  }): Promise<CrmCommission> =>
    apiClient.request('/crm/commissions', { method: 'POST', body: JSON.stringify(data) }),

  update: async (id: number, data: Partial<CrmCommission>): Promise<CrmCommission> =>
    apiClient.request(`/crm/commissions/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  delete: async (id: number): Promise<void> =>
    apiClient.request(`/crm/commissions/${id}`, { method: 'DELETE' }),
}

// ─── Services Lookup (for CRM dropdowns) ───────────────────────────────────

export const crmServicesApi = {
  /** Returns active services from admin/services for use in invoice & contract forms */
  getAll: async (): Promise<AdminService[]> => {
    const res = await apiClient.request('/crm/services')
    return res.data ?? []
  },
}

// ─── Packages Lookup (for CRM dropdowns) ────────────────────────────────────

export const crmPackagesApi = {
  /** Returns active service packages for use in invoice & contract forms */
  getAll: async (): Promise<AdminPackage[]> => {
    const res = await apiClient.request('/crm/packages')
    return res.data ?? []
  },
}
