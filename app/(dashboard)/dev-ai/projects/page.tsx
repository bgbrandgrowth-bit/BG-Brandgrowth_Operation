"use client"

import { useState, useCallback, useEffect, useMemo } from "react"
import Link from "next/link"
import { useAuth } from "@/contexts/auth-context"
import { workApi } from "@/lib/work-api"
import { DEV_AI_PROJECT, TASK_TYPES, type DevTask } from "@/lib/dev-ai-api"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { PageSkeleton } from "@/components/ui/skeleton-loader"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertTriangle, ArrowRight, CalendarDays, CheckCircle2,
  Code2, FolderOpen, Layers, Loader2, Plus, RefreshCw,
  Search, X, Briefcase, TrendingUp, Clock, DollarSign,
  ChevronRight, ChevronLeft, Activity, Users, ChevronUp, ChevronDown, ListChecks,
} from "lucide-react"
import {
  format, isPast, parseISO, startOfDay, differenceInDays,
} from "date-fns"
import { getInitials } from "@/lib/utils"
import { cn } from "@/lib/utils"
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from "recharts"

// ─── Constants ────────────────────────────────────────────────────────────────

const PRIORITY_CFG = {
  urgent: { label: "Urgent", dot: "bg-red-500",    bar: "bg-red-500",    tag: "bg-red-50 text-red-600 ring-1 ring-red-200"         },
  high:   { label: "High",   dot: "bg-orange-500", bar: "bg-orange-500", tag: "bg-orange-50 text-orange-700 ring-1 ring-orange-200" },
  medium: { label: "Medium", dot: "bg-yellow-400", bar: "bg-yellow-400", tag: "bg-yellow-50 text-yellow-700 ring-1 ring-yellow-200" },
  low:    { label: "Low",    dot: "bg-slate-300",  bar: "bg-slate-300",  tag: "bg-slate-100 text-slate-500 ring-1 ring-slate-200"   },
} as const

