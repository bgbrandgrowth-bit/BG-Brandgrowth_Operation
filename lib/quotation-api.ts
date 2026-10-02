import { apiClient } from './api-client'

// ─── Types ─────────────────────────────────────────────────────────────────

export type QuotationStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired'

export interface QuotationItem {
  id?: string | number
  service_id?: number | null
  package_id?: number | null
  title: string
  description?: string | null
  qty: number
  unit_price: number
  discount: number // percentage or fixed amount
  duration: 'monthly' | 'project'
  total: number
  monthly_credits?: number
}

export interface Quotation {
  id: number
  quote_number: string
  crm_client_id?: number | null
  client_name: string
  client_company?: string | null
  client_email?: string | null
  client_phone?: string | null
  client_address?: string | null
  service_package_id?: number | null
  package_name?: string | null
  status: QuotationStatus
  subtotal: number
  discount_amount: number
  tax_percent: number
  tax_amount: number
  total_amount: number
  currency: string
  total_monthly_credits: number
  total_savings: number
  valid_until?: string | null
  payment_terms?: string | null
  notes?: string | null
  terms?: string | null
  items: QuotationItem[]
  created_at: string
  updated_at?: string
  crm_client?: {
    id: number
    company_name: string
    contact_name?: string
    email?: string
    phone?: string
  }
}

export interface QuotationAnalytics {
  total_quotes: number
  total_value: number
  accepted_count: number
  accepted_value: number
  conversion_rate: number
  avg_quote_value: number
  status_breakdown: {
    draft: number
    sent: number
    accepted: number
    rejected: number
    expired: number
  }
  popular_packages: Array<{
    package_name: string
    count: number
    total_val: number
  }>
}

export interface CreateQuotationDTO {
  crm_client_id?: number | null
  client_name: string
  client_company?: string | null
  client_email?: string | null
  client_phone?: string | null
  client_address?: string | null
  service_package_id?: number | null
  package_name?: string | null
  status?: QuotationStatus
  subtotal: number
  discount_amount?: number
  tax_percent?: number
  tax_amount?: number
  total_amount: number
  currency?: string
  total_monthly_credits?: number
  total_savings?: number
  valid_until?: string | null
  payment_terms?: string | null
  notes?: string | null
  terms?: string | null
  items: QuotationItem[]
}

// ─── Initial Mock/Local Seed Data ──────────────────────────────────────────

