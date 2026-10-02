"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  ClipboardList,
  Clock,
  ExternalLink,
  FileText,
  ListTodo,
  LogIn,
  LogOut,
  Pencil,
  Trash2,
  TrendingUp,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { EventFormModal } from "@/components/work/event-form-modal"
import { ApplyTemplateModal } from "@/components/work/apply-template-modal"
import { TaskFormModal } from "@/components/work/task-form-modal"
import { EventRsvpNotification, type PendingRsvpEvent } from "@/components/work/event-rsvp-notification"
import { PageSkeleton } from "@/components/ui/skeleton-loader"
import { useAuth } from "@/contexts/auth-context"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { cn, formatDate } from "@/lib/utils"
import { attendanceApi } from "@/lib/people-api"
import { productionApi, type ProdTask, type TaskStatus } from "@/lib/production-api"
import { normalizeTaskStatus } from "@/lib/work-status"
import { workApi } from "@/lib/work-api"
import { appAlert, appConfirm } from "@/lib/app-dialog"
import { MYDAY_CACHE_TTL_MS, getMyDayCache, setMyDayCache } from "@/lib/work-cache"
import { getEchoClient } from "@/lib/echo-client"

interface Task {
  id: number
  title: string
  description?: string
  project?: string
  client?: string
  source?: "manual" | "project" | "manager"
  priority: "high" | "medium" | "low"
  status: "pending" | "in-progress" | "completed" | "cancelled"
  estimated_time?: number
  due_date: string
  due_time?: string
  formatted_due_time?: string
  is_completed: boolean
  completed_at?: string
}

interface Event {
  id: number | string
  title: string
  description?: string
  type: "meeting" | "review" | "planning" | "training" | "other"
  event_date: string
  start_time: string
  end_time?: string
  formatted_start_time: string
  formatted_end_time?: string
  location?: string
  source?: "manual" | "project" | "manager" | "admin"
  scheduled_event_id?: number
  rsvp_status?: "pending" | "accepted" | "declined"
  rsvp_required?: boolean
  user_id?: number
  user?: {
    id: number
    name: string
  }
}

interface ProjectDeadline {
  project: string
  deadline: string
  days_remaining: number
  tasks_due_count: number
  tasks_due: Array<{
    id: number
    title: string
    due_date: string | null
    priority: "high" | "medium" | "low"
    status: "pending" | "in-progress" | "completed" | "cancelled"
  }>
}

interface Stats {
  today: {
    completed_tasks: number
    total_tasks: number
    high_priority_count: number
    total_estimated_time: number
  }
  weekly: {
    completed_tasks: number
    total_tasks: number
    hours_logged: number
    meetings: number
    KPI_ShareKnowledge?: {
      uploaded: number
      target: number
      met: boolean
      percentage: number
      current_week: number
      current_year: number
    }
  }
}

const PROD_NEXT_ACTION: Partial<Record<TaskStatus, { label: string; next: TaskStatus }>> = {
  pending: { label: "Start", next: "in_progress" },
  in_progress: { label: "Review", next: "review" },
  review: { label: "Mark Done", next: "completed" },
}

