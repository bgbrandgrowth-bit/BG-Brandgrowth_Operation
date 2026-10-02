import { apiClient } from './api-client';

// ─── Types ────────────────────────────────────────────────────────────────────

export type TplCategory = string;  // dynamic — matches Service Category slug

export interface TplSubtask {
  id: number;
  title: string;
  responsible_role: string | null;
  estimated_hours: number | null;
  order_index: number;
}

export interface TplTask {
  id: number;
  title: string;
  responsible_role: string | null;
  estimated_hours: number | null;
  order_index: number;
  subtasks: TplSubtask[];
}

export interface TplGroup {
  id: number;
  name: string;
  responsible_role: string | null;
  order_index: number;
  tasks: TplTask[];
}

export interface DeliverableTemplate {
  id: number;
  name: string;
  category: TplCategory;
  description: string | null;
  is_active: boolean;
  /** Minimum calendar days required to complete this deliverable type.
   *  Enforced as minimum due-date window in request forms. */
  delivery_days: number | null;
  deleted_at?: string | null;
  groups: TplGroup[];
}

// ─── API ──────────────────────────────────────────────────────────────────────

export const deliverableTemplateApi = {
  getAll: () =>
    apiClient.request('/work/deliverable-templates') as Promise<{ success: boolean; data: DeliverableTemplate[] }>,

  getOne: (id: number) =>
    apiClient.request(`/work/deliverable-templates/${id}`) as Promise<{ success: boolean; data: DeliverableTemplate }>,

  create: (payload: {
    name: string;
    category: TplCategory;
    description?: string;
    is_active?: boolean;
    delivery_days?: number | null;
    groups?: Omit<TplGroup, 'id'>[];
  }) =>
    apiClient.request('/work/deliverable-templates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }) as Promise<{ success: boolean; data: DeliverableTemplate }>,

  update: (id: number, payload: Partial<DeliverableTemplate & { groups: Omit<TplGroup, 'id'>[] }>) =>
    apiClient.request(`/work/deliverable-templates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }) as Promise<{ success: boolean; data: DeliverableTemplate }>,

  delete: (id: number) =>
    apiClient.request(`/work/deliverable-templates/${id}`, { method: 'DELETE' }) as Promise<{ success: boolean }>,

  /** Apply template to a specific prod_deliverable — creates task groups + tasks from template */
  applyToDeliverable: (
    deliverableId: number,
    templateId: number,
    config?: {
      default_assignee_id?: number | null;
      default_due_date?: string;
      group_overrides?: Array<{ group_index: number; assignee_id?: number | null; due_date?: string }>;
    }
  ) =>
    apiClient.request(
      `/work/production/deliverables/${deliverableId}/apply-template/${templateId}`,
      {
        method: 'POST',
        ...(config ? { body: JSON.stringify(config) } : {}),
      }
    ) as Promise<{ success: boolean; message: string }>,

  /** Return soft-deleted templates */
  getTrashed: () =>
    apiClient.request('/work/deliverable-templates/trashed') as Promise<{ success: boolean; data: DeliverableTemplate[] }>,

  /** Restore a soft-deleted template */
  restore: (id: number) =>
    apiClient.request(`/work/deliverable-templates/${id}/restore`, { method: 'POST' }) as Promise<{ success: boolean; data: DeliverableTemplate }>,
};
