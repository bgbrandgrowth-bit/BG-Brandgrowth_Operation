import { apiClient } from './api-client'

export interface Reminder {
  id: number
  title: string
  body: string
  type: 'checkin' | 'birthday' | 'custom' | 'public' | 'urgent'
  target: 'all' | 'role' | 'user'
  target_value?: string | null
  scheduled_at?: string | null
  is_active: boolean
  is_published: boolean
  created_by: number
  creator?: { id: number; name: string; avatar?: string | null }
  created_at: string
  updated_at: string
}

export interface ReminderPayload {
  title: string
  body: string
  type?: 'checkin' | 'birthday' | 'custom' | 'public' | 'urgent'
  target?: 'all' | 'role' | 'user'
  target_value?: string | null
  scheduled_at?: string | null
  is_active?: boolean
  is_published?: boolean
}

export const remindersApi = {
  /** Admin: list all reminders. */
  list: async (): Promise<{ success: boolean; data: Reminder[] }> =>
    apiClient.request('/admin/reminders'),

  /** All authenticated users: list published reminders visible to them. */
  listMine: async (): Promise<{ success: boolean; data: Reminder[] }> =>
    apiClient.request('/reminders'),

  /** Get single reminder (admin). */
  get: async (id: number): Promise<{ success: boolean; data: Reminder }> =>
    apiClient.request(`/admin/reminders/${id}`),

  /** Create a new reminder (admin). */
  create: async (payload: ReminderPayload): Promise<{ success: boolean; data: Reminder; message: string }> =>
    apiClient.request('/admin/reminders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  /** Update a reminder (admin). */
  update: async (id: number, payload: Partial<ReminderPayload>): Promise<{ success: boolean; data: Reminder; message: string }> =>
    apiClient.request(`/admin/reminders/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  /** Toggle publish status (admin). */
  publish: async (id: number): Promise<{ success: boolean; data: Reminder; message: string }> =>
    apiClient.request(`/admin/reminders/${id}/publish`, { method: 'POST' }),

  /** Delete a reminder (admin). */
  delete: async (id: number): Promise<{ success: boolean; message: string }> =>
    apiClient.request(`/admin/reminders/${id}`, { method: 'DELETE' }),
}
