"use client"

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import {
  productionApi,
  attachmentApi,
  type ProdDeliverable,
  type ProdTask,
  type TaskStatus,
  type TaskPriority,
  type TaskAttachment,
  type ProdSubtask,
} from "@/lib/production-api"
import {
  normalizeDeliverableStatus,
  normalizeTaskStatus,
} from "@/lib/work-status"
import { AlertTriangle } from "lucide-react"

// Modular subcomponents & types
import type {
  FilterMode,
  DueFilter,
  WorkspaceTab,
  TaskWorkspaceFilter,
  TaskWorkspaceItem,
  MyDeliverable,
} from "@/components/work/my-work/types"
import { NEXT_ACTION } from "@/components/work/my-work/types"
import {
  parseLocalDate,
  isOverdue,
  checklistCounts,
  isOngoingTaskStatus,
  isDueToday,
  isDueSoon,
  summarizeDeliverable,
  getDeliverableStatusUi,
  saveDeliverablesCache,
  parseFormFieldsFromNotes,
  formatTaskId,
} from "@/components/work/my-work/utils"
import { MyWorkHeader } from "@/components/work/my-work/MyWorkHeader"
import { InboxTab } from "@/components/work/my-work/InboxTab"
import { PlanTab } from "@/components/work/my-work/PlanTab"
import { AchievementsTab } from "@/components/work/my-work/AchievementsTab"
import { TasksWorkspace } from "@/components/work/my-work/TasksWorkspace"
import { DeliverablesListColumn } from "@/components/work/my-work/DeliverablesListColumn"
import { DeliverableCenterPanel } from "@/components/work/my-work/DeliverableCenterPanel"
import { TaskRightInspector } from "@/components/work/my-work/TaskRightInspector"
import { RequestDetailModal } from "@/components/work/my-work/RequestDetailModal"
import { ReasonModal } from "@/components/work/my-work/ReasonModal"
import { RejectTaskModal } from "@/components/work/my-work/RejectTaskModal"
import { TaskFormModal } from "@/components/work/task-form-modal"
import { ScriptEditor } from "@/components/work/ScriptEditor"

