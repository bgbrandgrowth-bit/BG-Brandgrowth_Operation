import { apiClient } from './api-client';

// ─── Types ───────────────────────────────────────────────────────────────────

export type DeliverableType = 'design' | 'video' | 'post' | 'ads' | 'copy' | 'other';
export type DeliverableStatus = 'pending' | 'in_progress' | 'in-progress' | 'review' | 'completed' | 'done' | 'cancelled';
export type TaskStatus = 'pending' | 'in_progress' | 'in-progress' | 'review' | 'completed' | 'done' | 'cancelled' | 'failed' | 'obs' | 'delayed';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type InboxStatus = 'new' | 'approved' | 'converted' | 'rejected';
export type InboxSource = 'client_portal' | 'telegram' | 'internal' | 'system';

export interface QuotaUsage {
  type: DeliverableType;
  used: number;
  total: number;
  pct: number;
}

export interface ProdSubtask {
  id: number;
  prod_task_id?: number;
  title: string;
  completed: boolean;
  completed_at?: string | null;
  completed_by?: number | null;
  completed_by_name?: string | null;
  sort_order: number;
  assignee_id: number | null;
  assignee_name: string | null;
}

export interface UpdateSubtaskResponse {
  success: boolean;
  data: ProdSubtask;
  checklist_item: ProdSubtask;
  task_progress: {
    completed: number;
    total: number;
    percentage: number;
  };
  task_status: TaskStatus;
  deliverable_status?: DeliverableStatus | null;
}

export interface ProdTask {
  id: number;
  task_code?: string | null;
  formatted_id?: string | null;
  title: string;
  type: DeliverableType | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  description: string | null;
  status_reason?: string | null;
  from_template: boolean;
  task_group_id?: number | null;
  task_group_name?: string | null;
  assignee_id: number | null;
  assignee_name: string | null;
  /** All assignees (multi-assign). Always present (may be empty). */
  assignees: { id: number; name: string; assigned_at?: string | null; assigned_by?: number | null }[];
  /** When the (lead) assignee was first set on this task */
  assigned_at: string | null;
  assigned_by: number | null;
  assigned_by_name?: string | null;
  created_by?: number | null;
  /** Backend timestamps (useful for "completed today" logic) */
  created_at?: string | null;
  updated_at?: string | null;
  completed_at?: string | null;
  completed_by?: number | null;
  completed_by_name?: string | null;
  /** When the task was accepted by the assignee (null = not yet accepted / in Inbox) */
  accepted_at?: string | null;
  /** Planned start date set by the assignee when accepting the task */
  start_date?: string | null;
  /** Set by myDeliverables endpoint — true if this task belongs to the viewing user */
  is_mine?: boolean | null;
  subtasks: ProdSubtask[];
  subtask_count: number;
  subtask_done: number;
  // enriched on task-board endpoint
  contract_title?: string;
  client_name?: string;
  deliverable_name?: string;
  deliverable_type?: string;
  notes?: string | null;
  crm_contract_id?: number;
  prod_deliverable_id?: number;
}

export interface ProdDeliverable {
  id: number;
  request_ids?: number[];
  name: string;
  type: DeliverableType;
  status: DeliverableStatus;
  due_date: string | null;
  original_due_date?: string | null;
  completed_at?: string | null;
  completed_by?: number | null;
  completed_by_name?: string | null;
  overdue_reason?: string | null;
  is_overdue?: boolean;
  overdue_days?: number;
  is_completed_late?: boolean;
  assigned_team: string | null;
  assigned_to: number | null;
  assigned_to_name: string | null;
  /** When the deliverable was first assigned (ISO string) */
  assigned_at: string | null;
  assigned_by: number | null;
  assigned_by_name: string | null;
  notes: string | null;
  request_notes?: string | null;
  quota_consumed: number;
  sort_order: number;
  // Period-tracking fields (new)
  contract_period_id: number | null;
  period_month: string | null;
  request_date: string | null;
  requested_by: 'staff' | 'client';
  requested_by_user_id: number | null;
  requested_by_name: string | null;
  is_extra: boolean;
  extra_charge: number | null;
  is_carry_over: boolean;
  carry_over_note: string | null;
  deliverable_template_id: number | null;
  template_name: string | null;
  // My-deliverables context
  is_owner?: boolean;
  // Relations
  tasks?: ProdTask[];
  task_groups?: ProdTaskGroup[];
  task_count?: number;
  task_group_count?: number;
}

