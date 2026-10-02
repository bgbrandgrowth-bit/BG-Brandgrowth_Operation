import { apiClient } from './api-client'

export interface ClientGroup {
  id: number
  name: string
  contact: string
  telegram_group_id: string | null
  telegram_notify_requests: boolean
  telegram_notify_deliverables: boolean
  request_message_template: string | null
  delivery_message_template: string | null
  connected: boolean
}

export const notificationApi = {
  // Get notification settings
  getSettings: async () => {
    return apiClient.request('/admin/notifications/settings')
  },

  // Update notification settings
  updateSettings: async (data: any) => {
    return apiClient.request('/admin/notifications/settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  // Test Telegram connection
  testTelegram: async (bot_token: string, group_id: string) => {
    return apiClient.request('/admin/notifications/test-telegram', {
      method: 'POST',
      body: JSON.stringify({ bot_token, group_id }),
    })
  },

  // Test message template
  testTemplate: async (message: string, template_type?: string) => {
    return apiClient.request('/admin/notifications/test-template', {
      method: 'POST',
      body: JSON.stringify({ message, template_type }),
    })
  },

  // ── Client Telegram Groups ──────────────────────────────────────────────────

  // List all CRM clients with their telegram group settings
  getClientGroups: async (): Promise<{ success: boolean; data: ClientGroup[] }> => {
    return apiClient.request('/admin/notifications/client-groups')
  },

  // Update a specific client's telegram group settings
  updateClientGroup: async (clientId: number, data: {
    telegram_group_id: string | null
    telegram_notify_requests: boolean
    telegram_notify_deliverables: boolean
    request_message_template?: string | null
    delivery_message_template?: string | null
  }) => {
    return apiClient.request(`/admin/notifications/client-groups/${clientId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  // Send a test message to a specific client's telegram group
  testClientGroup: async (clientId: number, template_type?: 'request' | 'delivery', template?: string) => {
    return apiClient.request(`/admin/notifications/client-groups/${clientId}/test`, {
      method: 'POST',
      body: JSON.stringify({ template_type, template, message: template }),
    })
  },

  // Broadcast a custom message to the team Telegram group
  sendTeamMessage: async (message: string, target: 'team' | 'internal_alert' = 'team') => {
    return apiClient.request('/admin/notifications/send-team-message', {
      method: 'POST',
      body: JSON.stringify({ message, target }),
    })
  },

  // Send an announcement to the secondary internal alert group using template
  sendInternalAlert: async (announcement: string, template?: string) => {
    return apiClient.request('/admin/notifications/send-internal-alert', {
      method: 'POST',
      body: JSON.stringify({ announcement, template }),
    })
  },
}
