// Role & Permission Types
export interface Permission {
  id: number
  name: string
  slug: string
  module: string
  description?: string
  created_at: string
  updated_at: string
}

export interface Role {
  id: number
  name: string
  slug: string
  description?: string
  is_active: boolean
  created_at: string
  updated_at: string
  permissions?: Permission[]
  users?: User[]
}

export interface User {
  id: number
  name: string
  email: string
  phone?: string
  avatar?: string
  position?: string
  department?: string
  is_active: boolean
  email_verified_at?: string
  last_login_at?: string
  created_at: string
  updated_at: string
  roles?: Role[]
}

export interface AuthUser extends Omit<User, 'roles'> {
  permissions: string[] // Array of permission slugs
  roles: string[] // Array of role slugs
}

// API Response Types
export interface LoginResponse {
  success: boolean
  message: string
  data: {
    user: User
    token: string
    roles: string[]
    permissions: string[]
  }
}

export interface MeResponse {
  success: boolean
  data: {
    user: User
    roles: string[]
    permissions: string[]
  }
}

export interface RolesResponse {
  success: boolean
  data: Role[]
}

export interface PermissionsResponse {
  success: boolean
  data: Permission[] | Record<string, Permission[]> // Can be grouped by module
}

export interface UsersResponse {
  success: boolean
  data: {
    data: User[]
    current_page: number
    last_page: number
    per_page: number
    total: number
  }
}

// Form Types
export interface CreateRoleRequest {
  name: string
  description?: string
  is_active?: boolean
  permissions?: number[]
}

export interface UpdateRoleRequest extends CreateRoleRequest {
  id: number
}

export interface CreatePermissionRequest {
  name: string
  module: string
  description?: string
}

export interface UpdatePermissionRequest extends CreatePermissionRequest {
  id: number
}

export interface CreateUserRequest {
  name: string
  email: string
  password: string
  phone?: string
  position?: string
  department?: string
  is_active?: boolean
  roles?: number[]
}

export interface UpdateUserRequest {
  name: string
  email: string
  password?: string
  phone?: string
  position?: string
  department?: string
  is_active?: boolean
  roles?: number[]
}

export interface AssignRolesRequest {
  roles: number[]
}

export interface AssignPermissionsRequest {
  permissions: number[]
}

// Permission Check Helpers
export type PermissionSlug = 
  | 'dashboard.view'
  | 'users.view'
  | 'users.create'
  | 'users.edit'
  | 'users.delete'
  | 'users.roles'
  | 'attendance.view'
  | 'attendance.manage'
  | 'leave.view'
  | 'leave.create'
  | 'leave.approve'
  | 'holidays.manage'
  | 'crm.leads.view'
  | 'crm.leads.manage'
  | 'crm.contracts.view'
  | 'crm.contracts.manage'
  | 'crm.billing.view'
  | 'crm.billing.manage'
  | 'crm.commission.view'
  | 'crm.commission.manage'
  | 'work.contracts.view'
  | 'work.contracts.manage'
  | 'work.projects.view'
  | 'work.projects.create'
  | 'work.projects.manage'
  | 'work.tasks.view'
  | 'work.tasks.create'
  | 'work.tasks.manage'
  | 'work.approve'
  | 'studio.view'
  | 'studio.create'
  | 'studio.manage'
  | 'studio.publish'
  | 'training.view'
  | 'training.manage'
  | 'admin.settings.view'
  | 'admin.settings.manage'
  | 'admin.audit.view'
  | 'reports.view'
  | 'reports.export'

export type RoleSlug = 'admin' | 'manager' | 'employee' | 'client'