export interface ProdTaskGroup {
  id: number;
  name: string;
  responsible_role: string | null;
  due_date: string | null;
  status: 'pending' | 'in_progress' | 'in-progress' | 'completed' | 'done';
  order_index: number;
  progress: number;
  tasks_count_total: number;
  tasks_count_done: number;
  tasks: ProdTask[];
}

export interface PeriodQuotaSlot {
  allocated: number;
  carry_over_in: number;
  used: number;
  available: number;
  pct: number;
  is_exceeded?: boolean;
}

export interface ContractPeriod {
  id: number;
  period_month: string; // "2026-03"
  period_start: string;
  period_end: string;
  request_cutoff: string | null;
  status: 'open' | 'locked' | 'closed';
  notes: string | null;
  quota_by_type: Record<string, PeriodQuotaSlot>;
}

export interface QuotaCheckResult {
  period: ContractPeriod;
  quota_by_type: Record<string, PeriodQuotaSlot>;
  selected_type: PeriodQuotaSlot | null;
  is_extra: boolean;
  no_quota_config: boolean;
  past_cutoff: boolean;
}

export interface BundleDeliverableMonth {
  month_key: string;
  year: number;
  month: number;
  label: string;
  short_label: string;
  total_deliverables: number;
  done_deliverables: number;
  total_tasks: number;
  done_tasks: number;
  overdue_tasks: number;
  in_review?: number;
  today_tasks?: number;
  week_tasks?: number;
}

export interface ProductionBundle {
  id: number;
  title: string;
  client_name: string;
  crm_client_id: number | null;
  service: string | null;
  contract_type: string;
  status: string;
  start_date: string | null;
  end_date: string | null;
  progress: number;
  value: number;
  currency: string;
  package_id: number | null;
  package_name: string | null;
  quota_config: Record<string, number> | null;
  quota_usage: QuotaUsage[];
  viewing_month?: string | null;
  viewing_month_label?: string | null;
  deliverable_months?: BundleDeliverableMonth[];
  stats: {
    total_tasks: number;
    done_tasks: number;
    overdue_tasks: number;
    today_tasks: number;
    week_tasks: number;
    in_review: number;
    new_requests: number;
    total_deliverables?: number;
    done_deliverables?: number;
  };
  deliverables?: ProdDeliverable[];
}

export interface ProductionStats {
  active_contracts: number;
  quota_pct: number;
  overdue_tasks: number;
  in_review_48h: number;
  unassigned_tasks: number;
  new_requests: number;
  today_tasks: number;
  week_tasks: number;
  overdue_deliverables: number;
  today_deliverables: number;
  week_deliverables: number;
  total_all_tasks?: number;
  done_all_tasks?: number;
  active_all_tasks?: number;
  pending_all_tasks?: number;
  completion_rate?: number;
}

