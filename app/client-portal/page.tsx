"use client"

import { useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2 } from "lucide-react"
import { setPortalToken } from "@/lib/portal-api"
import { portalApi } from "@/lib/portal-api"

// Handles ?token= URL links and redirects to dashboard
export default function ClientPortalIndex() {
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    const urlToken = searchParams.get("token")
    if (urlToken) {
      ;(async () => {
        try {
          const res = await portalApi.auth({ token: urlToken })
          if (res?.success && res?.access_token) {
            setPortalToken(res.access_token)
          }
        } catch {}
        router.replace("/client-portal/dashboard")
      })()
    } else {
      router.replace("/client-portal/dashboard")
    }
  }, [router, searchParams])

  return (
    <div className="flex items-center justify-center h-screen">
      <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
    </div>
  )
}