function parseLocalDate(dateStr: string | null | undefined) {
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

function checklistCounts(task: ProdTask) {
  const fromList = (task.subtasks ?? []).length
  const total = task.subtask_count ?? fromList
  const doneFromList = (task.subtasks ?? []).filter(s => s.completed).length
  const done = task.subtask_done ?? doneFromList
  return { total, done }
}

function withDatePrefix(title: string, dateStr?: string) {
  const clean = title.trim()
  if (!clean) return clean
  if (/^\d{4}-\d{2}-\d{2}\s-\s/.test(clean)) return clean
  const dateLabel = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ? dateStr
    : new Date().toISOString().split("T")[0]
  return `${dateLabel} - ${clean}`
}

export default function MyDayPage() {
  const { user } = useAuth()
  const initialCache = getMyDayCache()

  const [tasks, setTasks] = useState<Task[]>(() => initialCache?.tasks ?? [])
  const [events, setEvents] = useState<Event[]>(() => initialCache?.events ?? [])
  const [projectDeadlines, setProjectDeadlines] = useState<ProjectDeadline[]>(() => initialCache?.project_deadlines ?? [])
  const [stats, setStats] = useState<Stats>(() => initialCache?.stats ?? {
    today: { completed_tasks: 0, total_tasks: 0, high_priority_count: 0, total_estimated_time: 0 },
    weekly: {
      completed_tasks: 0,
      total_tasks: 0,
      hours_logged: 0,
      meetings: 0,
      KPI_ShareKnowledge: {
        uploaded: 0,
        target: 0,
        met: false,
        percentage: 0,
        current_week: 0,
        current_year: 0,
      },
    },
  })
  const [loading, setLoading] = useState(() => {
    if (!initialCache) return true
    return Date.now() - initialCache.timestamp > MYDAY_CACHE_TTL_MS
  })
  const loadingRef = useRef(false)

  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [templateModalOpen, setTemplateModalOpen] = useState(false)
  const [eventModalOpen, setEventModalOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<Event | null>(null)

  const [attendanceStatus, setAttendanceStatus] = useState<"out" | "in" | "done">("out")
  const [attendanceLoading, setAttendanceLoading] = useState(false)
  const [pendingRsvps, setPendingRsvps] = useState<PendingRsvpEvent[]>([])
  const [prodTasks, setProdTasks] = useState<ProdTask[]>([])
  const [prodError, setProdError] = useState<string | null>(null)
  const [completedProdTodayIds, setCompletedProdTodayIds] = useState<number[]>([])
  const [quickTodoText, setQuickTodoText] = useState("")
  const [quickEditTaskId, setQuickEditTaskId] = useState<number | null>(null)
  const [quickEditTitle, setQuickEditTitle] = useState("")
  const [quickEditSavingId, setQuickEditSavingId] = useState<number | null>(null)
  const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null)
  const [togglingTodoIds, setTogglingTodoIds] = useState<number[]>([])
  const todoMutationVersionRef = useRef(0)

  const requiredTasksForCheckout = 3

  const completedTaskIdsRef = useRef<Set<number>>(new Set())

  const sanitizeTasksList = useCallback((rawTasks: Task[]): Task[] => {
    return (rawTasks ?? []).map((t: any) => {
      const isComp = Boolean(t.is_completed || t.status === "completed" || (t.id && completedTaskIdsRef.current.has(t.id)))
      if (isComp && t.id) {
        completedTaskIdsRef.current.add(t.id)
      }
      return {
        ...t,
        is_completed: isComp,
        status: isComp ? "completed" : (t.status ?? "pending"),
      }
    })
  }, [])

  const loadAttendanceStatus = async () => {
    if (!user?.id) return
    try {
      const response = await attendanceApi.getToday()
      if (response?.success && response.data) {
        const record = (response.data as any[]).find(item => item.id === user.id)
        const isToday = (value: string | null) => {
          if (!value) return false
          const date = new Date(value)
          const today = new Date()
          return date.getDate() === today.getDate() && date.getMonth() === today.getMonth() && date.getFullYear() === today.getFullYear()
        }

        const checkedIn = !!record?.check_in_at && isToday(record.check_in_at)
        const checkedOut = !!record?.check_out_at && isToday(record.check_out_at)
        setAttendanceStatus(checkedOut ? "done" : checkedIn ? "in" : "out")
      }
    } catch (error) {
      console.error("Failed to load attendance status:", error)
    }
  }

  const loadData = async (background = false) => {
    if (loadingRef.current) return
    loadingRef.current = true
    const todoMutationVersionAtStart = todoMutationVersionRef.current
    if (!background) setLoading(true)

    try {
      const [response, rsvpResponse, prodRes, myDeliverablesRes] = await Promise.all([
        workApi.getMyDay(),
        workApi.getPendingRsvps().catch(() => null),
        productionApi.getMyTasks().catch(() => null),
        productionApi.getMyDeliverables().catch(() => null),
      ])

      if (response.success) {
        const { tasks: newTasks, events: newEvents, stats: newStats, project_deadlines: newProjectDeadlines } = response.data
        const hasNewerTodoMutation = todoMutationVersionRef.current !== todoMutationVersionAtStart
        if (!hasNewerTodoMutation) {
          const sanitizedNew = sanitizeTasksList(newTasks ?? [])
          setTasks(sanitizedNew)
        }
        setEvents(newEvents)
        if (!hasNewerTodoMutation) {
          setStats(newStats)
        }
        setProjectDeadlines(newProjectDeadlines ?? [])

        setMyDayCache({
          tasks: hasNewerTodoMutation ? getMyDayCache()?.tasks ?? newTasks : newTasks,
          events: newEvents,
          project_deadlines: newProjectDeadlines ?? [],
          stats: hasNewerTodoMutation ? getMyDayCache()?.stats ?? newStats : newStats,
          timestamp: Date.now(),
        })
      }

      if (rsvpResponse?.success) {
        setPendingRsvps(rsvpResponse.data ?? [])
      }

      if (myDeliverablesRes) {
        const deliverables = (myDeliverablesRes as any)?.data ?? []
        const taskMap = new Map<number, ProdTask>()
        for (const d of deliverables) {
          const parentDeliverableId = Number(d?.id)
          const parentDeliverableName = typeof d?.name === "string" ? d.name.trim() : ""
          const parentDueDate = typeof d?.due_date === "string" ? d.due_date : null
          const tasks = ((d?.tasks ?? []) as ProdTask[])
          for (const t of tasks) {
            if (t?.id != null) {
              const enrichedTask = ({
                ...t,
                prod_deliverable_id: t.prod_deliverable_id ?? (Number.isFinite(parentDeliverableId) ? parentDeliverableId : undefined),
                deliverable_name: t.deliverable_name ?? (parentDeliverableName || undefined),
                deliverable_due_date: parentDueDate,
              } as any) as ProdTask
              taskMap.set(t.id, enrichedTask)
            }
          }
        }
        const all = Array.from(taskMap.values())
        setProdTasks(all.filter(t => t.status !== "cancelled"))
      } else if (prodRes) {
        const all: ProdTask[] = (prodRes as any)?.data ?? []
        setProdTasks(all.filter(t => t.status !== "cancelled"))
      }

      // Refresh attendance status on each data load
      await loadAttendanceStatus()

      setLastSyncAt(new Date())
    } catch (error) {
      console.error("Failed to load My Day data:", error)
    } finally {
      setLoading(false)
      loadingRef.current = false
    }
  }

  useEffect(() => {
    const cache = getMyDayCache()
    const cacheFresh = cache && Date.now() - cache.timestamp <= MYDAY_CACHE_TTL_MS

    if (cacheFresh) {
      setLoading(false)
      if (!loadingRef.current) void loadData(true)
      return
    }

    const hasCache = !!cache
    if (hasCache) setLoading(false)
    if (!loadingRef.current) void loadData(hasCache)
  }, [])

  useEffect(() => {
    const id = setInterval(() => {
      if (!loadingRef.current) void loadData(true)
    }, 60_000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (!user?.id) return

    void loadAttendanceStatus()
  }, [user?.id])

  useAutoRefresh(loadData)

  // Real-time listener for new assignments
  useEffect(() => {
    let isMounted = true

    const setupRealtimeListener = async () => {
      if (!user?.id) return

      try {
        const echo = await getEchoClient()
        if (!echo) return

        // Subscribe to private channel for this user's assignments
        const channel = echo.private(`user-assignments.${user.id}`)

        // Listen for new deliverable assignments
        channel.listen("DeliverableAssigned", (data: any) => {
          if (isMounted) {
            appAlert({
              title: "New Assignment",
              message: `New deliverable assigned: ${data?.deliverable_name || "Untitled"}`,
            }).catch(() => {})
            void loadData(true)
          }
        })

        // Listen for new task assignments
        channel.listen("TaskAssigned", (data: any) => {
          if (isMounted) {
            appAlert({
              title: "New Task",
              message: `New task assigned: ${data?.task_title || "Untitled"}`,
            }).catch(() => {})
            void loadData(true)
          }
        })

        // Listen for check-in/check-out status changes
        channel.listen("UserCheckedIn", () => {
          if (isMounted) {
            setAttendanceStatus("in")
            void loadData(true)
          }
        })

        channel.listen("UserCheckedOut", () => {
          if (isMounted) {
            setAttendanceStatus("done")
            void loadData(true)
          }
        })

        return () => {
          channel.stopListening("DeliverableAssigned")
          channel.stopListening("TaskAssigned")
          channel.stopListening("UserCheckedIn")
          channel.stopListening("UserCheckedOut")
        }
      } catch (error) {
        if (process.env.NODE_ENV !== "production") {
          console.debug("Real-time listener setup (optional):", error)
        }
      }
    }

    void setupRealtimeListener()

    return () => {
      isMounted = false
    }
  }, [user?.id])

  const emitSyncRefresh = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("app:refresh"))
    }
  }

  const handleToggleTask = async (taskId: number) => {
    if (togglingTodoIds.includes(taskId)) return

    const task = tasks.find(item => item.id === taskId)
    if (!task || task.is_completed || completedTaskIdsRef.current.has(taskId)) return // Completed tasks cannot be unticked once ticked
    completedTaskIdsRef.current.add(taskId)

    const isCompleted = true
    const optimisticTask: Task = {
      ...task,
      is_completed: true,
      status: "completed",
      completed_at: new Date().toISOString(),
    }

    todoMutationVersionRef.current += 1
    setTogglingTodoIds(prev => [...prev, taskId])
    setTasks(prev => prev.map(item => item.id === taskId ? optimisticTask : item))
    setStats(prev => ({
      ...prev,
      today: {
        ...prev.today,
        completed_tasks: Math.max(0, prev.today.completed_tasks + (isCompleted ? 1 : -1)),
      },
    }))

    if (taskId <= 0) {
      setTogglingTodoIds(prev => prev.filter(id => id !== taskId))
      return
    }

    try {
      const response = await workApi.toggleTask(taskId)
      if (response.success && response.data) {
        const isComp = response.data.is_completed === true || response.data.is_completed === 1 || response.data.is_completed === "1" || response.data.status === "completed"
        const updatedTask: Task = {
          ...task,
          ...response.data,
          is_completed: isComp,
          status: isComp ? "completed" : "pending",
          completed_at: isComp ? (response.data.completed_at ?? new Date().toISOString()) : undefined,
        }
        setTasks(prev => prev.map(t => t.id === taskId ? updatedTask : t))
        const completedDelta = isComp === isCompleted ? 0 : (isComp ? 1 : -1)
        setStats(prev => ({
          ...prev,
          today: {
            ...prev.today,
            completed_tasks: Math.max(0, prev.today.completed_tasks + completedDelta),
          },
        }))
        const cache = getMyDayCache()
        if (cache) {
          setMyDayCache({
            ...cache,
            tasks: cache.tasks.map(t => t.id === taskId ? updatedTask : t),
            timestamp: Date.now(),
          })
        }
      } else {
        throw new Error("Task completion update was not accepted.")
      }
    } catch (error) {
      console.error("Failed to toggle task:", error)
      setTasks(prev => prev.map(item => item.id === taskId ? { ...item, is_completed: true, status: "completed" } : item))
      setStats(prev => ({
        ...prev,
        today: {
          ...prev.today,
          completed_tasks: Math.max(0, prev.today.completed_tasks + (isCompleted ? -1 : 1)),
        },
      }))
    } finally {
      setTogglingTodoIds(prev => prev.filter(id => id !== taskId))
    }
  }

  const handleTaskSuccess = async (createdTask?: Partial<Task>, optimisticTaskId?: number) => {
    if (createdTask?.id) {
      const task = createdTask as Task
      const today = new Date().toISOString().split("T")[0]
      const isDueToday = task.due_date?.slice(0, 10) === today
      const isOptimisticReplacement = optimisticTaskId !== undefined
      const completedTasksDelta = task.is_completed ? 1 : 0
      const highPriorityDelta = task.priority === "high" ? 1 : 0
      const estimatedTimeDelta = Number(task.estimated_time ?? 0)

      todoMutationVersionRef.current += 1
      setTasks(prev => [...prev.filter(item => item.id !== task.id && item.id !== optimisticTaskId), task])
      if (!isOptimisticReplacement) {
        setStats(prev => ({
          ...prev,
          today: {
            ...prev.today,
            completed_tasks: prev.today.completed_tasks + completedTasksDelta,
            total_tasks: prev.today.total_tasks + 1,
            high_priority_count: prev.today.high_priority_count + highPriorityDelta,
            total_estimated_time: prev.today.total_estimated_time + estimatedTimeDelta,
          },
        }))
      }

      const cache = getMyDayCache()
      if (cache) {
        setMyDayCache({
          ...cache,
          tasks: [...cache.tasks.filter(item => item.id !== task.id && item.id !== optimisticTaskId), task],
          stats: isOptimisticReplacement ? cache.stats : {
            ...cache.stats,
            today: {
              ...cache.stats.today,
              completed_tasks: cache.stats.today.completed_tasks + completedTasksDelta,
              total_tasks: cache.stats.today.total_tasks + 1,
              high_priority_count: cache.stats.today.high_priority_count + highPriorityDelta,
              total_estimated_time: cache.stats.today.total_estimated_time + estimatedTimeDelta,
            },
          },
          timestamp: Date.now(),
        })
      }
      return
    }

    try {
      const response = await workApi.getTasks()
      if (response.success) {
        const newTasks = sanitizeTasksList(response.data)
        setTasks(newTasks)

        const cache = getMyDayCache()
        if (cache) {
          setMyDayCache({ ...cache, tasks: newTasks, timestamp: Date.now() })
        }

        const completedTasks = newTasks.filter((t: Task) => t.is_completed).length
        const totalTasks = newTasks.length
        setStats(prev => ({
          ...prev,
          today: {
            ...prev.today,
            completed_tasks: completedTasks,
            total_tasks: totalTasks,
          },
        }))
      }
    } catch (error) {
      console.error("Failed to refresh tasks:", error)
      await loadData()
    }
  }

  const handleTaskCreateFailure = (failedTask: Partial<Task>) => {
    if (!failedTask.id) return

    const completedTasksDelta = failedTask.is_completed ? 1 : 0
    const highPriorityDelta = failedTask.priority === "high" ? 1 : 0
    const estimatedTimeDelta = Number(failedTask.estimated_time ?? 0)

    todoMutationVersionRef.current += 1
    setTasks(prev => prev.filter(task => task.id !== failedTask.id))
    setStats(prev => ({
      ...prev,
      today: {
        ...prev.today,
        completed_tasks: Math.max(0, prev.today.completed_tasks - completedTasksDelta),
        total_tasks: Math.max(0, prev.today.total_tasks - 1),
        high_priority_count: Math.max(0, prev.today.high_priority_count - highPriorityDelta),
        total_estimated_time: Math.max(0, prev.today.total_estimated_time - estimatedTimeDelta),
      },
    }))

    const cache = getMyDayCache()
    if (cache) {
      setMyDayCache({
        ...cache,
        tasks: cache.tasks.filter(task => task.id !== failedTask.id),
        stats: {
          ...cache.stats,
          today: {
            ...cache.stats.today,
            completed_tasks: Math.max(0, cache.stats.today.completed_tasks - completedTasksDelta),
            total_tasks: Math.max(0, cache.stats.today.total_tasks - 1),
            high_priority_count: Math.max(0, cache.stats.today.high_priority_count - highPriorityDelta),
            total_estimated_time: Math.max(0, cache.stats.today.total_estimated_time - estimatedTimeDelta),
          },
        },
        timestamp: Date.now(),
      })
    }
  }

  const handleAddTodo = () => {
    setEditingTask(null)
    setTaskModalOpen(true)
  }

  const handleEditTask = (task: Task) => {
    setEditingTask(task)
    setTaskModalOpen(true)
  }

  const handleDeleteTask = async (taskId: number) => {
    const confirmed = await appConfirm("Delete this task?")
    if (!confirmed) return

    const previousTasks = [...tasks]
    const newTasks = tasks.filter(t => t.id !== taskId)
    setTasks(newTasks)

    const cache = getMyDayCache()
    if (cache) {
      setMyDayCache({ ...cache, tasks: newTasks, timestamp: Date.now() })
    }

    const completedTasks = newTasks.filter(t => t.is_completed).length
    setStats(prev => ({
      ...prev,
      today: {
        ...prev.today,
        completed_tasks: completedTasks,
        total_tasks: newTasks.length,
      },
    }))

    if (taskId <= 0) {
      return
    }

    try {
      await workApi.deleteTask(taskId)
    } catch (error) {
      console.error("Failed to delete task:", error)
      setTasks(previousTasks)
      if (cache) {
        setMyDayCache({ ...cache, tasks: previousTasks, timestamp: Date.now() })
      }
      appAlert("Failed to delete task from server")
    }
  }

  const handleQuickAddTodo = async () => {
    const text = quickTodoText.trim()
    if (!text) return
    setQuickTodoText("")
    try {
      const dueDate = new Date().toISOString().split("T")[0]
      const response = await workApi.createTask({
        title: withDatePrefix(text, dueDate),
        priority: "medium",
        due_date: dueDate,
      })
      if (!response.success) {
        throw new Error(response.message || "Failed to create task")
      }
      await handleTaskSuccess(response.data)
    } catch (error) {
      console.error("Failed to quick-add todo:", error)
    }
  }

  const startQuickEditTitle = (task: Task) => {
    setQuickEditTaskId(task.id)
    setQuickEditTitle(task.title)
  }

  const cancelQuickEditTitle = () => {
    setQuickEditTaskId(null)
    setQuickEditTitle("")
  }

  const saveQuickEditTitle = async (taskId: number) => {
    const title = quickEditTitle.trim()
    const current = tasks.find(t => t.id === taskId)
    if (!current) return cancelQuickEditTitle()
    if (!title || title === current.title) return cancelQuickEditTitle()

    setQuickEditSavingId(taskId)
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, title } : t))
    if (taskId <= 0) {
      cancelQuickEditTitle()
      setQuickEditSavingId(null)
      return
    }
    try {
      await workApi.updateTask(taskId, { title })
      const cache = getMyDayCache()
      if (cache) {
        setMyDayCache({
          ...cache,
          tasks: cache.tasks.map(t => t.id === taskId ? { ...t, title } : t),
          timestamp: Date.now(),
        })
      }
      cancelQuickEditTitle()
    } catch (error) {
      console.error("Failed to update task title:", error)
      await loadData(true)
      cancelQuickEditTitle()
    } finally {
      setQuickEditSavingId(null)
    }
  }

  const handleEventSuccess = async () => {
    try {
      const response = await workApi.getEvents()
      if (response.success) {
        const newEvents = response.data
        setEvents(newEvents)
        const cache = getMyDayCache()
        if (cache) {
          setMyDayCache({ ...cache, events: newEvents, timestamp: Date.now() })
        }
      }
    } catch (error) {
      console.error("Failed to refresh events:", error)
      await loadData()
    }
  }

  const handleAddEvent = () => {
    setEditingEvent(null)
    setEventModalOpen(true)
  }

  const handleEditEvent = (event: Event) => {
    setEditingEvent(event)
    setEventModalOpen(true)
  }

  const handleDeleteEvent = async (eventId: number) => {
    const confirmed = await appConfirm("Delete this event?")
    if (!confirmed) return

    const previousEvents = [...events]
    const newEvents = events.filter(e => Number(e.id) !== eventId)
    setEvents(newEvents)
    const cache = getMyDayCache()
    if (cache) {
      setMyDayCache({ ...cache, events: newEvents, timestamp: Date.now() })
    }

    try {
      await workApi.deleteEvent(eventId)
    } catch (error) {
      console.error("Failed to delete event:", error)
      setEvents(previousEvents)
      if (cache) {
        setMyDayCache({ ...cache, events: previousEvents, timestamp: Date.now() })
      }
      appAlert("Failed to delete event from server")
    }
  }

  const handleCheckIn = async () => {
    if (!user?.id || attendanceLoading) return
    setAttendanceLoading(true)
    try {
      const result = await attendanceApi.checkIn()
      if (result?.success) setAttendanceStatus("in")
    } catch (error) {
      console.error("Failed to check in:", error)
    } finally {
      setAttendanceLoading(false)
    }
  }

  const handleCheckOut = async () => {
    if (!user?.id || attendanceLoading) return
    if (stats.today.completed_tasks < requiredTasksForCheckout) {
      await appAlert(`Complete at least ${requiredTasksForCheckout} tasks before checking out.`)
      return
    }

    setAttendanceLoading(true)
    try {
      const result = await attendanceApi.checkOut()
      if (result?.success) setAttendanceStatus("done")
    } catch (error) {
      console.error("Failed to check out:", error)
    } finally {
      setAttendanceLoading(false)
    }
  }

  const handleRsvp = async (id: number, response: "accepted" | "declined") => {
    try {
      await workApi.rsvpEvent(id, response)
      setPendingRsvps(prev => prev.filter(e => e.id !== id))
      setEvents(prev => prev.map(e => e.scheduled_event_id === id ? { ...e, rsvp_status: response } : e))
    } catch (error) {
      console.error("Failed to RSVP:", error)
    }
  }

  const handleProdStatus = async (task: ProdTask, next: TaskStatus) => {
    if (next === "completed") {
      const { total, done } = checklistCounts(task)
      if (total > 0 && done < total) {
        setProdError("Complete all checklist items before marking this task done.")
        return
      }
    }

    setProdError(null)
    setProdTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: next } : t))
    if (next === "completed") {
      setCompletedProdTodayIds(prev => prev.includes(task.id) ? prev : [...prev, task.id])
    } else {
      setCompletedProdTodayIds(prev => prev.filter(id => id !== task.id))
    }
    try {
      await productionApi.updateTask(task.id, { status: next })
      emitSyncRefresh()
    } catch (error) {
      console.error("Failed to update production task status:", error)
      setProdError("Failed to update task status.")
      await loadData(true)
    }
  }

  if (loading) {
    return <PageSkeleton />
  }

  const todoTasks = tasks
  const progress = stats.today.total_tasks > 0 ? (stats.today.completed_tasks / stats.today.total_tasks) * 100 : 0
  const focusScore = stats.today.total_tasks > 0 ? Math.round((stats.today.completed_tasks / stats.today.total_tasks) * 100) : 0
  const knowledgeKpi = stats.weekly.KPI_ShareKnowledge

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const inThreeDays = new Date(today)
  inThreeDays.setDate(today.getDate() + 3)

  const overdueProdTasks = prodTasks.filter(t => !!t.due_date && new Date(t.due_date) < today && normalizeTaskStatus(t.status) !== "completed" && normalizeTaskStatus(t.status) !== "cancelled").length
  const dueTodayProdTasks = prodTasks.filter(t => !!t.due_date && new Date(t.due_date).toDateString() === today.toDateString() && normalizeTaskStatus(t.status) !== "completed" && normalizeTaskStatus(t.status) !== "cancelled").length
  const dueSoonProdTasks = prodTasks.filter(t => {
    if (!t.due_date) return false
    const d = new Date(t.due_date)
    const taskStatus = normalizeTaskStatus(t.status)
    return d > today && d <= inThreeDays && taskStatus !== "completed" && taskStatus !== "cancelled"
  }).length

  const commandDeadlines = (() => {
    const groups = new Map<string, { project: string; client: string; dueDate: Date; dueTaskCount: number }>()

    for (const t of prodTasks) {
      const taskStatus = normalizeTaskStatus(t.status)
      if (!t.due_date || taskStatus === "completed" || taskStatus === "cancelled") continue
      const dueDate = new Date(t.due_date)
      dueDate.setHours(0, 0, 0, 0)
      const key = `${t.contract_title ?? "My Work"}|${t.client_name ?? ""}`
      const existing = groups.get(key)
      if (!existing) {
        groups.set(key, {
          project: t.contract_title ?? "My Work",
          client: t.client_name ?? "Internal",
          dueDate,
          dueTaskCount: 1,
        })
      } else {
        existing.dueTaskCount += 1
        if (dueDate < existing.dueDate) existing.dueDate = dueDate
      }
    }

    return Array.from(groups.values())
      .map(item => ({
        ...item,
        daysRemaining: Math.ceil((item.dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)),
      }))
      .sort((a, b) => a.daysRemaining - b.daysRemaining)
      .slice(0, 6)
  })()

  const urgentDeliverableDeadlines = commandDeadlines.filter(d => d.daysRemaining <= 3).length
  const hasDeadlineAlerts = overdueProdTasks > 0 || dueTodayProdTasks > 0 || dueSoonProdTasks > 0 || urgentDeliverableDeadlines > 0

  // My Work stat computations
  const mwTodayStr = new Date().toDateString()
  const mwStartOfWeek = (() => {
    const d = new Date()
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
    d.setHours(0, 0, 0, 0)
    return d
  })()
  const mwEndOfWeek = new Date(mwStartOfWeek.getTime())
  mwEndOfWeek.setDate(mwStartOfWeek.getDate() + 6)
  mwEndOfWeek.setHours(23, 59, 59, 999)
  const mwPending = prodTasks.filter(t => t.status === "pending").length
  const mwInProgress = prodTasks.filter(t => normalizeTaskStatus(t.status) === "in_progress").length
  const mwInReview = prodTasks.filter(t => normalizeTaskStatus(t.status) === "review").length
  const mwDoneCount = prodTasks.filter(t => normalizeTaskStatus(t.status) === "completed").length
  const mwDueThisWeek = prodTasks.filter(t => {
    if (!t.due_date || new Date(t.due_date) < mwStartOfWeek || new Date(t.due_date) > mwEndOfWeek) return false
    const taskStatus = normalizeTaskStatus(t.status)
    return taskStatus !== "completed" && taskStatus !== "cancelled"
  }).length
  const mwUrgent = prodTasks.filter(t => {
    if (!(t.priority === "urgent" || t.priority === "high")) return false
    const taskStatus = normalizeTaskStatus(t.status)
    return taskStatus !== "completed" && taskStatus !== "cancelled"
  }).length
  const mwPct = prodTasks.length > 0 ? Math.round((mwDoneCount / prodTasks.length) * 100) : 0
  const mwActionable = prodTasks
    .filter(t => {
      const taskStatus = normalizeTaskStatus(t.status)
      return taskStatus !== "completed" && taskStatus !== "cancelled"
    })
    .sort((a, b) => {
      if (!a.due_date && !b.due_date) return 0
      if (!a.due_date) return 1
      if (!b.due_date) return -1
      return new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
    })
    .slice(0, 10)
  const mwDeliverableGroups = (() => {
    const groups = new Map<string, { key: string; title: string; dueDate: string | null; tasks: ProdTask[] }>()
    for (const task of mwActionable) {
      const key = task.prod_deliverable_id
        ? `d-${task.prod_deliverable_id}`
        : task.deliverable_name
          ? `n-${task.deliverable_name.toLowerCase()}`
          : "d-unassigned"
      const title = task.deliverable_name ?? (task.prod_deliverable_id ? `Deliverable #${task.prod_deliverable_id}` : "Unassigned Deliverable")
      const dueDate = (task as any)?.deliverable_due_date ?? null
      const existing = groups.get(key)
      if (existing) {
        existing.tasks.push(task)
      } else {
        groups.set(key, { key, title, dueDate, tasks: [task] })
      }
    }
    return Array.from(groups.values())
  })()

  const syncBoard = (() => {
    const todayStr = mwTodayStr

    const completedTodayTodoTasks = tasks
      .filter(t => {
        if (!t.is_completed && t.status !== "completed") return false
        if (!t.completed_at) return false
        return new Date(t.completed_at).toDateString() === todayStr
      })
      .map(t => ({
        id: `todo-${t.id}`,
        title: t.title,
        meta: `${t.client ?? "Personal"} • ${t.project ?? "Daily To-Do"}`,
      }))

    const completedTodayProdTasks = prodTasks
      .filter(t => {
        if (normalizeTaskStatus(t.status) !== "completed") return false
        if (completedProdTodayIds.includes(t.id)) return true
        if (!t.updated_at) return false
        return new Date(t.updated_at).toDateString() === todayStr
      })
      .map(t => ({
        id: `prod-${t.id}`,
        title: t.title,
        meta: `${t.client_name ?? "Client"} • ${t.contract_title ?? "My Work"}`,
      }))

    const completedTodayItems = [...completedTodayProdTasks, ...completedTodayTodoTasks].slice(0, 8)

    return (
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1 rounded-lg bg-violet-100">
                <ClipboardList className="h-4 w-4 text-violet-600" />
              </div>
              <div>
                <CardTitle className="text-sm">My Work Execution</CardTitle>
                <CardDescription className="text-[11px]">
                  {mwActionable.length} active · {mwDoneCount}/{prodTasks.length} done ({mwPct}%)
                </CardDescription>
              </div>
            </div>
            <Link href="/work/my-work" className="text-[11px] text-primary flex items-center gap-1 hover:underline">
              Open My Work <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </CardHeader>
        <CardContent className="space-y-2.5">
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-violet-500 to-emerald-500 rounded-full transition-all duration-500" style={{ width: `${mwPct}%` }} />
          </div>

          {prodError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />{prodError}
            </div>
          )}

          <div className="space-y-2.5">
            <p className="text-sm font-semibold text-slate-700">Active Tasks</p>
            {mwActionable.length === 0 ? (
              <div className="text-sm text-muted-foreground rounded-lg border bg-muted/20 px-4 py-3 text-center">
                No active production tasks right now.
              </div>
            ) : (
              <div className="space-y-2 max-h-[320px] overflow-y-auto pr-0.5">
                {mwDeliverableGroups.map((group, groupIndex) => {
                  const openByDefault = groupIndex === 0

                  return (
                    <details key={group.key} className="rounded-lg border bg-background" open={openByDefault}>
                      <summary className="cursor-pointer list-none px-2.5 py-2 border-b border-slate-100 flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <span className="text-[12px] font-semibold text-slate-700 truncate block">{group.title}</span>
                          {group.dueDate && (
                            <span className="text-[10px] text-muted-foreground truncate block">{formatDate(new Date(group.dueDate))}</span>
                          )}
                        </div>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">{group.tasks.length} task{group.tasks.length === 1 ? "" : "s"}</span>
                      </summary>
                      <div className="p-2 space-y-1.5">
                        {group.tasks.map(task => {
                      const taskStatus = normalizeTaskStatus(task.status)
                      const action = PROD_NEXT_ACTION[taskStatus]
                  const { total, done } = checklistCounts(task)
                      const blockedDone = action?.next === "completed" && total > 0 && done < total
                  const dueObj = parseLocalDate(task.due_date)
                  const todayObj = parseLocalDate(mwTodayStr)
                  const dueLabel = dueObj ? formatDate(dueObj) : "No due date"
                  const isOverdue = !!dueObj && !!todayObj && dueObj.getTime() < todayObj.getTime()
                  const taskLink = `/work/my-work?taskId=${task.id}${task.prod_deliverable_id ? `&deliverableId=${task.prod_deliverable_id}` : ""}`

                  return (
                    <div key={task.id} className="rounded-lg border bg-background p-2 hover:border-slate-300 transition-colors">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-semibold leading-snug">{task.title}</p>
                          <p className="text-[11px] text-muted-foreground mt-0">{task.client_name ?? "Client"} · {task.contract_title ?? "My Work"}</p>
                          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                            <span className={`text-xs font-medium ${isOverdue ? "text-red-600" : "text-muted-foreground"}`}>
                              {isOverdue ? "⚠ " : ""}Due {dueLabel}
                            </span>
                            <span className={cn(
                              "text-[11px] px-1.5 py-0.5 rounded-full border font-medium",
                              taskStatus === "pending" ? "border-slate-200 bg-slate-50 text-slate-600" :
                              taskStatus === "in_progress" ? "border-blue-200 bg-blue-50 text-blue-700" :
                              taskStatus === "review" ? "border-orange-200 bg-orange-50 text-orange-700" :
                              "border-emerald-200 bg-emerald-50 text-emerald-700"
                            )}>
                              {taskStatus.replace(/_/g, " ")}
                            </span>
                            {(task.priority === "urgent" || task.priority === "high") && (
                              <span className="text-[11px] px-1.5 py-0.5 rounded-full border border-red-200 bg-red-50 text-red-700 font-medium">
                                {task.priority}
                              </span>
                            )}
                            {total > 0 && (
                              <span className={`text-[11px] px-1.5 py-0.5 rounded-full border ${done >= total ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-600"}`}>
                                ✓ {done}/{total}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          {action && (
                            <button
                              onClick={() => handleProdStatus(task, action.next)}
                              disabled={blockedDone}
                              title={blockedDone ? "Complete all checklist items before marking done" : action.label}
                              className={cn(
                                "text-[11px] px-2.5 py-1 rounded-md border font-medium",
                                blockedDone
                                  ? "border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed"
                                  : action.next === "completed"
                                    ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                    : "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                              )}
                            >
                              {action.label}
                            </button>
                          )}
                          <Link href={taskLink} className="text-[11px] px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100">
                            Open
                          </Link>
                        </div>
                      </div>
                    </div>
                  )
                })}
                      </div>
                    </details>
                  )
                })}
              </div>
            )}
          </div>

          <div className="border-t pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-emerald-700">Completed Today</p>
              <span className="text-xs text-muted-foreground">{completedTodayItems.length} task{completedTodayItems.length === 1 ? "" : "s"}</span>
            </div>
            {completedTodayItems.length === 0 ? (
              <div className="text-sm text-muted-foreground rounded-lg border bg-muted/20 px-4 py-3 text-center">
                No completed tasks logged today yet.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[120px] overflow-y-auto pr-0.5">
                {completedTodayItems.map(item => (
                  <div key={item.id} className="rounded-lg border border-emerald-100 bg-emerald-50/60 px-2.5 py-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-emerald-900 truncate">{item.title}</p>
                        <p className="text-[11px] text-emerald-700/80 truncate mt-0.5">{item.meta}</p>
                      </div>
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    )
  })()

  return (
    <div className="flex min-h-screen bg-background">
      <main className="main-content">
        <header className="border-b bg-card px-6 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold">My Day</h1>
              <p className="text-sm text-muted-foreground">
                {formatDate(new Date())} · {stats.today.total_tasks} personal task{stats.today.total_tasks === 1 ? "" : "s"} · {prodTasks.length} My Work task{prodTasks.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-4">
            <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-primary to-primary/70 rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
            <div className="flex items-center gap-4 text-xs text-muted-foreground shrink-0">
              <span><span className="font-semibold text-foreground">{stats.today.completed_tasks}/{stats.today.total_tasks}</span> done</span>
              <span className="flex items-center gap-1">
                <span className="font-semibold text-foreground">{focusScore}%</span> focus
                {focusScore >= 70 && <TrendingUp className="ml-0.5 h-3 w-3 text-green-500" />}
              </span>
              <span><span className="font-semibold text-foreground">{stats.today.total_estimated_time.toFixed(1)}h</span> allocated</span>
              <span><span className="font-semibold text-foreground">{stats.today.high_priority_count}</span> high priority</span>
            </div>
          </div>
        </header>

        <div className="p-6 space-y-5">
          <EventRsvpNotification events={pendingRsvps} onRespond={handleRsvp} />

          {/* My Work stat cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <Link href="/work/my-work?filter=active&due=today" className="group rounded-xl border bg-amber-50 hover:bg-amber-100 transition-colors p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Due Today</span>
                <Calendar className="w-4 h-4 text-amber-500" />
              </div>
              <p className="text-3xl font-bold text-amber-800">{dueTodayProdTasks}</p>
            </Link>
            <Link href="/work/my-work?filter=active&status=pending" className="group rounded-xl border bg-slate-50 hover:bg-slate-100 transition-colors p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Pending</span>
                <Clock className="w-4 h-4 text-slate-400" />
              </div>
              <p className="text-3xl font-bold text-slate-800">{mwPending}</p>
            </Link>
            <Link href="/work/my-work?filter=active&status=in_progress" className="group rounded-xl border bg-blue-50 hover:bg-blue-100 transition-colors p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-blue-700 uppercase tracking-wide">In Progress</span>
                <FileText className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-3xl font-bold text-blue-800">{mwInProgress}</p>
            </Link>
            <Link href="/work/my-work?filter=active&status=review" className="group rounded-xl border bg-orange-50 hover:bg-orange-100 transition-colors p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-orange-700 uppercase tracking-wide">In Review</span>
                <ArrowRight className="w-4 h-4 text-orange-400" />
              </div>
              <p className="text-3xl font-bold text-orange-800">{mwInReview}</p>
            </Link>
            <Link href="/work/my-work?filter=active&due=week" className="group rounded-xl border bg-emerald-50 hover:bg-emerald-100 transition-colors p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">This Week</span>
                <Calendar className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-3xl font-bold text-emerald-800">{mwDueThisWeek}</p>
            </Link>
            <Link href="/work/my-work?filter=done" className="group rounded-xl border bg-violet-50 hover:bg-violet-100 transition-colors p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-violet-700 uppercase tracking-wide">Done</span>
                <CheckCircle2 className="w-4 h-4 text-violet-400" />
              </div>
              <p className="text-3xl font-bold text-violet-800">{mwDoneCount}</p>
            </Link>
          </div>

          {/* Deadline / urgency alert bar */}
          {hasDeadlineAlerts && (
            <div className="flex items-center gap-2 flex-wrap rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              <span className="text-xs font-semibold text-amber-800 mr-1">Alerts:</span>
              {overdueProdTasks > 0 && <Link href="/work/my-work?filter=overdue&due=overdue" className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-medium hover:bg-red-200">{overdueProdTasks} overdue</Link>}
              {dueTodayProdTasks > 0 && <Link href="/work/my-work?filter=active&due=today" className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-medium hover:bg-amber-200">{dueTodayProdTasks} due today</Link>}
              {dueSoonProdTasks > 0 && <Link href="/work/my-work?filter=active&due=soon" className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium hover:bg-blue-200">{dueSoonProdTasks} due soon</Link>}
              {urgentDeliverableDeadlines > 0 && <Link href="/work/my-work?filter=active&due=soon" className="text-xs px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 font-medium hover:bg-violet-200">{urgentDeliverableDeadlines} deliverable deadline{urgentDeliverableDeadlines > 1 ? "s" : ""} soon</Link>}
              {mwUrgent > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-medium">{mwUrgent} urgent/high priority</span>}
            </div>
          )}

          {/* 2-column layout */}
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,1fr)]">
            {/* LEFT — My Work Execution */}
            <div>{syncBoard}</div>

            {/* RIGHT — Personal panels stacked */}
            <div className="space-y-5">

              {/* Daily To-Do */}
              <Card className="border-2 border-primary/20">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-primary/10">
                        <ListTodo className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <CardTitle className="text-base">Daily To-Do</CardTitle>
                        {todoTasks.length > 0 && (
                          <CardDescription className="text-xs">{todoTasks.filter(t => t.is_completed).length}/{todoTasks.length} done</CardDescription>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setTemplateModalOpen(true)}>
                        <FileText className="h-3 w-3 mr-1" />Templates
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={handleAddTodo}>Add To-do</Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex gap-2 mb-3">
                    <input
                      type="text"
                      placeholder="Quick add daily to-do..."
                      value={quickTodoText}
                      onChange={e => setQuickTodoText(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter") void handleQuickAddTodo() }}
                      className="flex-1 text-sm border rounded-lg px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                    <Button size="sm" onClick={() => void handleQuickAddTodo()} disabled={!quickTodoText.trim()} className="shrink-0">
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                  {todoTasks.length === 0 ? (
                    <div className="text-center py-6 text-muted-foreground">
                      <ListTodo className="h-10 w-10 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">No personal to-dos for today.</p>
                      <p className="text-xs mt-1">Use quick add, Add To-do, or Templates to plan your day.</p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {todoTasks.map(task => {
                        const refMatch = task.description?.match(/^\[Ref:\s*(deliverable|task):(\d+)(?:\|([^\]]+))?\]/)
                        const refType = refMatch ? (refMatch[1] === "deliverable" ? "Deliverable" : "Task") : null
                        const refId = refMatch ? refMatch[2] : null
                        const refName = refMatch ? refMatch[3] : null

                        return (
                        <div key={task.id} className={`group flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${task.is_completed ? "bg-muted/40" : "hover:bg-muted/50"}`}>
                          <button
                            type="button"
                            onClick={() => void handleToggleTask(task.id)}
                            disabled={task.is_completed || togglingTodoIds.includes(task.id)}
                            aria-label={task.is_completed ? "Task completed" : "Mark task complete"}
                            className="flex-shrink-0 disabled:cursor-default"
                          >
                            {task.is_completed
                              ? <CheckCircle2 className="h-5 w-5 text-green-500" />
                              : <Circle className="h-5 w-5 text-muted-foreground hover:text-primary transition-colors" />
                            }
                          </button>
                          {quickEditTaskId === task.id ? (
                            <input
                              autoFocus
                              value={quickEditTitle}
                              onChange={e => setQuickEditTitle(e.target.value)}
                              onBlur={() => void saveQuickEditTitle(task.id)}
                              onKeyDown={e => {
                                if (e.key === "Enter") { e.preventDefault(); void saveQuickEditTitle(task.id) }
                                if (e.key === "Escape") { e.preventDefault(); cancelQuickEditTitle() }
                              }}
                              disabled={quickEditSavingId === task.id}
                              className="flex-1 text-sm border rounded-md px-2 py-1 bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                            />
                          ) : (
                            <div className="flex-1 min-w-0">
                              <button
                                type="button"
                                onClick={() => startQuickEditTitle(task)}
                                className={`text-left text-sm w-full ${task.is_completed ? "line-through text-muted-foreground" : "font-medium"}`}
                                title="Click to edit title"
                              >
                                {task.title}
                              </button>
                              {refType && refId && (
                                <div className="text-[11px] text-muted-foreground mt-0.5 truncate flex items-center gap-1.5">
                                  {refType === "Deliverable" ? (
                                    <span className="inline-flex items-center text-blue-600 dark:text-blue-400 font-semibold bg-blue-50 dark:bg-blue-950/40 px-1.5 py-0.5 rounded">
                                      @{refName || `Deliverable #${refId}`}
                                    </span>
                                  ) : (
                                    <span>
                                      📎 {refType} #{refId}{refName ? ` · ${refName}` : ""}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                          <Badge variant={task.priority === "high" ? "destructive" : task.priority === "medium" ? "warning" : "secondary"} className="text-[10px] h-4 px-1 flex-shrink-0">
                            {task.priority}
                          </Badge>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            {task.estimated_time && (
                              <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                                <Clock className="h-3 w-3" />{task.estimated_time}h
                              </span>
                            )}
                            {task.formatted_due_time && (
                              <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                                <Clock className="h-3 w-3" />{task.formatted_due_time}
                              </span>
                            )}
                            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => handleEditTask(task)}>
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button size="icon" variant="ghost" className="h-6 w-6 text-red-500 hover:text-red-700" onClick={() => handleDeleteTask(task.id)}>
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Today's Schedule */}
              <Card>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle>Today&apos;s Schedule</CardTitle>
                      <CardDescription>Meetings and events</CardDescription>
                    </div>
                    <Button size="sm" variant="outline" onClick={handleAddEvent}>Add Event</Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {events.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-center text-muted-foreground">
                      <Calendar className="h-6 w-6 mx-auto mb-1.5 opacity-50" />
                      <p className="text-sm">No events today</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {events.map(event => (
                        <div key={event.id} className="rounded-lg border bg-background p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium">{event.title}</p>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {event.formatted_start_time}{event.formatted_end_time ? ` – ${event.formatted_end_time}` : ""}
                                {event.user?.name ? ` · Scheduled by ${event.user.name}` : ""}
                              </p>
                              {event.location && (
                                <p className="text-xs text-muted-foreground">{event.location}</p>
                              )}
                            </div>
                            {event.source === "manual" && event.user_id === user?.id && (
                              <div className="flex items-center gap-1 shrink-0">
                                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleEditEvent(event)}>
                                  <Pencil className="h-3 w-3" />
                                </Button>
                                <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500 hover:text-red-700" onClick={() => handleDeleteEvent(Number(event.id))}>
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* KPI ShareKnowledge */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-base">KPI ShareKnowledge</CardTitle>
                      <CardDescription>
                        Week {knowledgeKpi?.current_week ?? "-"} progress for your knowledge share uploads
                      </CardDescription>
                    </div>
                    <Badge variant={knowledgeKpi?.met ? "success" : "warning"}>
                      {knowledgeKpi?.uploaded ?? 0}/{knowledgeKpi?.target ?? 0}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Completion</span>
                    <span className="font-semibold">{knowledgeKpi?.percentage ?? 0}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className={cn("h-full rounded-full transition-all", knowledgeKpi?.met ? "bg-green-500" : "bg-primary")}
                      style={{ width: `${knowledgeKpi?.percentage ?? 0}%` }}
                    />
                  </div>
                </CardContent>
              </Card>

            </div>
          </div>
        </div>
      </main>

      <TaskFormModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        task={editingTask}
        onSuccess={handleTaskSuccess}
        onCreateStart={handleTaskSuccess}
        onCreateFailure={handleTaskCreateFailure}
      />
      <EventFormModal open={eventModalOpen} onClose={() => setEventModalOpen(false)} event={editingEvent ? { ...editingEvent, id: Number(editingEvent.id) } : null} onSuccess={handleEventSuccess} />
      <ApplyTemplateModal open={templateModalOpen} onClose={() => setTemplateModalOpen(false)} onSuccess={handleTaskSuccess} />
    </div>
  )
}