export interface InboxItem {
  id: number;
  title: string;
  type: DeliverableType | 'notification' | null;
  description: string | null;
  status: InboxStatus;
  source: InboxSource;
  requested_by: string | null;
  notes: string | null;
  crm_contract_id: number;
  contract_title: string | null;
  client_name: string | null;
  service_id: number | null;
  service_name: string | null;
  service_type?: string | null;
  service_category: string | null;
  service_price: number | null;
  priority: string | null;
  due_date: string | null;
  converted_deliverable_id: number | null;
  assigned_to?: number | null;
  assigned_to_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface InboxSummary {
  total: number;
  newIncoming: number;
  readyToConvert: number;
  converted: number;
  rejected: number;
  systemAlerts: number;
}

export type RequestQueue = 'new' | 'approved' | 'converted' | 'rejected' | 'notification';

/**
 * Single canonical source of truth for classifying any client request into its operational queue.
 * Guarantees that badge counters, sidebar stats, list filters, and card actions never disagree.
 */
export function classifyClientRequest(item: { status?: string | null; type?: string | null }): RequestQueue {
  if (item.type === 'notification') return 'notification';
  const s = String(item.status || '').trim().toLowerCase().replace(/-/g, '_');
  if (s === 'approved' || s === 'ready_to_convert') return 'approved';
  if (s === 'converted') return 'converted';
  if (s === 'rejected' || s === 'cancelled' || s === 'canceled') return 'rejected';
  // All incoming states ('new', 'submitted', 'pending', 'pending_triage', 'pending_review', null/empty)
  return 'new';
}

// ─── API Client ──────────────────────────────────────────────────────────────

export const productionApi = {

  // Stats
  getStats: () =>
    apiClient.request<ProductionStats>('/work/production/stats'),

  // Bundles (Production view of CRM contracts)
  getBundles: (params?: { search?: string; status?: string; month?: string; year?: number; month_num?: number }) => {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.status) q.append('status', params.status);
    if (params?.month) q.append('month', params.month);
    if (params?.year) q.append('year', String(params.year));
    if (params?.month_num) q.append('month_num', String(params.month_num));
    const qs = q.toString();
    return apiClient.request<{ data: ProductionBundle[] }>(
      `/work/production/bundles${qs ? `?${qs}` : ''}`
    );
  },

  getBundle: (id: number, params?: { month?: string }) => {
    const q = new URLSearchParams();
    if (params?.month) q.append('month', params.month);
    const qs = q.toString();
    return apiClient.request<{ data: ProductionBundle }>(
      `/work/production/bundles/${id}${qs ? `?${qs}` : ''}`
    );
  },

  getUsers: (params?: { internal?: boolean }) => {
    const q = new URLSearchParams();
    if (params?.internal) q.append('internal', '1');
    const qs = q.toString();
    return apiClient.request<{ data: { id: number; name: string; email: string }[] }>(
      `/work/production/users${qs ? `?${qs}` : ''}`
    );
  },

  getMyTasks: () =>
    apiClient.request<{ data: ProdTask[] }>('/work/production/tasks?assigned_to_me=1&with_context=1', { cache: 'no-store' }),

  getMyDeliverables: (all: boolean = false, simple: boolean = false) =>
    apiClient.request<{ data: (ProdDeliverable & { crm_contract_id: number; contract_title: string; client_name: string })[] }>(
      `/work/production/my-deliverables?${simple ? 'simple=1' : all ? 'all=1' : ''}`,
      { cache: 'no-store' }
    ),

  getAllTasks: (params?: { status?: string; assignee_id?: number; search?: string }) => {
    const q = new URLSearchParams({ with_context: '1' });
    if (params?.status)      q.append('status',      params.status);
    if (params?.assignee_id) q.append('assignee_id', String(params.assignee_id));
    if (params?.search)      q.append('search',      params.search);
    return apiClient.request<{ data: ProdTask[] }>(`/work/production/tasks?${q.toString()}`);
  },

  getReviewTasks: () =>
    apiClient.request<{ data: ProdTask[] }>('/work/production/tasks?status=review&with_context=1'),