const SEED_QUOTATIONS: Quotation[] = [
  {
    id: 1,
    quote_number: 'BG-Q-2026-001',
    crm_client_id: 1,
    client_name: 'Alex Rivera',
    client_company: 'Vanguard Retail Co.',
    client_email: 'alex@vanguardretail.com',
    client_phone: '+855 12 345 678',
    client_address: 'Phnom Penh Tower, Monivong Blvd, Phnom Penh',
    service_package_id: 1,
    package_name: 'Starter Package',
    status: 'accepted',
    subtotal: 301.00,
    discount_amount: 45.15,
    tax_percent: 0,
    tax_amount: 0,
    total_amount: 255.85,
    currency: 'USD',
    total_monthly_credits: 301,
    total_savings: 45.15,
    valid_until: '2026-09-15',
    payment_terms: 'Monthly upfront billing',
    notes: 'Includes 15% bundled discount for initial 6-month agreement.',
    terms: 'Payment due on 1st of each month. 30 days notice for termination.',
    items: [
      { title: 'Social Media Page Management', qty: 1, unit_price: 79, discount: 0, duration: 'monthly', total: 79, monthly_credits: 79 },
      { title: 'Content Creation (2x per week)', qty: 2, unit_price: 58, discount: 0, duration: 'monthly', total: 116, monthly_credits: 116 },
      { title: 'Poster & Artwork Design', qty: 1, unit_price: 45, discount: 0, duration: 'monthly', total: 45, monthly_credits: 45 },
      { title: 'Short-Form Video Production (<=30s)', qty: 1, unit_price: 61, discount: 0, duration: 'monthly', total: 61, monthly_credits: 61 },
    ],
    created_at: '2026-08-10T08:30:00Z',
  },
  {
    id: 2,
    quote_number: 'BG-Q-2026-002',
    crm_client_id: 2,
    client_name: 'Sophea Kim',
    client_company: 'Angkor Horizon Real Estate',
    client_email: 'sophea@angkorhorizon.com',
    client_phone: '+855 98 765 432',
    client_address: 'Sihanouk Blvd, Khan Chamkarmon, Phnom Penh',
    service_package_id: 2,
    package_name: 'Launch Package',
    status: 'sent',
    subtotal: 638.00,
    discount_amount: 95.70,
    tax_percent: 10,
    tax_amount: 54.23,
    total_amount: 596.53,
    currency: 'USD',
    total_monthly_credits: 638,
    total_savings: 95.70,
    valid_until: '2026-09-30',
    payment_terms: '50% deposit, 50% upon month end',
    notes: 'Full multi-platform digital marketing launch with TikTok and Facebook Ad management.',
    terms: 'Content calendar approval required 3 days prior to post scheduling.',
    items: [
      { title: 'Social Media Page Management', qty: 1, unit_price: 79, discount: 0, duration: 'monthly', total: 79, monthly_credits: 79 },
      { title: 'TikTok Account Management', qty: 1, unit_price: 49, discount: 0, duration: 'monthly', total: 49, monthly_credits: 49 },
      { title: 'Ads & Boost Management', qty: 1, unit_price: 89, discount: 0, duration: 'monthly', total: 89, monthly_credits: 89 },
      { title: 'Content Creation (3x per week)', qty: 3, unit_price: 59, discount: 0, duration: 'monthly', total: 177, monthly_credits: 177 },
      { title: 'Poster & Artwork Design (2x)', qty: 2, unit_price: 45, discount: 0, duration: 'monthly', total: 90, monthly_credits: 90 },
      { title: 'Short-Form Video Production', qty: 1, unit_price: 59, discount: 0, duration: 'monthly', total: 59, monthly_credits: 59 },
      { title: 'Standard Video Production (1 min)', qty: 1, unit_price: 95, discount: 0, duration: 'monthly', total: 95, monthly_credits: 95 },
    ],
    created_at: '2026-08-15T10:15:00Z',
  },
  {
    id: 3,
    quote_number: 'BG-Q-2026-003',
    crm_client_id: 3,
    client_name: 'David Chen',
    client_company: 'Apex Tech Solutions',
    client_email: 'd.chen@apextech.asia',
    client_phone: '+855 17 888 999',
    client_address: 'Exchange Square, Phnom Penh',
    service_package_id: null,
    package_name: 'Custom Corporate Branding',
    status: 'draft',
    subtotal: 1250.00,
    discount_amount: 100.00,
    tax_percent: 0,
    tax_amount: 0,
    total_amount: 1150.00,
    currency: 'USD',
    total_monthly_credits: 0,
    total_savings: 100.00,
    valid_until: '2026-09-20',
    payment_terms: 'Milestone based (30/40/30)',
    notes: 'Complete rebrand package: logo design, brand guideline kit, corporate video.',
    terms: '3 rounds of design revisions included per deliverable.',
    items: [
      { title: 'Brand Identity & Logo Design Suite', qty: 1, unit_price: 450, discount: 50, duration: 'project', total: 400 },
      { title: 'Corporate Identity Guidelines Handbook', qty: 1, unit_price: 350, discount: 50, duration: 'project', total: 300 },
      { title: 'High-End Brand Commercial Video (2 mins)', qty: 1, unit_price: 450, discount: 0, duration: 'project', total: 450 },
    ],
    created_at: '2026-08-18T14:20:00Z',
  }
]

// LocalStorage Helper
const LOCAL_STORAGE_KEY = 'bg_agency_quotations'

function getLocalQuotations(): Quotation[] {
  if (typeof window === 'undefined') return SEED_QUOTATIONS
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY)
    if (!raw) {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(SEED_QUOTATIONS))
      return SEED_QUOTATIONS
    }
    return JSON.parse(raw)
  } catch (e) {
    return SEED_QUOTATIONS
  }
}

function saveLocalQuotations(items: Quotation[]) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items))
  } catch (e) {
    console.error('Failed to save quotations to localStorage', e)
  }
}

// ─── Quotation API Object ──────────────────────────────────────────────────

