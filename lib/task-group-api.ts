import { apiClient } from './api-client';
import type { TaskStatus, TaskPriority, DeliverableType } from './production-api';

// ─── Types ────────────────────────────────────────────────────────────────────

export type GroupStatus = 'pending' | 'in_progress' | 'done';

export interface ProdGroupSubtask {
  id: number;
  title: string;
  completed: boolean;
  sort_order: number;
  assignee_id: number | null;
  assignee_name: string | null;   // flattened from assignee relation
}

export interface ProdGroupTask {
  id: number;
  task_code?: string | null;
  formatted_id?: string | null;
  title: string;
  type: DeliverableType | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  description: string | null;
  assignee_id: number | null;
  assignee_name: string | null;
  task_group_id: number | null;
  order_index: number;
  from_template: boolean;
  subtasks: ProdGroupSubtask[];
}

export interface ProdTaskGroup {
  id: number;
  prod_deliverable_id: number;
  name: string;
  responsible_role: string | null;
  due_date: string | null;
  status: GroupStatus;
  order_index: number;
  progress: number;
  tasks_count_done: number;
  tasks_count_total: number;
  tasks: ProdGroupTask[];
}

// ─── API ──────────────────────────────────────────────────────────────────────

export const taskGroupApi = {
  // ── Task Groups ──────────────────────────────────────────────────────────

  getGroups: (deliverableId: number) =>
    apiClient.request(
      `/work/production/deliverables/${deliverableId}/task-groups`
    ),

  createGroup: (deliverableId: number, payload: {
    name: string;
    responsible_role?: string;
    due_date?: string;
  }) =>
    apiClient.request(
      `/work/production/deliverables/${deliverableId}/task-groups`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  updateGroup: (id: number, payload: Partial<{
    name: string;
    responsible_role: string | null;
    due_date: string | null;
    status: GroupStatus;
    order_index: number;
  }>) =>
    apiClient.request(
      `/work/production/task-groups/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) }
    ),

  deleteGroup: (id: number) =>
    apiClient.request(
      `/work/production/task-groups/${id}`,
      { method: 'DELETE' }
    ),

  // ── Tasks within groups ──────────────────────────────────────────────────

  getTasks: (groupId: number) =>
    apiClient.request(
      `/work/production/task-groups/${groupId}/tasks`
    ),

  createTask: (groupId: number, payload: {
    title: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    assignee_id?: number | null;
    due_date?: string;
    type?: DeliverableType;
  }) =>
    apiClient.request(
      `/work/production/task-groups/${groupId}/tasks`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  updateTask: (id: number, payload: Partial<ProdGroupTask>) =>
    apiClient.request(
      `/work/production/prod-tasks/${id}`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    ),

  updateTaskStatus: (id: number, status: TaskStatus) =>
    apiClient.request(
      `/work/production/prod-tasks/${id}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) }
    ),

  deleteTask: (id: number) =>
    apiClient.request(
      `/work/production/prod-tasks/${id}`,
      { method: 'DELETE' }
    ),

  // ── Subtasks ─────────────────────────────────────────────────────────────

  createSubtask: (taskId: number, payload: { title: string; assignee_id?: number | null }) =>
    apiClient.request(
      `/work/production/tasks/${taskId}/subtasks`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  updateSubtask: (subtaskId: number, payload: Partial<{
    title: string;
    completed: boolean;
    assignee_id: number | null;
    sort_order: number;
  }>) =>
    apiClient.request(
      `/work/production/subtasks/${subtaskId}`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    ),

  deleteSubtask: (subtaskId: number) =>
    apiClient.request(
      `/work/production/subtasks/${subtaskId}`,
      { method: 'DELETE' }
    ),
};

