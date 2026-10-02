import { apiClient } from './api-client';

// ─── Types ────────────────────────────────────────────────────────────────────

export type ProductionStatus =
  | 'pre_production'
  | 'production'
  | 'post_production'
  | 'review'
  | 'delivered'
  | 'cancelled';

export type VideoType =
  | 'promo'
  | 'testimonial'
  | 'explainer'
  | 'event'
  | 'documentary'
  | 'music_video'
  | 'other';

export type ShotType =
  | 'wide'
  | 'medium'
  | 'close_up'
  | 'extreme_close_up'
  | 'aerial'
  | 'POV'
  | 'over_shoulder'
  | 'cutaway'
  | 'other';

export type CameraAngle =
  | 'eye_level'
  | 'high_angle'
  | 'low_angle'
  | 'dutch_angle'
  | 'birds_eye'
  | 'worms_eye';

export type CameraMovement =
  | 'static'
  | 'pan'
  | 'tilt'
  | 'zoom'
  | 'dolly'
  | 'tracking'
  | 'handheld'
  | 'crane'
  | 'steadicam';

export type ChecklistPhase = 'pre_production' | 'production' | 'post_production';

export type TimeOfDay = 'dawn' | 'morning' | 'afternoon' | 'evening' | 'night';

export type InteriorExterior = 'INT' | 'EXT' | 'INT/EXT';

export interface ProductionMaterial {
  name: string;
  qty?: number;
  category?: string;
  notes?: string;
}