export default function MyWorkPage() {
  const searchParams = useSearchParams()
  const { user, hasAnyPermission } = useAuth()

  // ── Permission gate ────────────────────────────────────────────────────────
  const canViewMyWork = !!user || hasAnyPermission(["work.tasks.view", "work.tasks.create"])

  if (!canViewMyWork) {
    return (
      <main className="main-content flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-3 p-8">
          <div className="w-16 h-16 mx-auto bg-red-50 rounded-full flex items-center justify-center">
            <svg className="w-8 h-8 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m0 0v2m0-2h2m-2 0H10m2-9V4m0 0L9 7m3-3l3 3" />
              <circle cx="12" cy="12" r="10" strokeWidth="2" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-800">Access Denied</h2>
          <p className="text-sm text-gray-500 max-w-xs">
            You don&apos;t have permission to view My Work.<br />
            Ask your administrator to grant <code className="bg-gray-100 px-1 rounded text-xs">work.tasks.view</code>.
          </p>
        </div>
      </main>
    )
  }

  const [deliverables, setDeliverables] = useState<MyDeliverable[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = sessionStorage.getItem("cache_my_work_deliverables_v4")
        if (cached) return JSON.parse(cached)
      } catch { }
    }
    return []
  })
  const [staffUsers, setStaffUsers] = useState<{ id: number; name: string }[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = sessionStorage.getItem("cache_my_work_users")
        if (cached) return JSON.parse(cached)
      } catch { }
    }
    return []
  })
  const [loading, setLoading] = useState<boolean>(() => deliverables.length === 0)
  const [refreshing, setRefreshing] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const [filterMode, setFilterMode] = useState<FilterMode>("active")
  const [dueFilter, setDueFilter] = useState<DueFilter>("all")
  const [search, setSearch] = useState("")
  const [newTaskTitle, setNewTaskTitle] = useState("")
  const [newTaskDueDate, setNewTaskDueDate] = useState("")
  const [newTaskAssigneeId, setNewTaskAssigneeId] = useState("")
  const [showNewTaskInput, setShowNewTaskInput] = useState(false)
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null)
  const [editingTaskTitle, setEditingTaskTitle] = useState("")
  const [pendingDeleteTaskId, setPendingDeleteTaskId] = useState<number | null>(null)

  const [reasonModalOpen, setReasonModalOpen] = useState(false)
  const [reasonModalTaskId, setReasonModalTaskId] = useState<number | null>(null)
  const [reasonModalTargetStatus, setReasonModalTargetStatus] = useState<"failed" | "obs" | null>(null)
  const [reasonText, setReasonText] = useState("")

  const [newSubtaskTitle, setNewSubtaskTitle] = useState("")
  const [showNewSubtaskInput, setShowNewSubtaskInput] = useState(false)
  const [editingSubtaskId, setEditingSubtaskId] = useState<number | null>(null)
  const [editingSubtaskTitle, setEditingSubtaskTitle] = useState("")
  const [pendingDeleteSubtaskId, setPendingDeleteSubtaskId] = useState<number | null>(null)
  const [savingSubtasks, setSavingSubtasks] = useState<Record<number, boolean>>({})

  // Achievement Deliverables Filters
  const [achieveStatusFilter, setAchieveStatusFilter] = useState<string>("all")
  const [achieveTypeFilter, setAchieveTypeFilter] = useState<string>("all")
  const [achieveClientFilter, setAchieveClientFilter] = useState<string>("all")
  const [achieveDateStart, setAchieveDateStart] = useState<string>("")
  const [achieveDateEnd, setAchieveDateEnd] = useState<string>("")

  const [selectedDeliverableId, setSelectedDeliverableId] = useState<number | null>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = sessionStorage.getItem("cache_my_work_deliverables_v4")
        if (cached) {
          const parsed = JSON.parse(cached) as MyDeliverable[]
          if (parsed.length > 0) return parsed[0].id
        }
      } catch { }
    }
    return null
  })
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null)
  const [requestDetailOpen, setRequestDetailOpen] = useState(false)
  const [deepLinkApplied, setDeepLinkApplied] = useState(false)
  const [queryFilterApplied, setQueryFilterApplied] = useState(false)
  const [showFilterDetails, setShowFilterDetails] = useState(false)
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("deliverables")
  const [taskWorkspaceFilter, setTaskWorkspaceFilter] = useState<TaskWorkspaceFilter>("all")
  const [todoModalOpen, setTodoModalOpen] = useState(false)
  const [acceptingTaskId, setAcceptingTaskId] = useState<number | null>(null)
  const [acceptStartDate, setAcceptStartDate] = useState("")
  const [acceptLoading, setAcceptLoading] = useState(false)
  const [acceptingDeliverableId, setAcceptingDeliverableId] = useState<number | null>(null)
  const [acceptDeliverableStartDate, setAcceptDeliverableStartDate] = useState("")
  const [expandedInboxGroups, setExpandedInboxGroups] = useState<Record<number | string, boolean>>({})

  // Reject task state
  const [rejectingTaskId, setRejectingTaskId] = useState<number | null>(null)
  const [rejectingTaskTitle, setRejectingTaskTitle] = useState<string>("")
  const [rejectReason, setRejectReason] = useState<string>("")
  const [rejectLoading, setRejectLoading] = useState<boolean>(false)

  const [showNoteEditor, setShowNoteEditor] = useState(false)
  const [noteText, setNoteText] = useState("")
  const [savingNote, setSavingNote] = useState(false)
  const [deliverableNotes, setDeliverableNotes] = useState<TaskAttachment[]>([])
  const [noteContents, setNoteContents] = useState<Record<number, string>>({})
  const [loadingNotes, setLoadingNotes] = useState(false)
  const [centreTab, setCentreTab] = useState<"tasks" | "scripts">("tasks")
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null)

  const deepLinkTaskId = useMemo(() => {
    const raw = searchParams.get("taskId")
    if (!raw) return null
    const v = Number(raw)
    return Number.isFinite(v) ? v : null
  }, [searchParams])

  const deepLinkDeliverableId = useMemo(() => {
    const raw = searchParams.get("deliverableId")
    if (!raw) return null
    const v = Number(raw)
    return Number.isFinite(v) ? v : null
  }, [searchParams])

  const deepLinkFilter = useMemo(() => {
    const raw = searchParams.get("status")
    if (!raw) return null
    if (raw === "all" || raw === "active" || raw === "overdue" || raw === "done") {
      return raw as FilterMode
    }
    return null
  }, [searchParams])

  const deepLinkDue = useMemo(() => {
    const raw = searchParams.get("due")
    if (!raw) return null
    if (raw === "all" || raw === "today" || raw === "week" || raw === "month" || raw === "overdue" || raw === "soon") {
      return raw as DueFilter
    }
    return null
  }, [searchParams])

  const initialLoadDone = useRef(false)

  const load = useCallback(async (background = false) => {
    if (!background && !initialLoadDone.current) setLoading(true)
    else setRefreshing(true)

    setErrorMessage(null)
    try {
      const shouldFetchUsers = !background && staffUsers.length === 0
      const [deliverablesRes, usersRes] = await Promise.all([
        productionApi.getMyDeliverables().catch(() => null),
        shouldFetchUsers ? productionApi.getUsers({ internal: true }).catch(() => null) : Promise.resolve(null),
      ])
      const rawList = ((deliverablesRes as any)?.data ?? deliverablesRes) as MyDeliverable[]

      if (usersRes) {
        const users: { id: number; name: string }[] = (((usersRes as any)?.data ?? usersRes) ?? []).map((u: any) => ({
          id: Number(u.id),
          name: String(u.name ?? ""),
        }))
        setStaffUsers(users)
        try { sessionStorage.setItem("cache_my_work_users", JSON.stringify(users)) } catch { }
      }

      if (Array.isArray(rawList)) {
        setDeliverables(rawList)
        saveDeliverablesCache(rawList)
      }
    } catch {
      setErrorMessage("Could not load your work. Please try again.")
    } finally {
      initialLoadDone.current = true
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useAutoRefresh((bg) => load(bg), 15_000)

  // Deep linking effects
  useEffect(() => {
    if (queryFilterApplied) return
    if (deepLinkFilter) setFilterMode(deepLinkFilter)
    if (deepLinkDue) setDueFilter(deepLinkDue)
    if (deepLinkFilter || deepLinkDue) setQueryFilterApplied(true)
  }, [deepLinkFilter, deepLinkDue, queryFilterApplied])

  useEffect(() => {
    if (deepLinkApplied || deliverables.length === 0) return

    if (deepLinkTaskId) {
      const match = deliverables.find(d => ((d.tasks ?? []) as ProdTask[]).some(t => t.id === deepLinkTaskId))
      if (match) {
        setSelectedDeliverableId(match.id)
        setSelectedTaskId(deepLinkTaskId)
        setDeepLinkApplied(true)
        return
      }
    }

    if (deepLinkDeliverableId) {
      const match = deliverables.find(d => d.id === deepLinkDeliverableId)
      if (match) {
        setSelectedDeliverableId(match.id)
        setDeepLinkApplied(true)
        return
      }
    }
  }, [deepLinkTaskId, deepLinkDeliverableId, deliverables, deepLinkApplied])

  // Stats and filtering logic
  const allTasks = useMemo(
    () => deliverables
      .filter(d => normalizeDeliverableStatus(d.status) !== "cancelled")
      .flatMap(d => (d.tasks ?? []) as ProdTask[]),
    [deliverables]
  )

  const stats = useMemo(() => {
    const liveTasks = allTasks.filter(t => normalizeTaskStatus(t.status) !== "cancelled")
    const done = liveTasks.filter(t => normalizeTaskStatus(t.status) === "completed").length
    const overdue = liveTasks.filter(t => isOverdue(t.due_date, t.status)).length
    // Active = Active + Overdue (all live non-completed tasks)
    const activeTasks = liveTasks.filter(t => normalizeTaskStatus(t.status) !== "completed").length

    const deliverableSummaries = deliverables.map(summarizeDeliverable)
    const deliverableOverdue = deliverableSummaries.filter(s => s.status === "overdue").length
    const deliverableDone = deliverableSummaries.filter(s => s.status === "completed").length
    const deliverableCancelled = deliverableSummaries.filter(s => s.status === "cancelled").length
    // Active = Active + Overdue (pending, in_progress, and overdue) - EXCLUDES cancelled/inactive deliverables
    const activeDeliverables = deliverableSummaries.filter(s => s.status === "pending" || s.status === "in_progress" || s.status === "overdue").length

    return {
      activeTasks,
      overdue,
      done,
      total: liveTasks.length,
      activeDeliverables,
      deliverableOverdue,
      deliverableDone,
      deliverableCancelled,
      totalDeliverables: deliverables.length,
    }
  }, [allTasks, deliverables])

  const matchesSearch = useCallback((d: MyDeliverable, query: string) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    if (d.name.toLowerCase().includes(q)) return true
    if (d.contract_title.toLowerCase().includes(q)) return true
    if (d.client_name.toLowerCase().includes(q)) return true
    const completedByName = (d as any).completed_by_name || (d as any).completedBy?.displayName || (d as any).completedBy?.name || ""
    if (completedByName.toLowerCase().includes(q)) return true
    const rawNum = q.replace(/^task-?/i, "").replace(/^#/, "")
    return ((d.tasks ?? []) as ProdTask[]).some(t => {
      const code = (t.task_code || formatTaskId(t.id)).toLowerCase()
      const rawId = String(t.id)
      return (
        t.title.toLowerCase().includes(q) ||
        code.includes(q) ||
        rawId === q ||
        (rawNum !== "" && (rawId === rawNum || code.includes(rawNum)))
      )
    })
  }, [])

  const deliverableMatchesStatus = useCallback((d: MyDeliverable, mode: FilterMode) => {
    if (mode === "all") return true
    const summary = summarizeDeliverable(d)
    const uiStatus = getDeliverableStatusUi(summary).key
    // Active includes both active and overdue deliverables, but NEVER cancelled (inactive)
    if (mode === "active") return uiStatus === "active" || uiStatus === "overdue"
    if (mode === "overdue") return uiStatus === "overdue"
    if (mode === "done") return uiStatus === "done"
    if (mode === "inactive") return uiStatus === "cancelled"
    return true
  }, [])

  const taskMatchesDueFilter = useCallback((t: ProdTask, due: DueFilter, today: Date, weekLimit: Date) => {
    const status = normalizeTaskStatus(t.status)
    if (status === "completed" || status === "cancelled") return due === "all"
    if (!t.due_date) return due === "all"
    const parsed = parseLocalDate(t.due_date)
    if (!parsed) return due === "all"
    if (due === "all") return true
    if (due === "overdue") return isOverdue(t.due_date, t.status)
    if (due === "today") return isDueToday(t.due_date, t.status)
    if (due === "soon") return isDueSoon(t.due_date, t.status, 3)
    if (due === "week") return parsed.getTime() >= today.getTime() && parsed.getTime() <= weekLimit.getTime()
    if (due === "month") {
      return parsed.getMonth() === today.getMonth() && parsed.getFullYear() === today.getFullYear()
    }
    return true
  }, [])

  const deliverableMatchesDue = useCallback((d: MyDeliverable, due: DueFilter, today: Date, weekLimit: Date) => {
    if (due === "all") return true
    return ((d.tasks ?? []) as ProdTask[]).some(t => taskMatchesDueFilter(t, due, today, weekLimit))
  }, [taskMatchesDueFilter])

  const filteredDeliverables = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const weekLimit = new Date(today)
    weekLimit.setDate(today.getDate() + 7)

    return deliverables.filter(d => {
      if (!matchesSearch(d, search)) return false
      if (!deliverableMatchesStatus(d, filterMode)) return false
      if (!deliverableMatchesDue(d, dueFilter, today, weekLimit)) return false
      return true
    })
  }, [deliverables, search, filterMode, dueFilter, matchesSearch, deliverableMatchesStatus, deliverableMatchesDue])

  // Automatically select the first deliverable on the left if no deliverable is selected or current selection is not in filtered list
  useEffect(() => {
    const hasPendingDeepLink = (Boolean(deepLinkTaskId) || Boolean(deepLinkDeliverableId)) && !deepLinkApplied
    if (hasPendingDeepLink) return

    if (filteredDeliverables.length === 0) {
      if (selectedDeliverableId !== null) {
        setSelectedDeliverableId(null)
      }
      return
    }

    const currentExistsInFiltered = filteredDeliverables.some(d => d.id === selectedDeliverableId)
    if (!selectedDeliverableId || !currentExistsInFiltered) {
      setSelectedDeliverableId(filteredDeliverables[0].id)
      setSelectedTaskId(null)
    }
  }, [filteredDeliverables, selectedDeliverableId, deepLinkTaskId, deepLinkDeliverableId, deepLinkApplied])

  const FILTERS: { key: FilterMode; label: string; count: number; hint: string }[] = useMemo(() => {
    const list: { key: FilterMode; label: string; count: number; hint: string }[] = [
      { key: "all", label: "All Work", count: stats.totalDeliverables, hint: "all deliverables" },
      { key: "active", label: "Active", count: stats.activeDeliverables, hint: "active and overdue deliverables" },
      { key: "overdue", label: "Overdue", count: stats.deliverableOverdue, hint: "at least one overdue task" },
      { key: "done", label: "Done", count: stats.deliverableDone, hint: "completed deliverables" },
    ]
    if (stats.deliverableCancelled > 0) {
      list.push({ key: "inactive", label: "Inactive", count: stats.deliverableCancelled, hint: "cancelled deliverables" })
    }
    return list
  }, [stats])

  const DUE_FILTERS: { key: DueFilter; label: string; count: number; hint: string }[] = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const weekLimit = new Date(today)
    weekLimit.setDate(today.getDate() + 7)

    const countByDue = (due: DueFilter) => {
      return deliverables.filter(d => deliverableMatchesDue(d, due, today, weekLimit)).length
    }

    return [
      { key: "all", label: "All Dates", count: deliverables.length, hint: "any due date" },
      { key: "today", label: "Due Today", count: countByDue("today"), hint: "must finish today" },
      { key: "soon", label: "Due Soon (3d)", count: countByDue("soon"), hint: "due within 3 days" },
      { key: "week", label: "This Week", count: countByDue("week"), hint: "due within 7 days" },
      { key: "month", label: "This Month", count: countByDue("month"), hint: "due this calendar month" },
      { key: "overdue", label: "Overdue Only", count: countByDue("overdue"), hint: "past due date" },
    ]
  }, [deliverables, deliverableMatchesDue])

  const selectedDeliverable = useMemo(() => {
    if (!selectedDeliverableId) return null
    return deliverables.find(d => d.id === selectedDeliverableId) ?? null
  }, [deliverables, selectedDeliverableId])

  const selectedTasks = useMemo(() => {
    if (!selectedDeliverable) return []
    return (selectedDeliverable.tasks ?? []) as ProdTask[]
  }, [selectedDeliverable])

  const uniqueTaskAssignees = useMemo(() => {
    const map = new Map<number | string, string>()
    selectedTasks.forEach(t => {
      if (t.assignee_id && t.assignee_name) {
        map.set(t.assignee_id, t.assignee_name)
      } else if (t.assignee_name) {
        map.set(t.assignee_name, t.assignee_name)
      }
    })
    return Array.from(map.values())
  }, [selectedTasks])

  const selectedTask = useMemo(() => {
    if (!selectedTaskId) return selectedTasks[0] ?? null
    return selectedTasks.find(t => t.id === selectedTaskId) ?? selectedTasks[0] ?? null
  }, [selectedTasks, selectedTaskId])

  const requestFormFields = useMemo(() => {
    return parseFormFieldsFromNotes(selectedDeliverable?.request_notes)
  }, [selectedDeliverable?.request_notes])

  const selectedDeliverableSummary = useMemo(() => {
    if (!selectedDeliverable) return null
    return summarizeDeliverable(selectedDeliverable)
  }, [selectedDeliverable])

  const selectedDeliverableUiStatus = useMemo(() => {
    if (!selectedDeliverableSummary) return null
    return getDeliverableStatusUi(selectedDeliverableSummary)
  }, [selectedDeliverableSummary])

  const fallbackScriptFromRequestNotes = useMemo(() => {
    const raw = selectedDeliverable?.request_notes ?? ""
    return raw.trim()
  }, [selectedDeliverable?.request_notes])

  const hasScriptFallback = useMemo(() => {
    return fallbackScriptFromRequestNotes.length > 0 && deliverableNotes.length === 0
  }, [fallbackScriptFromRequestNotes, deliverableNotes.length])

  const isManagerOrAdmin = useMemo(() => {
    const role = (user as any)?.role ?? (user as any)?.roles?.[0]?.name ?? ""
    const normalized = String(role).toLowerCase()
    return (
      normalized.includes("admin") ||
      normalized.includes("manager") ||
      normalized.includes("director") ||
      normalized.includes("lead")
    )
  }, [user])

  const canManageTask = useCallback((t: ProdTask) => {
    if (!user) return false
    // If explicitly assigned to another user, current user CANNOT manage or complete it
    if (t.assignee_id && Number(t.assignee_id) !== Number(user.id)) {
      if (t.assignees && t.assignees.some((a: any) => Number(a.id) === Number(user.id))) {
        return true
      }
      return false
    }
    // If assigned to current user
    if (Number(t.assignee_id) === Number(user.id)) return true
    if (t.assignees && t.assignees.some((a: any) => Number(a.id) === Number(user.id))) return true
    if (t.is_mine === true) return true

    // If completely unassigned, only deliverable owner/assignee can manage it
    if (!t.assignee_id && selectedDeliverable) {
      if (selectedDeliverable.assigned_to && Number(selectedDeliverable.assigned_to) === Number(user.id)) return true
      if (selectedDeliverable.is_owner === true) return true
    }
    return false
  }, [user, selectedDeliverable])

  // Data mutation helpers
  const updateTaskLocal = useCallback((taskId: number, patch: Partial<ProdTask>) => {
    setDeliverables(prev => {
      const next = prev.map(d => ({
        ...d,
        tasks: ((d.tasks ?? []) as ProdTask[]).map(t => {
          if (t.id !== taskId) return t
          return { ...t, ...patch }
        }),
      }))
      saveDeliverablesCache(next)
      return next
    })
  }, [])

  const handleStatus = async (taskId: number, next: TaskStatus) => {
    const task = allTasks.find(t => t.id === taskId)
    if (task && !canManageTask(task)) {
      setErrorMessage("Only the task owner or assignee can complete or change the status of this task.")
      return
    }

    try {
      const current = task ? normalizeTaskStatus(task.status) : null

      updateTaskLocal(taskId, {
        status: next,
        status_reason: (next === "failed" || next === "obs") ? task?.status_reason : null,
      })

      await productionApi.updateTask(taskId, { status: next })
    } catch {
      setErrorMessage("Could not update task status.")
      void load()
    }
  }

  const handleToggleSubtask = useCallback(async (taskId: number, subtaskId: number, currentCompleted: boolean) => {
    // Prevent duplicate in-flight requests for the same checklist item
    if (savingSubtasks[subtaskId]) return
    const task = allTasks.find(t => t.id === taskId)
    if (!task) return
    const subtask = (task.subtasks ?? []).find((s: any) => s.id === subtaskId)
    const isSubtaskMine = (() => {
      if (!user) return false
      if (subtask?.assignee_id && Number(subtask.assignee_id) !== Number(user.id)) return false
      if (subtask?.assignee_id && Number(subtask.assignee_id) === Number(user.id)) return true
      return canManageTask(task)
    })()

    if (!isSubtaskMine) {
      setErrorMessage("Only the assigned team member can complete this checklist item.")
      return
    }

    const nextCompleted = !currentCompleted

    setSavingSubtasks(prev => ({ ...prev, [subtaskId]: true }))

    // Instant optimistic update on the targeted deliverable only
    setDeliverables(prev => {
      const delivIdx = prev.findIndex(d => ((d.tasks ?? []) as ProdTask[]).some(t => t.id === taskId))
      if (delivIdx === -1) return prev
      const d = prev[delivIdx]
      const tasks = ((d.tasks ?? []) as ProdTask[]).map(t => {
        if (t.id !== taskId) return t
        const subtasks = (t.subtasks ?? []).map((s: any) =>
          s.id === subtaskId
            ? { ...s, completed: nextCompleted, status: nextCompleted ? ("completed" as const) : ("pending" as const) }
            : s
        )
        const done = subtasks.filter((s: any) => s.completed === true || s.completed === 1 || s.status === "completed").length
        return {
          ...t,
          subtasks,
          subtask_done: done,
          subtask_count: subtasks.length,
        }
      })
      const next = [...prev]
      next[delivIdx] = { ...d, tasks }
      saveDeliverablesCache(next)
      return next
    })

    try {
      await productionApi.updateSubtask(subtaskId, { completed: nextCompleted })
    } catch {
      // Revert if API call fails
      setDeliverables(prev => {
        const delivIdx = prev.findIndex(d => ((d.tasks ?? []) as ProdTask[]).some(t => t.id === taskId))
        if (delivIdx === -1) return prev
        const d = prev[delivIdx]
        const tasks = ((d.tasks ?? []) as ProdTask[]).map(t => {
          if (t.id !== taskId) return t
          const subtasks = (t.subtasks ?? []).map((s: any) =>
            s.id === subtaskId
              ? { ...s, completed: currentCompleted, status: currentCompleted ? ("completed" as const) : ("pending" as const) }
              : s
          )
          const done = subtasks.filter((s: any) => s.completed === true || s.completed === 1 || s.status === "completed").length
          return {
            ...t,
            subtasks,
            subtask_done: done,
            subtask_count: subtasks.length,
          }
        })
        const next = [...prev]
        next[delivIdx] = { ...d, tasks }
        return next
      })
      setErrorMessage("Could not update checklist item.")
    } finally {
      setSavingSubtasks(prev => {
        const next = { ...prev }
        delete next[subtaskId]
        return next
      })
    }
  }, [allTasks, user, canManageTask, savingSubtasks])

  const handleAddTask = async (deliverableId: number, title: string, dueDate?: string, assigneeId?: string) => {
    if (!title.trim()) return
    try {
      const payload: {
        title: string
        priority?: TaskPriority
        status?: TaskStatus
        due_date?: string
        assignee_id?: number
      } = {
        title: title.trim(),
        priority: "medium",
        status: "pending",
      }
      if (dueDate) payload.due_date = dueDate
      if (assigneeId && assigneeId !== "unassigned") payload.assignee_id = Number(assigneeId)

      const res = await productionApi.createTask(deliverableId, payload)
      const created = (res as any)?.data ?? res as ProdTask
      const isMine = payload.assignee_id ? Number(payload.assignee_id) === Number(user?.id) : false
      const createdWithMine: ProdTask = {
        ...created,
        is_mine: typeof created.is_mine === "boolean" ? created.is_mine : isMine,
      }
      setDeliverables(prev => {
        const next = prev.map(d => {
          if (d.id !== deliverableId) return d
          const tasks = [...((d.tasks ?? []) as ProdTask[]), createdWithMine]
          return { ...d, tasks }
        })
        saveDeliverablesCache(next)
        return next
      })
      setShowNewTaskInput(false)
      setNewTaskTitle("")
      setNewTaskDueDate("")
      setNewTaskAssigneeId("")
      setSelectedTaskId(created.id)
      void load(true)
    } catch {
      setErrorMessage("Could not create task.")
    }
  }

  const handleUpdateTaskDueDate = async (task: ProdTask, dueDateValue: string) => {
    updateTaskLocal(task.id, { due_date: dueDateValue || null })
    try {
      await productionApi.updateTask(task.id, { due_date: dueDateValue || null })
    } catch {
      setErrorMessage("Could not update due date.")
      void load()
    }
  }

  const handleEditTask = async (task: ProdTask, title: string) => {
    if (!title.trim() || title.trim() === task.title) {
      setEditingTaskId(null)
      return
    }
    updateTaskLocal(task.id, { title: title.trim() })
    setEditingTaskId(null)
    try {
      await productionApi.updateTask(task.id, { title: title.trim() })
    } catch {
      setErrorMessage("Could not rename task.")
      void load()
    }
  }

  const handleDeleteTask = async (task: ProdTask) => {
    setPendingDeleteTaskId(null)
    setDeliverables(prev => {
      const next = prev.map(d => ({
        ...d,
        tasks: ((d.tasks ?? []) as ProdTask[]).filter(t => t.id !== task.id),
      }))
      saveDeliverablesCache(next)
      return next
    })
    try {
      await productionApi.deleteTask(task.id)
      if (selectedTaskId === task.id) {
        setSelectedTaskId(null)
      }
    } catch {
      setErrorMessage("Could not delete task.")
      void load()
    }
  }

  const handleAddSubtask = useCallback(async (taskId: number, title: string) => {
    if (!title.trim()) return
    const tempId = Date.now()
    const tempItem = {
      id: tempId,
      prod_task_id: taskId,
      title: title.trim(),
      completed: false,
      status: "pending",
      order: 0,
      sort_order: 0,
      created_at: new Date().toISOString(),
      assignee_id: null,
      assignee_name: null,
    } as any as ProdSubtask

    setDeliverables(prev => {
      const delivIdx = prev.findIndex(d => ((d.tasks ?? []) as ProdTask[]).some(t => t.id === taskId))
      if (delivIdx === -1) return prev
      const d = prev[delivIdx]
      const tasks = ((d.tasks ?? []) as ProdTask[]).map(t => {
        if (t.id !== taskId) return t
        const subtasks = [...(t.subtasks ?? []), tempItem]
        return {
          ...t,
          subtasks,
          subtask_count: subtasks.length,
        }
      })
      const next = [...prev]
      next[delivIdx] = { ...d, tasks }
      saveDeliverablesCache(next)
      return next
    })

    setShowNewSubtaskInput(false)
    setNewSubtaskTitle("")

    try {
      const res = await productionApi.createSubtask(taskId, { title: title.trim() })
      const created = (res as any)?.data ?? res
      setDeliverables(prev => {
        const delivIdx = prev.findIndex(d => ((d.tasks ?? []) as ProdTask[]).some(t => t.id === taskId))
        if (delivIdx === -1) return prev
        const d = prev[delivIdx]
        const tasks = ((d.tasks ?? []) as ProdTask[]).map(t => {
          if (t.id !== taskId) return t
          const subtasks = (t.subtasks ?? []).map((s: any) => s.id === tempId ? created : s)
          return { ...t, subtasks }
        })
        const next = [...prev]
        next[delivIdx] = { ...d, tasks }
        saveDeliverablesCache(next)
        return next
      })
    } catch {
      setErrorMessage("Could not add checklist item.")
      void load()
    }
  }, [])

  const handleEditSubtask = useCallback(async (subtaskId: number, currentTitle: string, title: string) => {
    if (!title.trim() || title.trim() === currentTitle) {
      setEditingSubtaskId(null)
      return
    }
    setDeliverables(prev => {
      const delivIdx = prev.findIndex(d => ((d.tasks ?? []) as ProdTask[]).some(t => (t.subtasks ?? []).some((s: any) => s.id === subtaskId)))
      if (delivIdx === -1) return prev
      const d = prev[delivIdx]
      const tasks = ((d.tasks ?? []) as ProdTask[]).map(t => ({
        ...t,
        subtasks: (t.subtasks ?? []).map((s: any) => s.id === subtaskId ? { ...s, title: title.trim() } : s),
      }))
      const next = [...prev]
      next[delivIdx] = { ...d, tasks }
      saveDeliverablesCache(next)
      return next
    })
    setEditingSubtaskId(null)
    try {
      await productionApi.updateSubtask(subtaskId, { title: title.trim() })
    } catch {
      setErrorMessage("Could not rename checklist item.")
      void load()
    }
  }, [])

  const handleDeleteSubtask = useCallback(async (subtaskId: number) => {
    setPendingDeleteSubtaskId(null)
    setDeliverables(prev => {
      const delivIdx = prev.findIndex(d => ((d.tasks ?? []) as ProdTask[]).some(t => (t.subtasks ?? []).some((s: any) => s.id === subtaskId)))
      if (delivIdx === -1) return prev
      const d = prev[delivIdx]
      const tasks = ((d.tasks ?? []) as ProdTask[]).map(t => {
        const subtasks = (t.subtasks ?? []).filter((s: any) => s.id !== subtaskId)
        const done = subtasks.filter((s: any) => s.completed === true || s.completed === 1 || s.status === "completed").length
        return {
          ...t,
          subtasks,
          subtask_done: done,
          subtask_count: subtasks.length,
        }
      })
      const next = [...prev]
      next[delivIdx] = { ...d, tasks }
      saveDeliverablesCache(next)
      return next
    })

    try {
      await productionApi.deleteSubtask(subtaskId)
    } catch {
      setErrorMessage("Could not delete checklist item.")
      void load()
    }
  }, [])

  const handleReassignTask = async (task: ProdTask, assigneeValue: string) => {
    const nextAssigneeId = assigneeValue === "unassigned" ? null : Number(assigneeValue)
    const nextAssignee = staffUsers.find(u => u.id === nextAssigneeId)
    const assigneeChanging = nextAssigneeId !== task.assignee_id

    // Optimistic update: when reassigning to someone new, reset acceptance state
    // so the task appears in the new assignee's inbox immediately.
    updateTaskLocal(task.id, {
      assignee_id: nextAssigneeId,
      assignee_name: nextAssignee ? nextAssignee.name : null,
      is_mine: nextAssigneeId ? Number(nextAssigneeId) === Number(user?.id) : false,
      ...(assigneeChanging && {
        accepted_at: null,
        start_date: null,
        status: task.status !== "done" && task.status !== "completed" && task.status !== "cancelled"
          ? "pending"
          : task.status,
      }),
    })

    try {
      await productionApi.updateTask(task.id, { assignee_id: nextAssigneeId })
      // Full refresh to get authoritative is_mine from server for all users
      void load(true)
    } catch {
      setErrorMessage("Could not reassign task.")
      void load()
    }
  }

  const loadDeliverableNotes = useCallback(async (deliverableId: number) => {
    setLoadingNotes(true)
    try {
      const all = await attachmentApi.forDeliverable(deliverableId)
      const notes = (all ?? []).filter(a =>
        (a as any).file_type === "deliverable_note" ||
        a.filename?.endsWith(".txt") ||
        a.filename?.endsWith(".html") ||
        a.filename?.endsWith(".md")
      )
      setDeliverableNotes(notes)

      const contents: Record<number, string> = {}
      const token = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null
      await Promise.all(
        notes.map(async note => {
          try {
            const res = await fetch(attachmentApi.downloadUrl(note.id), {
              headers: token ? { Authorization: `Bearer ${token}` } : {},
            })
            if (res.ok) {
              const blob = await res.blob()
              contents[note.id] = await blob.text()
            } else {
              contents[note.id] = note.content ?? ""
            }
          } catch {
            contents[note.id] = note.content ?? ""
          }
        })
      )
      setNoteContents(contents)
    } catch {
      // Non-blocking
    } finally {
      setLoadingNotes(false)
    }
  }, [])

  useEffect(() => {
    if (selectedDeliverableId) {
      void loadDeliverableNotes(selectedDeliverableId)
    } else {
      setDeliverableNotes([])
      setNoteContents({})
    }
  }, [selectedDeliverableId, loadDeliverableNotes])

  const handleSaveNote = async (deliverableId: number, htmlContent: string) => {
    const plainText = htmlContent.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").trim()
    if (!plainText) return
    setSavingNote(true)
    try {
      const date = new Date().toISOString().slice(0, 10)
      const deliv = selectedDeliverable as MyDeliverable | undefined
      const delivName = (deliv?.name ?? "deliverable").replace(/[^a-zA-Z0-9\s-]/g, "").trim()
      const header = [
        "Script / Note",
        "---------------------------------------",
        `Deliverable : ${deliv?.name ?? ""}`,
        `Client      : ${deliv?.client_name ?? ""}`,
        `Contract    : ${deliv?.contract_title ?? ""}`,
        `Category    : ${deliv?.template_name ?? deliv?.type?.replace(/_/g, " ") ?? ""}`,
        `Date        : ${date}`,
        `Author      : ${user?.name ?? "Staff"}`,
        "---------------------------------------",
        "",
      ].join("\n")
      const file = new File([header + htmlContent], `${delivName}-Script.txt`, { type: "text/plain" })
      await attachmentApi.uploadForDeliverable(deliverableId, file)
      setNoteText("")
      setShowNoteEditor(false)
      await loadDeliverableNotes(deliverableId)
    } catch {
      setErrorMessage("Failed to save note.")
    } finally {
      setSavingNote(false)
    }
  }

  const handleDeleteNote = async (noteId: number) => {
    try {
      await attachmentApi.destroy(noteId)
      if (selectedDeliverableId) {
        await loadDeliverableNotes(selectedDeliverableId)
      }
    } catch {
      setErrorMessage("Failed to delete note.")
    }
  }

  // Workspaces derivations
  const filteredTaskCount = useMemo(
    () => filteredDeliverables.reduce((acc, d) => acc + ((d.tasks ?? []) as ProdTask[]).length, 0),
    [filteredDeliverables]
  )

  const taskWorkspaceItems = useMemo(() => (
    deliverables.flatMap(d =>
      ((d.tasks ?? []) as ProdTask[]).map(t => ({
        ...t,
        deliverableId: d.id,
        deliverableName: d.name,
        contractTitle: d.contract_title,
        clientName: d.client_name,
        deliverableStatus: d.status,
      }))
    )
  ), [deliverables])

  const taskWorkspaceCounts = useMemo(() => {
    const live = taskWorkspaceItems.filter(
      t => normalizeTaskStatus(t.status) !== "cancelled" && normalizeDeliverableStatus((t as any).deliverableStatus) !== "cancelled"
    )
    return {
      all: live.length,
      active: live.filter(t => normalizeTaskStatus(t.status) !== "completed").length,
      overdue: live.filter(t => isOverdue(t.due_date, t.status)).length,
      done: live.filter(t => normalizeTaskStatus(t.status) === "completed").length,
    }
  }, [taskWorkspaceItems])

  const filteredTaskWorkspaceItems = useMemo(() => {
    let live = taskWorkspaceItems.filter(
      t => normalizeTaskStatus(t.status) !== "cancelled" && normalizeDeliverableStatus((t as any).deliverableStatus) !== "cancelled"
    )
    const q = search.trim().toLowerCase()
    if (q) {
      const rawNum = q.replace(/^task-?/i, "").replace(/^#/, "")
      live = live.filter(t => {
        const code = (t.task_code || formatTaskId(t.id)).toLowerCase()
        const rawId = String(t.id)
        return (
          t.title.toLowerCase().includes(q) ||
          code.includes(q) ||
          rawId === q ||
          (rawNum !== "" && (rawId === rawNum || code.includes(rawNum))) ||
          t.deliverableName.toLowerCase().includes(q) ||
          t.clientName.toLowerCase().includes(q)
        )
      })
    }
    if (taskWorkspaceFilter === "all") return live
    if (taskWorkspaceFilter === "active") return live.filter(t => normalizeTaskStatus(t.status) !== "completed")
    if (taskWorkspaceFilter === "overdue") return live.filter(t => isOverdue(t.due_date, t.status))
    if (taskWorkspaceFilter === "done") return live.filter(t => normalizeTaskStatus(t.status) === "completed")
    return live
  }, [taskWorkspaceItems, taskWorkspaceFilter, search])

  const filteredOverdueTaskCount = useMemo(
    () => filteredDeliverables.reduce(
      (acc, d) => acc + ((d.tasks ?? []) as ProdTask[]).filter(t => isOverdue(t.due_date, t.status)).length,
      0
    ),
    [filteredDeliverables]
  )

  const allEnrichedTasks = useMemo(() => (
    deliverables
      .filter(d => normalizeDeliverableStatus(d.status) !== "cancelled")
      .flatMap(d =>
        ((d.tasks ?? []) as ProdTask[]).map(t => ({
          ...t,
          deliverableId: d.id,
          deliverableName: d.name,
          contractTitle: d.contract_title,
          clientName: d.client_name,
        }))
      )
  ), [deliverables])

  // ── Task Inbox: tasks assigned to ME that are pending and not yet accepted ──────────────
  // Business rule: Inbox = tasks where current user is the recipient,
  // status is 'pending', and accepted_at is null.
  // Deliverable ownership (is_owner) is irrelevant to the inbox — owners monitor, not act.
  const inboxGroups = useMemo(() => {
    const grouped = new Map<number, {
      deliverable: MyDeliverable
      tasks: Array<ProdTask & {
        deliverableId: number
        deliverableName: string
        contractTitle?: string | null
        clientName?: string | null
      }>
    }>()

    const currentUserId = user?.id ? Number(user.id) : null

    deliverables
      .filter(d => normalizeDeliverableStatus(d.status) !== "cancelled")
      .forEach(d => {
        const inboxTasks = ((d.tasks ?? []) as ProdTask[])
          .filter(t => {
            if (t.accepted_at || normalizeTaskStatus(t.status) !== "pending") return false
            if (!currentUserId) return false

            // Explicitly assigned to someone else
            if (t.assignee_id && Number(t.assignee_id) !== currentUserId) {
              const inAssignees = t.assignees && t.assignees.some((a: any) => Number(a.id) === currentUserId)
              if (!inAssignees) return false
            }

            // Must be assigned to current user
            const isAssignedToMe = Boolean(
              (t.assignee_id && Number(t.assignee_id) === currentUserId) ||
              (t.assignees && t.assignees.some((a: any) => Number(a.id) === currentUserId)) ||
              (t.is_mine === true && (!t.assignee_id || Number(t.assignee_id) === currentUserId))
            )

            return isAssignedToMe
          })
          .map(t => ({
            ...t,
            deliverableId: d.id,
            deliverableName: d.name,
            contractTitle: d.contract_title,
            clientName: d.client_name,
          }))

        if (inboxTasks.length === 0) return

        const key = d.id
        if (!grouped.has(key)) {
          grouped.set(key, { deliverable: d, tasks: [] })
        }
        grouped.get(key)!.tasks.push(...inboxTasks)
      })

    return Array.from(grouped.values()).filter(g => g.tasks.length > 0)
  }, [deliverables, user])

  // Keep legacy prop names so InboxTab renders without changes.
  // All inbox items are now unified under inboxDeliverableGroups.
  // inboxDirectTaskGroups is kept for prop compatibility but is always empty.
  const inboxDeliverableGroups = inboxGroups
  const inboxDirectTaskGroups: import("@/components/work/my-work/InboxTab").InboxDirectTaskGroup[] = []

  const inboxItems = useMemo(() =>
    inboxGroups.flatMap(g =>
      g.tasks.map(t => ({
        ...t,
        deliverableId: g.deliverable.id,
        deliverableName: g.deliverable.name,
        contractTitle: g.deliverable.contract_title,
        clientName: g.deliverable.client_name,
      }))
    ),
    [inboxGroups]
  )

  const planItems = useMemo(() => {
    const currentUserId = user?.id ? Number(user.id) : null
    const accepted = allEnrichedTasks.filter(t => {
      if (!t.accepted_at) return false
      const status = normalizeTaskStatus(t.status)
      if (status === "completed" || status === "cancelled") return false
      if (!currentUserId) return false

      if (t.assignee_id && Number(t.assignee_id) !== currentUserId) {
        const inAssignees = t.assignees && t.assignees.some((a: any) => Number(a.id) === currentUserId)
        if (!inAssignees) return false
      }

      return Boolean(
        (t.assignee_id && Number(t.assignee_id) === currentUserId) ||
        (t.assignees && t.assignees.some((a: any) => Number(a.id) === currentUserId)) ||
        (t.is_mine === true && (!t.assignee_id || Number(t.assignee_id) === currentUserId))
      )
    })
    return [...accepted].sort((a, b) => {
      const dateA = a.start_date ? new Date(a.start_date).getTime() : Infinity
      const dateB = b.start_date ? new Date(b.start_date).getTime() : Infinity
      if (dateA !== dateB) return dateA - dateB
      const pOrder = ["urgent", "high", "medium", "low"]
      return pOrder.indexOf(a.priority) - pOrder.indexOf(b.priority)
    })
  }, [allEnrichedTasks, user])

  const planGroups = useMemo(() => {
    const groups = new Map<string, typeof planItems>()
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    for (const t of planItems) {
      let label = "No Start Date"
      if (t.start_date) {
        const d = new Date(t.start_date)
        d.setHours(0, 0, 0, 0)
        const diffDays = Math.floor((d.getTime() - today.getTime()) / 86400000)
        if (diffDays < 0) label = "Past Due Start"
        else if (diffDays === 0) label = "Starting Today"
        else if (diffDays <= 6) label = "This Week"
        else if (diffDays <= 13) label = "Next Week"
        else label = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
      }
      if (!groups.has(label)) groups.set(label, [])
      groups.get(label)!.push(t)
    }
    const order = ["Past Due Start", "Starting Today", "This Week", "Next Week", "No Start Date"]
    return Array.from(groups.entries()).sort(([a], [b]) => {
      const ia = order.indexOf(a), ib = order.indexOf(b)
      if (ia >= 0 && ib >= 0) return ia - ib
      if (ia >= 0) return -1
      if (ib >= 0) return 1
      return a.localeCompare(b)
    })
  }, [planItems])

  const achievementDeliverables = useMemo(() => {
    const currentUserId = user?.id ? Number(user.id) : null
    const currentUserName = user?.name ? String(user.name).trim().toLowerCase() : ""

    return deliverables
      .map(d => {
        const mainAssigneeName =
          String(
            (d as any).assigned_to_name ||
            (d as any).assignedTo?.name ||
            (d as any).assigned_team ||
            (d as any).assigned_to_user?.name ||
            ""
          ).trim()

        const s = normalizeDeliverableStatus(d.status) as string
        const rawStatus = String(d.status ?? "")
        const isDone = s === "completed" || s === "done" || rawStatus === "completed" || rawStatus === "done"
        const isCancelled = s === "cancelled" || rawStatus === "cancelled" || rawStatus === "canceled" || rawStatus === "inactive"

        let effCompletedDate: Date | null = null
        if (isDone && (d as any).completed_at) {
          effCompletedDate = new Date((d as any).completed_at)
        }

        const formatD = (raw: string | Date | null | undefined) => {
          if (!raw) return "—"
          const parsed = typeof raw === "string" ? parseLocalDate(raw) : raw
          if (!parsed || isNaN(parsed.getTime())) return "—"
          return parsed.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
        }

        const rawCompletedByName = String(
          (d as any).completed_by_name ||
          (d as any).completedBy?.displayName ||
          (d as any).completedBy?.name ||
          (d as any).completed_by_user?.name ||
          ""
        ).trim()
        const completedByName = isDone && rawCompletedByName && rawCompletedByName !== "—"
          ? rawCompletedByName
          : (isDone && mainAssigneeName && mainAssigneeName !== "—" ? mainAssigneeName : "—")

        const isCompletedLate = isDone && Boolean(
          (d as any).is_completed_late ||
          (d as any).overdue_reason ||
          (d.due_date && effCompletedDate && parseLocalDate(d.due_date) && effCompletedDate.getTime() > parseLocalDate(d.due_date)!.getTime() + 86400000 - 1)
        )

        return {
          ...d,
          isDone,
          isCancelled,
          isCompletedLate,
          overdueReason: (d as any).overdue_reason || null,
          originalDueDateFormatted: formatD((d as any).original_due_date || d.due_date),
          mainAssigneeName: mainAssigneeName || "—",
          requestDateFormatted: formatD(d.request_date ?? (d as any).created_at),
          dueDateFormatted: formatD(d.due_date),
          completedDateFormatted: isDone ? (effCompletedDate ? formatD(effCompletedDate) : "—") : "—",
          completedByName,
        }
      })
      .filter(d => {
        // Only show deliverables owned by this user's profile account
        if (d.assigned_to != null && Number(d.assigned_to) === currentUserId) return true
        if (d.requested_by_user_id != null && Number(d.requested_by_user_id) === currentUserId) return true
        if (d.mainAssigneeName !== "—" && currentUserName && d.mainAssigneeName.trim().toLowerCase() === currentUserName) return true
        return false
      })
  }, [deliverables, user?.id, user?.name])

  const achievementTypes = useMemo(() => {
    const set = new Set<string>()
    achievementDeliverables.forEach(d => {
      if (d.type) set.add(d.type)
    })
    return Array.from(set).sort()
  }, [achievementDeliverables])

  const achievementClients = useMemo(() => {
    const set = new Set<string>()
    achievementDeliverables.forEach(d => {
      const client = d.client_name ?? d.contract_title
      if (client) set.add(client)
    })
    return Array.from(set).sort()
  }, [achievementDeliverables])

  const filteredAchievementDeliverables = useMemo(() => {
    return achievementDeliverables.filter(d => {
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        const matchesQuery =
          d.name.toLowerCase().includes(q) ||
          (d.client_name ?? "").toLowerCase().includes(q) ||
          (d.contract_title ?? "").toLowerCase().includes(q) ||
          d.mainAssigneeName.toLowerCase().includes(q) ||
          d.completedByName.toLowerCase().includes(q) ||
          String(d.id).includes(q)
        if (!matchesQuery) return false
      }

      if (achieveStatusFilter !== "all") {
        if (achieveStatusFilter === "done" && !d.isDone) return false
        if (achieveStatusFilter === "active" && (d.isDone || (d as any).isCancelled)) return false
        if ((achieveStatusFilter === "inactive" || achieveStatusFilter === "cancelled") && !(d as any).isCancelled) return false
        if (achieveStatusFilter === "overdue") {
          if ((d as any).isCancelled) return false
          const rawS = String(d.status ?? "").toLowerCase()
          const isOverdue = rawS === "overdue" || (!d.isDone && d.due_date && new Date(d.due_date) < new Date())
          if (!isOverdue) return false
        }
        if (achieveStatusFilter === "pending") {
          if ((d as any).isCancelled) return false
          const s = String(d.status ?? "").toLowerCase()
          if (s !== "pending" && s !== "in_progress") return false
        }
      }

      if (achieveTypeFilter !== "all" && d.type !== achieveTypeFilter) return false

      if (achieveClientFilter !== "all") {
        const client = d.client_name ?? d.contract_title ?? ""
        if (client !== achieveClientFilter) return false
      }

      if (achieveDateStart || achieveDateEnd) {
        const targetDateStr = (d as any).completed_at || d.request_date || d.due_date || (d as any).created_at
        if (!targetDateStr) return false
        const targetDate = new Date(targetDateStr)
        targetDate.setHours(0, 0, 0, 0)

        if (achieveDateStart) {
          const startDate = new Date(achieveDateStart)
          startDate.setHours(0, 0, 0, 0)
          if (targetDate < startDate) return false
        }
        if (achieveDateEnd) {
          const endDate = new Date(achieveDateEnd)
          endDate.setHours(23, 59, 59, 999)
          if (targetDate > endDate) return false
        }
      }
      return true
    })
  }, [achievementDeliverables, search, achieveStatusFilter, achieveTypeFilter, achieveClientFilter, achieveDateStart, achieveDateEnd])

  const handleExportAchievementDeliverables = useCallback(() => {
    if (filteredAchievementDeliverables.length === 0) return

    const escapeCsv = (str: string | null | undefined) => {
      if (str == null) return ""
      const clean = String(str).replace(/"/g, '""')
      return `"${clean}"`
    }

    const headers = [
      "Deliverable ID",
      "Deliverable Name",
      "Client / Contract",
      "Type",
      "Deliverable Owner",
      "Request Date",
      "Due Date",
      "Completed Date",
      "Completed By",
      "Status",
      "Completed Late",
      "Overdue Reason",
    ]

    const rows = filteredAchievementDeliverables.map((d, idx) => [
      d.id,
      escapeCsv(d.name),
      escapeCsv(d.client_name ?? d.contract_title ?? "—"),
      escapeCsv(d.type ?? "—"),
      escapeCsv(d.mainAssigneeName),
      escapeCsv(d.requestDateFormatted),
      escapeCsv(d.dueDateFormatted),
      escapeCsv(d.isDone ? d.completedDateFormatted : "—"),
      escapeCsv(d.isDone ? d.completedByName : "—"),
      escapeCsv(d.isDone ? "Done" : d.status),
      escapeCsv((d as any).isCompletedLate ? "Yes" : "No"),
      escapeCsv((d as any).overdueReason ?? "—"),
    ])

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n")
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `Achievement_Deliverables_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }, [filteredAchievementDeliverables])

  const handleAccept = async (taskId: number) => {
    if (!acceptStartDate) return
    setAcceptLoading(true)
    try {
      const result = await productionApi.acceptTask(taskId, acceptStartDate)
      const updatedTask = (result as any)?.data
      // Optimistic update: mark as accepted and move to in_progress
      updateTaskLocal(taskId, {
        accepted_at: updatedTask?.accepted_at ?? new Date().toISOString(),
        start_date: updatedTask?.start_date ?? acceptStartDate,
        status: updatedTask?.status ?? "in_progress",
        is_mine: true,
      })
      setAcceptingTaskId(null)
      setAcceptStartDate("")
      // Background refresh to sync all counters and related states
      void load(true)
    } catch (err: any) {
      const msg = err?.message || err?.error || "Could not accept task. Please try again."
      setErrorMessage(typeof msg === "string" ? msg : "Could not accept task. Please try again.")
    } finally {
      setAcceptLoading(false)
    }
  }

  const handleAcceptAll = async (deliverableId: number, taskIds: number[], startDate: string) => {
    if (!startDate || taskIds.length === 0) return
    setAcceptLoading(true)
    try {
      const now = new Date().toISOString()
      await Promise.all(
        taskIds.map(id => productionApi.acceptTask(id, startDate))
      )
      setDeliverables(prev => {
        const next = prev.map(d => {
          if (d.id !== deliverableId) return d
          const tasks = ((d.tasks ?? []) as ProdTask[]).map(t =>
            taskIds.includes(t.id)
              ? { ...t, accepted_at: now, start_date: startDate, status: "in_progress" as TaskStatus, is_mine: true }
              : t
          )
          return { ...d, tasks }
        })
        saveDeliverablesCache(next)
        return next
      })
      setAcceptingDeliverableId(null)
      setAcceptDeliverableStartDate("")
      // Background refresh to sync all counters
      void load(true)
    } catch {
      setErrorMessage("Could not accept all tasks. Please try again.")
    } finally {
      setAcceptLoading(false)
    }
  }

  const openRejectTaskModal = (taskId: number, taskTitle: string) => {
    setRejectingTaskId(taskId)
    setRejectingTaskTitle(taskTitle)
    setRejectReason("")
  }

  const handleConfirmRejectTask = async () => {
    if (!rejectingTaskId) return
    setRejectLoading(true)
    try {
      const reasonFormatted = rejectReason.trim()
        ? `[Rejected by staff: ${user?.name ?? "User"}]: ${rejectReason.trim()}`
        : `[Rejected by staff: ${user?.name ?? "User"}]`

      await productionApi.rejectTask(rejectingTaskId, reasonFormatted)

      // After rejection the task is routed back to the deliverable owner, not deleted.
      // Update locally: remove is_mine so it leaves THIS user's inbox and plan.
      // A background refresh will get the authoritative server state.
      updateTaskLocal(rejectingTaskId, {
        is_mine: false,
        accepted_at: null,
        start_date: null,
        status: "pending",
      })

      setRejectingTaskId(null)
      setRejectReason("")
      if (selectedTaskId === rejectingTaskId) {
        setSelectedTaskId(null)
      }
      // Full background refresh so the rejector's inbox clears and the owner gets notified
      void load(true)
    } catch {
      setErrorMessage("Failed to reject task. Please try again.")
    } finally {
      setRejectLoading(false)
    }
  }

  const openReasonModal = (taskId: number, target: "failed" | "obs") => {
    const task = allTasks.find(t => t.id === taskId)
    if (task && !canManageTask(task)) {
      setErrorMessage("Only the task owner or assignee can change the status of this task.")
      return
    }
    setReasonModalTaskId(taskId)
    setReasonModalTargetStatus(target)
    setReasonText(task?.status_reason ?? "")
    setReasonModalOpen(true)
  }

  const handleSaveReason = async () => {
    if (!reasonModalTaskId || !reasonModalTargetStatus) return
    const target = reasonModalTargetStatus
    const taskId = reasonModalTaskId
    const text = reasonText.trim()

    updateTaskLocal(taskId, {
      status: target,
      status_reason: text || null,
    })
    setReasonModalOpen(false)

    try {
      await productionApi.updateTask(taskId, {
        status: target,
        status_reason: text || null,
      })
    } catch {
      setErrorMessage(`Could not mark task as ${target}.`)
      void load()
    }
  }

  const renderTaskActions = (task: ProdTask | TaskWorkspaceItem) => {
    if (!canManageTask(task as ProdTask)) return null

    const status = normalizeTaskStatus(task.status)
    const action = NEXT_ACTION[status as TaskStatus]
    const { total: checklistTotal, done: checklistDone } = checklistCounts(task as ProdTask)
    const blockedDone = action?.next === "completed" && checklistTotal > 0 && checklistDone < checklistTotal

    if (status === "completed" || status === "cancelled" || status === "failed" || status === "delayed") {
      return null
    }

    if (status === "obs") {
      return (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              openReasonModal(task.id, "failed")
            }}
            className="text-[10px] px-2 py-1 rounded-md border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 font-medium cursor-pointer"
          >
            Fail
          </button>
        </div>
      )
    }

    return (
      <div className="flex items-center gap-1">
        {action && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              void handleStatus(task.id, action.next)
            }}
            disabled={blockedDone}
            title={blockedDone ? "Complete all checklist items before marking done" : undefined}
            className={`text-[10px] px-2 py-1 rounded-md border cursor-pointer ${
              blockedDone
                ? "border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed"
                : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-medium"
            }`}
          >
            {action.label}
          </button>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            openReasonModal(task.id, "failed")
          }}
          className="text-[10px] px-2 py-1 rounded-md border border-red-100 bg-white text-red-600 hover:bg-red-50 font-medium cursor-pointer"
        >
          Fail
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            openReasonModal(task.id, "obs")
          }}
          className="text-[10px] px-2 py-1 rounded-md border border-purple-100 bg-white text-purple-600 hover:bg-purple-50 font-medium cursor-pointer"
        >
          OBS
        </button>
      </div>
    )
  }

  const activeStatusFilter = FILTERS.find(f => f.key === filterMode)
  const activeDueFilter = DUE_FILTERS.find(f => f.key === dueFilter)
  const hasCustomFilters = filterMode !== "active" || dueFilter !== "all" || search.trim().length > 0

  return (
    <main className="main-content h-screen bg-slate-50">
      <div className="h-full p-4 md:p-6">
        <div className="h-full flex flex-col gap-4">
          <MyWorkHeader
            workspaceTab={workspaceTab}
            setWorkspaceTab={setWorkspaceTab}
            stats={stats}
            loading={loading}
            refreshing={refreshing}
            onRefresh={() => load()}
            search={search}
            setSearch={setSearch}
            filterMode={filterMode}
            setFilterMode={setFilterMode}
            dueFilter={dueFilter}
            setDueFilter={setDueFilter}
            filters={FILTERS}
            dueFilters={DUE_FILTERS}
            showFilterDetails={showFilterDetails}
            setShowFilterDetails={setShowFilterDetails}
            hasCustomFilters={hasCustomFilters}
            onResetFilters={() => {
              setSearch("")
              setFilterMode("active")
              setDueFilter("all")
            }}
            filteredDeliverablesCount={filteredDeliverables.length}
            filteredTaskCount={filteredTaskCount}
            filteredOverdueTaskCount={filteredOverdueTaskCount}
            activeStatusFilterLabel={activeStatusFilter?.label ?? "All"}
            activeDueFilterLabel={activeDueFilter?.label ?? "All Dates"}
            inboxCount={inboxItems.length}
            planCount={planItems.length}
            achievementCount={achievementDeliverables.length}
          />

          {errorMessage && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <span className="inline-flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" />{errorMessage}</span>
              <button className="text-red-600 hover:text-red-800 cursor-pointer" onClick={() => setErrorMessage(null)}>Dismiss</button>
            </div>
          )}

          {loading ? (
            <div className="flex-1 min-h-[420px] grid grid-cols-1 xl:grid-cols-[320px_minmax(0,1fr)_360px] gap-4 p-1 animate-pulse">
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="h-4 bg-slate-200 rounded-md w-1/2 mb-2"></div>
                <div className="h-20 bg-slate-100 rounded-lg"></div>
                <div className="h-20 bg-slate-100 rounded-lg"></div>
                <div className="h-20 bg-slate-100 rounded-lg"></div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="h-5 bg-slate-200 rounded-md w-1/3 mb-2"></div>
                <div className="h-12 bg-slate-100 rounded-lg"></div>
                <div className="h-12 bg-slate-100 rounded-lg"></div>
                <div className="h-12 bg-slate-100 rounded-lg"></div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="h-5 bg-slate-200 rounded-md w-1/2 mb-2"></div>
                <div className="h-32 bg-slate-100 rounded-lg"></div>
                <div className="h-24 bg-slate-100 rounded-lg"></div>
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col gap-3">
              {workspaceTab === "inbox" ? (
                <InboxTab
                  inboxDeliverableGroups={inboxDeliverableGroups}
                  inboxDirectTaskGroups={inboxDirectTaskGroups}
                  inboxCount={inboxItems.length}
                  expandedInboxGroups={expandedInboxGroups}
                  setExpandedInboxGroups={setExpandedInboxGroups}
                  acceptingDeliverableId={acceptingDeliverableId}
                  setAcceptingDeliverableId={setAcceptingDeliverableId}
                  acceptDeliverableStartDate={acceptDeliverableStartDate}
                  setAcceptDeliverableStartDate={setAcceptDeliverableStartDate}
                  acceptingTaskId={acceptingTaskId}
                  setAcceptingTaskId={setAcceptingTaskId}
                  acceptStartDate={acceptStartDate}
                  setAcceptStartDate={setAcceptStartDate}
                  acceptLoading={acceptLoading}
                  onAcceptTask={handleAccept}
                  onAcceptAll={handleAcceptAll}
                  onOpenRejectModal={openRejectTaskModal}
                />
              ) : workspaceTab === "plan" ? (
                <PlanTab
                  planItems={planItems}
                  planGroups={planGroups}
                  renderTaskActions={renderTaskActions}
                  onOpenTask={(delivId, taskId) => {
                    setSelectedDeliverableId(delivId)
                    setSelectedTaskId(taskId)
                    setWorkspaceTab("deliverables")
                  }}
                />
              ) : workspaceTab === "achievements" ? (
                <AchievementsTab
                  achievementDeliverables={achievementDeliverables}
                  filteredAchievementDeliverables={filteredAchievementDeliverables}
                  achievementClients={achievementClients}
                  achievementTypes={achievementTypes}
                  achieveStatusFilter={achieveStatusFilter}
                  setAchieveStatusFilter={setAchieveStatusFilter}
                  achieveTypeFilter={achieveTypeFilter}
                  setAchieveTypeFilter={setAchieveTypeFilter}
                  achieveClientFilter={achieveClientFilter}
                  setAchieveClientFilter={setAchieveClientFilter}
                  achieveDateStart={achieveDateStart}
                  setAchieveDateStart={setAchieveDateStart}
                  achieveDateEnd={achieveDateEnd}
                  setAchieveDateEnd={setAchieveDateEnd}
                  onExportCSV={handleExportAchievementDeliverables}
                  onSelectDeliverable={(id) => {
                    setSelectedDeliverableId(id)
                    setWorkspaceTab("deliverables")
                  }}
                />
              ) : workspaceTab === "tasks" ? (
                <TasksWorkspace
                  taskWorkspaceFilter={taskWorkspaceFilter}
                  setTaskWorkspaceFilter={setTaskWorkspaceFilter}
                  taskWorkspaceCounts={taskWorkspaceCounts}
                  filteredTaskWorkspaceItems={filteredTaskWorkspaceItems}
                  selectedTask={selectedTask}
                  onSelectTask={(delivId, taskId) => {
                    setSelectedDeliverableId(delivId)
                    setSelectedTaskId(taskId)
                  }}
                  onOpenDeliverablesWorkspace={() => setWorkspaceTab("deliverables")}
                  renderTaskActions={renderTaskActions}
                />
              ) : (
                <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-[320px_minmax(0,1fr)_360px] gap-4">
                  <DeliverablesListColumn
                    filteredDeliverables={filteredDeliverables}
                    selectedDeliverableId={selectedDeliverableId}
                    onSelectDeliverable={(id) => {
                      setSelectedDeliverableId(id)
                      setSelectedTaskId(null)
                    }}
                  />

                  <DeliverableCenterPanel
                    selectedDeliverable={selectedDeliverable}
                    selectedDeliverableUiStatus={selectedDeliverableUiStatus}
                    selectedDeliverableSummary={selectedDeliverableSummary}
                    uniqueTaskAssignees={uniqueTaskAssignees}
                    selectedTasks={selectedTasks}
                    selectedTask={selectedTask}
                    user={user}
                    staffUsers={staffUsers}
                    showNewTaskInput={showNewTaskInput}
                    setShowNewTaskInput={setShowNewTaskInput}
                    newTaskTitle={newTaskTitle}
                    setNewTaskTitle={setNewTaskTitle}
                    newTaskDueDate={newTaskDueDate}
                    setNewTaskDueDate={setNewTaskDueDate}
                    newTaskAssigneeId={newTaskAssigneeId}
                    setNewTaskAssigneeId={setNewTaskAssigneeId}
                    onAddTask={handleAddTask}
                    editingTaskId={editingTaskId}
                    setEditingTaskId={setEditingTaskId}
                    editingTaskTitle={editingTaskTitle}
                    setEditingTaskTitle={setEditingTaskTitle}
                    onEditTask={handleEditTask}
                    pendingDeleteTaskId={pendingDeleteTaskId}
                    setPendingDeleteTaskId={setPendingDeleteTaskId}
                    onDeleteTask={handleDeleteTask}
                    onSelectTask={setSelectedTaskId}
                    onStatusChange={handleStatus}
                    canManageTask={canManageTask}
                    renderTaskActions={renderTaskActions}
                    onOpenTodoModal={() => setTodoModalOpen(true)}
                    onOpenRequestDetailWindow={() => setRequestDetailOpen(true)}
                    onOpenScriptEditor={(initial, noteId) => {
                      setEditingNoteId(noteId ?? null)
                      setNoteText(initial)
                      setShowNoteEditor(true)
                    }}
                    centreTab={centreTab}
                    setCentreTab={setCentreTab}
                    deliverableNotes={deliverableNotes}
                    noteContents={noteContents}
                    loadingNotes={loadingNotes}
                    hasScriptFallback={hasScriptFallback}
                    fallbackScriptFromRequestNotes={fallbackScriptFromRequestNotes}
                    requestFormFields={requestFormFields}
                    onDeleteNote={handleDeleteNote}
                    showNewSubtaskInput={showNewSubtaskInput}
                    setShowNewSubtaskInput={setShowNewSubtaskInput}
                    newSubtaskTitle={newSubtaskTitle}
                    setNewSubtaskTitle={setNewSubtaskTitle}
                    onAddSubtask={handleAddSubtask}
                    onToggleSubtask={handleToggleSubtask}
                    editingSubtaskId={editingSubtaskId}
                    setEditingSubtaskId={setEditingSubtaskId}
                    editingSubtaskTitle={editingSubtaskTitle}
                    setEditingSubtaskTitle={setEditingSubtaskTitle}
                    onEditSubtask={handleEditSubtask}
                    pendingDeleteSubtaskId={pendingDeleteSubtaskId}
                    setPendingDeleteSubtaskId={setPendingDeleteSubtaskId}
                    onDeleteSubtask={handleDeleteSubtask}
                    savingSubtasks={savingSubtasks}
                  />

                  <TaskRightInspector
                    selectedTask={selectedTask}
                    selectedDeliverable={selectedDeliverable}
                    user={user}
                    staffUsers={staffUsers}
                    canManageTask={canManageTask}
                    onUpdateDueDate={handleUpdateTaskDueDate}
                    onReassignTask={handleReassignTask}
                  />
                </div>
              )}
            </div>
          )}

          {requestDetailOpen && selectedDeliverable && (
            <RequestDetailModal
              open={requestDetailOpen}
              deliverable={selectedDeliverable}
              onClose={() => setRequestDetailOpen(false)}
              onEditScript={(initial) => {
                setNoteText(initial)
                setShowNoteEditor(true)
                setCentreTab("scripts")
              }}
            />
          )}
        </div>
      </div>

      {todoModalOpen && selectedDeliverable && (
        <TaskFormModal
          open={todoModalOpen}
          onClose={() => setTodoModalOpen(false)}
          defaultReference={`deliverable:${selectedDeliverable.id}`}
          onSuccess={() => { }}
        />
      )}

      {showNoteEditor && !!selectedDeliverable && (
        <ScriptEditor
          open={showNoteEditor && !!selectedDeliverable}
          onClose={() => { setShowNoteEditor(false); setNoteText(""); setEditingNoteId(null) }}
          deliverableName={selectedDeliverable?.name ?? ""}
          clientName={(selectedDeliverable as MyDeliverable)?.client_name}
          contractTitle={(selectedDeliverable as MyDeliverable)?.contract_title}
          category={(selectedDeliverable as MyDeliverable)?.template_name ?? (selectedDeliverable as MyDeliverable)?.type?.replace(/_/g, " ")}
          authorName={user?.name ?? "Staff"}
          initialContent={noteText || selectedDeliverable?.request_notes || selectedDeliverable?.notes || selectedDeliverable?.carry_over_note || ""}
          showVisibleBadge
          saving={savingNote}
          saveLabel={editingNoteId !== null ? "Save Changes" : "Save & Share with Client"}
          onSave={async (html) => {
            if (!selectedDeliverable) return
            if (editingNoteId !== null) {
              setSavingNote(true)
              try {
                const existingNote = deliverableNotes.find(n => n.id === editingNoteId)
                await attachmentApi.destroy(editingNoteId)
                const deliv = selectedDeliverable as MyDeliverable
                const date = new Date().toISOString().slice(0, 10)
                const header = [
                  "Script / Note",
                  "---------------------------------------",
                  `Deliverable : ${deliv.name ?? ""}`,
                  `Client      : ${deliv.client_name ?? ""}`,
                  `Contract    : ${deliv.contract_title ?? ""}`,
                  `Category    : ${deliv.template_name ?? deliv.type?.replace(/_/g, " ") ?? ""}`,
                  `Date        : ${date}`,
                  `Author      : ${user?.name ?? "Staff"}`,
                  "---------------------------------------",
                  "",
                ].join("\n")
                const filename = existingNote?.filename ?? `${(deliv.name ?? "script").replace(/[^a-zA-Z0-9\s-]/g, "").trim()}-Script.txt`
                const file = new File([header + html], filename, { type: "text/plain" })
                await attachmentApi.uploadForDeliverable(selectedDeliverable.id, file)
                setEditingNoteId(null)
                setNoteText("")
                setShowNoteEditor(false)
                await loadDeliverableNotes(selectedDeliverable.id)
              } catch {
                setErrorMessage("Failed to save edit.")
              } finally {
                setSavingNote(false)
              }
            } else {
              await handleSaveNote(selectedDeliverable.id, html)
            }
          }}
        />
      )}

      {reasonModalOpen && (
        <ReasonModal
          open={reasonModalOpen}
          targetStatus={reasonModalTargetStatus}
          reasonText={reasonText}
          onReasonChange={setReasonText}
          onClose={() => {
            setReasonModalOpen(false)
            setReasonText("")
          }}
          onConfirm={handleSaveReason}
        />
      )}

      {!!rejectingTaskId && (
        <RejectTaskModal
          taskId={rejectingTaskId}
          taskTitle={rejectingTaskTitle}
          rejectReason={rejectReason}
          rejectLoading={rejectLoading}
          onReasonChange={setRejectReason}
          onClose={() => setRejectingTaskId(null)}
          onConfirm={handleConfirmRejectTask}
        />
      )}
    </main>
  )
}
