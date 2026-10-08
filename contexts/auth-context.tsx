"use client"

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { apiClient } from '@/lib/api-client'
import { clearPortalToken } from '@/lib/portal-api'

interface User {
  id: number
  name: string
  email: string
  phone?: string
  avatar?: string
  avatar_url?: string
  gender?: string
  date_of_birth?: string
  national_id?: string
  address?: string
  emergency_contact_name?: string
  emergency_contact_phone?: string
  employee_id?: string
  position?: string
  position_label?: string
  department?: string
  department_label?: string
  hire_date?: string
  work_type?: string
  contract_type?: string
  work_location?: string
  work_hours_per_day?: number
  shift_type?: string
  work_start_time?: string
  work_end_time?: string
  late_allowance_minutes?: number
  salary?: string
  salary_currency?: string
  salary_period?: string
  is_active: boolean
  last_login_at?: string
  created_at?: string
  roles?: Array<{
    id: number
    name: string
    slug: string
    description?: string
  }>
}

interface AuthContextType {
  user: User | null
  loading: boolean
  roles: string[]
  permissions: string[]
  justLoggedIn: boolean
  login: (email: string, password: string) => Promise<void>
  register: (data: any) => Promise<void>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
  clearJustLoggedIn: () => void
  hasRole: (role: string) => boolean
  hasAnyRole: (roles: string[]) => boolean
  hasPermission: (permission: string) => boolean
  hasAnyPermission: (permissions: string[]) => boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

// Normalize staff role slugs: both dash and underscore versions for compatibility
const normalizeRole = (role: string): string => {
  return role.toLowerCase().trim()
}

const extractPermissionSlugs = (raw: any): string[] => {
  if (!raw) return []

  const normalize = (value: any): string => {
    if (typeof value === 'string') return value.toLowerCase().trim()
    if (value && typeof value === 'object') {
      const candidate = value.slug || value.name || ''
      return String(candidate).toLowerCase().trim()
    }
    return ''
  }

  if (Array.isArray(raw)) {
    return raw.map(normalize).filter(Boolean)
  }

  if (typeof raw === 'object') {
    return Object.values(raw).map(normalize).filter(Boolean)
  }

  return []
}

// All staff role slugs (includes both dash and underscore variants for compatibility)
const STAFF_ROLES = new Set([
  'admin',
  'super_admin',
  'super-admin',
  'employee',
  'member',
  'user',
  'intern',
  'manager',
  'hr',
  'finance',
  'owner',
  'staff',
  'director',
  'operation-director',
  'operation_director',
  'crm_staff',
  'crm_manager',
  'production_staff',
  'production_manager',
  'it-assistant',
  'it_assistant',
])

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [roles, setRoles] = useState<string[]>([])
  const [permissions, setPermissions] = useState<string[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [initialCheckDone, setInitialCheckDone] = useState(false)
  const [justLoggedIn, setJustLoggedIn] = useState(false)
  const router = useRouter()
  const pathname = usePathname()

  // Check if user is authenticated on mount & restore cached session cleanly on client
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const token = localStorage.getItem('auth_token')
        const savedUser = localStorage.getItem('auth_user')
        const savedRoles = localStorage.getItem('auth_roles')
        const savedPerms = localStorage.getItem('auth_permissions')

        if (token && savedUser) {
          setUser(JSON.parse(savedUser))
          if (savedRoles) setRoles(JSON.parse(savedRoles))
          if (savedPerms) setPermissions(JSON.parse(savedPerms))
        }
        setLoading(false) // Instant 0ms render after hydration tick!
      } catch {
        setLoading(false)
      }

      const handleUnauthorized = () => {
        apiClient.setToken(null)
        try {
          localStorage.removeItem('auth_token')
          localStorage.removeItem('auth_user')
          localStorage.removeItem('auth_roles')
          localStorage.removeItem('auth_permissions')
        } catch { }
        setUser(null)
        setRoles([])
        setPermissions([])
        setLoading(false)
        const currentPath = typeof window !== 'undefined' ? window.location.pathname : ''
        const isPublic = currentPath?.startsWith('/login') || currentPath?.startsWith('/signup') || currentPath?.startsWith('/forgot-password') || currentPath?.startsWith('/client-portal')
        if (currentPath && !isPublic) {
          window.location.href = '/login'
        }
      }

