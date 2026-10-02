"use client"

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/contexts/auth-context'

// Any role that should access the admin area must have at least ONE of these permissions.
// Assign permissions to custom roles from the Roles & Permissions page — no code changes needed.
const ADMIN_AREA_PERMISSIONS = [
  'users.view',
  'users.roles',
  'admin.roles.view',
  'admin.contracts.view',
  'admin.services.view',
  'admin.templates.view',
  'admin.notifications.view',
  'admin.knowledge.view',
  'admin.audit.view',
  'admin.reminders.view',
  'work.recycle-bin',
]

import { AdminTopNav } from '@/components/admin/admin-top-nav'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, hasAnyPermission } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && user && !hasAnyPermission(ADMIN_AREA_PERMISSIONS)) {
      router.replace('/')
    }
  }, [user, loading, hasAnyPermission, router])

  if (loading) return null

  if (user && !hasAnyPermission(ADMIN_AREA_PERMISSIONS)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <h2 className="text-xl font-semibold">Access Denied</h2>
        <p className="text-muted-foreground">You don&apos;t have permission to view this page.</p>
      </div>
    )
  }

  return (
    <div className="main-content min-h-screen bg-background flex flex-col w-auto min-w-0 overflow-x-hidden">
      <AdminTopNav />
      <div className="flex-1 w-full overflow-x-hidden">
        {children}
      </div>
    </div>
  )
}
