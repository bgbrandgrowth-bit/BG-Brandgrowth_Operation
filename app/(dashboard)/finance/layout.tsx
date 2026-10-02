"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { FinanceTopNav } from "@/components/finance/finance-top-nav"

const FINANCE_AREA_PERMISSIONS = [
  "finance.dashboard.view",
  "finance.income.view",
  "finance.expense.view",
  "finance.receivables.view",
  "finance.payables.view",
  "finance.categories.manage",
  "finance.reports.view",
]

export default function FinanceLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, hasAnyPermission, hasAnyRole } = useAuth()
  const router = useRouter()

  const isSuperAdmin = hasAnyRole(["admin", "super_admin"])
  const canAccess = isSuperAdmin || hasAnyPermission(FINANCE_AREA_PERMISSIONS)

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
        <p className="text-muted-foreground">You don&apos;t have permission to view financial records.</p>
      </div>
    )
  }

  return (
    <div className="main-content min-h-screen bg-background flex flex-col w-auto min-w-0 overflow-x-hidden">
      <FinanceTopNav />
      <div className="flex-1 w-full overflow-x-hidden">
        {children}
      </div>
    </div>
  )
}
