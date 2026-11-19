"use client"

import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react"
import { contractsApi } from "@/lib/admin-api"
import { leaveRequestsApi } from "@/lib/people-api"
import { workApi } from "@/lib/work-api"
import { productionApi } from "@/lib/production-api"
import { crmContractsApi } from "@/lib/crm-api"
import { useAuth } from "@/contexts/auth-context"
import { usePathname } from "next/navigation"

// ─── Types ──────────────────────────────────────────────────────────────────

export interface GlobalAlert {
  id: string
  severity: "error" | "warning" | "info"
  signal: "overdue" | "review" | "unassigned" | "requests" | "contract" | "expiry" | "leave" | "event" | "today"
  /** Optional key to prevent double counting equivalent alerts in parent nav totals */
  dedupe_key?: string
  title: string
  description: string
  href: string
  count: number
}

interface AlertsContextValue {
  alerts: GlobalAlert[]
  totalCount: number
  /** Count for a specific route (sum of all alerts pointing to that href) */
  countFor: (href: string) => number
  /** Count for a parent route (sum of all child alerts whose href starts with parentHref) */
  countUnder: (parentHref: string) => number
  refresh: () => void
  lastUpdated: Date | null
}

// ─── Context ────────────────────────────────────────────────────────────────

const AlertsContext = createContext<AlertsContextValue>({
  alerts: [],
  totalCount: 0,
  countFor: () => 0,
  countUnder: () => 0,
  refresh: () => {},
  lastUpdated: null,
})

export const useAlerts = () => useContext(AlertsContext)

// ─── Provider ───────────────────────────────────────────────────────────────

const POLL_INTERVAL = 5 * 60 * 1000 // 5 minutes

const getAssignmentSeenKey = (userId: number) => `alerts:my-work:last-seen-assignment:v2:${userId}`

const parseMs = (value: string | null | undefined): number => {
  if (!value) return 0
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? ms : 0
}

const parseLocalDate = (dateStr: string | null | undefined) => {
  if (!dateStr) return null
  const raw = String(dateStr).slice(0, 10)
  const [y, m, d] = raw.split("-").map(Number)
  if (y && m && d) {
    return new Date(y, m - 1, d)
  }
  const parsed = new Date(dateStr)
  parsed.setHours(0, 0, 0, 0)
  return parsed
}

