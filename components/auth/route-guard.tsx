"use client"

/**
 * RouteGuard — Global dynamic permission enforcement.
 *
 * How it works:
 *  1. Looks up the current pathname in ROUTE_PERMISSION_MAP (built from navigation-config.ts).
 *  2. If the matched route has a permissions array, the user must hold at least ONE of them.
 *  3. Routes with no permissions entry, or an empty permissions array, allow any authenticated user.
 *  4. A "fuzzy" match is used for nested routes: /work/contracts/123 matches /work/contracts.
 *
 * Adding a new protected route?
 *  → Just add it to lib/navigation-config.ts with the correct `permissions` array.
 *    The guard picks it up automatically — zero additional code needed.
 */

import { usePathname, useRouter } from "next/navigation"

import { useAuth } from "@/contexts/auth-context"
import { ROUTE_PERMISSION_MAP } from "@/lib/navigation-config"
import { Loader2 } from "lucide-react"
import { useEffect, useMemo } from "react"

// Routes that skip the permission check entirely (auth-layer handles them)
const ALWAYS_ALLOWED = new Set([
  "/login",
  "/signup",
  "/forgot-password",
  "/profile",
  "/training",
  "/training/overview",
  "/training/knowledge",
  "/training/knowledge-share",
  "/training/programs",
  "/training/consulting",
  "/programs",
])

function findMatchedPermissions(pathname: string): string[] | null {
  // 1. Exact match first
  if (ROUTE_PERMISSION_MAP.has(pathname)) {
    return ROUTE_PERMISSION_MAP.get(pathname)!
  }

  // 2. Prefix match — find the longest matching route prefix
  let bestMatch = ""
  let bestPerms: string[] | null = null

  for (const [route, perms] of ROUTE_PERMISSION_MAP) {
    if (route === "/") continue // don't let root swallow everything
    if (pathname.startsWith(route + "/") || pathname.startsWith(route)) {
      if (route.length > bestMatch.length) {
        bestMatch = route
        bestPerms = perms
      }
    }
  }

  return bestPerms
}

export function RouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { loading, hasAnyPermission } = useAuth()

  const isAllowed = useMemo(() => {
    if (ALWAYS_ALLOWED.has(pathname ?? "")) return true
    if (pathname?.startsWith("/training") || pathname?.startsWith("/programs")) return true
    
    const requiredPerms = findMatchedPermissions(pathname ?? "")
    
    // Route not in config, or no permissions required -> allow
    if (!requiredPerms || requiredPerms.length === 0) return true
    
    return hasAnyPermission(requiredPerms)
  }, [pathname, hasAnyPermission])

  useEffect(() => {
    if (loading || isAllowed) return

    // User is denied access to current path. Find the first allowed route.
    let fallback = "/profile" // Ultimate fallback
    
    for (const [route, perms] of ROUTE_PERMISSION_MAP) {
      if (route === "/") continue // Skip root, we only want actual modules
      if (perms && perms.length > 0 && hasAnyPermission(perms)) {
        fallback = route
        break
      }
    }

    // Edge case loop prevention
    if (pathname !== fallback) {
      router.replace(fallback)
    }
  }, [loading, isAllowed, pathname, hasAnyPermission, router])

  if (loading || !isAllowed) {
    return (
      <div className="main-content min-h-screen bg-background flex flex-col items-center justify-center p-6 space-y-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary/50" />
        <p className="text-sm text-muted-foreground font-medium">
          {loading ? "Verifying access..." : "Redirecting to your authorized workspace..."}
        </p>
      </div>
    )
  }

  return <>{children}</>
}