      window.addEventListener('auth:unauthorized', handleUnauthorized)
      return () => {
        window.removeEventListener('auth:unauthorized', handleUnauthorized)
      }
    }
    checkAuth()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const checkAuth = async () => {
    const token = apiClient.getToken()
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : pathname
    
    if (!token) {
      setLoading(false)
      setInitialCheckDone(true)
      // If not on auth page or public page, redirect to login
      const isPublic = currentPath?.startsWith('/login') || currentPath?.startsWith('/signup') || currentPath?.startsWith('/forgot-password') || currentPath?.startsWith('/client-portal')
      if (currentPath && !isPublic) {
        window.location.href = '/login'
      }
      return
    }

    try {
      // 4-second timeout race to prevent indefinite spinning on slow/restarting backend
      const userPromise = apiClient.getUser()
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Auth check timeout')), 4000)
      )
      const response: any = await Promise.race([userPromise, timeoutPromise])
      if (response && response.success) {
        const data = response.data
        const extractSlugs = (raw: any): string[] => {
          if (!raw) return []
          if (Array.isArray(raw)) return raw.map((r: any) => typeof r === 'string' ? r.toLowerCase() : (r.slug || r.name || '').toLowerCase()).filter(Boolean)
          if (typeof raw === 'object') return Object.values(raw).map((r: any) => typeof r === 'string' ? r.toLowerCase() : (r.slug || r.name || '').toLowerCase()).filter(Boolean)
          return []
        }
        const userRoles = [...new Set([...extractSlugs(data.roles), ...extractSlugs(data.user?.roles)])]
        const userPerms = extractPermissionSlugs(data.permissions)

        setUser(data.user)
        setRoles(userRoles)
        setPermissions(userPerms)

        // Cache locally for instant 0ms startup
        try {
          localStorage.setItem('auth_user', JSON.stringify(data.user))
          localStorage.setItem('auth_roles', JSON.stringify(userRoles))
          localStorage.setItem('auth_permissions', JSON.stringify(userPerms))
        } catch { }

        // Role-based redirect guard
        const isStaff = userRoles.length > 0 && userRoles.some(r => STAFF_ROLES.has(normalizeRole(r)))
        const onAuthPage = currentPath?.startsWith('/login') || currentPath?.startsWith('/signup') || currentPath?.startsWith('/forgot-password')
        const onClientPortal = currentPath?.startsWith('/client-portal')
        const onTrainingPage = currentPath?.startsWith('/training') || currentPath?.startsWith('/programs')
        const onDashboard = !onAuthPage && !onClientPortal && !onTrainingPage

        if (!isStaff && onDashboard) {
          router.push('/client-portal')
        } else if (isStaff && onClientPortal) {
          router.push('/')
        }
      }
    } catch (error: any) {
      const errMsg = error?.message || String(error)
      const isUnauthenticated = errMsg.includes('401') || errMsg.includes('Unauthenticated') || errMsg.includes('unauthenticated')
      
      if (isUnauthenticated) {
        // Clear invalid/expired token and prompt user to login
        apiClient.setToken(null)
        try {
          localStorage.removeItem('auth_token')
          localStorage.removeItem('auth_user')
          localStorage.removeItem('auth_roles')
          localStorage.removeItem('auth_permissions')
        } catch { }
        setUser(null)
        setRoles([])
        setPermissions([])
        setLoading(false)
        const isPublic = currentPath?.startsWith('/login') || currentPath?.startsWith('/signup') || currentPath?.startsWith('/forgot-password') || currentPath?.startsWith('/client-portal')
        if (currentPath && !isPublic) {
          window.location.href = '/login'
        }
      } else {
        // Keep user logged in using cached local session
        console.warn('[checkAuth] Backend check error (user remains logged in):', errMsg)
      }
    } finally {
      setLoading(false)
      setInitialCheckDone(true)
    }
  }

  const login = async (email: string, password: string) => {
    const response = await apiClient.login(email, password)
    if (response.success) {
      const data = response.data

      const extractSlugs = (raw: any): string[] => {
        if (!raw) return []
        if (Array.isArray(raw)) {
          return raw.map((r: any) =>
            typeof r === 'string' ? r.toLowerCase() : (r.slug || r.name || '').toLowerCase()
          ).filter(Boolean)
        }
        if (typeof raw === 'object') {
          return Object.values(raw).map((r: any) =>
            typeof r === 'string' ? r.toLowerCase() : (r.slug || r.name || '').toLowerCase()
          ).filter(Boolean)
        }
        if (typeof raw === 'string') return [raw.toLowerCase()]
        return []
      }

      const slugsFromTopLevel = extractSlugs(data.roles)
      const slugsFromUserObj  = extractSlugs(data.user?.roles)
      const userRoles = [...new Set([...slugsFromTopLevel, ...slugsFromUserObj])]
      const userPerms = extractPermissionSlugs(data.permissions)

      const isStaff = userRoles.length > 0 && userRoles.some(r => STAFF_ROLES.has(normalizeRole(r)))

      setUser(data.user)
      setRoles(userRoles)
      setPermissions(userPerms)
      setJustLoggedIn(true)

      // Save to localStorage for instant startup & persistent session
      try {
        localStorage.setItem('auth_user', JSON.stringify(data.user))
        localStorage.setItem('auth_roles', JSON.stringify(userRoles))
        localStorage.setItem('auth_permissions', JSON.stringify(userPerms))
      } catch { }

      if (isStaff) {
        router.push('/')
      } else {
        router.push('/client-portal')
      }
    } else {
      throw new Error(response.message || 'Login failed')
    }
  }

  const clearJustLoggedIn = () => {
    setJustLoggedIn(false)
  }

  const register = async (data: any) => {
    const response = await apiClient.register(data)
    if (response.success) {
      setUser(response.data.user)
      setRoles(response.data.roles || [])
      setPermissions(extractPermissionSlugs(response.data.permissions))
      try {
        localStorage.setItem('auth_user', JSON.stringify(response.data.user))
        localStorage.setItem('auth_roles', JSON.stringify(response.data.roles || []))
        localStorage.setItem('auth_permissions', JSON.stringify(extractPermissionSlugs(response.data.permissions)))
      } catch { }
      router.push('/')
    }
  }

  const logout = async () => {
    try {
      await apiClient.logout()
    } catch (error) {
      // Ignore error, logout locally anyway
    } finally {
      setUser(null)
      setRoles([])
      setPermissions([])
      apiClient.setToken(null)
      clearPortalToken()
      try {
        localStorage.removeItem('auth_user')
        localStorage.removeItem('auth_roles')
        localStorage.removeItem('auth_permissions')
      } catch { }
      router.push('/login')
    }
  }

  const refreshUser = async () => {
    try {
      const response = await apiClient.getUser()
      if (response.success) {
        setUser(response.data.user)
        setRoles(response.data.roles || [])
        setPermissions(extractPermissionSlugs(response.data.permissions))
      }
    } catch (error) {
      console.error('Failed to refresh user:', error)
    }
  }

  const hasRole = (role: string): boolean => {
    const normalized = normalizeRole(role)
    // For generic "manager" check, allow both dash and underscore versions
    if (normalized === 'manager') {
      return roles.some(r => normalizeRole(r) === 'manager' || normalizeRole(r).endsWith('_manager') || normalizeRole(r).endsWith('-manager'))
    }
    // Check for exact match or allow both dash/underscore
    return roles.some(r => {
      const rNorm = normalizeRole(r)
      return rNorm === normalized || 
             rNorm.replace(/_/g, '-') === normalized.replace(/_/g, '-')
    })
  }

  const hasAnyRole = (checkRoles: string[]): boolean => {
    return checkRoles.some(role => hasRole(role))
  }

  const hasPermission = (permission: string): boolean => {
    return permissions.includes(permission.toLowerCase())
  }

  const hasAnyPermission = (checkPermissions: string[]): boolean => {
    return checkPermissions.some(permission => permissions.includes(permission.toLowerCase()))
  }

  return (
    <AuthContext.Provider value={{ 
      user, 
      loading, 
      roles, 
      permissions, 
      justLoggedIn,
      login, 
      register, 
      logout, 
      refreshUser,
      clearJustLoggedIn,
      hasRole,
      hasAnyRole,
      hasPermission,
      hasAnyPermission,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
