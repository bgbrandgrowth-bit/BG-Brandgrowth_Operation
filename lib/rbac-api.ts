import { apiClient } from './api-client'
import type {
  Role,
  Permission,
  User,
  CreateRoleRequest,
  UpdateRoleRequest,
  CreatePermissionRequest,
  UpdatePermissionRequest,
  CreateUserRequest,
  UpdateUserRequest,
  AssignRolesRequest,
  AssignPermissionsRequest,
} from '@/types/auth'

// Roles API
export const rolesApi = {
  getAll: async () => {
    return await apiClient.request('/roles')
  },

  getById: async (id: number) => {
    return await apiClient.request(`/roles/${id}`)
  },

  create: async (data: CreateRoleRequest) => {
    return await apiClient.request('/roles', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  update: async (id: number, data: UpdateRoleRequest) => {
    return await apiClient.request(`/roles/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  delete: async (id: number) => {
    return await apiClient.request(`/roles/${id}`, {
      method: 'DELETE',
    })
  },

  assignPermissions: async (id: number, data: AssignPermissionsRequest) => {
    return await apiClient.request(`/roles/${id}/permissions`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },
}

// Permissions API
export const permissionsApi = {
  getAll: async (params?: { module?: string; group_by_module?: boolean }) => {
    const query = new URLSearchParams(params as any).toString()
    return await apiClient.request(`/permissions${query ? `?${query}` : ''}`)
  },

  getModules: async () => {
    return await apiClient.request('/permissions/modules/list')
  },

  getById: async (id: number) => {
    return await apiClient.request(`/permissions/${id}`)
  },

  create: async (data: CreatePermissionRequest) => {
    return await apiClient.request('/permissions', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  update: async (id: number, data: UpdatePermissionRequest) => {
    return await apiClient.request(`/permissions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  delete: async (id: number) => {
    return await apiClient.request(`/permissions/${id}`, {
      method: 'DELETE',
    })
  },
}

// Users API
export const usersApi = {
  getAll: async (params?: {
    search?: string
    role?: string
    department?: string
    is_active?: boolean
    per_page?: number
    page?: number
  }) => {
    const query = new URLSearchParams(params as any).toString()
    return await apiClient.request(`/users${query ? `?${query}` : ''}`)
  },

  getById: async (id: number) => {
    return await apiClient.request(`/users/${id}`)
  },

  create: async (data: CreateUserRequest) => {
    return await apiClient.request('/users', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  update: async (id: number, data: UpdateUserRequest) => {
    return await apiClient.request(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  delete: async (id: number) => {
    return await apiClient.request(`/users/${id}`, {
      method: 'DELETE',
    })
  },

  assignRoles: async (id: number, data: AssignRolesRequest) => {
    return await apiClient.request(`/users/${id}/roles`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  toggleStatus: async (id: number) => {
    return await apiClient.request(`/users/${id}/toggle-status`, {
      method: 'POST',
    })
  },
}