export function AlertsProvider({ children }: { children: React.ReactNode }) {
  const [alerts, setAlerts] = useState<GlobalAlert[]>([])
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const fetchingRef = useRef(false)
  const { user, permissions, hasRole, hasAnyPermission } = useAuth()
  const pathname = usePathname()

  const fetchAlerts = useCallback(async () => {
    if (fetchingRef.current) return
    if (!user?.id) {
      setAlerts([])
      setLastUpdated(new Date())
      return
    }
    fetchingRef.current = true

    const next: GlobalAlert[] = []

    const canManageWork =
      hasAnyPermission([
        "work.contracts.manage",
        "work.tasks.manage",
        "work.deliver.manage",
        "work.projects.manage",
        "admin.roles.view",
      ]) ||
      (user?.roles?.some((r) => ["admin", "operation-director", "production_manager", "manager"].includes(r.slug)) ?? false)

    const canManageCrm =
      hasAnyPermission(["crm.contracts.view", "crm.contracts.manage"]) ||
      (user?.roles?.some((r) => ["admin", "operation-director", "manager"].includes(r.slug)) ?? false)

    const canApproveLeave =
      hasAnyPermission(["leave.approve", "attendance.manage"]) ||
      (user?.roles?.some((r) => ["admin", "operation-director", "manager"].includes(r.slug)) ?? false)

    const canViewAdminContracts =
      hasAnyPermission(["admin.contracts.view", "work.contracts.manage"]) ||
      (user?.roles?.some((r) => ["admin", "operation-director"].includes(r.slug)) ?? false)

    // ── CRM Pending Contracts ───────────────────────────────────────────────
    if (canManageCrm) {
      try {
        const crmData = await crmContractsApi.getList({ per_page: 1 })
        const pendingContracts = crmData?.stats?.pending ?? 0
        if (pendingContracts > 0) {
          next.push({
            id: "crm_contract_pending",
            severity: "info",
            signal: "contract",
            title: "Pending Contracts",
            description: `${pendingContracts} contract${pendingContracts !== 1 ? "s" : ""} awaiting activation`,
            href: "/crm/contracts",
            count: pendingContracts,
          })
        }
      } catch {
        // silently fail
      }
    }

    // ── Contracts (admin — expired/expiring) ───────────────────────────────
    if (canViewAdminContracts) {
      try {
        const data = await contractsApi.getOverview({ per_page: 1 })
        const stats = data?.stats ?? {}

        if ((stats.expired ?? 0) > 0) {
          next.push({
            id: "contract_expired",
            severity: "error",
            signal: "expiry",
            title: "Expired Contracts",
            description: `${stats.expired} contract${stats.expired !== 1 ? "s" : ""} have expired`,
            href: "/admin/contracts",
            count: stats.expired,
          })
        }
        if ((stats.expiring_soon ?? 0) > 0) {
          next.push({
            id: "contract_expiring",
            severity: "warning",
            signal: "expiry",
            title: "Contracts Expiring Soon",
            description: `${stats.expiring_soon} active contract${stats.expiring_soon !== 1 ? "s" : ""} expire within 30 days`,
            href: "/admin/contracts",
            count: stats.expiring_soon,
          })
        }
      } catch {
        // silently fail
      }
    }

    // ── Leave requests ─────────────────────────────────────────────────────
    if (canApproveLeave) {
      try {
        const leaveData = await leaveRequestsApi.getAll()
        const all = Array.isArray(leaveData) ? leaveData : (leaveData?.data ?? [])
        const pending = all.filter((r: any) => r.status === "pending").length
        if (pending > 0) {
          next.push({
            id: "leave_pending",
            severity: "info",
            signal: "leave",
            title: "Pending Leave Requests",
            description: `${pending} leave request${pending !== 1 ? "s" : ""} awaiting approval`,
            href: "/people/leave",
            count: pending,
          })
        }
      } catch {
        // silently fail
      }
    }

    // ── Pending event RSVPs ────────────────────────────────────────
    try {
      const rsvpData = await workApi.getPendingRsvps()
      const pending = Array.isArray(rsvpData?.data) ? rsvpData.data.length : 0
      if (pending > 0) {
        next.push({
          id: "event_rsvp_pending",
          severity: "info",
          signal: "event",
          title: "Event Invitations",
          description: `${pending} event${pending !== 1 ? "s" : ""} awaiting your response`,
          href: "/work/myday",
          count: pending,
        })
      }
    } catch {
      // silently fail
    }

    // ── Personal Work Alerts (strictly current user) ───────────────────────
    try {
      const [myTasksRes, myDeliverablesRes] = await Promise.allSettled([
        productionApi.getMyTasks(),
        productionApi.getMyDeliverables(false, false),
      ])
      const myTasks = myTasksRes.status === "fulfilled" && Array.isArray(myTasksRes.value?.data)
        ? myTasksRes.value.data
        : []
      const myDeliverables = myDeliverablesRes.status === "fulfilled" && Array.isArray(myDeliverablesRes.value?.data)
        ? myDeliverablesRes.value.data
        : []
      const now = new Date()
      now.setHours(0, 0, 0, 0)

      // Overdue tasks
      const myOverdue = myTasks.filter((t: any) => {
        if (!t?.due_date) return false
        if (t.status === "done" || t.status === "cancelled") return false
        const due = parseLocalDate(t.due_date)
        if (!due) return false
        return due.getTime() < now.getTime()
      }).length

      if (myOverdue > 0) {
        next.push({
          id: "my_work_overdue_tasks",
          severity: "error",
          signal: "overdue",
          dedupe_key: "work_overdue",
          title: "My Overdue Tasks",
          description: `${myOverdue} overdue task${myOverdue !== 1 ? "s" : ""} in My Work`,
          href: "/work/my-work",
          count: myOverdue,
        })
      }

      // Overdue deliverables
      const myOverdueDeliverables = myDeliverables.filter((d: any) => {
        if (!d?.due_date) return false
        if (d.status === "done" || d.status === "cancelled") return false
        const due = parseLocalDate(d.due_date)
        if (!due) return false
        return due.getTime() < now.getTime()
      }).length

      if (myOverdueDeliverables > 0) {
        next.push({
          id: "my_work_overdue_deliverables",
          severity: "error",
          signal: "overdue",
          dedupe_key: "my_work_overdue_deliverables",
          title: "My Overdue Deliverables",
          description: `${myOverdueDeliverables} deliverable${myOverdueDeliverables !== 1 ? "s" : ""} overdue in My Work`,
          href: "/work/my-work",
          count: myOverdueDeliverables,
        })
      }

      // Tasks due today
      const myDueToday = myTasks.filter((t: any) => {
        if (!t?.due_date) return false
        if (t.status === "done" || t.status === "cancelled") return false
        const due = parseLocalDate(t.due_date)
        if (!due) return false
        return due.getTime() === now.getTime()
      }).length

      if (myDueToday > 0) {
        next.push({
          id: "my_work_due_today",
          severity: "warning",
          signal: "today",
          title: "Tasks Due Today",
          description: `${myDueToday} task${myDueToday !== 1 ? "s" : ""} due today in My Work`,
          href: "/work/my-work",
          count: myDueToday,
        })
      }

      // Deliverables due today
      const myDeliverablesDueToday = myDeliverables.filter((d: any) => {
        if (!d?.due_date) return false
        if (d.status === "done" || d.status === "cancelled") return false
        const due = parseLocalDate(d.due_date)
        if (!due) return false
        return due.getTime() === now.getTime()
      }).length

      if (myDeliverablesDueToday > 0) {
        next.push({
          id: "my_work_deliverables_due_today",
          severity: "warning",
          signal: "today",
          title: "Deliverables Due Today",
          description: `${myDeliverablesDueToday} deliverable${myDeliverablesDueToday !== 1 ? "s" : ""} due today in My Work`,
          href: "/work/my-work",
          count: myDeliverablesDueToday,
        })
      }

      // New assignments (My Work): show in sidebar until user opens My Work.
      if (typeof window !== "undefined" && user?.id) {
        const key = getAssignmentSeenKey(user.id)
        const existing = window.localStorage.getItem(key)
        const storedSeen = existing ? Number(existing) : NaN
        const lastSeenMs = Number.isFinite(storedSeen) ? storedSeen : 0

        const taskAssignmentTimes = myTasks.flatMap((t: any) => {
          const times: number[] = []
          if (t?.assignee_id === user.id) {
            const leadAssignedMs = parseMs(t?.assigned_at ?? null)
            if (leadAssignedMs > 0) times.push(leadAssignedMs)
          }
          const mine = Array.isArray(t?.assignees)
            ? t.assignees.find((a: any) => a?.id === user.id)
            : null
          const multiAssignedMs = parseMs(mine?.assigned_at ?? null)
          if (multiAssignedMs > 0) times.push(multiAssignedMs)
          return times
        })

        const deliverableAssignmentTimes = myDeliverables.flatMap((d: any) => {
          if (d?.assigned_to !== user.id) return []
          const assignedMs = parseMs(d?.assigned_at ?? null)
          return assignedMs > 0 ? [assignedMs] : []
        })

        const allAssignmentTimes = [...taskAssignmentTimes, ...deliverableAssignmentTimes]
        const latestAssignmentMs = allAssignmentTimes.length > 0 ? Math.max(...allAssignmentTimes) : 0

        // First run for this user: seed baseline from current data (not Date.now)
        // so historical assignments don't spam, and clock skew doesn't suppress new ones.
        if (!existing) {
          window.localStorage.setItem(key, String(latestAssignmentMs))
        }

        const unseenAssignments = allAssignmentTimes
          .filter((ms) => ms > lastSeenMs)
          .length

        if (unseenAssignments > 0) {
          next.push({
            id: "my_work_new_assignments",
            severity: "info",
            signal: "requests",
            title: "New Assignments",
            description: `${unseenAssignments} new assignment${unseenAssignments !== 1 ? "s" : ""} added to My Work`,
            href: "/work/my-work",
            count: unseenAssignments,
          })
        }

        // Tasks pending acceptance (Inbox badge)
        // Only count tasks that are genuinely in the pending state and not yet accepted.
        // In-progress / completed tasks should not appear in the inbox count even if accepted_at is somehow null.
        const unacceptedCount = myTasks.filter((t: any) =>
          !t.accepted_at &&
          (t.status === "pending" || t.status === "in_progress") &&
          t.status !== "done" &&
          t.status !== "completed" &&
          t.status !== "cancelled"
        ).length
        if (unacceptedCount > 0) {
          next.push({
            id: "my_work_inbox_unaccepted",
            severity: "warning",
            signal: "requests",
            title: "Tasks to Accept",
            description: `${unacceptedCount} task${unacceptedCount !== 1 ? "s" : ""} waiting in your Inbox`,
            href: "/work/my-work",
            count: unacceptedCount,
          })
        }
      }
    } catch {
      // silently fail
    }

    // ── Delivery Management Alerts (Only for managers / admins) ────────────
    if (canManageWork) {
      try {
        const stats = await productionApi.getStats()

        if ((stats?.overdue_tasks ?? 0) > 0) {
          next.push({
            id: "work_overdue_tasks",
            severity: "error",
            signal: "overdue",
            dedupe_key: "work_overdue",
            title: "Overdue Tasks",
            description: `${stats.overdue_tasks} task${stats.overdue_tasks !== 1 ? "s" : ""} overdue in delivery`,
            href: "/work/contracts/task-board",
            count: stats.overdue_tasks,
          })
        }

        if ((stats?.overdue_deliverables ?? 0) > 0) {
          next.push({
            id: "work_overdue_deliverables",
            severity: "error",
            signal: "overdue",
            dedupe_key: "work_overdue_deliverables",
            title: "Overdue Deliverables",
            description: `${stats.overdue_deliverables} deliverable${stats.overdue_deliverables !== 1 ? "s" : ""} overdue`,
            href: "/work/deliverables",
            count: stats.overdue_deliverables,
          })
        }

        if ((stats?.today_deliverables ?? 0) > 0) {
          next.push({
            id: "work_today_deliverables",
            severity: "warning",
            signal: "today",
            title: "Deliverables Due Today",
            description: `${stats.today_deliverables} deliverable${stats.today_deliverables !== 1 ? "s" : ""} due today`,
            href: "/work/deliverables",
            count: stats.today_deliverables,
          })
        }

        if ((stats?.today_tasks ?? 0) > 0) {
          next.push({
            id: "work_today_tasks",
            severity: "warning",
            signal: "today",
            title: "Tasks Due Today",
            description: `${stats.today_tasks} task${stats.today_tasks !== 1 ? "s" : ""} due today`,
            href: "/work/contracts/task-board",
            count: stats.today_tasks,
          })
        }

        if ((stats?.in_review_48h ?? 0) > 0) {
          next.push({
            id: "work_review_stalled",
            severity: "warning",
            signal: "review",
            title: "Tasks In Review",
            description: `${stats.in_review_48h} task${stats.in_review_48h !== 1 ? "s" : ""} in review over 48h`,
            href: "/work/contracts/task-board",
            count: stats.in_review_48h,
          })
        }

        if ((stats?.unassigned_tasks ?? 0) > 0) {
          next.push({
            id: "work_unassigned_tasks",
            severity: "warning",
            signal: "unassigned",
            title: "Unassigned Tasks",
            description: `${stats.unassigned_tasks} task${stats.unassigned_tasks !== 1 ? "s" : ""} need assignees`,
            href: "/work/contracts/task-board",
            count: stats.unassigned_tasks,
          })
        }

        if ((stats?.new_requests ?? 0) > 0) {
          next.push({
            id: "work_new_requests",
            severity: "warning",
            signal: "requests",
            title: "Pending Inbox Requests",
            description: `${stats.new_requests} new request${stats.new_requests !== 1 ? "s" : ""} waiting for review`,
            href: "/work/contracts/inbox",
            count: stats.new_requests,
          })
        }

        // Approved requests not yet converted
        try {
          const inboxRes = await productionApi.getInbox({})
          const inboxItems = (inboxRes as any)?.data ?? []
          const notConverted = inboxItems.filter((i: any) => i.status === "approved" && i.type !== "notification").length
          if (notConverted > 0) {
            next.push({
              id: "work_inbox_not_converted",
              severity: "warning",
              signal: "requests",
              title: "Requests Not Converted",
              description: `${notConverted} approved request${notConverted !== 1 ? "s" : ""} not yet converted to deliverable${notConverted !== 1 ? "s" : ""}`,
              href: "/work/contracts/inbox",
              count: notConverted,
            })
          }
        } catch {
          // silently fail
        }
      } catch {
        // silently fail
      }
    }

    setAlerts(next)
    setLastUpdated(new Date())
    fetchingRef.current = false
  }, [user, permissions, hasAnyPermission, hasRole])

  useEffect(() => {
    fetchAlerts()
    const timer = setInterval(fetchAlerts, POLL_INTERVAL)
    return () => clearInterval(timer)
  }, [fetchAlerts])

  // Opening My Work marks assignment notifications as seen.
  useEffect(() => {
    if (typeof window === "undefined") return
    if (!user?.id) return
    if (!pathname?.startsWith("/work/my-work")) return
    window.localStorage.setItem(getAssignmentSeenKey(user.id), String(Date.now()))
    void fetchAlerts()
  }, [pathname, user?.id, fetchAlerts])

  // Real-time refresh listener (when any API data changes)
  useEffect(() => {
    const handleRefresh = () => {
      // Refetch alerts when data changes in real-time
      void fetchAlerts()
    }
    window.addEventListener("app:refresh", handleRefresh)
    return () => window.removeEventListener("app:refresh", handleRefresh)
  }, [fetchAlerts])

  const sumDeduped = (items: GlobalAlert[]) => {
    const bucket = new Map<string, number>()
    for (const a of items) {
      const key = a.dedupe_key ?? a.id
      const prev = bucket.get(key) ?? 0
      bucket.set(key, Math.max(prev, a.count))
    }
    let total = 0
    for (const n of bucket.values()) total += n
    return total
  }

  const totalCount = sumDeduped(alerts)

  const countFor = (href: string) =>
    sumDeduped(alerts.filter((a) => a.href === href))

  const countUnder = (parentHref: string) =>
    sumDeduped(alerts.filter((a) => a.href.startsWith(parentHref + "/") || a.href === parentHref))

  return (
    <AlertsContext.Provider value={{ alerts, totalCount, countFor, countUnder, refresh: fetchAlerts, lastUpdated }}>
      {children}
    </AlertsContext.Provider>
  )
}
