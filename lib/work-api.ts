import { apiClient } from './api-client';

// Work API for My Day
export const workApi = {
  // Get all My Day data (tasks, events, stats)
  getMyDay: async () => {
    return await apiClient.request('/work/myday');
  },

  // Get today's tasks
  getTasks: async () => {
    return await apiClient.request('/work/myday/tasks');
  },

  // Get all work tasks
  getAllTasks: async (params?: {
    status?: string;
    priority?: string;
    project?: string;
    assignee?: string;
    date_from?: string;
    date_to?: string;
    search?: string;
  }) => {
    const queryParams = new URLSearchParams();
    if (params?.status) queryParams.append('status', params.status);
    if (params?.priority) queryParams.append('priority', params.priority);
    if (params?.project) queryParams.append('project', params.project);
    if (params?.assignee) queryParams.append('assignee', params.assignee);
    if (params?.date_from) queryParams.append('date_from', params.date_from);
    if (params?.date_to) queryParams.append('date_to', params.date_to);
    if (params?.search) queryParams.append('search', params.search);

    const query = queryParams.toString();
    return await apiClient.request(`/work/tasks${query ? `?${query}` : ''}`);
  },

  // Create a work task
  createWorkTask: async (data: {
    title: string; description?: string; project_id?: number; project?: string;
    client?: string; priority?: string; status?: string; task_type?: string;
    due_date?: string; assigned_to?: number; assigned_to_name?: string;
  }) => {
    return await apiClient.request('/work/tasks', { method: 'POST', body: JSON.stringify(data) });
  },

  // Update a work task
  updateWorkTask: async (id: number, data: Partial<{
    title: string; description: string; priority: string; status: string;
    progress: number; due_date: string; task_type: string; user_id: number;
    assigned_to: number; assigned_to_name: string;
  }>) => {
    return await apiClient.request(`/work/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  },

  // Delete a work task
  deleteWorkTask: async (id: number) => {
    return await apiClient.request(`/work/tasks/${id}`, { method: 'DELETE' });
  },

  // Add a subtask to a task
  addSubtask: async (taskId: number, data: {
    title: string; priority?: string; due_date?: string; assigned_to?: number;
  }) => {
    return await apiClient.request(`/work/tasks/${taskId}/subtasks`, {
      method: 'POST', body: JSON.stringify(data),
    });
  },

  // Update a subtask (toggle done, change status, etc.)
  updateSubtask: async (taskId: number, subId: number, data: {
    title?: string; status?: string; priority?: string; due_date?: string; progress?: number;
  }) => {
    return await apiClient.request(`/work/tasks/${taskId}/subtasks/${subId}`, {
      method: 'PATCH', body: JSON.stringify(data),
    });
  },

  // Get today's events
  getEvents: async () => {
    return await apiClient.request('/work/myday/events');
  },

  // Create a new event
  createEvent: async (data: {
    title: string;
    description?: string;
    type: 'meeting' | 'review' | 'planning' | 'training' | 'other';
    event_date: string;
    start_time: string;
    end_time?: string;
    location?: string;
  }) => {
    return await apiClient.request('/work/myday/events', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Update event
  updateEvent: async (id: number, data: {
    title?: string;
    description?: string;
    type?: 'meeting' | 'review' | 'planning' | 'training' | 'other';
    event_date?: string;
    start_time?: string;
    end_time?: string;
    location?: string;
  }) => {
    return await apiClient.request(`/work/myday/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Delete event
  deleteEvent: async (id: number) => {
    return await apiClient.request(`/work/myday/events/${id}`, {
      method: 'DELETE',
    });
  },

  createTask: async (data: {
    title: string;
    description?: string;
    project?: string;
    client?: string;
    priority: 'high' | 'medium' | 'low';
    estimated_time?: number;
    due_date?: string;
    due_time?: string;
  }) => {
    let retries = 2;
    while (retries >= 0) {
      try {
        return await apiClient.request('/work/myday/tasks', {
          method: 'POST',
          body: JSON.stringify(data),
        });
      } catch (err: any) {
        if (retries > 0 && (err?.message?.includes('timed out') || err?.message?.includes('Failed to fetch') || err?.message?.includes('Server error'))) {
          retries--;
          await new Promise(r => setTimeout(r, 1000));
          continue;
        }
        throw err;
      }
    }
    throw new Error('Task creation failed after retries.');
  },

  // Update task
  updateTask: async (id: number, data: {
    title?: string;
    description?: string;
    project?: string;
    client?: string;
    priority?: 'high' | 'medium' | 'low';
    status?: 'pending' | 'in-progress' | 'completed' | 'cancelled';
    estimated_time?: number;
    due_date?: string;
    due_time?: string;
  }) => {
    return await apiClient.request(`/work/myday/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Delete task
  deleteTask: async (id: number) => {
    return await apiClient.request(`/work/myday/tasks/${id}`, {
      method: 'DELETE',
    });
  },

  // Toggle task completion
  toggleTask: async (id: number) => {
    return await apiClient.request(`/work/myday/tasks/${id}/toggle`, {
      method: 'PATCH',
    });
  },

  // ── Task Templates (user) ──────────────────────────────────────
  // Get templates available to the current user (admin/dept + personal)
  getTemplates: async () => {
    return await apiClient.request('/work/task-templates');
  },

  // Create a personal template
  createTemplate: async (data: {
    name: string;
    description?: string;
    tasks: Array<{ title: string; priority?: string; estimated_time?: number; description?: string }>;
  }) => {
    return await apiClient.request('/work/task-templates', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Update own personal template
  updateTemplate: async (id: number, data: {
    name?: string;
    description?: string;
    tasks?: Array<{ title: string; priority?: string; estimated_time?: number; description?: string }>;
  }) => {
    return await apiClient.request(`/work/task-templates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Delete own personal template
  deleteTemplate: async (id: number) => {
    return await apiClient.request(`/work/task-templates/${id}`, {
      method: 'DELETE',
    });
  },

  // Apply a template — creates tasks for today from template items
  applyTemplate: async (id: number) => {
    return await apiClient.request(`/work/task-templates/${id}/apply`, {
      method: 'POST',
    });
  },

  // Get upcoming events that the user has not yet RSVP'd to
  getPendingRsvps: async () => {
    return await apiClient.request('/work/events/pending-rsvps');
  },

  // Submit RSVP response for a scheduled event
  rsvpEvent: async (id: number, response: 'accepted' | 'declined') => {
    return await apiClient.request(`/work/events/${id}/rsvp`, {
      method: 'POST',
      body: JSON.stringify({ response }),
    });
  },

  // ── Recycle Bin ──────────────────────────────────────────────────────────
  getRecycleBin: async (): Promise<any[]> => {
    return await apiClient.request('/work/recycle-bin');
  },

  restoreFromBin: async (type: string, id: number) => {
    return await apiClient.request(`/work/recycle-bin/${type}/${id}/restore`, {
      method: 'POST',
    });
  },

  purgeFromBin: async (type: string, id: number) => {
    return await apiClient.request(`/work/recycle-bin/${type}/${id}`, {
      method: 'DELETE',
    });
  },

  // ── Activity / Audit Log ─────────────────────────────────────────────────
  getActivityLogs: async (params?: {
    created_from?: string;
    created_to?: string;
    model_type?: string;
    model_id?: number;
    action?: string;
    source?: string;
    user_id?: number;
    per_page?: number;
    page?: number;
  }) => {
    const q = new URLSearchParams();
    if (params?.created_from) q.append('created_from', params.created_from);
    if (params?.created_to)   q.append('created_to',   params.created_to);
    if (params?.model_type) q.append('model_type', params.model_type);
    if (params?.model_id)   q.append('model_id',   String(params.model_id));
    if (params?.action)     q.append('action',      params.action);
    if (params?.source)     q.append('source',      params.source);
    if (params?.user_id)    q.append('user_id',     String(params.user_id));
    if (params?.per_page)   q.append('per_page',    String(params.per_page));
    if (params?.page)       q.append('page',        String(params.page));
    const qs = q.toString();
    return await apiClient.request(`/work/activity-logs${qs ? `?${qs}` : ''}`);
  },

  getModelHistory: async (type: string, id: number): Promise<any[]> => {
    return await apiClient.request(`/work/activity-logs/${type}/${id}`);
  },

  // Get all active team members for task assignment (no admin role required)
  getTeamMembers: async (): Promise<{ success: boolean; data: Array<{ id: number; name: string; email: string }> }> => {
    return await apiClient.request('/work/team-members');
  },

  // ── Operations Reports ───────────────────────────────────────────────────
  getOperationsReport: async () => {
    return await apiClient.request('/reports/operations');
  },
};

// ── Work Contracts API (production contracts, previously projectsApi) ────────
export const workContractsApi = {
  // List CRM contracts available for project creation (active/pending/draft)
  getCrmContracts: async (): Promise<{ data: Array<{
    id: number; title: string; client_name: string; crm_client_id: number | null;
    company_name: string; contact_name: string | null; email: string | null;
    value: number; currency: string; contract_type: string; status: string;
    start_date: string | null; end_date: string | null; service: string | null;
  }> }> => {
    return await apiClient.request('/work/projects/crm-contracts');
  },

  // List all projects with optional filters
  getProjects: async (params?: {
    status?: string;
    type?: string;
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.append('status', params.status);
    if (params?.type) qs.append('type', params.type);
    if (params?.search) qs.append('search', params.search);
    const query = qs.toString();
    return await apiClient.request(`/work/projects${query ? `?${query}` : ''}`);
  },

  // Get single project
  getProject: async (id: number) => {
    return await apiClient.request(`/work/projects/${id}`);
  },

  // Create project
  createProject: async (data: {
    name: string;
    description?: string;
    type: 'monthly' | 'one-time';
    monthly_revenue?: number;
    contract_start?: string;
    contract_end?: string;
    total_budget?: number;
    status?: string;
    crm_client_id?: number;
    team_member_ids?: number[];
  }) => {
    return await apiClient.request('/work/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Update project
  updateProject: async (id: number, data: {
    name?: string;
    description?: string;
    type?: 'monthly' | 'one-time';
    monthly_revenue?: number;
    contract_start?: string;
    contract_end?: string;
    total_budget?: number;
    spent?: number;
    status?: string;
    crm_client_id?: number;
    team_member_ids?: number[];
  }) => {
    return await apiClient.request(`/work/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Delete project
  deleteProject: async (id: number) => {
    return await apiClient.request(`/work/projects/${id}`, {
      method: 'DELETE',
    });
  },

  // Get project tasks
  getProjectTasks: async (id: number) => {
    return await apiClient.request(`/work/projects/${id}/tasks`);
  },

  // Add task to project
  addTask: async (projectId: number, data: {
    title: string;
    description?: string;
    task_type?: 'design' | 'video' | 'poster' | 'content' | 'social-media';
    priority: 'high' | 'medium' | 'low';
    due_date?: string;
    user_id?: number;
    assigned_to_name?: string;
    estimated_time?: number;
  }) => {
    return await apiClient.request(`/work/projects/${projectId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Update project task
  updateTask: async (projectId: number, taskId: number, data: {
    title?: string;
    task_type?: string;
    priority?: string;
    status?: string;
    progress?: number;
    revisions?: number;
    due_date?: string;
    user_id?: number;
    assigned_to_name?: string;
  }) => {
    return await apiClient.request(`/work/projects/${projectId}/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  // Generate a client portal invite (magic-link + Telegram deep-link)
  generateClientInvite: async (crmClientId: number): Promise<{
    success: boolean;
    token: string;
    portal_url: string;
    telegram_deep_link?: string;
    expires_at: string;
    client: {
      id: number;
      company_name: string;
      contact_name: string | null;
      email: string | null;
      has_account: boolean;
      telegram_chat_id: string | null;
    };
  }> => {
    return await apiClient.request(`/work/crm-clients/${crmClientId}/generate-invite`, {
      method: 'POST',
    });
  },

  // Reset (or create) a client's login username + password
  resetClientPassword: async (
    crmClientId: number,
    payload?: { password?: string; email?: string; name?: string }
  ): Promise<{
    success: boolean;
    message: string;
    username: string;
    plain_password: string;
    user_id: number;
    note: string;
  }> => {
    return await apiClient.request(`/work/crm-clients/${crmClientId}/reset-password`, {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    });
  },
};

// Backward-compat alias — migrate callers gradually, then remove
export const projectsApi = workContractsApi

// ── Client Portal API ─────────────────────────────────────────────────────
// Used by the client-facing portal pages (no internal auth required for auth endpoint)
export const clientPortalApi = {
  // Exchange a magic-link token for a Sanctum access token
  login: async (token: string) => {
    return await apiClient.request('/client-portal/auth', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  },

  // Validate token without logging in (preview client name)
  info: async (token: string) => {
    return await apiClient.request(`/client-portal/info?token=${encodeURIComponent(token)}`);
  },

  // Get authenticated client's profile + projects (requires Bearer token)
  me: async () => {
    return await apiClient.request('/client-portal/me');
  },

  // Submit a service/work request from the client portal → goes to prod_request_inbox
  submitRequest: async (data: {
    crm_contract_id: number;
    title: string;
    description?: string;
    type?: string;
    priority?: 'low' | 'medium' | 'high';
    due_date?: string;
  }) => {
    return await apiClient.request('/client-portal/request', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};
export const approvalsApi = {
  // Get active/pending CRM contracts for the submission dropdown
  getActiveContracts: async () => {
    return await apiClient.request('/work/active-contracts');
  },

  // List approvals with optional filters
  getApprovals: async (params?: {
    status?: string;
    priority?: string;
    type?: string;
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.append('status', params.status);
    if (params?.priority) qs.append('priority', params.priority);
    if (params?.type) qs.append('type', params.type);
    if (params?.search) qs.append('search', params.search);
    const query = qs.toString();
    return await apiClient.request(`/work/approvals${query ? `?${query}` : ''}`);
  },

  // Get single approval
  getApproval: async (id: number) => {
    return await apiClient.request(`/work/approvals/${id}`);
  },

  // Submit new approval request
  submitApproval: async (data: {
    task_id?: number;
    prod_task_id?: number;
    prod_deliverable_id?: number;
    project_id?: number;
    contract_id?: number;
    type: string;
    title: string;
    description?: string;
    project_name?: string;
    client_name?: string;
    priority?: string;
    due_date?: string;
    files?: string[];
  }) => {
    return await apiClient.request('/work/approvals', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Approve
  approve: async (id: number) => {
    return await apiClient.request(`/work/approvals/${id}/approve`, {
      method: 'POST',
    });
  },

  // Reject
  reject: async (id: number, feedback?: string) => {
    return await apiClient.request(`/work/approvals/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ feedback }),
    });
  },

  // Request revision
  requestRevision: async (id: number, feedback: string) => {
    return await apiClient.request(`/work/approvals/${id}/revision`, {
      method: 'POST',
      body: JSON.stringify({ feedback }),
    });
  },

  // Resubmit after revision
  resubmit: async (id: number, files?: string[]) => {
    return await apiClient.request(`/work/approvals/${id}/resubmit`, {
      method: 'POST',
      body: JSON.stringify({ files }),
    });
  },

  // Delete approval
  deleteApproval: async (id: number) => {
    return await apiClient.request(`/work/approvals/${id}`, {
      method: 'DELETE',
    });
  },
};
