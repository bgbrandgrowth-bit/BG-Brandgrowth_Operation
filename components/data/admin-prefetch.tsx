"use client"

import { useEffect } from "react"
import { usersApi, rolesApi, permissionsApi, departmentsApi, positionsApi } from "@/lib/admin-api"
import {
  USERS_CACHE_TTL_MS,
  ROLES_CACHE_TTL_MS,
  getUsersCache,
  setUsersCache,
  getRolesCache,
  setRolesCache,
  isUsersFetchInFlight,
  setUsersFetchInFlight,
} from "@/lib/admin-cache"
import { useAuth } from "@/contexts/auth-context"

export function AdminPrefetch() {
  const { user, hasAnyRole, hasPermission } = useAuth()

  const isSuperAdmin = hasAnyRole(['admin', 'super_admin'])

  // True if this user can access /api/admin/users and /api/admin/users/stats
  const canReadUsers = isSuperAdmin || hasPermission('users.view')

  // True if this user can access /api/admin/roles
  const canReadRoles = isSuperAdmin || hasPermission('admin.roles.view')

  useEffect(() => {
    if (!user) return

    // ── User / Department prefetch (deferred so it never competes with primary page LCP) ──────
    const idleId = setTimeout(() => {
      if (canReadUsers) {
        const usersCache = getUsersCache()
        const usersFresh = usersCache && (Date.now() - usersCache.timestamp) <= USERS_CACHE_TTL_MS

        if (!usersFresh && !isUsersFetchInFlight()) {
          setUsersFetchInFlight(true)
          Promise.all([
            usersApi.getAll({ per_page: 50 }),
            canReadRoles ? rolesApi.getAll() : Promise.resolve({ success: true, data: { data: [] } }),
            departmentsApi.getAll(),
            positionsApi.getAll(),
          ])
            .then(([usersRes, rolesRes, deptsRes, posRes]) => {
              if (usersRes?.success) {
                setUsersCache({
                  users:       usersRes.data?.data || [],
                  stats:       (usersRes as any)?.stats || null,
                  roles:       rolesRes?.data?.data || [],
                  departments: deptsRes?.data?.data || deptsRes?.data || [],
                  positions:   posRes?.data || [],
                  timestamp:   Date.now(),
                })
              }
            })
            .catch(() => {})
            .finally(() => {
              setUsersFetchInFlight(false)
            })

          // Safety-net: release the flag after 10 s regardless
          setTimeout(() => setUsersFetchInFlight(false), 10_000)
        }
      } else if (canReadRoles) {
        // ── Roles / Permissions prefetch (roles-only users) ──────────────────
        const rolesCache = getRolesCache()
        const rolesFresh = Boolean(rolesCache && (Date.now() - (rolesCache?.timestamp ?? 0)) <= ROLES_CACHE_TTL_MS)

        if (!rolesFresh) {
          Promise.all([rolesApi.getAll(), permissionsApi.getGrouped()])
            .then(([rolesRes, permissionsRes]) => {
              if (rolesRes?.success && permissionsRes?.success) {
                setRolesCache({
                  roles:            rolesRes.data?.data || [],
                  permissionGroups: permissionsRes.data || [],
                  timestamp:        Date.now(),
                })
              }
            })
            .catch(() => {})
        }
      }
    }, 1200)

    return () => clearTimeout(idleId)
  }, [user, canReadUsers, canReadRoles])

  return null
}
