import { apiClient } from './api-client'

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ExpenseCategory {
  id: number
  name: string
  code: string | null
  reporting_group: string | null
  sort_order: number | null
  is_active: boolean
}

export interface IncomeRecord {
  id: number
  record_no: string
  client_id: number | null
  department_id: number | null
  income_type: string
  service_name: string | null
  invoice_number: string | null
  reference_number: string | null
  description: string | null
  amount: string
  received_amount: string
  remaining_amount: string
  invoice_date: string
  due_date: string | null
  payment_date: string | null
  payment_status: string
  payment_method: string | null
  notes: string | null
  created_at: string
  client?: { id: number; company_name: string } | null
  department?: { id: number; name: string } | null
  created_by_user?: { id: number; name: string } | null
}

export interface ExpenseRecord {
  id: number
  record_no: string
  expense_category_id: number
  department_id: number | null
  client_id: number | null
  title: string
  description: string | null
  amount: string
  expense_date: string
  payment_method: string | null
  vendor_name: string | null
  reference_number: string | null
  approval_status: string
  paid_status: string
  approved_at: string | null
  notes: string | null
  created_at: string
  category?: { id: number; name: string } | null
  department?: { id: number; name: string } | null
  created_by?: { id: number; name: string } | null
  approved_by?: { id: number; name: string } | null
  is_locked: boolean
  locked_at: string | null
  locked_by?: { id: number; name: string } | null
}

export interface PayableRecord {
  id: number
  record_no: string
  payee_name: string
  payable_type: string
  department_id: number | null
  client_id: number | null
  amount: string
  paid_amount: string
  remaining_amount: string
  due_date: string | null
  status: string
  notes: string | null
  created_at: string
  department?: { id: number; name: string } | null
  client?: { id: number; name: string } | null
}

export interface MonthlyFinanceReport {
  id: number
  month: number
  year: number
  title: string
  status: string
  executive_summary: string | null
  income_summary: string | null
  expense_summary: string | null
  receivable_summary: string | null
  payable_summary: string | null
  risk_notes: string | null
  next_month_focus: string | null
  generated_at: string | null
  approved_at: string | null
  created_at: string
  kpis?: FinanceKpi[]
  actions?: FinanceAction[]
  generated_by?: { id: number; name: string } | null
  approved_by?: { id: number; name: string } | null
}

export interface FinanceKpi {
  id: number
  section_key: string
  kpi_key: string
  kpi_name: string
  value: string | null
  previous_value: string | null
  delta_value: string | null
  unit: string | null
  status: string | null
}

export interface FinanceAction {
  id: number
  section_key: string | null
  title: string
  description: string | null
  priority: string
  status: string
  due_date: string | null
  owner?: { id: number; name: string } | null
}

export interface PayrollStaffMember {
  id: number
  name: string
  department: string | null
  position: string | null
  hire_date?: string | null
  contract_start_date?: string | null
  contract_end_date?: string | null
  salary: number | null
  salary_period: string | null
  salary_currency: string | null
}

// ─── Finance API ─────────────────────────────────────────────────────────────