export const quotationsApi = {
  getAll: async (params?: { search?: string; status?: string }): Promise<Quotation[]> => {
    try {
      const qs = new URLSearchParams()
      if (params?.search) qs.append('search', params.search)
      if (params?.status) qs.append('status', params.status)
      const q = qs.toString()
      const res = await apiClient.request(`/admin/quotations${q ? `?${q}` : ''}`)
      if (res && (res.data || Array.isArray(res))) {
        return res.data ?? res
      }
    } catch (e) {
      console.warn('API fetch failed for quotations, using fallback local storage', e)
    }

    // Local fallback
    let list = getLocalQuotations()
    if (params?.search) {
      const s = params.search.toLowerCase()
      list = list.filter(q =>
        q.quote_number.toLowerCase().includes(s) ||
        q.client_name.toLowerCase().includes(s) ||
        (q.client_company && q.client_company.toLowerCase().includes(s))
      )
    }
    if (params?.status && params.status !== 'all') {
      list = list.filter(q => q.status === params.status)
    }
    return list
  },

  getAnalytics: async (): Promise<QuotationAnalytics> => {
    try {
      const res = await apiClient.request('/admin/quotations/analytics')
      if (res && res.total_quotes !== undefined) {
        return res
      }
    } catch (e) {
      console.warn('API fetch failed for quotation analytics, using fallback calculation', e)
    }

    // Local calculation
    const list = getLocalQuotations()
    const totalQuotes = list.length
    const totalValue = list.reduce((acc, item) => acc + item.total_amount, 0)
    const acceptedQuotes = list.filter(q => q.status === 'accepted')
    const acceptedCount = acceptedQuotes.length
    const acceptedValue = acceptedQuotes.reduce((acc, item) => acc + item.total_amount, 0)
    const conversionRate = totalQuotes > 0 ? Math.round((acceptedCount / totalQuotes) * 1000) / 10 : 0
    const avgQuoteValue = totalQuotes > 0 ? Math.round((totalValue / totalQuotes) * 100) / 100 : 0

    const statusBreakdown = {
      draft: list.filter(q => q.status === 'draft').length,
      sent: list.filter(q => q.status === 'sent').length,
      accepted: acceptedCount,
      rejected: list.filter(q => q.status === 'rejected').length,
      expired: list.filter(q => q.status === 'expired').length,
    }

    // Popular packages summary
    const pkgMap: Record<string, { count: number; total_val: number }> = {}
    list.forEach(q => {
      const name = q.package_name || 'Custom Quotation'
      if (!pkgMap[name]) pkgMap[name] = { count: 0, total_val: 0 }
      pkgMap[name].count += 1
      pkgMap[name].total_val += q.total_amount
    })

    const popularPackages = Object.entries(pkgMap)
      .map(([package_name, meta]) => ({ package_name, ...meta }))
      .sort((a, b) => b.count - a.count)

    return {
      total_quotes: totalQuotes,
      total_value: Math.round(totalValue * 100) / 100,
      accepted_count: acceptedCount,
      accepted_value: Math.round(acceptedValue * 100) / 100,
      conversion_rate: conversionRate,
      avg_quote_value: avgQuoteValue,
      status_breakdown: statusBreakdown,
      popular_packages: popularPackages,
    }
  },

  create: async (data: CreateQuotationDTO): Promise<Quotation> => {
    try {
      const res = await apiClient.request('/admin/quotations', {
        method: 'POST',
        body: JSON.stringify(data),
      })
      if (res && res.data) return res.data
    } catch (e) {
      console.warn('API create failed for quotation, creating locally', e)
    }

    const list = getLocalQuotations()
    const nextId = list.length > 0 ? Math.max(...list.map(q => q.id)) + 1 : 1
    const year = new Date().getFullYear()
    const quoteNum = `BG-Q-${year}-${String(nextId).padStart(3, '0')}`

    const newQuote: Quotation = {
      id: nextId,
      quote_number: quoteNum,
      crm_client_id: data.crm_client_id ?? null,
      client_name: data.client_name,
      client_company: data.client_company ?? null,
      client_email: data.client_email ?? null,
      client_phone: data.client_phone ?? null,
      client_address: data.client_address ?? null,
      service_package_id: data.service_package_id ?? null,
      package_name: data.package_name ?? null,
      status: data.status || 'draft',
      subtotal: data.subtotal,
      discount_amount: data.discount_amount || 0,
      tax_percent: data.tax_percent || 0,
      tax_amount: data.tax_amount || 0,
      total_amount: data.total_amount,
      currency: data.currency || 'USD',
      total_monthly_credits: data.total_monthly_credits || 0,
      total_savings: data.total_savings || 0,
      valid_until: data.valid_until || null,
      payment_terms: data.payment_terms || 'Net 30',
      notes: data.notes || null,
      terms: data.terms || null,
      items: data.items,
      created_at: new Date().toISOString(),
    }

    list.unshift(newQuote)
    saveLocalQuotations(list)
    return newQuote
  },

  update: async (id: number, data: Partial<CreateQuotationDTO>): Promise<Quotation> => {
    try {
      const res = await apiClient.request(`/admin/quotations/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      })
      if (res && res.data) return res.data
    } catch (e) {
      console.warn('API update failed for quotation, updating locally', e)
    }

    const list = getLocalQuotations()
    const idx = list.findIndex(q => q.id === id)
    if (idx === -1) throw new Error('Quotation not found')

    const updated: Quotation = {
      ...list[idx],
      ...data,
      items: data.items ?? list[idx].items,
      updated_at: new Date().toISOString(),
    }

    list[idx] = updated
    saveLocalQuotations(list)
    return updated
  },

  delete: async (id: number): Promise<void> => {
    try {
      await apiClient.request(`/admin/quotations/${id}`, { method: 'DELETE' })
    } catch (e) {
      console.warn('API delete failed for quotation, deleting locally', e)
    }

    const list = getLocalQuotations()
    const filtered = list.filter(q => q.id !== id)
    saveLocalQuotations(filtered)
  },
}
