import { apiClient } from './api-client';

const downloadCsv = async (path: string, filename: string) => {
  const token = apiClient.getToken();
  const { API_URL } = await import('./config');
  const url = `${API_URL}/api${path}`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'text/csv',
    },
    credentials: 'include',
  });

  if (!response.ok) throw new Error('Export failed');

  const blob = await response.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(downloadUrl);
};

export interface StudioUserSummary {
  id: number;
  name: string;
  avatar: string | null;
  position?: string | null;
}

export interface StudioClientLookup {
  id: number;
  company_name: string;
  contact_name: string | null;
  email: string | null;
}

export interface StudioDeliverableLookup {
  id: number;
  name: string;
  type: string | null;
  status: string | null;
  client_name: string | null;
}

export interface StudioCalendarItem {
  id: number;
  title: string;
  caption: string | null;
  content_type: 'post' | 'image' | 'video' | 'story' | 'carousel' | null;
  platform: 'Instagram' | 'Facebook' | 'Twitter' | 'LinkedIn' | 'YouTube' | 'Website' | 'TikTok' | null;
  status: 'draft' | 'in_review' | 'approved' | 'scheduled' | 'published' | 'failed' | 'cancelled' | null;
  crm_client_id: number | null;
  client_name: string | null;
  prod_deliverable_id: number | null;
  deliverable_name: string | null;
  assigned_to: number | null;
  assignee: StudioUserSummary | null;
  scheduled_at: string | null;
  published_at: string | null;
  external_post_id: string | null;
  external_url: string | null;
  error_message: string | null;
  payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface StudioAsset {
  id: number;
  name: string;
  asset_type: 'image' | 'video' | 'document' | 'template' | 'other';
  category: string | null;
  mime_type: string | null;
  size: number;
  tags: string[];
  crm_client_id: number | null;
  client_name: string | null;
  uploaded_by: number | null;
  uploader: StudioUserSummary | null;
  used_count: number;
  last_used_at: string | null;
  url: string;
  is_source_script: boolean;
  prod_attachment_id: number | null;
  content: string | null;
  created_at: string;
  updated_at: string;
}

export interface StudioCalendarResponse {
  stats: {
    total: number;
    draft: number;
    in_review: number;
    approved: number;
    scheduled: number;
    published: number;
    failed: number;
  };
  items: StudioCalendarItem[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export interface StudioAssetResponse {
  stats: {
    total_assets: number;
    total_size: number;
    images: number;
    videos: number;
    documents: number;
    templates: number;
  };
  assets: StudioAsset[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export const studioCalendarApi = {
  clients: (search?: string) =>
    apiClient.request<StudioClientLookup[]>(`/studio/lookups/clients${search ? `?search=${encodeURIComponent(search)}` : ''}`),

  assignees: (search?: string) =>
    apiClient.request<StudioUserSummary[]>(`/studio/lookups/assignees${search ? `?search=${encodeURIComponent(search)}` : ''}`),

  deliverables: (search?: string) =>
    apiClient.request<StudioDeliverableLookup[]>(`/studio/lookups/deliverables${search ? `?search=${encodeURIComponent(search)}` : ''}`),

  list: async (params?: {
    search?: string;
    status?: string;
    platform?: string;
    content_type?: string;
    crm_client_id?: number;
    from_date?: string;
    to_date?: string;
    page?: number;
    per_page?: number;
  }): Promise<StudioCalendarResponse> => {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.status && params.status !== 'all') q.append('status', params.status);
    if (params?.platform && params.platform !== 'all') q.append('platform', params.platform);
    if (params?.content_type && params.content_type !== 'all') q.append('content_type', params.content_type);
    if (params?.crm_client_id) q.append('crm_client_id', String(params.crm_client_id));
    if (params?.from_date) q.append('from_date', params.from_date);
    if (params?.to_date) q.append('to_date', params.to_date);
    if (params?.page) q.append('page', String(params.page));
    if (params?.per_page) q.append('per_page', String(params.per_page));
    return apiClient.request(`/studio/calendar?${q.toString()}`);
  },

  create: (data: Partial<StudioCalendarItem>) =>
    apiClient.request<{ message: string; data: StudioCalendarItem }>('/studio/calendar/items', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: number, data: Partial<StudioCalendarItem>) =>
    apiClient.request<{ message: string; data: StudioCalendarItem }>(`/studio/calendar/items/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  remove: (id: number) =>
    apiClient.request<{ message: string }>(`/studio/calendar/items/${id}`, { method: 'DELETE' }),

  bulk: (payload: { action: 'update_status' | 'delete'; ids: number[]; status?: StudioCalendarItem['status'] }) =>
    apiClient.request<{ message: string; affected: number }>(`/studio/calendar/bulk`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  exportCsv: async (params?: {
    search?: string;
    status?: string;
    platform?: string;
    content_type?: string;
    from_date?: string;
    to_date?: string;
  }) => {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.status && params.status !== 'all') q.append('status', params.status);
    if (params?.platform && params.platform !== 'all') q.append('platform', params.platform);
    if (params?.content_type && params.content_type !== 'all') q.append('content_type', params.content_type);
    if (params?.from_date) q.append('from_date', params.from_date);
    if (params?.to_date) q.append('to_date', params.to_date);
    const suffix = q.toString() ? `?${q.toString()}` : '';
    await downloadCsv(`/studio/calendar/export-csv${suffix}`, `studio-calendar-${new Date().toISOString().slice(0, 10)}.csv`);
  },
};

export const studioAssetsApi = {
  list: async (params?: {
    search?: string;
    asset_type?: string;
    category?: string;
    crm_client_id?: number;
    from_date?: string;
    to_date?: string;
    page?: number;
    per_page?: number;
  }): Promise<StudioAssetResponse> => {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.asset_type && params.asset_type !== 'all') q.append('asset_type', params.asset_type);
    if (params?.category && params.category !== 'all') q.append('category', params.category);
    if (params?.crm_client_id) q.append('crm_client_id', String(params.crm_client_id));
    if (params?.from_date) q.append('from_date', params.from_date);
    if (params?.to_date) q.append('to_date', params.to_date);
    if (params?.page) q.append('page', String(params.page));
    if (params?.per_page) q.append('per_page', String(params.per_page));
    return apiClient.request(`/studio/assets?${q.toString()}`);
  },

  upload: async (file: File, payload?: {
    asset_type?: string;
    category?: string;
    tags?: string[];
    crm_client_id?: number;
    is_source_script?: boolean;
    prod_attachment_id?: number;
  }) => {
    const form = new FormData();
    form.append('file', file);
    if (payload?.asset_type) form.append('asset_type', payload.asset_type);
    if (payload?.category) form.append('category', payload.category);
    if (payload?.crm_client_id) form.append('crm_client_id', String(payload.crm_client_id));
    if (payload?.tags?.length) payload.tags.forEach(tag => form.append('tags[]', tag));
    if (payload?.is_source_script) form.append('is_source_script', '1');
    if (payload?.prod_attachment_id) form.append('prod_attachment_id', String(payload.prod_attachment_id));

    const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || ''}/api/studio/assets/upload`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: form,
    });
    if (!res.ok) throw new Error('Upload failed');
    return res.json() as Promise<{ message: string; data: StudioAsset }>;
  },

  update: (id: number, data: Partial<StudioAsset>) =>
    apiClient.request<{ message: string; data: StudioAsset }>(`/studio/assets/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  remove: (id: number) =>
    apiClient.request<{ message: string }>(`/studio/assets/${id}`, { method: 'DELETE' }),

  bulk: (payload: { action: 'delete' | 'update_category'; ids: number[]; category?: string | null }) =>
    apiClient.request<{ message: string; affected: number }>(`/studio/assets/bulk`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  exportCsv: async (params?: {
    search?: string;
    asset_type?: string;
    category?: string;
    from_date?: string;
    to_date?: string;
  }) => {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.asset_type && params.asset_type !== 'all') q.append('asset_type', params.asset_type);
    if (params?.category && params.category !== 'all') q.append('category', params.category);
    if (params?.from_date) q.append('from_date', params.from_date);
    if (params?.to_date) q.append('to_date', params.to_date);
    const suffix = q.toString() ? `?${q.toString()}` : '';
    await downloadCsv(`/studio/assets/export-csv${suffix}`, `studio-assets-${new Date().toISOString().slice(0, 10)}.csv`);
  },

  /** Authenticated download — sends Bearer token then triggers browser save */
  download: async (asset: StudioAsset): Promise<void> => {
    const { API_URL } = await import('./config');
    const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
    const res = await fetch(`${API_URL}/api/studio/assets/${asset.id}/download`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: '*/*',
      },
    });
    if (!res.ok) throw new Error('Download failed');
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = asset.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const studioPublishingApi = {
  logs: (params?: { search?: string; status?: string; platform?: string; from_date?: string; to_date?: string; page?: number; per_page?: number }) => {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.status && params.status !== 'all') q.append('status', params.status);
    if (params?.platform && params.platform !== 'all') q.append('platform', params.platform);
    if (params?.from_date) q.append('from_date', params.from_date);
    if (params?.to_date) q.append('to_date', params.to_date);
    if (params?.page) q.append('page', String(params.page));
    if (params?.per_page) q.append('per_page', String(params.per_page));
    return apiClient.request(`/studio/publishing/logs?${q.toString()}`);
  },

  publish: (id: number) =>
    apiClient.request<{ message: string; data: StudioCalendarItem }>(`/studio/publishing/${id}/publish`, { method: 'POST' }),

  retry: (id: number) =>
    apiClient.request<{ message: string; data: StudioCalendarItem }>(`/studio/publishing/${id}/retry`, { method: 'POST' }),

  bulk: (payload: { action: 'publish' | 'retry'; ids: number[] }) =>
    apiClient.request<{ message: string; affected: number }>(`/studio/publishing/bulk`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  exportCsv: async (params?: { search?: string; status?: string; platform?: string; from_date?: string; to_date?: string }) => {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.status && params.status !== 'all') q.append('status', params.status);
    if (params?.platform && params.platform !== 'all') q.append('platform', params.platform);
    if (params?.from_date) q.append('from_date', params.from_date);
    if (params?.to_date) q.append('to_date', params.to_date);
    const suffix = q.toString() ? `?${q.toString()}` : '';
    await downloadCsv(`/studio/publishing/export-csv${suffix}`, `studio-publishing-${new Date().toISOString().slice(0, 10)}.csv`);
  },
};

export const studioPerformanceApi = {
  overview: (params?: { from_date?: string; to_date?: string }) => {
    const q = new URLSearchParams();
    if (params?.from_date) q.append('from_date', params.from_date);
    if (params?.to_date) q.append('to_date', params.to_date);
    return apiClient.request(`/studio/performance/overview?${q.toString()}`);
  },

  trends: (days = 30) => apiClient.request(`/studio/performance/trends?days=${days}`),

  topContent: (limit = 10) => apiClient.request(`/studio/performance/top-content?limit=${limit}`),

  exportCsv: async (days = 30) => {
    await downloadCsv(`/studio/performance/export-csv?days=${days}`, `studio-performance-${new Date().toISOString().slice(0, 10)}.csv`);
  },
};