  // Deliverables
  createDeliverable: (contractId: number, data: {
    name: string;
    type: DeliverableType;
    status?: DeliverableStatus;
    due_date?: string;
    assigned_team?: string;
    notes?: string;
    quota_consumed?: number;
    sort_order?: number;
    // New fields
    request_date?: string;
    requested_by?: 'staff' | 'client';
    requested_by_user_id?: number;
    is_extra?: boolean;
    extra_charge?: number;
    deliverable_template_id?: number;
    cutoff_day?: number;
    service_id?: number | null;
    default_assignee_id?: number;
    default_due_date?: string;
    force_override?: boolean;
    override_reason?: string;
    group_overrides?: { group_index: number; assignee_id: number | null; due_date: string | null }[];
  }) =>
    apiClient.request(`/work/production/bundles/${contractId}/deliverables`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateDeliverable: (id: number, data: Partial<{
    name: string; type: DeliverableType; status: DeliverableStatus;
    due_date: string; assigned_team: string; notes: string;
    quota_consumed: number; sort_order: number;
    request_date: string; requested_by: 'staff' | 'client';
    requested_by_user_id: number; is_extra: boolean; extra_charge: number;
    deliverable_template_id: number | null;
  }>) =>
    apiClient.request(`/work/production/deliverables/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteDeliverable: (id: number) =>
    apiClient.request(`/work/production/deliverables/${id}`, { method: 'DELETE' }),

  // Contract Periods
  getContractPeriods: (contractId: number) =>
    apiClient.request<{ data: ContractPeriod[] }>(`/work/production/contracts/${contractId}/periods`),

  generateContractPeriods: (contractId: number, cutoffDay = 15) =>
    apiClient.request<{ message: string; data: ContractPeriod[] }>(
      `/work/production/contracts/${contractId}/periods/generate`,
      { method: 'POST', body: JSON.stringify({ cutoff_day: cutoffDay }) }
    ),

  quotaCheck: (contractId: number, params: { type?: string; request_date?: string; cutoff_day?: number }) => {
    const q = new URLSearchParams();
    if (params.type) q.append('type', params.type);
    if (params.request_date) q.append('request_date', params.request_date);
    if (params.cutoff_day) q.append('cutoff_day', String(params.cutoff_day));
    return apiClient.request<QuotaCheckResult>(
      `/work/production/contracts/${contractId}/quota-check?${q.toString()}`
    );
  },

  carryOverDeliverable: (deliverableId: number, note?: string) =>
    apiClient.request(`/work/production/deliverables/${deliverableId}/carry-over`, {
      method: 'PATCH',
      body: JSON.stringify({ note }),
    }),

  // Tasks
  getTasks: (params?: {
    status?: string; assignee_id?: number; contract_id?: number;
    deliverable_id?: number;
    priority?: string; type?: string; due?: string; is_unassigned?: boolean;
  }) => {
    const q = new URLSearchParams();
    if (params?.status) q.append('status', params.status);
    if (params?.assignee_id) q.append('assignee_id', String(params.assignee_id));
    if (params?.contract_id) q.append('contract_id', String(params.contract_id));
    if (params?.deliverable_id) q.append('deliverable_id', String(params.deliverable_id));
    if (params?.priority) q.append('priority', params.priority);
    if (params?.type) q.append('type', params.type);
    if (params?.due) q.append('due', params.due);
    if (params?.is_unassigned) q.append('is_unassigned', '1');
    const qs = q.toString();
    return apiClient.request<{ data: ProdTask[] }>(
      `/work/production/tasks${qs ? `?${qs}` : ''}`
    );
  },

  createTask: (deliverableId: number, data: {
    title: string; type?: string; status?: TaskStatus;
    assignee_id?: number; assignee_ids?: number[];
    priority?: TaskPriority;
    due_date?: string; description?: string;
  }) =>
    apiClient.request(`/work/production/deliverables/${deliverableId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateTask: (id: number, data: Partial<{
    title: string; type: string; status: TaskStatus;
    assignee_id: number | null; assignee_ids: number[];
    priority: TaskPriority;
    due_date: string | null; description: string;
    status_reason: string | null;
  }>) =>
    apiClient.request(`/work/production/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteTask: (id: number) =>
    apiClient.request(`/work/production/tasks/${id}`, { method: 'DELETE' }),

  acceptTask: (id: number, startDate: string) =>
    apiClient.request<{ data: ProdTask }>(`/work/production/tasks/${id}/accept`, {
      method: 'POST',
      body: JSON.stringify({ start_date: startDate }),
    }),

  rejectTask: (id: number, reason: string) =>
    apiClient.request<{ data: ProdTask }>(`/work/production/tasks/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  // Subtasks
  createSubtask: (taskId: number, data: { title: string; sort_order?: number; assignee_id?: number | null }) =>
    apiClient.request(`/work/production/tasks/${taskId}/subtasks`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateSubtask: (id: number, data: Partial<{ title: string; completed: boolean; sort_order: number; assignee_id: number | null }>) =>
    apiClient.request<UpdateSubtaskResponse>(`/work/production/subtasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  deleteSubtask: (id: number) =>
    apiClient.request(`/work/production/subtasks/${id}`, { method: 'DELETE' }),

  // Inbox
  getInbox: (params?: { status?: string; contract_id?: number; source?: string; month?: string; assignee_id?: number }) => {
    const q = new URLSearchParams();
    if (params?.status) q.append('status', params.status);
    if (params?.contract_id) q.append('contract_id', String(params.contract_id));
    if (params?.source) q.append('source', params.source);
    if (params?.month) q.append('month', params.month);
    if (params?.assignee_id) q.append('assignee_id', String(params.assignee_id));
    const qs = q.toString();
    return apiClient.request<{ data: InboxItem[]; summary?: InboxSummary }>(
      `/work/production/inbox${qs ? `?${qs}` : ''}`
    );
  },

  createInboxItem: (data: {
    crm_contract_id: number; title: string; type?: string;
    description?: string; source?: InboxSource; requested_by?: string; notes?: string;
    service_id?: number | null; priority?: string; due_date?: string;
  }) =>
    apiClient.request('/work/production/inbox', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  approveInbox: (id: number) =>
    apiClient.request(`/work/production/inbox/${id}/approve`, { method: 'PATCH' }),

  rejectInbox: (id: number, notes?: string) =>
    apiClient.request(`/work/production/inbox/${id}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ notes }),
    }),

  convertInbox: (id: number, data: {
    name?: string; type?: string; due_date?: string; assigned_team?: string; notes?: string; quota_consumed?: number;
    catalogue_id?: number;
    deliverable_template_id?: number;
    default_assignee_id?: number;
    default_due_date?: string;
    force_override?: boolean;
    override_reason?: string;
    group_overrides?: { group_index: number; assignee_id: number | null; due_date: string | null }[];
  }) =>
    apiClient.request(`/work/production/inbox/${id}/convert`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteInbox: (id: number) =>
    apiClient.request(`/work/production/inbox/${id}`, { method: 'DELETE' }),
};

// ─── Standalone Deliverable API ──────────────────────────────────────────────
// Flat list endpoint (bypasses the bundle wrapper) for cross-component use.

export const deliverableApi = {
  /** List deliverables for a contract (flat, no task groups nested) */
  list: (contractId: number, params?: { period_month?: string; type?: string; status?: string }) => {
    const q = new URLSearchParams({ contract_id: String(contractId) })
    if (params?.period_month) q.append('period_month', params.period_month)
    if (params?.type)         q.append('type', params.type)
    if (params?.status)       q.append('status', params.status)
    return apiClient.request<{ data: ProdDeliverable[] }>(
      `/work/production/deliverables?${q.toString()}`
    )
  },

  get: (id: number) =>
    apiClient.request<{ data: ProdDeliverable }>(`/work/production/deliverables/${id}`),

  update: (id: number, data: Partial<{
    name: string; type: DeliverableType; status: DeliverableStatus;
    due_date: string; assigned_team: string; notes: string;
    quota_consumed: number; sort_order: number;
  }>) =>
    apiClient.request(`/work/production/deliverables/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  delete: (id: number) =>
    apiClient.request(`/work/production/deliverables/${id}`, { method: 'DELETE' }),
};

// ─── Task Group API ──────────────────────────────────────────────────────────

export const taskGroupApi = {
  getGroups: (deliverableId: number) =>
    apiClient.request<{ data: ProdTaskGroup[] }>(
      `/work/production/deliverables/${deliverableId}/task-groups`
    ),

  createGroup: (deliverableId: number, data: {
    name: string; responsible_role?: string; due_date?: string; order_index?: number;
  }) =>
    apiClient.request(`/work/production/deliverables/${deliverableId}/task-groups`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateGroup: (groupId: number, data: Partial<{
    name: string; responsible_role: string; due_date: string;
    order_index: number; status: 'pending' | 'in_progress' | 'done';
  }>) =>
    apiClient.request(`/work/production/task-groups/${groupId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteGroup: (groupId: number) =>
    apiClient.request(`/work/production/task-groups/${groupId}`, { method: 'DELETE' }),

  createTask: (groupId: number, data: {
    title: string; type?: string; status?: TaskStatus;
    assignee_id?: number; priority?: TaskPriority;
    due_date?: string; description?: string;
  }) =>
    apiClient.request(`/work/production/task-groups/${groupId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateTask: (taskId: number, data: Partial<{
    title: string; type: string; status: TaskStatus;
    assignee_id: number | null; priority: TaskPriority;
    due_date: string | null; description: string;
  }>) =>
    apiClient.request(`/work/production/tasks/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteTask: (taskId: number) =>
    apiClient.request(`/work/production/tasks/${taskId}`, { method: 'DELETE' }),

  createSubtask: (taskId: number, data: {
    title: string; sort_order?: number; assignee_id?: number | null;
  }) =>
    apiClient.request(`/work/production/tasks/${taskId}/subtasks`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateSubtask: (id: number, data: Partial<{
    title: string; completed: boolean; sort_order: number; assignee_id: number | null;
  }>) =>
    apiClient.request<UpdateSubtaskResponse>(`/work/production/subtasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  deleteSubtask: (id: number) =>
    apiClient.request(`/work/production/subtasks/${id}`, { method: 'DELETE' }),
};

// ─── New types ───────────────────────────────────────────────────────────────

export interface TaskComment {
  id: number;
  prod_task_id: number;
  user_id: number;
  body: string;
  parent_id: number | null;
  author: { id: number; name: string; avatar: string | null };
  replies: TaskComment[];
  created_at: string;
  updated_at: string;
}

export interface TimeLogEntry {
  id: number;
  prod_task_id: number;
  user_id: number;
  minutes: number;
  note: string | null;
  logged_at: string;
  user: { id: number; name: string; avatar: string | null };
  created_at: string;
  updated_at: string;
}

export interface TimeLogSummary {
  logs: TimeLogEntry[];
  total_minutes: number;
  total_hours: number;
}

export interface TaskAttachment {
  id: number;
  filename: string;
  mime_type: string | null;
  size: number;
  url: string;
  content: string | null;      // populated for text/plain files; null for binary attachments
  is_client_note: boolean;
  uploader: { id: number; name: string; avatar: string | null };
  created_at: string;
}

export interface ProdMilestone {
  id: number;
  crm_contract_id: number;
  title: string;
  due_date: string | null;
  status: 'pending' | 'in_progress' | 'completed' | 'blocked';
  description: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ActivityLogEntry {
  id: number;
  user_id: number | null;
  user_name: string | null;
  user_role: string | null;
  action: string;
  model_type: string;
  model_id: number;
  model_label: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  source: string;
  ip_address: string | null;
  created_at: string;
  updated_at: string;
}

// ─── Comment API ─────────────────────────────────────────────────────────────

export const commentApi = {
  list: (taskId: number) =>
    apiClient.request<TaskComment[]>(`/work/production/tasks/${taskId}/comments`),

  create: (taskId: number, body: string, parentId?: number) =>
    apiClient.request<TaskComment>(`/work/production/tasks/${taskId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body, parent_id: parentId ?? null }),
    }),

  update: (id: number, body: string) =>
    apiClient.request<TaskComment>(`/work/production/comments/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ body }),
    }),

  destroy: (id: number) =>
    apiClient.request(`/work/production/comments/${id}`, { method: 'DELETE' }),
};

// ─── Time Log API ─────────────────────────────────────────────────────────────

export const timeLogApi = {
  list: (taskId: number) =>
    apiClient.request<TimeLogSummary>(`/work/production/tasks/${taskId}/time-logs`),

  create: (taskId: number, data: { minutes: number; note?: string; logged_at?: string }) =>
    apiClient.request<TimeLogEntry>(`/work/production/tasks/${taskId}/time-logs`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: number, data: { minutes: number; note?: string; logged_at?: string }) =>
    apiClient.request<TimeLogEntry>(`/work/production/time-logs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  destroy: (id: number) =>
    apiClient.request(`/work/production/time-logs/${id}`, { method: 'DELETE' }),
};

// ─── Attachment API ───────────────────────────────────────────────────────────

export const attachmentApi = {
  forDeliverable: (deliverableId: number) =>
    apiClient.request<TaskAttachment[]>(`/work/production/deliverables/${deliverableId}/attachments`),

  forTask: (taskId: number) =>
    apiClient.request<TaskAttachment[]>(`/work/production/tasks/${taskId}/attachments`),

  uploadForDeliverable: async (deliverableId: number, file: File): Promise<TaskAttachment> => {
    const form = new FormData();
    form.append('file', file);
    const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || ''}/api/work/production/deliverables/${deliverableId}/attachments`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: form,
      }
    );
    if (!res.ok) throw new Error('Upload failed');
    return res.json();
  },

  uploadForTask: async (taskId: number, file: File): Promise<TaskAttachment> => {
    const form = new FormData();
    form.append('file', file);
    const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || ''}/api/work/production/tasks/${taskId}/attachments`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: form,
      }
    );
    if (!res.ok) throw new Error('Upload failed');
    return res.json();
  },

  destroy: (id: number) =>
    apiClient.request(`/work/production/attachments/${id}`, { method: 'DELETE' }),

  downloadUrl: (id: number) =>
    `${process.env.NEXT_PUBLIC_API_URL || ''}/api/work/production/attachments/${id}/download`,
};

// ─── Milestone API ────────────────────────────────────────────────────────────

export const milestoneApi = {
  list: (contractId: number, params?: { month?: string }) => {
    const q = new URLSearchParams();
    if (params?.month) q.append('month', params.month);
    const qs = q.toString();
    return apiClient.request<ProdMilestone[]>(
      `/work/production/contracts/${contractId}/milestones${qs ? `?${qs}` : ''}`
    );
  },

  create: (contractId: number, data: {
    title: string;
    due_date?: string;
    status?: ProdMilestone['status'];
    description?: string;
    sort_order?: number;
  }) =>
    apiClient.request<ProdMilestone>(`/work/production/contracts/${contractId}/milestones`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: number, data: Partial<{
    title: string;
    due_date: string | null;
    status: ProdMilestone['status'];
    description: string;
    sort_order: number;
  }>) =>
    apiClient.request<ProdMilestone>(`/work/production/milestones/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  destroy: (id: number) =>
    apiClient.request(`/work/production/milestones/${id}`, { method: 'DELETE' }),

  reorder: (contractId: number, items: { id: number; sort_order: number }[]) =>
    apiClient.request(`/work/production/contracts/${contractId}/milestones/reorder`, {
      method: 'PATCH',
      body: JSON.stringify({ items }),
    }),
};

// ─── Activity Log API ─────────────────────────────────────────────────────────

export const activityLogApi = {
  /** Get all logs for a specific model (e.g. type='CrmContract', id=5) */
  forModel: (type: string, id: number) =>
    apiClient.request<ActivityLogEntry[]>(`/work/activity-logs/${type}/${id}`),

  /** Get filtered activity log (paginated) */
  list: (params?: { model_type?: string; model_id?: number; action?: string; user_id?: number }) => {
    const q = new URLSearchParams();
    if (params?.model_type) q.append('model_type', params.model_type);
    if (params?.model_id) q.append('model_id', String(params.model_id));
    if (params?.action) q.append('action', params.action);
    if (params?.user_id) q.append('user_id', String(params.user_id));
    const qs = q.toString();
    return apiClient.request<{ data: ActivityLogEntry[] }>(
      `/work/activity-logs${qs ? `?${qs}` : ''}`
    );
  },
};

// ─── Deliverable Month Grouping Utilities ────────────────────────────────────

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

export const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

/**
 * Extracts pure date-only month key (YYYY-MM) from dueDate without timezone offset.
 * Example: "2026-10-03" -> "2026-10"
 * Returns "unscheduled" if dueDate is null/empty.
 */
export function getDeliverableMonthKey(dueDate: string | null | undefined): string {
  if (!dueDate) return "unscheduled";
  const s = String(dueDate).slice(0, 10);
  const match = s.match(/^(\d{4})-(\d{2})/);
  if (!match) return "unscheduled";
  return `${match[1]}-${match[2]}`;
}

export interface ResolvedMonthInfo {
  key: string;       // "2026-10" or "unscheduled"
  year: number;
  month: number;
  label: string;     // "October 2026" or "Unscheduled"
  shortLabel: string;// "Oct '26" or "Unscheduled"
  isCurrent: boolean;
  totalDeliverables: number;
  doneDeliverables: number;
  totalTasks: number;
  doneTasks: number;
  overdueTasks: number;
}

/**
 * Resolves all distinct deliverable months for a bundle based purely on deliverable dueDate.
 * If backend provided `b.deliverable_months`, uses that.
 * Otherwise inspects `b.deliverables`.
 */
export function getBundleDeliverableMonths(
  b: ProductionBundle,
  currentYear: number,
  currentMonth: number
): ResolvedMonthInfo[] {
  if (b.deliverable_months && b.deliverable_months.length > 0) {
    return b.deliverable_months.map(m => ({
      key: m.month_key,
      year: m.year,
      month: m.month,
      label: m.label,
      shortLabel: m.short_label,
      isCurrent: m.year === currentYear && m.month === currentMonth,
      totalDeliverables: m.total_deliverables,
      doneDeliverables: m.done_deliverables,
      totalTasks: m.total_tasks,
      doneTasks: m.done_tasks,
      overdueTasks: m.overdue_tasks,
    }));
  }

  // Fallback if deliverables array is present locally
  if (b.deliverables && b.deliverables.length > 0) {
    const map = new Map<string, ResolvedMonthInfo>();
    for (const d of b.deliverables) {
      const key = getDeliverableMonthKey(d.due_date);
      if (!map.has(key)) {
        if (key === "unscheduled") {
          map.set(key, {
            key,
            year: 9999,
            month: 99,
            label: "Unscheduled",
            shortLabel: "Unscheduled",
            isCurrent: false,
            totalDeliverables: 0,
            doneDeliverables: 0,
            totalTasks: 0,
            doneTasks: 0,
            overdueTasks: 0,
          });
        } else {
          const [yStr, mStr] = key.split("-");
          const y = parseInt(yStr, 10);
          const m = parseInt(mStr, 10);
          const mIdx = Math.max(0, Math.min(11, m - 1));
          map.set(key, {
            key,
            year: y,
            month: m,
            label: `${MONTH_NAMES[mIdx]} ${y}`,
            shortLabel: `${SHORT_MONTHS[mIdx]} '${String(y).slice(-2)}`,
            isCurrent: y === currentYear && m === currentMonth,
            totalDeliverables: 0,
            doneDeliverables: 0,
            totalTasks: 0,
            doneTasks: 0,
            overdueTasks: 0,
          });
        }
      }
      const item = map.get(key)!;
      item.totalDeliverables++;
      if (d.status === "completed" || d.status === "done") {
        item.doneDeliverables++;
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.key === "unscheduled") return 1;
      if (b.key === "unscheduled") return -1;
      return b.key.localeCompare(a.key);
    });
  }

  return [];
}