export interface ProductionShot {
  id: number;
  scene_id: number;
  video_production_id: number;
  shot_number: number;
  shot_type: ShotType | null;
  camera_angle: CameraAngle | null;
  camera_movement: CameraMovement | null;
  duration_sec: number | null;
  description: string | null;
  notes: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ProductionProp {
  id: number;
  video_production_id: number;
  scene_id: number | null;
  scene_number: number | null;
  name: string;
  quantity: number;
  responsible_person: string | null;
  is_acquired: boolean;
  notes: string | null;
  created_at: string;
}

export interface ProductionScene {
  id: number;
  video_production_id: number;
  scene_number: number;
  name: string | null;
  description: string | null;
  script_text: string | null;
  location_name: string | null;
  time_of_day: TimeOfDay | null;
  interior_exterior: InteriorExterior | null;
  duration_min: number | null;
  sort_order: number;
  shots: ProductionShot[];
  props: ProductionProp[];
  created_at: string;
}

export interface ProductionCast {
  id: number;
  video_production_id: number;
  name: string;
  character_name: string | null;
  role: string | null;
  is_external: boolean;
  user_id: number | null;
  user_name: string | null;
  user_avatar: string | null;
  email: string | null;
  phone: string | null;
  call_time: string | null;
  scene_ids: number[];
  costume_notes: string | null;
  notes: string | null;
  created_at: string;
}

export interface ProductionLocation {
  id: number;
  video_production_id: number;
  name: string;
  address: string | null;
  map_url: string | null;
  shoot_date: string | null;
  call_time: string | null;
  notes: string | null;
  created_at: string;
}

export interface ProductionChecklistItem {
  id: number;
  video_production_id: number;
  title: string;
  phase: ChecklistPhase;
  is_done: boolean;
  assigned_to: number | null;
  assignee_name: string | null;
  assignee_avatar: string | null;
  due_date: string | null;
  notes: string | null;
  sort_order: number;
  created_at: string;
}

export interface VideoProductionSummary {
  id: number;
  title: string;
  status: ProductionStatus;
  video_type: VideoType;
  crm_client_id: number | null;
  client_name: string | null;
  prod_deliverable_id: number | null;
  deliverable_name: string | null;
  director: string | null;
  format: string | null;
  duration_min: number | null;
  shoot_date: string | null;
  wrap_date: string | null;
  scenes_count: number;
  cast_count: number;
  checklist_count: number;
  checklist_done_count: number;
  creator: { id: number; name: string; avatar: string | null } | null;
  created_at: string;
  updated_at: string;
}

export interface VideoProductionDetail extends VideoProductionSummary {
  brief: string | null;
  internal_notes: string | null;
  materials: ProductionMaterial[];
  callsheet_token: string | null;
  prod_request_id: number | null;
  client: {
    id: number;
    company_name: string;
    contact_name: string | null;
    email: string | null;
  } | null;
  deliverable: {
    id: number;
    name: string;
    type: string;
    status: string;
    due_date: string | null;
  } | null;
  request: {
    id: number;
    title: string;
    status: string;
    description: string | null;
  } | null;
  scenes: ProductionScene[];
  cast: ProductionCast[];
  props: ProductionProp[];
  locations: ProductionLocation[];
  checklist: ProductionChecklistItem[];
}

export interface ProductionListResponse {
  stats: {
    total: number;
    pre_production: number;
    production: number;
    post_production: number;
    review: number;
    delivered: number;
  };
  items: VideoProductionSummary[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

export interface DeliverableLookup {
  id: number;
  name: string;
  type: string | null;
  status: string | null;
  client_name: string | null;
}

export interface RequestLookup {
  id: number;
  title: string;
  status: string | null;
  client_name: string | null;
}

export type AiProvider = 'openai' | 'gemini';

export interface AiProviderSettings {
  provider: AiProvider | null;
  model: string | null;
  fallback_provider: AiProvider | null;
  fallback_model: string | null;
  is_active: boolean;
  has_saved_key: boolean;
  masked_api_key: string | null;
}

export interface GenerateScriptRequest {
  production_id?: number;
  title?: string;
  brief: string;
  audience?: string;
  tone?: string;
  language?: string;
  duration_sec?: number;
  cta?: string;
  video_type?: VideoType;
  director?: string;
  format?: string;
  prod_deliverable_id?: number | null;
  prod_request_id?: number | null;
  provider?: AiProvider;
  model?: string;
  api_key?: string;
  use_personal_key?: boolean;
  save_personal_key?: boolean;
  persist?: boolean;
}

export interface ScriptKnowledgeItem {
  id: number;
  title: string;
  language: string;
  description: string | null;
  tags: string[];
  payload: Record<string, any>;
  created_at: string;
  updated_at: string;
}

// Portal types
export interface PortalProductionSummary {
  id: number;
  title: string;
  status: ProductionStatus;
  video_type: VideoType;
  director: string | null;
  format: string | null;
  duration_min: number | null;
  shoot_date: string | null;
  wrap_date: string | null;
  brief: string | null;
  prod_deliverable_id: number | null;
}

export interface PortalProductionView {
  id: number;
  title: string;
  status: ProductionStatus;
  video_type: VideoType;
  director: string | null;
  format: string | null;
  duration_min: number | null;
  shoot_date: string | null;
  wrap_date: string | null;
  brief: string | null;
  scenes: Array<{
    id: number;
    scene_number: number;
    name: string | null;
    description: string | null;
    script_text: string | null;
    location_name: string | null;
    time_of_day: TimeOfDay | null;
    interior_exterior: InteriorExterior | null;
    duration_min: number | null;
  }>;
  locations: Array<{
    id: number;
    name: string;
    address: string | null;
    shoot_date: string | null;
    call_time: string | null;
    notes: string | null;
  }>;
  checklist: Array<{
    title: string;
    phase: ChecklistPhase;
    is_done: boolean;
    due_date: string | null;
  }>;
  text_notes: Array<{
    id: number;
    filename: string;
    content: string;
    uploader_name: string | null;
    is_client_note: boolean;
    can_edit?: boolean;
    created_at: string;
  }>;
}

// ─── API ──────────────────────────────────────────────────────────────────────

export const productionScriptApi = {
  // AI settings
  getAiSettings: () =>
    apiClient.request<AiProviderSettings>('/studio/ai/settings'),

  saveAiSettings: (data: {
    provider: AiProvider;
    model?: string;
    api_key?: string;
    fallback_provider?: AiProvider;
    fallback_model?: string;
    is_active?: boolean;
  }) =>
    apiClient.request<{ message: string; data: AiProviderSettings }>('/studio/ai/settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  // AI script generation
  generateScript: (data: GenerateScriptRequest) =>
    apiClient.request<{ message: string; data: VideoProductionDetail; meta?: { provider: string; model: string } }>(
      '/studio/productions/generate',
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    ),

  // Script knowledge library
  listScriptKnowledge: (params?: { search?: string; language?: string }) => {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.language) q.append('language', params.language);
    return apiClient.request<ScriptKnowledgeItem[]>(`/studio/script-knowledge?${q.toString()}`);
  },

  saveScriptKnowledge: (data: {
    title: string;
    language?: string;
    description?: string;
    tags?: string[];
    payload: Record<string, any>;
  }) =>
    apiClient.request<{ message: string; data: ScriptKnowledgeItem }>('/studio/script-knowledge', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteScriptKnowledge: (id: number) =>
    apiClient.request<{ message: string }>(`/studio/script-knowledge/${id}`, {
      method: 'DELETE',
    }),

  importScriptKnowledge: (id: number, data?: {
    production_id?: number;
    title?: string;
    video_type?: VideoType;
    director?: string;
    format?: string;
    prod_deliverable_id?: number | null;
    prod_request_id?: number | null;
  }) =>
    apiClient.request<{ message: string; data: VideoProductionDetail; meta?: { provider: string; model: string } }>(
      `/studio/script-knowledge/${id}/import`,
      {
        method: 'POST',
        body: JSON.stringify(data ?? {}),
      }
    ),

  // Lookups
  lookupDeliverables: (search?: string) =>
    apiClient.request<DeliverableLookup[]>(
      `/studio/productions/lookups/deliverables${search ? `?search=${encodeURIComponent(search)}` : ''}`
    ),

  lookupRequests: (search?: string) =>
    apiClient.request<RequestLookup[]>(
      `/studio/productions/lookups/requests${search ? `?search=${encodeURIComponent(search)}` : ''}`
    ),

  // Productions
  list: (params?: {
    search?: string;
    status?: string;
    video_type?: string;
    crm_client_id?: number;
    page?: number;
    per_page?: number;
  }): Promise<ProductionListResponse> => {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.status && params.status !== 'all') q.append('status', params.status);
    if (params?.video_type && params.video_type !== 'all') q.append('video_type', params.video_type);
    if (params?.crm_client_id) q.append('crm_client_id', String(params.crm_client_id));
    if (params?.page) q.append('page', String(params.page));
    if (params?.per_page) q.append('per_page', String(params.per_page));
    return apiClient.request(`/studio/productions?${q.toString()}`);
  },

  get: (id: number) =>
    apiClient.request<VideoProductionDetail>(`/studio/productions/${id}`),

  create: (data: Partial<VideoProductionDetail>) =>
    apiClient.request<{ message: string; data: VideoProductionSummary }>('/studio/productions', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: number, data: Partial<VideoProductionDetail>) =>
    apiClient.request<{ message: string; data: VideoProductionSummary }>(`/studio/productions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  remove: (id: number) =>
    apiClient.request<{ message: string }>(`/studio/productions/${id}`, { method: 'DELETE' }),

  // Scenes
  addScene: (productionId: number, data: Partial<ProductionScene>) =>
    apiClient.request<{ message: string; data: ProductionScene }>(
      `/studio/productions/${productionId}/scenes`,
      { method: 'POST', body: JSON.stringify(data) }
    ),

  updateScene: (productionId: number, sceneId: number, data: Partial<ProductionScene>) =>
    apiClient.request<{ message: string; data: ProductionScene }>(
      `/studio/productions/${productionId}/scenes/${sceneId}`,
      { method: 'PUT', body: JSON.stringify(data) }
    ),

  deleteScene: (productionId: number, sceneId: number) =>
    apiClient.request<{ message: string }>(
      `/studio/productions/${productionId}/scenes/${sceneId}`,
      { method: 'DELETE' }
    ),

  // Shots
  addShot: (productionId: number, sceneId: number, data: Partial<ProductionShot>) =>
    apiClient.request<{ message: string; data: ProductionShot }>(
      `/studio/productions/${productionId}/scenes/${sceneId}/shots`,
      { method: 'POST', body: JSON.stringify(data) }
    ),

  updateShot: (productionId: number, sceneId: number, shotId: number, data: Partial<ProductionShot>) =>
    apiClient.request<{ message: string; data: ProductionShot }>(
      `/studio/productions/${productionId}/scenes/${sceneId}/shots/${shotId}`,
      { method: 'PUT', body: JSON.stringify(data) }
    ),

  deleteShot: (productionId: number, sceneId: number, shotId: number) =>
    apiClient.request<{ message: string }>(
      `/studio/productions/${productionId}/scenes/${sceneId}/shots/${shotId}`,
      { method: 'DELETE' }
    ),

  // Cast
  addCast: (productionId: number, data: Partial<ProductionCast>) =>
    apiClient.request<{ message: string; data: ProductionCast }>(
      `/studio/productions/${productionId}/cast`,
      { method: 'POST', body: JSON.stringify(data) }
    ),

  updateCast: (productionId: number, castId: number, data: Partial<ProductionCast>) =>
    apiClient.request<{ message: string; data: ProductionCast }>(
      `/studio/productions/${productionId}/cast/${castId}`,
      { method: 'PUT', body: JSON.stringify(data) }
    ),

  deleteCast: (productionId: number, castId: number) =>
    apiClient.request<{ message: string }>(
      `/studio/productions/${productionId}/cast/${castId}`,
      { method: 'DELETE' }
    ),

  // Props
  addProp: (productionId: number, data: Partial<ProductionProp>) =>
    apiClient.request<{ message: string; data: ProductionProp }>(
      `/studio/productions/${productionId}/props`,
      { method: 'POST', body: JSON.stringify(data) }
    ),

  updateProp: (productionId: number, propId: number, data: Partial<ProductionProp>) =>
    apiClient.request<{ message: string; data: ProductionProp }>(
      `/studio/productions/${productionId}/props/${propId}`,
      { method: 'PUT', body: JSON.stringify(data) }
    ),

  deleteProp: (productionId: number, propId: number) =>
    apiClient.request<{ message: string }>(
      `/studio/productions/${productionId}/props/${propId}`,
      { method: 'DELETE' }
    ),

  // Locations
  addLocation: (productionId: number, data: Partial<ProductionLocation>) =>
    apiClient.request<{ message: string; data: ProductionLocation }>(
      `/studio/productions/${productionId}/locations`,
      { method: 'POST', body: JSON.stringify(data) }
    ),

  updateLocation: (productionId: number, locationId: number, data: Partial<ProductionLocation>) =>
    apiClient.request<{ message: string; data: ProductionLocation }>(
      `/studio/productions/${productionId}/locations/${locationId}`,
      { method: 'PUT', body: JSON.stringify(data) }
    ),

  deleteLocation: (productionId: number, locationId: number) =>
    apiClient.request<{ message: string }>(
      `/studio/productions/${productionId}/locations/${locationId}`,
      { method: 'DELETE' }
    ),

  // Checklist
  addChecklistItem: (productionId: number, data: Partial<ProductionChecklistItem>) =>
    apiClient.request<{ message: string; data: ProductionChecklistItem }>(
      `/studio/productions/${productionId}/checklist`,
      { method: 'POST', body: JSON.stringify(data) }
    ),

  toggleChecklist: (productionId: number, itemId: number) =>
    apiClient.request<{ message: string; data: ProductionChecklistItem }>(
      `/studio/productions/${productionId}/checklist/${itemId}/toggle`,
      { method: 'PATCH' }
    ),

  updateChecklistItem: (productionId: number, itemId: number, data: Partial<ProductionChecklistItem>) =>
    apiClient.request<{ message: string; data: ProductionChecklistItem }>(
      `/studio/productions/${productionId}/checklist/${itemId}`,
      { method: 'PUT', body: JSON.stringify(data) }
    ),

  deleteChecklistItem: (productionId: number, itemId: number) =>
    apiClient.request<{ message: string }>(
      `/studio/productions/${productionId}/checklist/${itemId}`,
      { method: 'DELETE' }
    ),

  // Actor call sheet (public)
  getCallsheet: (token: string): Promise<VideoProductionDetail> => {
    const { API_URL } = require('./config');
    return fetch(`${API_URL}/api/studio/callsheet/${token}`).then((r) => {
      if (!r.ok) throw new Error('Call sheet not found');
      return r.json();
    });
  },
};

// ─── Portal API helper ────────────────────────────────────────────────────────

export const portalProductionApi = {
  listProductions: (): Promise<{ success: boolean; data: PortalProductionSummary[] }> => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('client_portal_token') : null;
    const { API_URL } = require('./config');
    return fetch(`${API_URL}/api/client-portal/productions`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    }).then((r) => r.json());
  },

  getProduction: (deliverableId: number): Promise<{ success: boolean; data: PortalProductionView }> => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('client_portal_token') : null;
    const { API_URL } = require('./config');
    return fetch(`${API_URL}/api/client-portal/productions/${deliverableId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    }).then((r) => r.json());
  },

  saveClientNote: (deliverableId: number, content: string, filename: string): Promise<{ success: boolean; data: PortalProductionView['text_notes'][0] }> => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('client_portal_token') : null;
    const { API_URL } = require('./config');
    return fetch(`${API_URL}/api/client-portal/deliverables/${deliverableId}/notes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ content, filename }),
    }).then((r) => r.json());
  },

  updateClientNote: (deliverableId: number, noteId: number, content: string): Promise<{ success: boolean; data: PortalProductionView['text_notes'][0] }> => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('client_portal_token') : null;
    const { API_URL } = require('./config');
    return fetch(`${API_URL}/api/client-portal/deliverables/${deliverableId}/notes/${noteId}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ content }),
    }).then((r) => r.json());
  },
};