export const financeApi = {
  // Dashboard
  getDashboard: (month?: number, year?: number) => {
    const q = new URLSearchParams()
    if (month) q.append('month', String(month))
    if (year)  q.append('year', String(year))
    return apiClient.request(`/finance/dashboard${q.toString() ? `?${q}` : ''}`)
  },

  // Expense Categories
  getCategories: (activeOnly = false) =>
    apiClient.request(`/finance/categories${activeOnly ? '?active_only=1' : ''}`),

  createCategory: (data: Partial<ExpenseCategory>) =>
    apiClient.request('/finance/categories', { method: 'POST', body: JSON.stringify(data) }),

  updateCategory: (id: number, data: Partial<ExpenseCategory>) =>
    apiClient.request(`/finance/categories/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  deleteCategory: (id: number) =>
    apiClient.request(`/finance/categories/${id}`, { method: 'DELETE' }),

  // Income Records
  getIncome: (params?: { status?: string; client_id?: number; income_type?: string; date_from?: string; date_to?: string; search?: string; page?: number }) => {
    const q = new URLSearchParams()
    if (params?.status)      q.append('status', params.status)
    if (params?.client_id)   q.append('client_id', String(params.client_id))
    if (params?.income_type) q.append('income_type', params.income_type)
    if (params?.date_from)   q.append('date_from', params.date_from)
    if (params?.date_to)     q.append('date_to', params.date_to)
    if (params?.search)      q.append('search', params.search)
    if (params?.page)        q.append('page', String(params.page))
    return apiClient.request(`/finance/income${q.toString() ? `?${q}` : ''}`)
  },

  createIncome: (data: Partial<IncomeRecord>) =>
    apiClient.request('/finance/income', { method: 'POST', body: JSON.stringify(data) }),

  updateIncome: (id: number, data: Partial<IncomeRecord>) =>
    apiClient.request(`/finance/income/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  deleteIncome: (id: number) =>
    apiClient.request(`/finance/income/${id}`, { method: 'DELETE' }),

  markIncomePaid: (id: number) =>
    apiClient.request(`/finance/income/${id}/mark-paid`, { method: 'POST' }),

  // Expense Records
  getExpenses: (params?: { approval_status?: string; paid_status?: string; category_id?: number; dept_id?: number; date_from?: string; date_to?: string; search?: string; page?: number }) => {
    const q = new URLSearchParams()
    if (params?.approval_status) q.append('approval_status', params.approval_status)
    if (params?.paid_status)     q.append('paid_status', params.paid_status)
    if (params?.category_id)     q.append('category_id', String(params.category_id))
    if (params?.dept_id)         q.append('dept_id', String(params.dept_id))
    if (params?.date_from)       q.append('date_from', params.date_from)
    if (params?.date_to)         q.append('date_to', params.date_to)
    if (params?.search)          q.append('search', params.search)
    if (params?.page)            q.append('page', String(params.page))
    return apiClient.request(`/finance/expenses${q.toString() ? `?${q}` : ''}`)
  },

  createExpense: (data: Partial<ExpenseRecord>) =>
    apiClient.request('/finance/expenses', { method: 'POST', body: JSON.stringify(data) }),

  updateExpense: (id: number, data: Partial<ExpenseRecord>) =>
    apiClient.request(`/finance/expenses/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  deleteExpense: (id: number) =>
    apiClient.request(`/finance/expenses/${id}`, { method: 'DELETE' }),

  approveExpense: (id: number) =>
    apiClient.request(`/finance/expenses/${id}/approve`, { method: 'POST' }),

  rejectExpense: (id: number, notes?: string) =>
    apiClient.request(`/finance/expenses/${id}/reject`, { method: 'POST', body: JSON.stringify({ notes }) }),

  markExpensePaid: (id: number) =>
    apiClient.request(`/finance/expenses/${id}/mark-paid`, { method: 'POST' }),

  bulkMarkExpensesPaid: (ids: number[]) =>
    apiClient.request('/finance/expenses/bulk-mark-paid', { method: 'POST', body: JSON.stringify({ ids }) }),

  lockExpense: (id: number) =>
    apiClient.request(`/finance/expenses/${id}/lock`, { method: 'POST' }),

  unlockExpense: (id: number) =>
    apiClient.request(`/finance/expenses/${id}/unlock`, { method: 'POST' }),

  bulkSalaryExpenses: (data: {
    expense_date: string
    expense_category_id: number
    staff: { user_id: number; name: string; amount: number; department?: string | null; position?: string | null; remark?: string }[]
  }) =>
    apiClient.request('/finance/expenses/bulk-salary', { method: 'POST', body: JSON.stringify(data) }),

  getPayrollStaff: (params?: { search?: string }) => {
    const q = new URLSearchParams()
    if (params?.search) q.append('search', params.search)
    return apiClient.request(`/finance/payroll/staff${q.toString() ? `?${q}` : ''}`)
  },

  updatePayrollStaffSalary: (id: number, data: {
    salary: number | null
    salary_currency?: string
    salary_period?: string
  }) =>
    apiClient.request(`/finance/payroll/staff/${id}/salary`, { method: 'PUT', body: JSON.stringify(data) }),

  // Expense Templates
  getExpenseTemplates: (activeOnly = false) =>
    apiClient.request(`/finance/expense-templates${activeOnly ? '?active_only=1' : ''}`),

  createExpenseTemplate: (data: {
    label: string; title: string; description?: string; amount?: number | null
    expense_category_id?: number | null; payment_method?: string
    template_group?: string; sort_order?: number; is_active?: boolean
  }) =>
    apiClient.request('/finance/expense-templates', { method: 'POST', body: JSON.stringify(data) }),

  updateExpenseTemplate: (id: number, data: {
    label?: string; title?: string; description?: string; amount?: number | null
    expense_category_id?: number | null; payment_method?: string
    template_group?: string; sort_order?: number; is_active?: boolean
  }) =>
    apiClient.request(`/finance/expense-templates/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  deleteExpenseTemplate: (id: number) =>
    apiClient.request(`/finance/expense-templates/${id}`, { method: 'DELETE' }),

  runMonthlyTemplates: (data: {
    month: number; year: number
    templates: { id: number; amount: number }[]
  }) =>
    apiClient.request('/finance/expense-templates/run-month', { method: 'POST', body: JSON.stringify(data) }),

  // Receivables
  getReceivables: (params?: { status?: string; client_id?: number; aging?: string; date_from?: string; date_to?: string; page?: number }) => {
    const q = new URLSearchParams()
    if (params?.status)    q.append('status', params.status)
    if (params?.client_id) q.append('client_id', String(params.client_id))
    if (params?.aging)     q.append('aging', params.aging)
    if (params?.date_from) q.append('date_from', params.date_from)
    if (params?.date_to)   q.append('date_to', params.date_to)
    if (params?.page)      q.append('page', String(params.page))
    return apiClient.request(`/finance/receivables${q.toString() ? `?${q}` : ''}`)
  },

  // Payables
  getPayables: (params?: { status?: string; type?: string; dept_id?: number; date_from?: string; date_to?: string; search?: string; page?: number }) => {
    const q = new URLSearchParams()
    if (params?.status)  q.append('status', params.status)
    if (params?.type)    q.append('type', params.type)
    if (params?.dept_id) q.append('dept_id', String(params.dept_id))
    if (params?.date_from) q.append('date_from', params.date_from)
    if (params?.date_to) q.append('date_to', params.date_to)
    if (params?.search)  q.append('search', params.search)
    if (params?.page)    q.append('page', String(params.page))
    return apiClient.request(`/finance/payables${q.toString() ? `?${q}` : ''}`)
  },

  createPayable: (data: Partial<PayableRecord>) =>
    apiClient.request('/finance/payables', { method: 'POST', body: JSON.stringify(data) }),

  updatePayable: (id: number, data: Partial<PayableRecord>) =>
    apiClient.request(`/finance/payables/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  deletePayable: (id: number) =>
    apiClient.request(`/finance/payables/${id}`, { method: 'DELETE' }),

  // Monthly Finance Reports
  getMonthlyReports: () =>
    apiClient.request('/finance/reports/monthly'),

  generateReport: (month: number, year: number) =>
    apiClient.request('/finance/reports/monthly/generate', { method: 'POST', body: JSON.stringify({ month, year }) }),

  getReport: (id: number) =>
    apiClient.request(`/finance/reports/monthly/${id}`),

  updateReport: (id: number, data: Partial<MonthlyFinanceReport>) =>
    apiClient.request(`/finance/reports/monthly/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  finalizeReport: (id: number) =>
    apiClient.request(`/finance/reports/monthly/${id}/finalize`, { method: 'POST' }),

  // Actions on monthly reports
  addAction: (reportId: number, data: Partial<FinanceAction>) =>
    apiClient.request(`/finance/reports/monthly/${reportId}/actions`, { method: 'POST', body: JSON.stringify(data) }),

  updateAction: (reportId: number, actionId: number, data: Partial<FinanceAction>) =>
    apiClient.request(`/finance/reports/monthly/${reportId}/actions/${actionId}`, { method: 'PUT', body: JSON.stringify(data) }),

  deleteAction: (reportId: number, actionId: number) =>
    apiClient.request(`/finance/reports/monthly/${reportId}/actions/${actionId}`, { method: 'DELETE' }),
}
