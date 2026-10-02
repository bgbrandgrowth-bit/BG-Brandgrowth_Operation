"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { ContractsTopNav } from "@/components/work/contracts-top-nav"
import { Lock } from "lucide-react"

const CONTRACTS_PERMISSIONS = [
  "work.contracts.view",
  "work.contracts.manage",
  "work.projects.view",
  "work.projects.manage",
]

export default function ContractsLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, hasAnyPermission, hasAnyRole } = useAuth()
  const router = useRouter()

  const isSuperAdmin = hasAnyRole(["admin", "super_admin"])
  const canAccess = isSuperAdmin || hasAnyPermission(CONTRACTS_PERMISSIONS)

  useEffect(() => {
    if (!loading && user && !canAccess) {
      router.replace("/")
    }
  }, [user, loading, canAccess, router])

  if (loading) return null

  if (user && !canAccess) {
    return (
      <main className="main-content flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-3 p-8">
          <div className="w-16 h-16 mx-auto bg-red-50 rounded-full flex items-center justify-center">
            <Lock className="w-8 h-8 text-red-400" />
          </div>
          <h2 className="text-xl font-bold text-gray-800">Access Denied</h2>
          <p className="text-sm text-gray-500 max-w-xs">
            You don't have permission to access Contracts Management.
          </p>
        </div>
      </main>
    )
  }

  return (
    <div className="main-content min-h-screen bg-[#F8FAFC] flex flex-col w-auto min-w-0 overflow-x-hidden">
      <ContractsTopNav />
      <div className="flex-1 w-full overflow-x-hidden flex flex-col">
        {children}
      </div>
    </div>
  )
}