// ─── Display helpers ──────────────────────────────────────────────────────────

export const PRODUCTION_STATUS_LABELS: Record<ProductionStatus, string> = {
  pre_production:  'Pre-Production',
  production:      'Production',
  post_production: 'Post-Production',
  review:          'Review',
  delivered:       'Delivered',
  cancelled:       'Cancelled',
};

export const PRODUCTION_STATUS_COLORS: Record<ProductionStatus, string> = {
  pre_production:  'bg-slate-100 text-slate-700',
  production:      'bg-blue-100 text-blue-700',
  post_production: 'bg-purple-100 text-purple-700',
  review:          'bg-amber-100 text-amber-700',
  delivered:       'bg-green-100 text-green-700',
  cancelled:       'bg-red-100 text-red-700',
};

export const VIDEO_TYPE_LABELS: Record<VideoType, string> = {
  promo:        'Promo',
  testimonial:  'Testimonial',
  explainer:    'Explainer',
  event:        'Event',
  documentary:  'Documentary',
  music_video:  'Music Video',
  other:        'Other',
};

export const CHECKLIST_PHASE_LABELS: Record<ChecklistPhase, string> = {
  pre_production:  'Pre-Production',
  production:      'On Set',
  post_production: 'Post-Production',
};

export const SHOT_TYPE_LABELS: Record<ShotType, string> = {
  wide:            'Wide Shot',
  medium:          'Medium Shot',
  close_up:        'Close Up',
  extreme_close_up:'Extreme Close Up',
  aerial:          'Aerial',
  POV:             'POV',
  over_shoulder:   'Over the Shoulder',
  cutaway:         'Cutaway',
  other:           'Other',
};

export const PRODUCTION_STATUSES: ProductionStatus[] = [
  'pre_production', 'production', 'post_production', 'review', 'delivered', 'cancelled',
];

export const VIDEO_TYPES: VideoType[] = [
  'promo', 'testimonial', 'explainer', 'event', 'documentary', 'music_video', 'other',
];
