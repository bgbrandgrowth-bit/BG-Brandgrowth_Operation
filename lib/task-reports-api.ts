import { apiClient } from './api-client';

export interface DailyTaskFilterParams {
  team?: string;
  project?: string;
  date_from?: string;
  date_to?: string;
  status?: string;
  priority?: string;
  locked?: 'all' | 'manual' | 'locked';
  user_id?: string | number;
  employee_id?: string | number;
  user_ids?: Array<string | number> | string;
}

export interface DailyTaskExportItem {
  id: number | string;
  task_code?: string;
  user_id: number;
  user_name: string;
  department: string;
  title: string;
  description?: string | null;
  task_type: string;
  priority: string;
  status: string;
  is_completed: boolean;
  due_date: string | null;
  completed_at: string | null;
  created_at: string | null;
  assigned_by_name: string;
  source: string;
}

export interface DailyTaskExportResponse {
  success: boolean;
  data: {
    total: number;
    summary: {
      total: number;
      completed: number;
      in_progress: number;
      pending: number;
      overdue: number;
      blocked: number;
    };
    employee: {
      id: number;
      name: string;
      department: string;
    } | null;
    selected_user_count: number | null;
    tasks: DailyTaskExportItem[];
    filters: Record<string, any>;
  };
  message?: string;
  error?: string;
}

function buildSearchParams(params?: DailyTaskFilterParams): URLSearchParams {
  const search = new URLSearchParams();
  if (!params) return search;

  if (params.team) search.append('team', params.team);
  if (params.project) search.append('project', params.project);
  if (params.date_from) search.append('date_from', params.date_from);
  if (params.date_to) search.append('date_to', params.date_to);
  if (params.status && params.status !== 'all') search.append('status', params.status);
  if (params.priority && params.priority !== 'all') search.append('priority', params.priority);
  if (params.locked && params.locked !== 'all') search.append('locked', params.locked);

  if (params.user_id !== undefined && params.user_id !== null && params.user_id !== '') {
    search.append('user_id', String(params.user_id));
  } else if (params.employee_id !== undefined && params.employee_id !== null && params.employee_id !== '') {
    search.append('employee_id', String(params.employee_id));
  }

  if (params.user_ids) {
    if (Array.isArray(params.user_ids)) {
      search.append('user_ids', params.user_ids.join(','));
    } else {
      search.append('user_ids', String(params.user_ids));
    }
  }

  return search;
}

export const taskReportsApi = {
  dailyTasks: async (params?: DailyTaskFilterParams) => {
    const search = buildSearchParams(params);
    const query = search.toString();
    return await apiClient.request(`/reports/daily-tasks${query ? `?${query}` : ''}`);
  },

  exportDailyTasks: async (params?: DailyTaskFilterParams): Promise<DailyTaskExportResponse> => {
    const search = buildSearchParams(params);
    const query = search.toString();
    return await apiClient.request<DailyTaskExportResponse>(`/reports/daily-tasks/export${query ? `?${query}` : ''}`);
  },
};
