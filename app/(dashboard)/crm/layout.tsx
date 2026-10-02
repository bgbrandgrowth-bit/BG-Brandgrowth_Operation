"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { CrmTopNav } from "@/components/crm/crm-top-nav"

const CRM_AREA_PERMISSIONS = [
  "crm.clients.view",
  "crm.clients.manage",
  "crm.leads.view",
  "crm.leads.manage",
  "crm.contracts.view",
  "crm.contracts.manage",
  "crm.billing.view",
  "crm.billing.manage",
  "crm.commission.view",
  "crm.commission.manage",
]

export default function CrmLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, hasAnyPermission, hasAnyRole } = useAuth()
  const router = useRouter()

  const isSuperAdmin = hasAnyRole(["admin", "super_admin"])
  const canAccess = isSuperAdmin || hasAnyPermission(CRM_AREA_PERMISSIONS)

  useEffect(() => {
    if (!loading && user && !canAccess) {
      router.replace("/")
    }
  }, [user, loading, canAccess, router])

  if (loading) return null

  if (user && !canAccess) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <h2 className="text-xl font-semibold">Access Denied</h2>
        <p className="text-muted-foreground">You don&apos;t have permission to access CRM modules.</p>
      </div>
    )
  }

  return (
    <div className="main-content min-h-screen bg-background flex flex-col w-auto min-w-0 overflow-x-hidden">
      <CrmTopNav />
      <div className="flex-1 w-full overflow-x-hidden">
        {children}
      </div>
    </div>
  )
}
