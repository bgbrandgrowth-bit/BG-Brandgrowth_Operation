"use client"

import { useEffect } from "react"
import { workApi } from "@/lib/work-api"
import { attendanceApi, leaveRequestsApi, holidaysApi } from "@/lib/people-api"
import { dashboardApi } from "@/lib/admin-api"
import { getMyDayCache, setMyDayCache, MYDAY_CACHE_TTL_MS } from "@/lib/work-cache"
import { getPageCache, setPageCache, isPageCacheFresh, PAGE_KEYS } from "@/lib/page-cache"
import { useAuth } from "@/contexts/auth-context"

// Small helper: only fetch if cache is missing or stale
function prefetchInto<T>(key: string, fetcher: () => Promise<T | null>) {
  if (!isPageCacheFresh(key)) {
    fetcher()
      .then((data) => { if (data) setPageCache(key, data) })
      .catch(() => {})
  }
}

export function DataPrefetch() {
  const { user, hasAnyPermission } = useAuth()

  useEffect(() => {
    if (!user) return

    // ── My Day ────────────────────────────────────────────────────────────────
    const myDayCache = getMyDayCache()
    const myDayFresh = myDayCache && (Date.now() - myDayCache.timestamp) <= MYDAY_CACHE_TTL_MS
    if (!myDayFresh) {
      workApi.getMyDay()
        .then((res) => {
          if (res?.success && res.data) setMyDayCache({ ...res.data, timestamp: Date.now() })
        })
        .catch(() => {})
    }

    // ── Attendance (today) ────────────────────────────────────────────────────
    if (!isPageCacheFresh(PAGE_KEYS.ATTENDANCE)) {
      Promise.all([
        attendanceApi.getToday(),
        leaveRequestsApi.getAll(),
        holidaysApi.getUpcoming(),
        workApi.getMyDay(),
      ]).then(([attRes, leaveRes, holRes, myDayRes]) => {
        const records = attRes?.success ? (attRes.data as any[] ?? []).map((r: any) => ({
          id: r.id, name: r.name,
          checkIn: r.check_in_at ? new Date(r.check_in_at) : null,
          checkOut: r.check_out_at ? new Date(r.check_out_at) : null,
          status: r.status, hours: r.hours ?? 0, avatar: r.avatar, leaveType: r.leave_type,
        })) : []
        const leaveRequests = leaveRes?.success ? (leaveRes.data as any[] ?? []).map((r: any) => ({
          id: r.id, employeeId: r.employee_id, name: r.name, type: r.type,
          startDate: new Date(r.start_date), endDate: new Date(r.end_date),
          days: r.days, status: r.status, avatar: r.avatar, reason: r.reason,
        })) : []
        const holidays = holRes?.success ? (holRes.data as any[] ?? []).map((h: any) => ({
          id: h.id, name: h.name, date: new Date(h.date), type: h.type,
        })) : []
        const completedTasksToday = myDayRes?.success ? (myDayRes.data?.stats?.today?.completed_tasks ?? 0) : 0
        setPageCache(PAGE_KEYS.ATTENDANCE, { records, leaveRequests, holidays, completedTasksToday })
      }).catch(() => {})
    }

    // ── Leave requests ────────────────────────────────────────────────────────
    if (!isPageCacheFresh(PAGE_KEYS.LEAVE)) {
      leaveRequestsApi.getAll()
        .then((res) => {
          if (res?.success && res.data) {
            const requests = (res.data as any[]).map((r: any) => ({
              id: r.id, employeeId: r.employee_id, employeeName: r.name, type: r.type,
              startDate: new Date(r.start_date), endDate: new Date(r.end_date),
              days: r.days, status: r.status, avatar: r.avatar, reason: r.reason,
              appliedDate: new Date(r.created_at),
            }))
            setPageCache(PAGE_KEYS.LEAVE, { requests })
          }
        })
        .catch(() => {})
    }

    // ── Work tasks ────────────────────────────────────────────────────────────
    if (!isPageCacheFresh(PAGE_KEYS.TASKS)) {
      workApi.getAllTasks()
        .then((res: any) => { if (res?.success) setPageCache(PAGE_KEYS.TASKS, { tasks: res.data || [] }) })
        .catch(() => {})
    }

    // ── Admin dashboard stats (only for admins/managers) ──────────────────────
    const canAccessAdmin = hasAnyPermission([
      'users.view', 'users.roles', 'admin.roles.view', 'admin.contracts.view', 'admin.services.view'
    ])
    if (canAccessAdmin && !isPageCacheFresh(PAGE_KEYS.DAILY_REPORTS)) {
      dashboardApi.get()
        .then((res: any) => { if (res?.success && res.data) setPageCache(PAGE_KEYS.DAILY_REPORTS, res.data) })
        .catch(() => {})
    }

  }, [user, hasAnyPermission])

  return null
}
