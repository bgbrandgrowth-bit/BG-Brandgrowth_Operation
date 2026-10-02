import { apiClient } from './api-client';

// ── Types ──────────────────────────────────────────────────────────────────────

export interface KnowledgeShareUser {
  id: number;
  name: string;
  avatar: string | null;
  position: string | null;
  department: string | null;
}

export interface KnowledgeShare {
  id: number;
  user_id: number;
  user?: KnowledgeShareUser;
  title: string;
  summary: string | null;
  key_takeaways: string | null;
  category: string;
  file_path: string | null;
  file_name: string | null;
  file_size: string | null;
  file_type: string | null;
  external_url: string | null;
  tags: string[];
  views: number;
  downloads: number;
  likes_count: number;
  liked_by_me: boolean;
  week_number: number;
  year: number;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeKpiData {
  current_week: number;
  current_year: number;
  uploaded: number;
  target: number;
  met: boolean;
  percentage: number;
  history: {
    week: string;
    week_num: number;
    year: number;
    count: number;
    target: number;
    met: boolean;
  }[];
}

export interface KpiSetting {
  id: number | null;
  user_id: number | null;
  uploads_per_week: number;
  is_active: boolean;
  notes: string | null;
}

export interface UserKpiRow {
  user: KnowledgeShareUser;
  uploads_per_week: number | null;
  is_active: boolean;
  notes: string | null;
  setting_id: number | null;
  uses_default: boolean;
}

export interface KpiOverviewUser {
  user: KnowledgeShareUser;
  uploaded: number;
  target: number;
  met: boolean;
  percent: number;
}

// ── Knowledge Share API ────────────────────────────────────────────────────────

export const knowledgeApi = {
  /** List all knowledge shares (paginated, filterable) */
  list: async (params?: {
    category?: string;
    search?: string;
    week?: number;
    month?: number;
    year?: number;
    date_from?: string;
    date_to?: string;
    page?: number;
  }) => {
    const q = new URLSearchParams();
    if (params?.category && params.category !== 'All') q.append('category', params.category);
    if (params?.search)     q.append('search', params.search);
    if (params?.week)       q.append('week', String(params.week));
    if (params?.month)      q.append('month', String(params.month));
    if (params?.year)       q.append('year', String(params.year));
    if (params?.date_from)  q.append('date_from', params.date_from);
    if (params?.date_to)    q.append('date_to', params.date_to);
    if (params?.page)       q.append('page', String(params.page));
    const qs = q.toString();
    return await apiClient.request(`/training/knowledge-shares${qs ? `?${qs}` : ''}`);
  },

  /** Get single share by ID and increment view count */
  get: async (id: number) =>
    await apiClient.request(`/training/knowledge-shares/${id}`),

  /** Upload a new knowledge share (multipart/form-data) */
  create: async (data: {
    title: string;
    summary?: string;
    key_takeaways?: string;
    category?: string;
    tags?: string[];
    external_url?: string;
    file?: File | null;
  }) => {
    const formData = new FormData();
    formData.append('title', data.title);
    if (data.summary)       formData.append('summary', data.summary);
    if (data.key_takeaways) formData.append('key_takeaways', data.key_takeaways);
    if (data.category)      formData.append('category', data.category);
    if (data.external_url)  formData.append('external_url', data.external_url);
    if (data.tags) {
      data.tags.forEach((tag) => formData.append('tags[]', tag));
    }
    if (data.file) formData.append('file', data.file);

    return await apiClient.request('/training/knowledge-shares', {
      method: 'POST',
      body: formData,
      // Do not set Content-Type; browser will add boundary automatically
    });
  },

  /** Update an existing share (own only) */
  update: async (
    id: number,
    data: Partial<{
      title: string;
      summary: string;
      key_takeaways: string;
      category: string;
      tags: string[];
      external_url: string;
    }>
  ) => await apiClient.request(`/training/knowledge-shares/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  /** Delete a share (own only) */
  delete: async (id: number) =>
    await apiClient.request(`/training/knowledge-shares/${id}`, { method: 'DELETE' }),

  /** Get download URL for a share and bump download counter */
  download: async (id: number) =>
    await apiClient.request(`/training/knowledge-shares/${id}/download`, { method: 'POST' }),

  /** Toggle like / unlike on a share */
  like: async (id: number) =>
    await apiClient.request(`/training/knowledge-shares/${id}/like`, { method: 'POST' }),

  /** Get current user's KPI progress */
  myKpi: async (week?: number, year?: number) => {
    const q = new URLSearchParams();
    if (week) q.append('week', String(week));
    if (year) q.append('year', String(year));
    const qs = q.toString();
    return await apiClient.request(`/training/knowledge-shares/my-kpi${qs ? `?${qs}` : ''}`);
  },

  /** Get distinct categories with counts (filterable) */
  categories: async (params?: {
    search?: string;
    week?: number;
    month?: number;
    year?: number;
    date_from?: string;
    date_to?: string;
  }) => {
    const q = new URLSearchParams();
    if (params?.search)     q.append('search', params.search);
    if (params?.week)       q.append('week', String(params.week));
    if (params?.month)      q.append('month', String(params.month));
    if (params?.year)       q.append('year', String(params.year));
    if (params?.date_from)  q.append('date_from', params.date_from);
    if (params?.date_to)    q.append('date_to', params.date_to);
    const qs = q.toString();
    return await apiClient.request(`/training/knowledge-shares/categories${qs ? `?${qs}` : ''}`);
  },
};

// ── Admin Knowledge Share Settings API ────────────────────────────────────────

export const knowledgeSettingsApi = {
  /** List all users with their KPI setting */
  list: async () =>
    await apiClient.request('/admin/knowledge-settings'),

  /** Get global default KPI setting */
  getGlobalDefault: async () =>
    await apiClient.request('/admin/knowledge-settings/global-default'),

  /** Update global default KPI setting */
  updateGlobalDefault: async (data: { uploads_per_week: number; is_active?: boolean; notes?: string }) =>
    await apiClient.request('/admin/knowledge-settings/global-default', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  /** Set KPI override for a specific user */
  upsertUser: async (
    userId: number,
    data: { uploads_per_week: number; is_active?: boolean; notes?: string }
  ) =>
    await apiClient.request(`/admin/knowledge-settings/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  /** Reset a user to global default (removes per-user override) */
  resetUser: async (userId: number) =>
    await apiClient.request(`/admin/knowledge-settings/users/${userId}`, { method: 'DELETE' }),

  /** Bulk update multiple users at once */
  bulkUpdate: async (
    settings: { user_id: number; uploads_per_week: number; is_active?: boolean }[]
  ) =>
    await apiClient.request('/admin/knowledge-settings/bulk', {
      method: 'POST',
      body: JSON.stringify({ settings }),
    }),

  /** Admin: get KPI overview for all users for a given week */
  kpiOverview: async (week?: number, year?: number) => {
    const q = new URLSearchParams();
    if (week) q.append('week', String(week));
    if (year) q.append('year', String(year));
    const qs = q.toString();
    return await apiClient.request(`/admin/knowledge-shares/kpi-overview${qs ? `?${qs}` : ''}`);
  },
};
