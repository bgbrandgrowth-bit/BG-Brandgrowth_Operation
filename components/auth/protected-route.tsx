"use client"

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useAuth } from '@/contexts/auth-context'

// Normalize staff role slugs: both dash and underscore versions for compatibility
const normalizeRole = (role: string): string => {
  const normalized = role.toLowerCase().trim()
  // Ensure we check both dash and underscore versions
  return normalized
}

// All staff role slugs (includes both dash and underscore variants)
const STAFF_ROLES = new Set([
  'admin',
  'super_admin',
  'super-admin',
  'employee',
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

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, roles } = useAuth()
  const [mounted, setMounted] = useState(false)
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    setMounted(true)
  }, [])

  // Check if user has any staff role
  const isStaff = roles.length > 0 && roles.some(r => STAFF_ROLES.has(normalizeRole(r)))
  // Redirect to portal: explicit client role, OR zero roles (no system access granted)
  const requiresPortal = !isStaff

  useEffect(() => {
    if (!mounted || loading) return
    if (!user) {
      window.location.href = '/login'
      return
    }
    if (requiresPortal) {
      // Not a staff member — send to client portal
      router.replace('/client-portal')
    }
  }, [user, loading, requiresPortal, router, mounted])

  // Safety fallback: if mounted and user is still null after 1.5s, redirect to login
  useEffect(() => {
    if (!mounted) return
    const timer = setTimeout(() => {
      if (!user) {
        window.location.href = '/login'
      }
    }, 1500)
    return () => clearTimeout(timer)
  }, [user, mounted])

  // While auth is resolving or server-side hydration — show spinner matching SSR Exactly
  if (!mounted || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background" suppressHydrationWarning>
        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent" />
      </div>
    )
  }

  // Not logged in OR not a staff member → render nothing while redirect fires
  if (!user || requiresPortal) return null

  return <>{children}</>
}
