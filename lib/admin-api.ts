import { apiClient } from './api-client';

// Users API
export const usersApi = {
  // Get all users with optional filters
  getAll: async (params?: {
    search?: string;
    status?: 'active' | 'inactive';
    department?: string;
    role?: string;
    per_page?: number;
    include_all?: boolean;
  }) => {
    const queryParams = new URLSearchParams();
    if (params?.search) queryParams.append('search', params.search);
    if (params?.status) queryParams.append('status', params.status);
    if (params?.department) queryParams.append('department', params.department);
    if (params?.role) queryParams.append('role', params.role);
    if (params?.per_page) queryParams.append('per_page', String(params.per_page));
    if (params?.include_all) queryParams.append('include_all', '1');
    
    const query = queryParams.toString();
    return await apiClient.request(`/admin/users${query ? `?${query}` : ''}`);
  },

  // Get user by ID
  getById: async (id: number) => {
    return await apiClient.request(`/admin/users/${id}`);
  },

  // Create new user
  create: async (data: {
    name: string;
    email: string;
    password: string;
    employee_id?: string;
    phone?: string;
    gender?: 'male' | 'female' | 'other';
    address?: string;
    national_id?: string;
    emergency_contact_name?: string;
    emergency_contact_phone?: string;
    date_of_birth?: string;
    position?: string;
    position_id?: number;
    department?: string;
    department_id?: number;
    hire_date?: string;
    work_type?: string;
    work_hours_per_day?: number;
    work_start_time?: string;
    work_end_time?: string;
    shift_type?: 'morning' | 'afternoon' | 'flexible' | 'custom' | null;
    work_schedule?: Record<string, { start: string; end: string; enabled: boolean }> | null;
    work_location?: string;
    contract_type?: string;
    contract_start_date?: string;
    contract_end_date?: string;
    salary?: number;
    salary_currency?: string;
    salary_period?: string;
    notes?: string;
    roles?: number[];
  }) => {
    return await apiClient.request('/admin/users', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Update user
  update: async (id: number, data: {
    name?: string;
    email?: string;
    password?: string;
    employee_id?: string;
    phone?: string;
    gender?: 'male' | 'female' | 'other';
    address?: string;
    national_id?: string;
    emergency_contact_name?: string;
    emergency_contact_phone?: string;
    date_of_birth?: string;
    position?: string;
    position_id?: number | null;
    department?: string;
    department_id?: number | null;
    is_active?: boolean;
    hire_date?: string;
    work_type?: string;
    work_hours_per_day?: number;
    work_start_time?: string;
    work_end_time?: string;
    shift_type?: 'morning' | 'afternoon' | 'flexible' | 'custom' | null;
    work_schedule?: Record<string, { start: string; end: string; enabled: boolean }> | null;
    work_location?: string;
    contract_type?: string;
    contract_start_date?: string;
    contract_end_date?: string;
    salary?: number | null;
    salary_currency?: string;
    salary_period?: string;
    notes?: string;
    roles?: number[];
  }) => {
    return await apiClient.request(`/admin/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Delete user
  delete: async (id: number) => {
    return await apiClient.request(`/admin/users/${id}`, {
      method: 'DELETE',
    });
  },

  // Assign roles to user
  assignRoles: async (id: number, roleIds: number[]) => {
    return await apiClient.request(`/admin/users/${id}/roles`, {
      method: 'POST',
      body: JSON.stringify({ roles: roleIds }),
    });
  },

  // Get user statistics
  getStats: async () => {
    return await apiClient.request('/admin/users/stats');
  },

  // Bulk actions on users
  bulkAction: async (action: 'delete' | 'activate' | 'deactivate' | 'assign_role', userIds: number[], roleId?: number) => {
    return await apiClient.request('/admin/users/bulk-action', {
      method: 'POST',
      body: JSON.stringify({ 
        action, 
        user_ids: userIds,
        role_id: roleId 
      }),
    });
  },

  // Export users to CSV
  exportCsv: async (params?: {
    search?: string;
    status?: 'active' | 'inactive';
    department?: string;
    role?: string;
  }) => {
    const queryParams = new URLSearchParams();
    if (params?.search) queryParams.append('search', params.search);
    if (params?.status) queryParams.append('status', params.status);
    if (params?.department) queryParams.append('department', params.department);
    if (params?.role) queryParams.append('role', params.role);
    
    const query = queryParams.toString();
    const { API_URL } = await import('./config');
    const response = await fetch(`${API_URL}/api/admin/users/export-csv${query ? `?${query}` : ''}`, {
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
      },
    });
    
    if (!response.ok) {
      throw new Error('Failed to export CSV');
    }
    
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `users_export_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },
};

// Roles API
export const rolesApi = {
  // Get all roles
  getAll: async () => {
    return await apiClient.request('/admin/roles');
  },

  // Get role by ID
  getById: async (id: number) => {
    return await apiClient.request(`/admin/roles/${id}`);
  },

  // Create new role  
  create: async (data: {
    name: string;
    description?: string;
    permissions?: number[];
    department_id?: number | null;
  }) => {
    return await apiClient.request('/admin/roles', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Update role
  update: async (id: number, data: {
    name?: string;
    description?: string;
    permissions?: number[];
    is_active?: boolean;
    department_id?: number | null;
  }) => {
    return await apiClient.request(`/admin/roles/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Delete role
  delete: async (id: number) => {
    return await apiClient.request(`/admin/roles/${id}`, {
      method: 'DELETE',
    });
  },

  // Assign permissions to role
  assignPermissions: async (id: number, permissionIds: number[]) => {
    return await apiClient.request(`/admin/roles/${id}/permissions`, {
      method: 'POST',
      body: JSON.stringify({ permissions: permissionIds }),
    });
  },

  // Duplicate role
  duplicate: async (id: number) => {
    return await apiClient.request(`/admin/roles/${id}/duplicate`, {
      method: 'POST',
    });
  },
};

// Permissions API
export const permissionsApi = {
  // Get all permissions grouped by module
  getGrouped: async () => {
    return await apiClient.request('/admin/permissions');
  },

  // Get all permissions (flat list)
  getAll: async () => {
    return await apiClient.request('/admin/permissions/all');
  },

  // Get permission by ID
  getById: async (id: number) => {
    return await apiClient.request(`/admin/permissions/${id}`);
  },

  // Create new permission
  create: async (data: {
    name: string;
    module: string;
    description?: string;
  }) => {
    return await apiClient.request('/admin/permissions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Update permission
  update: async (id: number, data: {
    name?: string;
    module?: string;
    description?: string;
  }) => {
    return await apiClient.request(`/admin/permissions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Delete permission
  delete: async (id: number) => {
    return await apiClient.request(`/admin/permissions/${id}`, {
      method: 'DELETE',
    });
  },

  // Get list of modules
  getModules: async () => {
    return await apiClient.request('/admin/permissions/modules');
  },

  // Sync permissions
  sync: async (permissions: Array<{
    name: string;
    slug: string;
    module: string;
    description?: string;
  }>) => {
    return await apiClient.request('/admin/permissions/sync', {
      method: 'POST',
      body: JSON.stringify({ permissions }),
    });
  },
};

// ─── Org Chart ──────────────────────────────────────────────────────────────
export interface OrgStaffMember {
  id: number;
  name: string;
  email: string;
  position: string | null;
  avatar: string | null;
  is_active: boolean;
  hire_date: string | null;
}

export interface OrgDepartment {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  color: string | null;
  code: string | null;
  users_count: number;
  manager: OrgStaffMember | null;
  staff: OrgStaffMember[];
}

export const orgApi = {
  getOrgChart: async (): Promise<{ success: boolean; data: OrgDepartment[] }> => {
    return await apiClient.request('/admin/departments/org-chart');
  },
};

// Departments API
export const departmentsApi = {
  // Get all departments
  getAll: async (params?: {
    search?: string;
    status?: 'active' | 'inactive';
  }) => {
    const queryParams = new URLSearchParams();
    if (params?.search) queryParams.append('search', params.search);
    if (params?.status) queryParams.append('status', params.status);
    
    const query = queryParams.toString();
    return await apiClient.request(`/admin/departments${query ? `?${query}` : ''}`);
  },

  // Get department by ID
  getById: async (id: number) => {
    return await apiClient.request(`/admin/departments/${id}`);
  },

  // Create new department
  create: async (data: {
    name: string;
    description?: string;
    manager_id?: number;
    color?: string;
    code?: string;
  }) => {
    return await apiClient.request('/admin/departments', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Update department
  update: async (id: number, data: {
    name?: string;
    description?: string;
    manager_id?: number | null;
    color?: string;
    code?: string;
    is_active?: boolean;
  }) => {
    return await apiClient.request(`/admin/departments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Delete department
  delete: async (id: number) => {
    return await apiClient.request(`/admin/departments/${id}`, {
      method: 'DELETE',
    });
  },
};

// Positions API
export const positionsApi = {
  getAll: async (params?: { search?: string; department_id?: number; is_active?: boolean }) => {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.department_id) q.append('department_id', String(params.department_id));
    if (params?.is_active !== undefined) q.append('is_active', String(params.is_active));
    return await apiClient.request(`/admin/positions${q.toString() ? `?${q}` : ''}`);
  },
  create: async (data: { name: string; department_id?: number; description?: string; level?: string; is_active?: boolean }) => {
    return await apiClient.request('/admin/positions', { method: 'POST', body: JSON.stringify(data) });
  },
  update: async (id: number, data: { name?: string; department_id?: number | null; description?: string; level?: string; is_active?: boolean }) => {
    return await apiClient.request(`/admin/positions/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  },
  delete: async (id: number) => {
    return await apiClient.request(`/admin/positions/${id}`, { method: 'DELETE' });
  },
};

// Services API
export const servicesApi = {
  getAll: async (params?: {
    search?: string;
    status?: 'active' | 'inactive';
    category?: string;
  }) => {
    const queryParams = new URLSearchParams();
    if (params?.search) queryParams.append('search', params.search);
    if (params?.status) queryParams.append('status', params.status);
    if (params?.category) queryParams.append('category', params.category);

    const query = queryParams.toString();
    return await apiClient.request(`/admin/services${query ? `?${query}` : ''}`);
  },

  getById: async (id: number) => {
    return await apiClient.request(`/admin/services/${id}`);
  },

  create: async (data: {
    name: string;
    category: string;
    description?: string;
    pricing_type: 'monthly' | 'project';
    pricing_amount: number;
    deliverables?: string[];
    is_active?: boolean;
  }) => {
    return await apiClient.request('/admin/services', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: number, data: {
    name?: string;
    category?: string;
    description?: string;
    pricing_type?: 'monthly' | 'project';
    pricing_amount?: number;
    deliverables?: string[];
    is_active?: boolean;
  }) => {
    return await apiClient.request(`/admin/services/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: number) => {
    return await apiClient.request(`/admin/services/${id}`, {
      method: 'DELETE',
    });
  },
};

// Service packages API
export const servicePackagesApi = {
  getAll: async (params?: {
    search?: string;
    status?: 'active' | 'inactive';
  }) => {
    const queryParams = new URLSearchParams();
    if (params?.search) queryParams.append('search', params.search);
    if (params?.status) queryParams.append('status', params.status);

    const query = queryParams.toString();
    return await apiClient.request(`/admin/service-packages${query ? `?${query}` : ''}`);
  },

  getById: async (id: number) => {
    return await apiClient.request(`/admin/service-packages/${id}`);
  },

  create: async (data: {
    name: string;
    description?: string;
    price: number;
    duration: 'monthly' | 'project';
    discount?: number;
    is_popular?: boolean;
    is_active?: boolean;
    service_ids?: number[];
    service_quantities?: Record<number, number>;
    quota_config?: Record<string, number>;
    monthly_credits?: number;
    topup_rate?: number;
    credit_rollover?: boolean;
  }) => {
    return await apiClient.request('/admin/service-packages', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: number, data: {
    name?: string;
    description?: string;
    price?: number;
    duration?: 'monthly' | 'project';
    discount?: number;
    is_popular?: boolean;
    is_active?: boolean;
    service_ids?: number[];
    service_quantities?: Record<number, number>;
    quota_config?: Record<string, number>;
    monthly_credits?: number;
    topup_rate?: number;
    credit_rollover?: boolean;
  }) => {
    return await apiClient.request(`/admin/service-packages/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: number) => {
    return await apiClient.request(`/admin/service-packages/${id}`, {
      method: 'DELETE',
    });
  },
};

// ─── Service Request Fields ───────────────────────────────────────────────────

export type RequestFieldType = 'text' | 'textarea' | 'number' | 'select' | 'multiselect';

export interface ServiceRequestField {
  id: number;
  category: string;
  /** Null = applies to all services in this category; non-null = specific service only */
  service_id: number | null;
  service_name?: string | null;
  field_key: string;
  label: string;
  field_type: RequestFieldType;
  options: string[] | null;
  placeholder: string | null;
  sort_order: number;
  is_active: boolean;
}

export const serviceRequestFieldsApi = {
  getAll: async (category?: string) => {
    const q = category ? `?category=${encodeURIComponent(category)}` : '';
    return await apiClient.request(`/admin/service-request-fields${q}`);
  },

  create: async (data: {
    category: string;
    service_id?: number | null;
    field_key: string;
    label: string;
    field_type: RequestFieldType;
    options?: string[] | null;
    placeholder?: string | null;
    sort_order?: number;
    is_active?: boolean;
  }) => {
    return await apiClient.request('/admin/service-request-fields', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: number, data: Partial<Omit<ServiceRequestField, 'id'>>) => {
    return await apiClient.request(`/admin/service-request-fields/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: number) => {
    return await apiClient.request(`/admin/service-request-fields/${id}`, {
      method: 'DELETE',
    });
  },

  reorder: async (items: Array<{ id: number; sort_order: number }>) => {
    return await apiClient.request('/admin/service-request-fields/reorder', {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
  },

  seedDefaults: async () => {
    return await apiClient.request('/admin/service-request-fields/seed', {
      method: 'POST',
    });
  },

  exportCsv: async () => {
    return await apiClient.request('/admin/service-request-fields/export', {
      method: 'GET',
      headers: { 'Accept': 'text/csv' },
    });
  },

  importCsv: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return await apiClient.request('/admin/service-request-fields/import', {
      method: 'POST',
      body: formData,
      headers: {}, // Let browser set Content-Type for FormData
    });
  },
};

// ─── Service Categories ───────────────────────────────────────────────────────

export interface ServiceCategory {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  colour: string;
  icon: string;
  is_active: boolean;
  sort_order: number;
  /** Default minimum calendar days for deliverables in this category. Enforced in request forms. */
  delivery_days: number | null;
  request_fields_count?: number;
  services_count?: number;
}

export const serviceCategoriesApi = {
  getList: async (activeOnly = false) =>
    apiClient.request(`/admin/service-categories${activeOnly ? '?active_only=1' : ''}`),

  getPublic: async () =>
    apiClient.request('/service-categories'),

  create: async (data: Partial<Omit<ServiceCategory, 'id'>>) =>
    apiClient.request('/admin/service-categories', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: async (id: number, data: Partial<Omit<ServiceCategory, 'id'>>) =>
    apiClient.request(`/admin/service-categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  delete: async (id: number) =>
    apiClient.request(`/admin/service-categories/${id}`, {
      method: 'DELETE',
    }),

  reorder: async (order: number[]) =>
    apiClient.request('/admin/service-categories/reorder', {
      method: 'POST',
      body: JSON.stringify({ order }),
    }),
};

// ─── Admin Dashboard ──────────────────────────────────────────────────────────

export interface DashboardData {
  kpis: {
    total: number;
    active: number;
    inactive: number;
    new_this_month: number;
    online?: number;
  };
  system_counts?: {
    total_users: number;
    staff_count: number;
    departments: number;
    positions: number;
    roles: number;
    services: number;
    service_packages: number;
  };
  contracts: {
    total: number;
    active: number;
    expiring_soon: number;
    expired: number;
  };
  by_department: { name: string; count: number }[];
  by_position:   { name: string; count: number }[];
  hires_per_month?: { month: string; hires: number }[];
  contract_types?: { type: string; count: number }[];
  expiring_contracts: {
    id: number;
    user_id: number;
    user_name: string;
    user_avatar: string | null;
    department: string;
    position: string;
    contract_type: string;
    label: string;
    end_date: string;
    days_remaining: number;
  }[];
  recent_hires?: {
    id: number;
    name: string;
    employee_id: string;
    avatar: string | null;
    department: string;
    position: string;
    hire_date: string;
    is_active: boolean;
  }[];
  recent_activity?: {
    id: number;
    user_name: string;
    user_role: string;
    action: string;
    model_type: string;
    model_label: string;
    created_at: string;
  }[];
  birthdays_today: {
    id: number;
    name: string;
    avatar: string | null;
    department: string;
    position: string;
  }[];
}

export const dashboardApi = {
  get: async (): Promise<{ success: boolean; data: DashboardData }> => {
    return await apiClient.request('/admin/dashboard');
  },
};

// ─── Contracts ────────────────────────────────────────────────────────────────

export interface Contract {
  id: number;
  user_id: number;
  contract_type: 'intern_weekly' | 'intern_probation' | 'staff_probation' | 'staff_fulltime' | 'staff_parttime';
  start_date: string;
  end_date: string | null;
  salary: string | null;
  allowance: string | null;
  currency: string;
  status: 'draft' | 'active' | 'expired' | 'renewed' | 'terminated';
  file_path: string | null;
  file_url: string | null;
  notes: string | null;
  notice_days: number;
  notified_at: string | null;
  created_at: string;
  updated_at: string;
  // computed
  days_remaining: number | null;
  is_expiring_soon: boolean;
  is_expired: boolean;
  label: string;
  user?: {
    id: number;
    name: string;
    employee_id: string;
    avatar: string | null;
    department: string;
    position: string;
  };
}

export const contractsApi = {
  /** All contracts across all users (admin overview) */
  getOverview: async (params?: {
    search?: string;
    status?: string;
    contract_type?: string;
    expiring_soon?: boolean;
    per_page?: number;
    page?: number;
  }) => {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.status) q.append('status', params.status);
    if (params?.contract_type) q.append('contract_type', params.contract_type);
    if (params?.expiring_soon) q.append('expiring_soon', '1');
    if (params?.per_page) q.append('per_page', String(params.per_page));
    if (params?.page) q.append('page', String(params.page));
    const qs = q.toString();
    return await apiClient.request(`/admin/contracts${qs ? `?${qs}` : ''}`);
  },

  /** All contracts for a single user */
  getAll: async (userId: number) => {
    return await apiClient.request(`/admin/users/${userId}/contracts`);
  },

  /** Create a contract for a user */
  create: async (userId: number, data: {
    contract_type: string;
    start_date: string;
    end_date?: string;
    salary?: number;
    allowance?: number;
    currency?: string;
    status?: string;
    notes?: string;
    notice_days?: number;
  }) => {
    return await apiClient.request(`/admin/users/${userId}/contracts`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /** Update a contract */
  update: async (userId: number, contractId: number, data: Partial<{
    contract_type: string;
    start_date: string;
    end_date: string | null;
    salary: number | null;
    allowance: number | null;
    currency: string;
    status: string;
    notes: string;
    notice_days: number;
  }>) => {
    return await apiClient.request(`/admin/users/${userId}/contracts/${contractId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  /** Delete a contract */
  delete: async (userId: number, contractId: number) => {
    return await apiClient.request(`/admin/users/${userId}/contracts/${contractId}`, {
      method: 'DELETE',
    });
  },

  /** Upload PDF for a contract */
  uploadPdf: async (userId: number, contractId: number, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return await apiClient.request(`/admin/users/${userId}/contracts/${contractId}/upload`, {
      method: 'POST',
      body: form,
    });
  },
};

// ── Task Templates Admin API ──────────────────────────────────────────────────
export const taskTemplatesApi = {
  getAll: async () => {
    return await apiClient.request('/admin/task-templates');
  },

  create: async (data: {
    name: string;
    description?: string;
    department_id?: number | null;
    tasks: Array<{ title: string; priority?: string; estimated_time?: number; description?: string }>;
    is_active?: boolean;
  }) => {
    return await apiClient.request('/admin/task-templates', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: number, data: {
    name?: string;
    description?: string;
    department_id?: number | null;
    tasks?: Array<{ title: string; priority?: string; estimated_time?: number; description?: string }>;
    is_active?: boolean;
  }) => {
    return await apiClient.request(`/admin/task-templates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: number) => {
    return await apiClient.request(`/admin/task-templates/${id}`, {
      method: 'DELETE',
    });
  },
};

// ── Scheduled Events (admin broadcast) ──────────────────────────────────────

export interface ScheduledEventPayload {
  title: string;
  description?: string;
  type?: 'meeting' | 'review' | 'planning' | 'training' | 'announcement' | 'other';
  event_date: string;        // YYYY-MM-DD
  start_time: string;        // HH:mm
  end_time?: string;         // HH:mm
  location?: string;
  target_type: 'all' | 'department' | 'user';
  department_id?: number | null;
  target_user_id?: number | null;
  is_active?: boolean;
  recurrence_type?: 'none' | 'daily' | 'weekdays' | 'weekly';
  recurrence_days?: number[];  // 0=Sun,1=Mon,...,6=Sat (used only for 'weekly')
}

export const scheduledEventsApi = {
  getAll: async () => {
    return await apiClient.request('/admin/scheduled-events');
  },

  create: async (data: ScheduledEventPayload) => {
    return await apiClient.request('/admin/scheduled-events', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: number, data: Partial<ScheduledEventPayload>) => {
    return await apiClient.request(`/admin/scheduled-events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: number) => {
    return await apiClient.request(`/admin/scheduled-events/${id}`, {
      method: 'DELETE',
    });
  },

  getRsvps: async (id: number) => {
    return await apiClient.request(`/admin/scheduled-events/${id}/rsvps`);
  },
};