const STATUS_CFG = {
  planning:    { label: "Planning",    cls: "bg-slate-100 text-slate-600  ring-1 ring-slate-200",   dot: "bg-slate-400"   },
  pending:     { label: "Active",      cls: "bg-blue-50 text-blue-700    ring-1 ring-blue-200",     dot: "bg-blue-500"    },
  "in-progress":{ label: "In Progress",cls: "bg-amber-50 text-amber-700  ring-1 ring-amber-200",   dot: "bg-amber-400"   },
  review:      { label: "Review",      cls: "bg-violet-50 text-violet-700 ring-1 ring-violet-200", dot: "bg-violet-400"  },
  completed:   { label: "Completed",   cls: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200", dot: "bg-emerald-500"},
  cancelled:   { label: "Cancelled",   cls: "bg-gray-100 text-gray-500   ring-1 ring-gray-200",    dot: "bg-gray-400"    },
} as const

const PROJECT_TYPES = [
  { value: "feature",          label: "Feature Development" },
  { value: "infra",            label: "Infrastructure"      },
  { value: "ai-implementation",label: "AI Implementation"   },
  { value: "research",         label: "Research Project"    },
  { value: "bugfix",           label: "Bug Fix Sprint"      },
  { value: "migration",        label: "Migration"           },
]

const TECH_TAGS = [
  "React","Next.js","Laravel","PHP","Python","TypeScript","Node.js",
  "AI/ML","OpenAI","PostgreSQL","MySQL","Docker","Redis","REST API","GraphQL",
]

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmtDate(d?: string | null) {
  if (!d) return null
  try { return format(parseISO(d), "MMM d, yyyy") } catch { return d }
}

function daysLeft(d?: string | null) {
  if (!d) return null
  try {
    const diff = differenceInDays(parseISO(d), startOfDay(new Date()))
    if (diff < 0)   return { text: `${Math.abs(diff)}d overdue`, urgent: true  }
    if (diff === 0) return { text: "Due today",                   urgent: true  }
    if (diff <= 3)  return { text: `${diff}d left`,               urgent: true  }
    return                  { text: `${diff}d left`,              urgent: false }
  } catch { return null }
}

// ─── AlertBanner ──────────────────────────────────────────────────────────────

function AlertBanner({ projects, milestones, tasks, onDismiss }: {
  projects: DevTask[]; milestones: DevTask[]; tasks: DevTask[]; onDismiss: () => void
}) {
  const overdueProjects = projects.filter(p =>
    p.due_date && isPast(startOfDay(parseISO(p.due_date))) &&
    p.status !== "completed" && p.status !== "cancelled"
  )
  const overdueMilestones = milestones.filter(m =>
    m.due_date && isPast(startOfDay(parseISO(m.due_date))) &&
    m.status !== "completed" && m.status !== "cancelled"
  )
  const overdueTasks = tasks.filter(t =>
    t.due_date && isPast(startOfDay(parseISO(t.due_date))) &&
    t.status !== "completed" && t.status !== "cancelled"
  )
  const total = overdueProjects.length + overdueMilestones.length + overdueTasks.length
  if (!total) return null

  const parts: string[] = []
  if (overdueProjects.length)   parts.push(`${overdueProjects.length} overdue project${overdueProjects.length > 1 ? "s" : ""}`)
  if (overdueMilestones.length) parts.push(`${overdueMilestones.length} overdue milestone${overdueMilestones.length > 1 ? "s" : ""}`)
  if (overdueTasks.length)      parts.push(`${overdueTasks.length} overdue task${overdueTasks.length > 1 ? "s" : ""}`)

  return (
    <div className="mx-5 mt-3 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 flex items-start gap-3 flex-shrink-0">
      <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-red-700">{parts.join(" · ")}</p>
        <p className="text-[10px] text-red-500 mt-0.5">Review projects and tasks that need immediate attention.</p>
      </div>
      <button onClick={onDismiss} className="p-1 rounded hover:bg-red-100 text-red-400 shrink-0">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

// ─── ProjectCard ──────────────────────────────────────────────────────────────

function ProjectCard({ project, milestones, tasks }: {
  project: DevTask; milestones: DevTask[]; tasks: DevTask[]
}) {
  const priority = PRIORITY_CFG[project.priority as keyof typeof PRIORITY_CFG] ?? PRIORITY_CFG.medium
  const status   = STATUS_CFG[project.status as keyof typeof STATUS_CFG] ?? STATUS_CFG.pending
  const cd       = daysLeft(project.due_date)

  // Parse tech tags + type from description JSON
  let techTags: string[] = []
  let projectType = ""
  try {
    const meta = JSON.parse(project.description ?? "{}")
    techTags    = meta.tech_tags ?? []
    projectType = meta.project_type ?? ""
  } catch { /* plain description */ }

  const linkedMilestones = milestones.filter(m => {
    try { return JSON.parse(m.description ?? "{}").project_id === project.id } catch { return false }
  })
  const linkedTasks = tasks.filter(t => {
    try { return JSON.parse(t.description ?? "{}").project_id === project.id } catch { return false }
  })
  const completedMilestones = linkedMilestones.filter(m => m.status === "completed").length
  const openTasks            = linkedTasks.filter(t => t.status !== "completed" && t.status !== "cancelled").length
  const overdueTasks         = linkedTasks.filter(t =>
    t.due_date && isPast(startOfDay(parseISO(t.due_date))) &&
    t.status !== "completed" && t.status !== "cancelled"
  ).length
  const milestonePct = linkedMilestones.length
    ? Math.round((completedMilestones / linkedMilestones.length) * 100)
    : 0

  const typeLabel = PROJECT_TYPES.find(t => t.value === projectType)?.label ?? projectType

  return (
    <Link
      href={`/dev-ai/projects/${project.id}`}
      className="block bg-white border border-gray-200 rounded-xl overflow-hidden hover:shadow-md hover:border-gray-300 transition-all group"
    >
      {/* Priority bar */}
      <div className={`h-1 w-full ${priority.bar}`} />

      <div className="p-4 space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 rounded-lg bg-indigo-100 shrink-0">
              <Code2 className="h-3.5 w-3.5 text-indigo-600" />
            </div>
            <h3 className="text-[13px] font-bold text-gray-900 leading-snug truncate group-hover:text-indigo-700 transition-colors">
              {project.title}
            </h3>
          </div>
          <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-semibold shrink-0 ${status.cls}`}>
            {status.label}
          </span>
        </div>

        {/* Type + priority */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {typeLabel && (
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600 font-medium">
              {typeLabel}
            </span>
          )}
          <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-semibold ${priority.tag}`}>
            {priority.label}
          </span>
        </div>

        {/* Tech tags */}
        {techTags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {techTags.slice(0, 4).map(tag => (
              <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 font-medium">
                {tag}
              </span>
            ))}
            {techTags.length > 4 && (
              <span className="text-[9px] text-gray-400">+{techTags.length - 4}</span>
            )}
          </div>
        )}

        {/* Progress */}
        {linkedMilestones.length > 0 && (
          <div>
            <div className="flex items-center justify-between text-[10px] text-gray-400 mb-1">
              <span>{completedMilestones}/{linkedMilestones.length} milestones</span>
              <span>{milestonePct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
              <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${milestonePct}%` }} />
            </div>
          </div>
        )}

        {/* Stats row */}
        <div className="flex items-center gap-3 text-[10px] text-gray-400 pt-1 border-t border-gray-100">
          <span className="flex items-center gap-1">
            <Layers className="h-3 w-3" />
            {openTasks} open tasks
          </span>
          {overdueTasks > 0 && (
            <span className="flex items-center gap-1 text-red-500 font-semibold">
              <AlertTriangle className="h-3 w-3" />
              {overdueTasks} overdue
            </span>
          )}
          <span className="ml-auto flex items-center gap-1">
            {cd && <span className={cd.urgent ? "text-red-500 font-semibold" : ""}>{cd.text}</span>}
            {project.due_date && !cd && fmtDate(project.due_date)}
          </span>
        </div>

        {/* Assignee */}
        {(project.assigned_to_name ?? project.user?.name) && (
          <div className="flex items-center gap-1.5">
            <div className="w-5 h-5 rounded-full bg-indigo-100 flex items-center justify-center text-[9px] font-bold text-indigo-700">
              {getInitials(project.assigned_to_name ?? project.user?.name ?? "?")}
            </div>
            <span className="text-[10px] text-gray-400 truncate">
              {project.assigned_to_name ?? project.user?.name}
            </span>
          </div>
        )}
      </div>

      {/* Footer CTA */}
      <div className="px-4 py-2 border-t border-gray-100 flex items-center justify-between bg-gray-50/60">
        <span className="text-[10px] text-gray-400">View project</span>
        <ArrowRight className="h-3.5 w-3.5 text-gray-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all" />
      </div>
    </Link>
  )
}

// ─── Create Project Dialog ────────────────────────────────────────────────────

function CreateProjectDialog({ users, onClose, onCreated }: {
  users: { id: number; name: string }[]
  onClose: () => void
  onCreated: (task: DevTask) => void
}) {
  const { user } = useAuth()
  const [name,       setName]       = useState("")
  const [description,setDescription]= useState("")
  const [projectType,setProjectType]= useState("feature")
  const [priority,   setPriority]   = useState("medium")
  const [status,     setStatus]     = useState("planning")
  const [dueDate,    setDueDate]    = useState("")
  const [assignedTo, setAssignedTo] = useState(String(user?.id ?? ""))
  const [techTags,   setTechTags]   = useState<string[]>([])
  const [saving,     setSaving]     = useState(false)
  const [err,        setErr]        = useState<string | null>(null)

  function toggleTag(tag: string) {
    setTechTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag])
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setErr(null); setSaving(true)
    try {
      const meta = JSON.stringify({ project_type: projectType, tech_tags: techTags, description })
      const created = await workApi.createWorkTask({
        title:            name.trim(),
        description:      meta,
        project:          DEV_AI_PROJECT,
        task_type:        TASK_TYPES.PROJECT,
        priority,
        status,
        ...(dueDate    ? { due_date:    dueDate }          : {}),
        ...(assignedTo ? { assigned_to: Number(assignedTo) } : {}),
      }) as any
      onCreated(created?.data ?? created)
    } catch (e: any) {
      setErr(e?.message ?? "Failed to create project.")
    } finally { setSaving(false) }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-sm font-bold flex items-center gap-2">
            <div className="p-1 rounded bg-indigo-100"><Code2 className="h-3.5 w-3.5 text-indigo-600" /></div>
            New Dev-AI Project
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 mt-1">
          <div>
            <label className="text-[11px] font-medium text-gray-600 mb-1 block">Project Name <span className="text-red-500">*</span></label>
            <Input autoFocus value={name} onChange={e => setName(e.target.value)}
              placeholder="e.g. AI Recommendation Engine" className="h-8 text-xs" required />
          </div>

          <div>
            <label className="text-[11px] font-medium text-gray-600 mb-1 block">Description</label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)}
              placeholder="What does this project do?" rows={2} className="text-xs resize-none" />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-medium text-gray-600 mb-1 block">Type</label>
              <Select value={projectType} onValueChange={setProjectType}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PROJECT_TYPES.map(t => (
                    <SelectItem key={t.value} value={t.value} className="text-xs">{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[11px] font-medium text-gray-600 mb-1 block">Priority</label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(PRIORITY_CFG).map(([k, v]) => (
                    <SelectItem key={k} value={k} className="text-xs">{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-medium text-gray-600 mb-1 block">Status</label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS_CFG).map(([k, v]) => (
                    <SelectItem key={k} value={k} className="text-xs">{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[11px] font-medium text-gray-600 mb-1 block">Target Date</label>
              <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)}
                className="w-full h-8 rounded-md border border-gray-200 bg-white px-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400" />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-medium text-gray-600 mb-1 block">Lead / Owner</label>
            <Select value={assignedTo || "none"} onValueChange={v => setAssignedTo(v === "none" ? "" : v)}>
              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Unassigned" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none" className="text-xs">Unassigned</SelectItem>
                {users.map(u => (
                  <SelectItem key={u.id} value={String(u.id)} className="text-xs">{u.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="text-[11px] font-medium text-gray-600 mb-1.5 block">Tech Stack</label>
            <div className="flex flex-wrap gap-1.5">
              {TECH_TAGS.map(tag => (
                <button key={tag} type="button" onClick={() => toggleTag(tag)}
                  className={`text-[10px] px-2 py-0.5 rounded-full border transition-all font-medium ${
                    techTags.includes(tag)
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-gray-500 border-gray-200 hover:border-indigo-300 hover:text-indigo-600"
                  }`}>
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {err && <p className="text-[11px] text-red-600">{err}</p>}

          <DialogFooter className="gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving || !name.trim()}>
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
              Create Project
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function DevAiProjectsPage() {
  const [allTasks,       setAllTasks]       = useState<DevTask[]>([])
  const [users,          setUsers]          = useState<{ id: number; name: string }[]>([])
  const [loading,        setLoading]        = useState(true)
  const [error,          setError]          = useState<string | null>(null)
  const [refreshing,     setRefreshing]     = useState(false)
  const [alertDismissed, setAlertDismissed] = useState(false)
  const [showCreate,     setShowCreate]     = useState(false)

  // Filters
  const [search,         setSearch]         = useState("")
  const [statusFilter,   setStatusFilter]   = useState("all")
  const [priorityFilter, setPriorityFilter] = useState("all")
  const [typeFilter,     setTypeFilter]     = useState("all")

  const load = useCallback(async (silent = false) => {
    if (!silent) setError(null)
    try {
      const [tasksRes, usersRes] = await Promise.all([
        workApi.getAllTasks({ project: DEV_AI_PROJECT }),
        workApi.getTeamMembers().catch(() => ({ data: [] })),
      ])
      setAllTasks((tasksRes as any)?.data ?? [])
      setUsers(((usersRes as any)?.data ?? []).map((u: any) => ({ id: u.id, name: u.name })))
    } catch {
      if (!silent) setError("Unable to load. Please refresh.")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useAutoRefresh(() => load(true), 30_000)

  const projects   = useMemo(() => allTasks.filter(t => t.task_type === TASK_TYPES.PROJECT),   [allTasks])
  const milestones = useMemo(() => allTasks.filter(t => t.task_type === TASK_TYPES.MILESTONE), [allTasks])
  const tasks      = useMemo(() => allTasks.filter(t => t.task_type === TASK_TYPES.TASK || t.task_type === TASK_TYPES.AI_TASK), [allTasks])

  const visibleProjects = useMemo(() => {
    const q = search.trim().toLowerCase()
    return projects
      .filter(p => !q || p.title.toLowerCase().includes(q))
      .filter(p => statusFilter   === "all" || p.status   === statusFilter)
      .filter(p => priorityFilter === "all" || p.priority === priorityFilter)
      .filter(p => {
        if (typeFilter === "all") return true
        try { return JSON.parse(p.description ?? "{}").project_type === typeFilter } catch { return false }
      })
  }, [projects, search, statusFilter, priorityFilter, typeFilter])

  type ProjectVM = {
    id: number
    title: string
    client_name: string
    status: "active" | "pending" | "completed" | "draft" | "cancelled"
    start_date: string | null
    end_date: string | null
    progress: number
    value: number
    currency: string
    package_name: string | null
    service: string | null
    stats: {
      total_tasks: number
      done_tasks: number
      overdue_tasks: number
      in_review: number
      new_requests: number
    }
  }

  const vmProjects = useMemo<ProjectVM[]>(() => {
    const parseMeta = (raw?: string | null) => {
      try { return JSON.parse(raw ?? "{}") } catch { return {} }
    }
    const mapStatus = (s?: string): ProjectVM["status"] => {
      if (s === "completed") return "completed"
      if (s === "cancelled") return "cancelled"
      if (s === "planning") return "draft"
      if (s === "pending") return "pending"
      if (s === "review") return "pending"
      return "active"
    }

    return projects.map((p) => {
      const linkedMilestones = milestones.filter(m => {
        try { return JSON.parse(m.description ?? "{}").project_id === p.id } catch { return false }
      })
      const linkedTasks = tasks.filter(t => {
        try { return JSON.parse(t.description ?? "{}").project_id === p.id } catch { return false }
      })
      const allItems = [...linkedMilestones, ...linkedTasks]
      const done = allItems.filter(t => t.status === "completed").length
      const review = allItems.filter(t => t.status === "review").length
      const overdue = allItems.filter(t =>
        t.due_date && isPast(startOfDay(parseISO(t.due_date))) &&
        t.status !== "completed" && t.status !== "cancelled"
      ).length
      const meta = parseMeta(p.description)
      const typeLabel = PROJECT_TYPES.find(x => x.value === meta.project_type)?.label ?? null
      const progress = allItems.length > 0 ? Math.round((done / allItems.length) * 100) : (p.status === "completed" ? 100 : 0)

      return {
        id: p.id,
        title: p.title,
        client_name: "Dev-AI",
        status: mapStatus(p.status),
        start_date: p.created_at ?? null,
        end_date: p.due_date ?? null,
        progress,
        value: 0,
        currency: "USD",
        package_name: typeLabel,
        service: null,
        stats: {
          total_tasks: allItems.length,
          done_tasks: done,
          overdue_tasks: overdue,
          in_review: review,
          new_requests: 0,
        },
      }
    })
  }, [projects, milestones, tasks])

  const [featuredId, setFeaturedId] = useState<number | null>(null)
  const [sortKey, setSortKey] = useState<"title" | "client_name" | "start_date" | "end_date" | "status" | "progress">("status")
  const [sortAsc, setSortAsc] = useState(true)

  const featured = useMemo(() => {
    const list = vmProjects
    if (!list.length) return null
    const byId = featuredId ? list.find(p => p.id === featuredId) : null
    return byId ?? list.find(p => p.status === "active") ?? list[0]
  }, [vmProjects, featuredId])

  useEffect(() => {
    if (!featuredId && vmProjects.length > 0) setFeaturedId(vmProjects[0].id)
  }, [vmProjects, featuredId])

  const chartData = useMemo(() => {
    return vmProjects.slice(0, 8).map(p => ({
      name: p.title.length > 12 ? `${p.title.slice(0, 12)}...` : p.title,
      Done: p.stats.done_tasks,
      Remaining: Math.max(0, p.stats.total_tasks - p.stats.done_tasks),
      Review: p.stats.in_review,
    }))
  }, [vmProjects])

  const totalProjects = vmProjects.length
  const activeProjects = vmProjects.filter(p => p.status === "active").length
  const totalOverdue = vmProjects.reduce((s, p) => s + p.stats.overdue_tasks, 0)
  const totalInReview = vmProjects.reduce((s, p) => s + p.stats.in_review, 0)
  const avgProgress = vmProjects.length ? Math.round(vmProjects.reduce((s, p) => s + p.progress, 0) / vmProjects.length) : 0

  const statusPill = (status: string) => {
    const map: Record<string, string> = {
      active: "bg-emerald-50 text-emerald-700 border border-emerald-200",
      pending: "bg-amber-50 text-amber-700 border border-amber-200",
      completed: "bg-blue-50 text-blue-700 border border-blue-200",
      draft: "bg-gray-100 text-gray-500 border border-gray-200",
      cancelled: "bg-red-50 text-red-500 border border-red-200",
    }
    return <span className={cn("inline-flex items-center text-xs px-2 py-0.5 rounded-full font-medium", map[status] ?? map.draft)}>{status}</span>
  }

  const progressBar = (pct: number) => (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
        <div className={cn("h-full rounded-full", pct >= 100 ? "bg-emerald-500" : pct >= 70 ? "bg-primary" : pct >= 40 ? "bg-amber-500" : "bg-rose-500")} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
      <span className="text-xs tabular-nums font-medium w-9 text-right">{Math.round(pct)}%</span>
    </div>
  )

  const daysRemaining = (d?: string | null) => {
    if (!d) return null
    const diff = Math.round((new Date(d).getTime() - Date.now()) / 86400000)
    if (diff < 0) return `${Math.abs(diff)}d overdue`
    return `${diff}d left`
  }

  if (loading) return <PageSkeleton />
  const hasFilters = search || statusFilter !== "all" || priorityFilter !== "all" || typeFilter !== "all"
  const visibleVm = vmProjects.filter(p => visibleProjects.some(v => v.id === p.id))
  const sorted = [...visibleVm].sort((a, b) => {
    const av = (a as any)[sortKey] ?? ""
    const bv = (b as any)[sortKey] ?? ""
    const A = typeof av === "string" ? av.toLowerCase() : av
    const B = typeof bv === "string" ? bv.toLowerCase() : bv
    return sortAsc ? (A < B ? -1 : A > B ? 1 : 0) : (A > B ? -1 : A < B ? 1 : 0)
  })

  function handleSort(k: typeof sortKey) {
    if (sortKey === k) setSortAsc(v => !v)
    else { setSortKey(k); setSortAsc(true) }
  }

  return (
    <main className="main-content min-h-screen bg-background">
      <header className="border-b bg-card px-6 py-4 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Briefcase className="h-6 w-6 text-primary" />
              Projects
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">Overview of all Dev-AI projects & development deliveries</p>
          </div>
          <div className="flex items-center gap-2">
            {error && <span className="text-[11px] text-red-600 flex items-center gap-1"><AlertTriangle className="h-3.5 w-3.5" />{error}</span>}
            <Button variant="outline" size="sm" onClick={() => { setRefreshing(true); load() }} disabled={refreshing}>
              <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
            </Button>
            <Button size="sm" onClick={() => setShowCreate(true)} className="gap-1.5">
              <Plus className="h-4 w-4" /> New Project
            </Button>
          </div>
        </div>
      </header>

      <div className="p-6 space-y-6">
        {!alertDismissed && (
          <AlertBanner projects={projects} milestones={milestones} tasks={tasks} onDismiss={() => setAlertDismissed(true)} />
        )}

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            { icon: Briefcase, label: "Total Projects", value: totalProjects, color: "text-blue-600" },
            { icon: TrendingUp, label: "Active", value: activeProjects, color: "text-emerald-600" },
            { icon: AlertTriangle, label: "Overdue Tasks", value: totalOverdue, color: "text-destructive" },
            { icon: Clock, label: "In Review", value: totalInReview, color: "text-amber-600" },
            { icon: CheckCircle2, label: "Avg Completion", value: `${avgProgress}%`, color: "text-violet-600" },
            { icon: DollarSign, label: "Total Value", value: "$0", color: "text-primary" },
          ].map(({ icon: Icon, label, value, color }) => (
            <Card key={label}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <Icon className={cn("h-4 w-4", color)} />
                </div>
                <p className="text-xl font-bold truncate">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">Task Overview</CardTitle>
                  <p className="text-xs text-muted-foreground">Done vs Remaining per project</p>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                {chartData.length === 0 ? (
                  <div className="h-48 flex items-center justify-center text-sm text-muted-foreground">No project data.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={chartData} margin={{ top: 4, right: 8, left: -24, bottom: 0 }} barSize={14} barCategoryGap="30%">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} allowDecimals={false} />
                      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                      <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                      <Bar dataKey="Done" stackId="a" fill="hsl(142 71% 45%)" />
                      <Bar dataKey="Review" stackId="a" fill="hsl(38 92% 50%)" />
                      <Bar dataKey="Remaining" stackId="a" fill="hsl(var(--muted))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <CardTitle className="text-sm font-semibold">All Projects</CardTitle>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search projects..." className="h-8 text-xs w-40" />
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="h-8 w-32 text-xs"><SelectValue placeholder="Status" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All</SelectItem>
                        {Object.entries(STATUS_CFG).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                      <SelectTrigger className="h-8 w-32 text-xs"><SelectValue placeholder="Priority" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All</SelectItem>
                        {Object.entries(PRIORITY_CFG).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Select value={typeFilter} onValueChange={setTypeFilter}>
                      <SelectTrigger className="h-8 w-40 text-xs"><SelectValue placeholder="Type" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All</SelectItem>
                        {PROJECT_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    {hasFilters && (
                      <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => { setSearch(""); setStatusFilter("all"); setPriorityFilter("all"); setTypeFilter("all") }}>
                        <X className="h-3 w-3 mr-1" />Clear
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                {sorted.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No projects found.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          {[
                            ["title", "Project"], ["client_name", "Client"], ["start_date", "Start"],
                            ["end_date", "Deadline"], ["status", "Status"], ["progress", "Progress"],
                          ].map(([k, lbl]) => (
                            <th key={k} onClick={() => handleSort(k as any)} className="text-left py-2 px-3 text-xs font-medium text-muted-foreground cursor-pointer whitespace-nowrap">
                              <span className="flex items-center gap-1">{lbl}{sortKey === k ? (sortAsc ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />) : <ChevronUp className="h-3 w-3 opacity-20" />}</span>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {sorted.map(p => (
                          <tr key={p.id} onClick={() => setFeaturedId(p.id)} className={cn("transition-colors cursor-pointer hover:bg-muted/40", featured?.id === p.id && "bg-primary/5 border-l-2 border-l-primary")}>
                            <td className="py-2.5 px-3 font-medium truncate max-w-[180px]">{p.title}</td>
                            <td className="py-2.5 px-3 text-muted-foreground">{p.client_name}</td>
                            <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">{p.start_date ? format(parseISO(p.start_date), "MMM d") : "-"}</td>
                            <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">{p.end_date ? format(parseISO(p.end_date), "MMM d") : "-"}</td>
                            <td className="py-2.5 px-3">{statusPill(p.status)}</td>
                            <td className="py-2.5 px-3 min-w-[120px]">{progressBar(p.progress)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-5">
            {featured ? (
              <Card>
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold leading-tight">{featured.title}</h3>
                    {statusPill(featured.status)}
                  </div>
                  <p className="text-sm text-muted-foreground">Client: <span className="font-medium text-foreground">{featured.client_name}</span></p>
                  <div className="flex items-center gap-4 text-xs">
                    <div><span className="text-muted-foreground">Start</span><p className="font-semibold text-sm">{featured.start_date ? format(parseISO(featured.start_date), "MMM d") : "-"}</p></div>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                    <div><span className="text-muted-foreground">Deadline</span><p className="font-semibold text-sm">{featured.end_date ? format(parseISO(featured.end_date), "MMM d") : "-"}</p></div>
                    {featured.end_date && <div className="ml-auto text-right"><span className="text-muted-foreground text-xs">Remaining</span><p className="font-bold text-sm">{daysRemaining(featured.end_date)}</p></div>}
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5"><span className="text-sm font-medium">All Tasks</span><span className="text-sm font-bold">{featured.stats.done_tasks}/{featured.stats.total_tasks}</span></div>
                    {progressBar(featured.progress)}
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {[{ icon: AlertTriangle, value: featured.stats.overdue_tasks, label: "Overdue", color: "text-destructive" },{ icon: Clock, value: featured.stats.in_review, label: "In Review", color: "text-amber-600" },{ icon: Activity, value: featured.stats.new_requests, label: "New", color: "text-blue-600" }].map(({ icon: Icon, value, label, color }) => (
                      <div key={label} className="flex flex-col items-center p-2 rounded-lg bg-muted/40 border"><Icon className={cn("h-4 w-4 mb-1", color)} /><span className="text-base font-bold leading-tight">{value}</span><span className="text-[10px] text-muted-foreground">{label}</span></div>
                    ))}
                  </div>
                  <Link href={`/dev-ai/projects/${featured.id}`}><Button size="sm" variant="outline" className="w-full gap-1.5 mt-1">Open Project <ChevronRight className="h-3.5 w-3.5" /></Button></Link>
                </CardContent>
              </Card>
            ) : (
              <Card><CardContent className="p-5 text-center text-sm text-muted-foreground py-10"><Briefcase className="h-8 w-8 opacity-30 mx-auto mb-2" />Click a project row to view details</CardContent></Card>
            )}

            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Calendar</CardTitle></CardHeader>
              <CardContent className="pt-0"><p className="text-xs text-muted-foreground">{format(new Date(), "EEEE, MMMM d, yyyy")}</p></CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Quick Access</CardTitle></CardHeader>
              <CardContent className="pt-0 space-y-1.5">
                {[{ href: "/dev-ai/tasks", icon: ListChecks, label: "Task Board" },{ href: "/dev-ai/research", icon: Layers, label: "Research" },{ href: "/dev-ai/ai-lab", icon: Activity, label: "AI Lab" },{ href: "/dev-ai/projects", icon: Users, label: "Projects" }].map(({ href, icon: Icon, label }) => (
                  <Link key={href} href={href}><div className="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm hover:bg-muted transition-colors cursor-pointer"><Icon className="h-4 w-4 text-muted-foreground" />{label}<ChevronRight className="h-3.5 w-3.5 ml-auto text-muted-foreground" /></div></Link>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* ── Dialogs ─────────────────────────────────────────────────────────── */}
      {showCreate && (
        <CreateProjectDialog
          users={users}
          onClose={() => setShowCreate(false)}
          onCreated={task => {
            setAllTasks(prev => [...prev, task])
            setShowCreate(false)
          }}
        />
      )}
    </main>
  )
}
