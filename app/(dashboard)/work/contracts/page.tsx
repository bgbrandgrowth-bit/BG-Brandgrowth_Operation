"use client"

import React, { useEffect, useState, useCallback, useRef, useMemo } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import {
  MoreHorizontal, Plus, Check, ChevronDown, ChevronRight, Loader2,
  Filter, Bell, ArrowRight, X, RotateCcw, Lock, Trash2, Layers,
  BarChart2, Clock, AlertTriangle, Users, User, UserX,
  LayoutGrid, ListChecks, Inbox as InboxIcon, Search,
  Pencil, Eye, Zap, Calendar, Coins, CheckCircle2, Info,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { appAlert, appConfirm } from "@/lib/app-dialog"
import TaskBoardPanel from "@/components/work/TaskBoardPanel"
import DeliverablePanel from "@/components/work/DeliverablePanel"
import { ActivityFeed } from "@/components/work/ActivityFeed"
import { TaskCommentThread } from "@/components/work/TaskCommentThread"
import { TimeTrackingWidget } from "@/components/work/TimeTrackingWidget"
import { AttachmentZone } from "@/components/work/AttachmentZone"
import { MilestoneTracker } from "@/components/work/MilestoneTracker"
import {
  productionApi,
  type ProductionBundle, type ProductionStats,
  type ProdTask, type ProdDeliverable, type InboxItem, type InboxSource,
  type DeliverableType, type DeliverableStatus, type TaskStatus, type TaskPriority,
  getBundleDeliverableMonths, getDeliverableMonthKey,
} from "@/lib/production-api"
import { getPageCache, setPageCache, PAGE_KEYS } from "@/lib/page-cache"
import {
  MessageSquare, Paperclip, Timer as TimerIcon,
} from "lucide-react"
import { serviceCategoriesApi, serviceRequestFieldsApi, type ServiceCategory } from "@/lib/admin-api"
import { deliverableTemplateApi, type DeliverableTemplate } from "@/lib/deliverable-template-api"
import { creditCatalogueApi, contractCreditApi, type CreditCatalogueItem, type CreditCheckResult } from "@/lib/credit-api"
import { normalizeDeliverableStatus, normalizeTaskStatus } from "@/lib/work-status"
import AddDeliverableDialog from "@/components/work/AddDeliverableDialog"
import ContractsOverviewDashboard from "@/components/work/ContractsOverviewDashboard"
import CompleteOverdueDeliverableModal from "@/components/work/CompleteOverdueDeliverableModal"

// ─── Constants & Helpers ─────────────────────────────────────────────────────

const AVATAR_COLORS = [
  "bg-slate-700","bg-teal-600","bg-violet-600","bg-blue-700",
  "bg-rose-600","bg-amber-600","bg-emerald-600","bg-indigo-600",
]
const colorFor = (s?: string | null) => { let h=0; for(const c of (s || "")) h+=c.charCodeAt(0); return AVATAR_COLORS[h%AVATAR_COLORS.length] }
const initials = (s?: string | null) => (s || "").split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase() || "?"
const fmtDate  = (d: string|null) => d ? new Date(d).toLocaleDateString("en-US",{month:"short",day:"numeric"}) : "—"
const fmtMoney = (v: number, cur="USD") => new Intl.NumberFormat("en-US",{style:"currency",currency:cur,minimumFractionDigits:0}).format(v)
const fmtMonth = (d: string|null) => d ? new Date(d).toLocaleDateString("en-US",{month:"short",year:"numeric"}) : null
const fmtMonthRange = (s: string|null, e: string|null): string|null => {
  const mo = (d: string, yr = false) => { const [y,m] = d.split("-").map(Number); return new Date(y,m-1,1).toLocaleDateString("en-US", yr ? {month:"short",year:"2-digit"} : {month:"short"}) }
  if (s && e) { const [sy,sm]=s.split("-").map(Number), [ey,em]=e.split("-").map(Number); return sy===ey&&sm===em ? mo(e,true) : `${mo(s)} - ${mo(e,true)}` }
  if (e) return `Until ${mo(e,true)}`
  if (s) return `From ${mo(s,true)}`
  return null
}
const startOfDay = (value: string | Date) => {
  const d = new Date(value)
  d.setHours(0, 0, 0, 0)
  return d
}
const isPastDueDate = (dueDate: string | null | undefined) => {
  if (!dueDate) return false
  return startOfDay(dueDate).getTime() < startOfDay(new Date()).getTime()
}
const isTaskOverdue = (dueDate: string | null | undefined, status: string | null | undefined) =>
  isPastDueDate(dueDate) && !["completed", "cancelled"].includes(normalizeTaskStatus(status))
const isDeliverableOverdue = (dueDate: string | null | undefined, status: string | null | undefined) =>
  isPastDueDate(dueDate) && !["completed", "cancelled"].includes(normalizeDeliverableStatus(status))
const normalizeDeliverableType = (value: string | null | undefined) =>
  String(value ?? "").trim().toLowerCase().replace(/-/g, "_")

const TYPE_BADGE: Record<string,string> = {
  design: "bg-violet-100 text-violet-700",
  video: "bg-red-100 text-red-700",
  production: "bg-red-100 text-red-700",
  post: "bg-blue-100 text-blue-700",
  "content-creation": "bg-blue-100 text-blue-700",
  "social-media": "bg-blue-100 text-blue-700",
  ads: "bg-amber-100 text-amber-700",
  "digital-marketing": "bg-amber-100 text-amber-700",
  "performance-marketing": "bg-amber-100 text-amber-700",
  copy: "bg-green-100 text-green-700",
  "it-support": "bg-slate-100 text-slate-700",
  it_support: "bg-slate-100 text-slate-700",
  other: "bg-gray-100 text-gray-600",
  notification: "bg-purple-50 text-purple-600",
  renewal_alert: "bg-amber-50 text-amber-600",
}
const TASK_STATUS: Record<string,{dot:string;label:string}> = {
  pending    :{dot:"bg-gray-400",   label:"Pending"  },
  in_progress:{dot:"bg-blue-500",   label:"Progress" },
  review     :{dot:"bg-amber-400",  label:"Review"   },
  done       :{dot:"bg-emerald-500",label:"Done"     },
  cancelled  :{dot:"bg-red-400",    label:"Cancelled"},
}
const PRIORITY: Record<string,{dot:string;label:string;text:string}> = {
  low   :{dot:"bg-gray-300",   label:"Low",    text:"text-gray-500"   },
  medium:{dot:"bg-orange-400", label:"Medium", text:"text-orange-600" },
  high  :{dot:"bg-emerald-500",label:"High",   text:"text-emerald-700"},
  urgent:{dot:"bg-red-500",    label:"Urgent", text:"text-red-700"    },
}
const SOURCE_COLOR: Record<string,string> = {
  internal:"bg-gray-100 text-gray-600",
  client_portal:"bg-blue-100 text-blue-700",
  telegram:"bg-sky-100 text-sky-700",
  system:"bg-purple-100 text-purple-700",
}
const SOURCE_LABEL: Record<string,string> = {
  internal:"Internal", client_portal:"Client Portal", telegram:"Telegram", system:"System",
}
const INBOX_DOT: Record<string,string> = {
  new:"bg-blue-500", approved:"bg-amber-500", converted:"bg-emerald-500", rejected:"bg-red-400",
}

// Contract status badge
function StatusBadge({ status }: { status: string }) {
  const MAP: Record<string,string> = {
    active   : "bg-emerald-50 text-emerald-700 border border-emerald-200",
    pending  : "bg-amber-50 text-amber-700 border border-amber-200",
    completed: "bg-gray-100 text-gray-500 border border-gray-200",
    cancelled: "bg-red-50 text-red-500 border border-red-200",
    draft    : "bg-blue-50 text-blue-600 border border-blue-200",
  }
  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium capitalize ${MAP[status]??"bg-gray-100 text-gray-500"}`}>
      {status}
    </span>
  )
}

// ─── Quota Bar ────────────────────────────────────────────────────────────────

function QuotaBar({ type, used, total, locked }: { type:string; used:number; total:number; locked?:boolean }) {
  const pct  = total > 0 ? Math.min(100,(used/total)*100) : 0
  const full = used >= total
  return (
    <div className="flex items-center gap-2 py-[3px]">
      <span className="text-[11px] text-gray-600 w-14 truncate capitalize">{type}</span>
      <div className="flex-1 h-1.5 rounded-full bg-gray-100 overflow-hidden">
        <div className={`h-full rounded-full transition-all ${locked?"bg-gray-300":full?"bg-emerald-400":"bg-blue-500"}`}
          style={{width:`${pct}%`}} />
      </div>
      <span className="text-[10px] text-gray-400 w-7 text-right tabular-nums">{used}/{total}</span>
      {locked
        ? <Lock className="w-3 h-3 text-gray-300 flex-shrink-0"/>
        : full
          ? <Check className="w-3 h-3 text-emerald-500 flex-shrink-0"/>
          : <ChevronDown className="w-3 h-3 text-gray-300 flex-shrink-0"/>
      }
    </div>
  )
}

// ─── Contract Card ────────────────────────────────────────────────────────────

function ContractCard({ bundle, onRenew, selected, onSelect }: {
  bundle: ProductionBundle
  onRenew: (b: ProductionBundle) => void
  selected?: boolean
  onSelect?: (id: number) => void
}) {
  const router    = useRouter()
  const isLocked  = bundle.status === "completed" || bundle.status === "cancelled"
  const quotaRows = (bundle.quota_usage ?? []).slice(0, 4)
  const topItems  = (bundle.deliverables ?? []).slice(0, 2)
  const monthBadge = fmtMonthRange(bundle.start_date, bundle.end_date)

  return (
    <div
      onClick={() => !isLocked && onSelect?.(bundle.id)}
      className={`bg-white border rounded-xl shadow-sm flex flex-col overflow-hidden transition-all ${
        selected
          ? "border-blue-500 ring-2 ring-blue-200 shadow-md"
          : isLocked
            ? "border-gray-200 opacity-75"
            : "border-gray-200 hover:shadow-md cursor-pointer"
      }`}
    >
      {/* Header row */}
      <div className="flex items-center gap-2 px-3 pt-3 pb-2">
        <div className={`w-7 h-7 rounded-md flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0 ${
          isLocked ? "bg-gray-400" : colorFor(bundle.client_name)
        }`}>
          {initials(bundle.client_name)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1 flex-wrap">
            <p className="text-[13px] font-semibold text-gray-900 leading-tight">{bundle.client_name}</p>
            <StatusBadge status={bundle.status} />
          </div>
          <p className="text-[10px] text-gray-400 truncate leading-tight">
            {monthBadge && <span className="mr-1.5">{monthBadge}</span>}
            {bundle.package_name ?? bundle.service ?? bundle.contract_type}
          </p>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <span className="text-[13px] font-semibold text-gray-800">{fmtMoney(bundle.value, bundle.currency)}</span>
          <button className="text-gray-300 hover:text-gray-500 transition-colors p-0.5" onClick={e => e.stopPropagation()}>
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Stats + quota in one compact row */}
      <div className="px-3 pb-2 flex items-center gap-2 flex-wrap">
        {isLocked ? (
          <span className="flex items-center gap-1 text-[10px] text-gray-400">
            <Lock className="w-3 h-3" />
            {bundle.status === "completed" ? "Completed" : "Cancelled"}
          </span>
        ) : (
          <>
            <span className="text-[10px] text-gray-500">↗ {bundle.stats.total_tasks} tasks</span>
            <span className="text-[10px] text-emerald-600">✓ {bundle.stats.done_tasks} done</span>
            {bundle.stats.overdue_tasks > 0 && (
              <span className="text-[10px] text-red-500">⚠ {bundle.stats.overdue_tasks} overdue</span>
            )}
            {bundle.stats.today_tasks > 0 && (
              <span className="text-[10px] text-amber-500">◷ {bundle.stats.today_tasks} today</span>
            )}
            {bundle.stats.week_tasks > 0 && (
              <span className="text-[10px] text-blue-500">◷ {bundle.stats.week_tasks} this week</span>
            )}
            {bundle.stats.new_requests > 0 && (
              <span className="text-[10px] text-blue-500">● {bundle.stats.new_requests}</span>
            )}
          </>
        )}
        {quotaRows.length > 0 && (
          <>
            <span className="text-gray-200 text-[10px]">|</span>
            {quotaRows.map(q => (
              <span key={q.type} className="text-[10px] text-gray-400 capitalize">
                {q.type} <span className={q.used >= q.total ? "text-emerald-600 font-medium" : "text-gray-600"}>{q.used}/{q.total}</span>
              </span>
            ))}
          </>
        )}
      </div>

      {/* Deliverable preview */}
      {topItems.length > 0 && (
        <div className="px-3 pt-1.5 pb-2 border-t border-gray-50 space-y-1">
          {topItems.map(d => (
            <div key={d.id} className="flex items-center gap-1.5">
              <span className={`w-4 h-4 rounded flex items-center justify-center text-[8px] font-bold uppercase flex-shrink-0 ${TYPE_BADGE[d.type] ?? "bg-gray-100 text-gray-500"}`}>
                {d.type?.[0] ?? "?"}
              </span>
              <span className="flex-1 text-[11px] text-gray-700 truncate">{d.name}</span>
              {d.tasks?.[0]?.assignee_name && (
                <div className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold text-white flex-shrink-0 ${colorFor(d.tasks[0].assignee_name)}`}>
                  {initials(d.tasks[0].assignee_name)}
                </div>
              )}
              <span className="text-[10px] text-gray-400 flex-shrink-0">{fmtDate(d.due_date)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="mt-auto px-3 py-1.5 border-t border-gray-100 flex items-center justify-between" onClick={e => e.stopPropagation()}>
        <button
          onClick={() => router.push(`/work/contracts/${bundle.id}`)}
          className="flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-800 font-medium transition-colors"
        >
          <ArrowRight className="w-3 h-3" />
          {isLocked ? "View Archive" : "View Contract"}
        </button>
        {bundle.status === "completed" && (
          <button
            onClick={() => onRenew(bundle)}
            className="flex items-center gap-1 text-[11px] text-emerald-600 hover:text-emerald-800 font-medium transition-colors"
          >
            <RotateCcw className="w-3 h-3" /> Renew
          </button>
        )}
      </div>
    </div>
  )
}


// ─── Deliverable Board ────────────────────────────────────────────────────────

const TASK_STATUS_OPTS_INLINE = [
  { value:"pending",     label:"Pending"     },
  { value:"in_progress", label:"In Progress" },
  { value:"review",      label:"Review"      },
  { value:"done",        label:"Done"        },
  { value:"cancelled",   label:"Cancelled"   },
]
const PRIORITY_OPTS_INLINE = [
  { value:"low",    label:"Low"    },
  { value:"medium", label:"Medium" },
  { value:"high",   label:"High"   },
  { value:"urgent", label:"Urgent" },
]
const DTASK_STATUS_BADGE: Record<string,string> = {
  pending     : "bg-gray-100   text-gray-500",
  in_progress : "bg-blue-100  text-blue-700",
  review      : "bg-amber-100 text-amber-700",
  done        : "bg-emerald-100 text-emerald-700",
  cancelled   : "bg-red-50    text-red-400",
}
const DTASK_PRIORITY_BADGE: Record<string,string> = {
  low    : "bg-gray-100    text-gray-500",
  medium : "bg-blue-100   text-blue-700",
  high   : "bg-orange-100 text-orange-700",
  urgent : "bg-red-100    text-red-700",
}

function TaskAssigneePicker({
  taskId, assignees, users, onToggle, disabled = false,
}: {
  taskId: number
  assignees: { id: number; name: string }[]
  users: { id: number; name: string }[]
  onToggle: (taskId: number, userId: number, newAssignees: { id: number; name: string }[]) => void
  disabled?: boolean
}) {
  const [open, setOpen]       = useState(false)
  const [dropPos, setDropPos] = useState<{ top: number; right: number }>({ top: 0, right: 0 })
  const triggerRef  = useRef<HTMLDivElement>(null)
  const MAX_SHOW = 3
  const shown = assignees.slice(0, MAX_SHOW)
  const extra = assignees.length - MAX_SHOW

  const toggle = (u: { id: number; name: string }) => {
    const alreadyIn = assignees.some(a => a.id === u.id)
    const next = alreadyIn ? assignees.filter(a => a.id !== u.id) : [...assignees, u]
    onToggle(taskId, u.id, next)
  }

  const openPicker = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (disabled) return
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect()
      setDropPos({ top: rect.bottom + 4, right: window.innerWidth - rect.right })
    }
    setOpen(o => !o)
  }

  const portal = open && typeof document !== 'undefined' && createPortal(
    <>
      {/* Transparent backdrop — clicking it closes the picker */}
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 99998 }}
        onClick={() => setOpen(false)}
      />
      {/* Dropdown */}
      <div
        style={{ position: 'fixed', top: dropPos.top, right: dropPos.right, zIndex: 99999 }}
        className="bg-white border border-gray-200 rounded-2xl shadow-2xl p-2 min-w-[200px]"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-1.5 px-1">
          <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">Assignees</span>
          {assignees.length > 0 && (
            <button
              onClick={() => { onToggle(taskId, -1, []); setOpen(false) }}
              className="text-[10px] text-red-400 hover:text-red-600 transition-colors"
            >
              Clear all
            </button>
          )}
        </div>
        <div className="flex flex-col gap-0.5 max-h-52 overflow-y-auto">
          {users.map(u => {
            const assigned = assignees.some(a => a.id === u.id)
            return (
              <button
                key={u.id}
                onMouseDown={e => e.preventDefault()}
                onClick={() => toggle(u)}
                className={`flex items-center gap-2 w-full px-2 py-1.5 rounded-xl text-left transition-colors ${
                  assigned ? "bg-blue-50 text-blue-700" : "hover:bg-gray-50 text-gray-700"
                }`}
              >
                <div className={`w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center text-[10px] font-bold text-white ${colorFor(u.name)}`}>
                  {initials(u.name)}
                </div>
                <span className="text-xs font-medium flex-1 truncate">{u.name}</span>
                {assigned && <Check className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />}
              </button>
            )
          })}
        </div>
        <div className="mt-1.5 pt-1.5 border-t border-gray-100">
          <button
            onClick={() => setOpen(false)}
            className="w-full text-[11px] text-gray-400 hover:text-gray-600 py-0.5 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </>,
    document.body
  )

  return (
    <div className="relative flex-shrink-0">
      {/* Trigger: stacked avatars + add button */}
      <div
        ref={triggerRef}
        className={`flex items-center -space-x-1 ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
        onClick={openPicker}
      >
        {shown.map(a => (
          <div
            key={a.id}
            title={a.name}
            className={`w-5 h-5 rounded-full border border-white flex items-center justify-center text-[9px] font-bold text-white flex-shrink-0 ${colorFor(a.name)}`}
          >
            {initials(a.name)}
          </div>
        ))}
        {extra > 0 && (
          <div className="w-5 h-5 rounded-full border border-white bg-gray-200 flex items-center justify-center text-[8px] font-bold text-gray-600 flex-shrink-0">
            +{extra}
          </div>
        )}
        {assignees.length === 0 && (
          <div className="w-5 h-5 rounded-full border border-dashed border-gray-300 flex items-center justify-center text-gray-400">
            <User className="w-2.5 h-2.5" />
          </div>
        )}
        <div className="w-4 h-4 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-400 ml-0.5 flex-shrink-0 hover:bg-blue-50 hover:text-blue-500 transition-colors">
          <Plus className="w-2.5 h-2.5" />
        </div>
      </div>
      {portal}
    </div>
  )
}


function DeliverableRow({
  deliverable, users, bundle, onTaskAdded, onTaskUpdated, onTaskDeleted, onDeliverableChanged,
  onDeliverableStatusChange, onDeliverableDeleted, onOpenDetail,
}: {
  deliverable: ProdDeliverable
  users: { id: number; name: string }[]
  bundle: ProductionBundle
  onTaskAdded: () => void
  onTaskUpdated: () => void
  onTaskDeleted: () => void
  onDeliverableChanged: () => void
  onDeliverableStatusChange?: (status: string) => void
  onDeliverableDeleted?: () => void
  onOpenDetail?: () => void
}) {
  const [expanded, setExpanded] = useState(true)
  const [adding, setAdding]     = useState(false)
  const [saving, setSaving]     = useState(false)
  const [showOverdueModal, setShowOverdueModal] = useState(false)
  // Normalize: ensure t.assignees is always populated from assignee_id/name if backend omits it
  const normalizeTasks = (tasks: ProdTask[]) => tasks.map(t => ({
    ...t,
    assignees: t.assignees?.length
      ? t.assignees
      : (t.assignee_id && t.assignee_name ? [{ id: t.assignee_id, name: t.assignee_name }] : []),
  }))

  const [localTasks, setLocalTasks] = useState<ProdTask[]>(() => normalizeTasks(deliverable.tasks ?? []))
  const [newTask, setNewTask]   = useState<{ title:string; priority:string; assignee_id:string; due_date:string }>({
    title:"", priority:"medium", assignee_id:"", due_date:""
  })
  // ── Per-task detail panels (comments / time / attachments) ────────────────
  const [activePanel, setActivePanel] = useState<{ taskId: number; tab: "comments" | "time" | "files" } | null>(null)
  const [showDelAttachments, setShowDelAttachments] = useState(false)

  // ── Apply-template dialog ──────────────────────────────────────────────────
  const [applyTplOpen,    setApplyTplOpen]    = useState(false)
  const [applyTplId,      setApplyTplId]      = useState<number | null>(null)
  const [applyTplLoading, setApplyTplLoading] = useState(false)
  const [applyTplSaving,  setApplyTplSaving]  = useState(false)
  const [templates,       setTemplates]       = useState<DeliverableTemplate[]>([])
  const [tplSearch,       setTplSearch]       = useState("")
  const [tplDefaultAssignee, setTplDefaultAssignee] = useState("")
  const [tplDefaultDue,      setTplDefaultDue]      = useState("")
  const [tplGroupOverrides,  setTplGroupOverrides]  = useState<Record<number, { assignee_id: string; due_date: string }>>({})

  const selectedTpl = templates.find(t => t.id === applyTplId) ?? null

  // When template changes, pre-fill all group overrides with the deliverable's assignee
  useEffect(() => {
    setTplDefaultDue("")
    if (!applyTplId || !templates.length) { setTplGroupOverrides({}); return }
    const tpl = templates.find(t => t.id === applyTplId)
    if (!tpl) { setTplGroupOverrides({}); return }
    const defaultAssignee = deliverable.assigned_to ? String(deliverable.assigned_to) : ""
    const initOverrides: Record<number, { assignee_id: string; due_date: string }> = {}
    tpl.groups.forEach((_, gi) => {
      initOverrides[gi] = { assignee_id: defaultAssignee, due_date: "" }
    })
    setTplGroupOverrides(initOverrides)
  }, [applyTplId, templates])

  useEffect(() => {
    if (!applyTplOpen) return
    // Pre-fill default assignee from the deliverable's own assignee
    setTplDefaultAssignee(deliverable.assigned_to ? String(deliverable.assigned_to) : "")
    setApplyTplLoading(true)
    deliverableTemplateApi.getAll()
      .then(r => setTemplates((r.data ?? []).filter((t: DeliverableTemplate) => t.is_active)))
      .catch(() => {})
      .finally(() => setApplyTplLoading(false))
  }, [applyTplOpen])

  const handleApplyTemplate = async () => {
    if (!applyTplId) return
    setApplyTplSaving(true)
    try {
      const group_overrides = Object.entries(tplGroupOverrides)
        .map(([idx, ov]) => ({
          group_index: Number(idx),
          assignee_id: ov.assignee_id ? Number(ov.assignee_id) : null,
          due_date: ov.due_date || undefined,
        }))
        .filter(ov => ov.assignee_id !== null || ov.due_date)
      await deliverableTemplateApi.applyToDeliverable(deliverable.id, applyTplId, {
        default_assignee_id: tplDefaultAssignee ? Number(tplDefaultAssignee) : null,
        default_due_date: tplDefaultDue || undefined,
        group_overrides: group_overrides.length > 0 ? group_overrides : undefined,
      })
      const res = await productionApi.getTasks({ deliverable_id: deliverable.id })
      const freshTasks: ProdTask[] = (res as any)?.data ?? []
      if (freshTasks.length > 0) setLocalTasks(normalizeTasks(freshTasks))
      setApplyTplOpen(false)
      setApplyTplId(null)
      onDeliverableChanged()
    } catch (e: any) {
      await appAlert(e?.message ?? "Failed to apply template")
    } finally { setApplyTplSaving(false) }
  }

  // Sync local tasks when deliverable changes (id or task count)
  useEffect(() => {
    setLocalTasks(normalizeTasks(deliverable.tasks ?? []))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deliverable.id, deliverable.tasks?.length])

  const DSTATUS_DOT: Record<string,string> = {
    pending     : "bg-gray-400",
    in_progress : "bg-blue-500",
    review      : "bg-amber-400",
    done        : "bg-emerald-500",
    cancelled   : "bg-red-400",
  }
  const DSTATUS_BADGE: Record<string,string> = {
    pending     : "bg-gray-100   text-gray-500",
    in_progress : "bg-blue-100  text-blue-700",
    review      : "bg-amber-100 text-amber-700",
    done        : "bg-emerald-100 text-emerald-700",
    cancelled   : "bg-red-50    text-red-400",
  }
  const DELIVERABLE_STATUS_OPTS = [
    { value: "pending",     label: "Pending"     },
    { value: "in_progress", label: "In Progress" },
    { value: "review",      label: "Review"      },
    { value: "done",        label: "Done"        },
    { value: "cancelled",   label: "Cancelled"   },
  ]

  const isOverdue = isDeliverableOverdue(deliverable.due_date, deliverable.status)
  const firstNote = deliverable.notes?.split("\n")[0] ?? ""

  const handleDeliverableStatus = async (status: string) => {
    const isPastDue = deliverable.due_date && new Date(deliverable.due_date).getTime() < new Date().setHours(0,0,0,0) && deliverable.status !== "done" && deliverable.status !== "cancelled"
    const allTasksDone = activeTasks.length > 0 && activeTasks.every(t => normalizeTaskStatus(t.status) === "completed")
    if ((status === "done" || status === "completed") && isPastDue && !allTasksDone) {
      setShowOverdueModal(true)
      return
    }
    // Optimistic update
    onDeliverableStatusChange?.(status)
    try {
      await productionApi.updateDeliverable(deliverable.id, { status: status as any })
    } catch {
      onDeliverableStatusChange?.(deliverable.status) // rollback
    }
  }

  const handleCompleteOverdue = async (reason: string) => {
    onDeliverableStatusChange?.("done")
    try {
      await productionApi.updateDeliverable(deliverable.id, { status: "done" as any, overdue_reason: reason } as any)
      setShowOverdueModal(false)
      onDeliverableChanged()
    } catch {
      onDeliverableStatusChange?.(deliverable.status) // rollback
    }
  }

  const handleDeleteDeliverable = async () => {
    if (!(await appConfirm(`Delete "${deliverable.name}" and all its tasks?`))) return
    onDeliverableDeleted?.()
    await productionApi.deleteDeliverable(deliverable.id)
  }

  const handleAssignDeliverable = async (userId: string) => {
    // userId === "__none__" means unassign
    const user = userId ? users.find(u => u.id === Number(userId)) : null
    onDeliverableStatusChange?.(deliverable.status)
    try {
      await productionApi.updateDeliverable(deliverable.id, {
        assigned_team : user?.name ?? (null as any),
        assigned_to   : user?.id   ?? (null as any),
      } as any)
      onDeliverableChanged()
    } catch {
      onDeliverableChanged()
    }
  }

  const handleAdd = async () => {
    if (!newTask.title.trim()) return
    setSaving(true)
    const assigneeName = newTask.assignee_id ? users.find(u => u.id === Number(newTask.assignee_id))?.name ?? null : null
    const tempId = -(Date.now())
    const optimisticAssignees = newTask.assignee_id
      ? [{ id: Number(newTask.assignee_id), name: assigneeName ?? "" }]
      : []
    const optimisticTask: ProdTask = {
      id: tempId, title: newTask.title.trim(),
      status: "pending", priority: newTask.priority as any,
      type: deliverable.type, due_date: newTask.due_date || null,
      description: null, from_template: false,
      assignee_id: newTask.assignee_id ? Number(newTask.assignee_id) : null,
      assignee_name: assigneeName,
      assignees: optimisticAssignees,
      assigned_at: null, assigned_by: null,
      subtasks: [], subtask_count: 0, subtask_done: 0,
    }
    setLocalTasks(prev => [...prev, optimisticTask])
    setNewTask({ title:"", priority:"medium", assignee_id:"", due_date:"" })
    setAdding(false)
    try {
      const res = await productionApi.createTask(deliverable.id, {
        title        : optimisticTask.title,
        priority     : newTask.priority as any,
        assignee_ids : optimisticAssignees.map(a => a.id),
        due_date     : newTask.due_date || undefined,
        type         : deliverable.type,
        status       : "pending",
      })
      const realTask = (res as any)?.data ?? (res as any)
      if (realTask?.id) {
        setLocalTasks(prev => prev.map(t => t.id === tempId ? { ...t, ...realTask } : t))
      }
    } catch {
      setLocalTasks(prev => prev.filter(t => t.id !== tempId))
    } finally { setSaving(false) }
  }

  const handleAssignTask = async (taskId: number, _userId: number, newAssignees: { id: number; name: string }[]) => {
    // Optimistic update — keep this even on error to avoid visual flicker
    setLocalTasks(prev => prev.map(t =>
      t.id === taskId
        ? { ...t, assignees: newAssignees, assignee_id: newAssignees[0]?.id ?? null, assignee_name: newAssignees[0]?.name ?? null }
        : t
    ))
    try {
      await productionApi.updateTask(taskId, { assignee_ids: newAssignees.map(a => a.id) })
      // Re-fetch this deliverable's tasks to confirm DB state
      const res = await productionApi.getTasks({ deliverable_id: deliverable.id })
      const fresh: ProdTask[] = (res as any)?.data ?? []
      if (fresh.length > 0) setLocalTasks(normalizeTasks(fresh))
    } catch (e) {
      console.error("Failed to update task assignees:", e)
    }
  }

  const handleDeleteTask = async (taskId: number) => {
    if (!(await appConfirm("Delete this task?"))) return
    const prevTasks = localTasks
    setLocalTasks(prev => prev.filter(t => t.id !== taskId))
    try {
      await productionApi.deleteTask(taskId)
    } catch {
      setLocalTasks(prevTasks)
    }
  }

  const handleDueDateChange = async (taskId: number, due_date: string) => {
    const prevTask = localTasks.find(t => t.id === taskId)
    setLocalTasks(prev => prev.map(t => t.id === taskId ? { ...t, due_date: due_date || null } : t))
    try {
      await productionApi.updateTask(taskId, { due_date: due_date || undefined } as any)
    } catch {
      if (prevTask) setLocalTasks(prev => prev.map(t => t.id === taskId ? prevTask : t))
    }
  }

  const handleStatusChange = async (taskId: number, status: string) => {
    const prevTasks = localTasks
    setLocalTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: status as TaskStatus } : t))
    try {
      await productionApi.updateTask(taskId, { status: status as any })
      // Auto-complete deliverable when every non-cancelled task is done
      const updatedTasks = prevTasks.map(t => t.id === taskId ? { ...t, status } : t)
      const active = updatedTasks.filter(t => normalizeTaskStatus(t.status) !== "cancelled")
      if (active.length > 0 && active.every(t => normalizeTaskStatus(t.status) === "completed") && normalizeDeliverableStatus(deliverable.status) !== "completed") {
        await productionApi.updateDeliverable(deliverable.id, { status: "done" })
        onDeliverableStatusChange?.("done")
      }
    } catch {
      setLocalTasks(prevTasks)
    }
  }

  const tasks        = localTasks
  const activeTasks  = tasks.filter(t => normalizeTaskStatus(t.status) !== "cancelled")
  const doneTasks    = tasks.filter(t => normalizeTaskStatus(t.status) === "completed").length
  const taskPct      = activeTasks.length > 0 ? Math.round((doneTasks / activeTasks.length) * 100) : 0
  const allDone      = activeTasks.length > 0 && doneTasks === activeTasks.length
  const barColor     = allDone ? "bg-emerald-500" : taskPct > 0 ? "bg-blue-500" : "bg-gray-200"

  // ── Derived: priority + age ──────────────────────────────────────────────────
  const PRIORITY_RANK: Record<string,number> = { urgent:3, high:2, medium:1, low:0 }
  const topPriority = activeTasks.length > 0
    ? activeTasks.reduce((best, t) =>
        (PRIORITY_RANK[t.priority] ?? 0) > (PRIORITY_RANK[best.priority] ?? 0) ? t : best,
        activeTasks[0]
      ).priority
    : null
  const PRIORITY_TEXT: Record<string,string> = {
    urgent: "text-red-600", high: "text-orange-500", medium: "text-yellow-600", low: "text-gray-400",
  }
  const PRIORITY_DOT: Record<string,string> = {
    urgent: "bg-red-500", high: "bg-orange-400", medium: "bg-yellow-400", low: "bg-slate-300",
  }
  const ageDays = deliverable.request_date
    ? Math.floor((Date.now() - new Date(deliverable.request_date).getTime()) / 86_400_000)
    : null
  const ageLabel = ageDays == null ? null
    : ageDays < 1 ? "today"
    : ageDays < 7 ? `${ageDays}d`
    : ageDays < 30 ? `${Math.floor(ageDays / 7)}w`
    : `${Math.floor(ageDays / 30)}mo`

  // ── Type palette ────────────────────────────────────────────────────────────
  const TYPE_ACCENT: Record<string,string> = {
    design: "bg-violet-500", video: "bg-red-500",  post: "bg-blue-500",
    ads: "bg-amber-500",     copy: "bg-green-500", other: "bg-gray-400",
  }
  const TYPE_BG: Record<string,string> = {
    design: "bg-violet-50 text-violet-700 ring-1 ring-violet-200",
    video:  "bg-red-50    text-red-700    ring-1 ring-red-200",
    post:   "bg-blue-50   text-blue-700   ring-1 ring-blue-200",
    ads:    "bg-amber-50  text-amber-700  ring-1 ring-amber-200",
    copy:   "bg-green-50  text-green-700  ring-1 ring-green-200",
    other:  "bg-gray-100  text-gray-600   ring-1 ring-gray-200",
  }
  const STATUS_PALETTE: Record<string,{ pill:string; dot:string; label:string }> = {
    pending     : { pill:"bg-slate-100  text-slate-600  ring-1 ring-slate-200",  dot:"bg-slate-400",   label:"Pending"     },
    in_progress : { pill:"bg-blue-50   text-blue-700   ring-1 ring-blue-200",   dot:"bg-blue-500",    label:"In Progress" },
    review      : { pill:"bg-amber-50  text-amber-700  ring-1 ring-amber-200",  dot:"bg-amber-400",   label:"Review"      },
    done        : { pill:"bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200", dot:"bg-emerald-500", label:"Done"     },
    cancelled   : { pill:"bg-red-50    text-red-500    ring-1 ring-red-200",    dot:"bg-red-400",     label:"Cancelled"   },
  }
  const TASK_PRIORITY_STRIPE: Record<string,string> = {
    urgent:"bg-red-500", high:"bg-orange-400", medium:"bg-yellow-400", low:"bg-slate-300",
  }
  const TASK_STATUS_OPTS_INLINE = [
    { value:"pending",     label:"Pending"     },
    { value:"in_progress", label:"In Progress" },
    { value:"review",      label:"Review"      },
    { value:"done",        label:"Done"        },
    { value:"cancelled",   label:"Cancelled"   },
  ]
  const PRIORITY_OPTS_INLINE = [
    {value:"urgent",label:"🔴 Urgent"},{value:"high",label:"🟠 High"},
    {value:"medium",label:"🟡 Medium"},{value:"low",label:"⚪ Low"},
  ]
  const sp = STATUS_PALETTE[deliverable.status] ?? STATUS_PALETTE.pending

  return (
    <div className={`group/card border rounded-lg bg-white overflow-hidden transition-all duration-200 ${
      allDone    ? "border-emerald-200"
      : isOverdue ? "border-red-200"
      : "border-gray-200 hover:border-gray-300 hover:shadow-sm"
    }`}>

      {/* ── HEADER ──────────────────────────────────────────────────────── */}
      <div className="flex gap-0">

        {/* Thick left accent (type colour) */}
        <div className={`w-1.5 flex-shrink-0 rounded-l-2xl self-stretch ${TYPE_ACCENT[deliverable.type] ?? "bg-gray-300"}`} />

        {/* ── SINGLE LINE ROW ── */}
        <div className="flex flex-1 items-center gap-2 px-3 py-2.5 min-w-0">

          {/* Expand toggle */}
          <button
            onClick={() => setExpanded(v => !v)}
            className={`flex-shrink-0 w-5 h-5 rounded-md flex items-center justify-center transition-all ${
              tasks.length === 0 ? "text-gray-200 cursor-default" : "text-gray-400 hover:text-gray-700 hover:bg-gray-100"
            }`}
          >
            {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>

          {/* Type chip */}
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider flex-shrink-0 ${TYPE_BG[deliverable.type] ?? "bg-gray-100 text-gray-500 ring-1 ring-gray-200"}`}>
            {deliverable.type}
          </span>

          {/* Name — click to open detail */}
          <button
            onClick={() => onOpenDetail?.()}
            className="text-[10px] font-mono text-gray-400 flex-shrink-0 hover:text-blue-500 transition-colors"
            title="View deliverable details"
          >#{deliverable.id}</button>
          <button
            onClick={() => onOpenDetail?.()}
            className="text-sm font-semibold text-gray-800 hover:text-blue-600 transition-colors truncate min-w-0 text-left"
            title="View deliverable details"
          >
            {deliverable.name}
          </button>

          {/* ── spacer ── */}
          <div className="flex-1" />

          {/* Badges: period · Client · carry-over · extra */}
          {deliverable.period_month && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500 font-medium tabular-nums flex-shrink-0">{deliverable.period_month}</span>
          )}
          {deliverable.requested_by === "client" && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-teal-50 text-teal-600 font-semibold ring-1 ring-teal-200 flex-shrink-0">Client</span>
          )}
          {deliverable.is_carry_over && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-purple-50 text-purple-500 font-semibold ring-1 ring-purple-200 flex-shrink-0">Carry-over</span>
          )}
          {deliverable.is_extra && (
            <span className="flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded-full bg-red-50 text-red-500 font-semibold ring-1 ring-red-200 flex-shrink-0">
              <Zap className="w-2.5 h-2.5" />
              Extra{deliverable.extra_charge ? ` +$${Number(deliverable.extra_charge).toFixed(0)}` : ""}
            </span>
          )}
          {(deliverable.is_completed_late || (deliverable.status === "done" && deliverable.overdue_reason)) && (
            <span
              className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 flex-shrink-0"
              title={deliverable.overdue_reason ? `Completed late: ${deliverable.overdue_reason}` : "Completed after original due date"}
            >
              Completed Late
            </span>
          )}

          {/* Divider */}
          <span className="w-px h-3.5 bg-gray-200 flex-shrink-0" />

          {/* Status */}
          <Select value={deliverable.status} onValueChange={handleDeliverableStatus}>
            <SelectTrigger className={`h-6 text-[11px] border-0 shadow-none w-auto px-2 py-0 rounded-full font-semibold gap-1 flex-shrink-0 ${sp.pill}`}>
              <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${sp.dot}`} />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[
                {value:"pending",label:"Pending"},{value:"in_progress",label:"In Progress"},
                {value:"review",label:"Review"},{value:"done",label:"Done"},{value:"cancelled",label:"Cancelled"},
              ].map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>

          {/* Due date */}
          <span className={`flex items-center gap-1 text-[11px] flex-shrink-0 ${
            isOverdue ? "text-red-500 font-semibold" : deliverable.due_date ? "text-gray-400" : "text-gray-300"
          }`}>
            <Calendar className="w-3 h-3" />
            {deliverable.due_date
              ? new Date(deliverable.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })
              : "—"}
          </span>

          {/* Assignee */}
          <Select
            value={deliverable.assigned_to ? String(deliverable.assigned_to) : "__none__"}
            onValueChange={v => handleAssignDeliverable(v === "__none__" ? "" : v)}
          >
            <SelectTrigger className="h-6 text-[11px] border-0 shadow-none bg-transparent p-0 w-auto max-w-[130px] flex-shrink-0 hover:opacity-80 transition-opacity whitespace-nowrap inline-flex items-center [&>svg]:ml-0.5 [&>svg]:flex-shrink-0">
              {deliverable.assigned_team ? (
                <span className="inline-flex items-center gap-1 overflow-hidden">
                  <span className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[9px] font-bold text-white flex-shrink-0 ${colorFor(deliverable.assigned_team)}`}>
                    {initials(deliverable.assigned_team)}
                  </span>
                  <span className="text-gray-500 truncate">{deliverable.assigned_team}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-gray-300 hover:text-blue-500">
                  <User className="w-3.5 h-3.5 flex-shrink-0" /><span>Assign</span>
                </span>
              )}
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">— Unassigned —</SelectItem>
              {users.map(u => (
                <SelectItem key={u.id} value={String(u.id)}>
                  <span className="flex items-center gap-2">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white ${colorFor(u.name)}`}>{initials(u.name)}</span>
                    {u.name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Task progress pill */}
          {tasks.length > 0 && (
            <button
              onClick={() => setExpanded(v => !v)}
              className={`flex items-center gap-1 flex-shrink-0 text-[11px] px-2 py-0.5 rounded-full font-semibold transition-colors ${
                allDone
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                  : "bg-gray-100 text-gray-500 hover:bg-gray-200"
              }`}
            >
              {allDone && <Check className="w-3 h-3" />}
              <span className="tabular-nums">{doneTasks}/{activeTasks.length}</span>
              <span className="font-normal text-gray-400">{taskPct}%</span>
            </button>
          )}

          {/* Hover actions */}
          <div className="flex items-center gap-0.5 flex-shrink-0 opacity-0 group-hover/card:opacity-100 transition-opacity ml-1">
            <button
              onClick={() => onOpenDetail?.()}
              className="p-1 rounded-md text-gray-300 hover:text-blue-600 hover:bg-blue-50 transition-colors"
              title="View deliverable details"
            >
              <Info className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setShowDelAttachments(v => !v)}
              className={`p-1 rounded-md transition-colors ${showDelAttachments ? "text-purple-600 bg-purple-50" : "text-gray-300 hover:text-purple-600 hover:bg-purple-50"}`}
              title="Attachments"
            >
              <Paperclip className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setApplyTplOpen(true)}
              className="p-1 rounded-md text-gray-300 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
              title="Apply template"
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleDeleteDeliverable}
              className="p-1 rounded-md text-gray-300 hover:text-red-500 hover:bg-red-50 transition-colors"
              title="Delete deliverable"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ── PROGRESS BAR ─────────────────────────────────────────────────── */}
      {tasks.length > 0 && (
        <div className="h-[3px] w-full bg-gray-100">
          <div
            className={`h-full transition-all duration-500 ${barColor}`}
            style={{ width: `${taskPct}%` }}
          />
        </div>
      )}

      {/* ── TASK LIST ────────────────────────────────────────────────────── */}
      {expanded && (
        <div className="divide-y divide-gray-50 bg-gray-50/30">
          {tasks.length === 0 && !adding && (
            <div className="py-8 text-center text-xs text-gray-300 italic">No tasks yet — add one below</div>
          )}

          {tasks.map(t => (
            <React.Fragment key={t.id}>
              <div className="group/task flex items-center gap-0 hover:bg-white transition-colors">

                {/* Priority stripe */}
                <div className={`w-1 self-stretch flex-shrink-0 ${TASK_PRIORITY_STRIPE[t.priority] ?? "bg-slate-200"}`} />

                <div className="flex flex-1 items-center gap-2 px-3 py-2.5 min-w-0">
                  {/* Checkbox */}
                  <button
                    onClick={() => handleStatusChange(t.id, normalizeTaskStatus(t.status) === "completed" ? "pending" : "done")}
                    className={`w-4 h-4 rounded flex-shrink-0 border-2 flex items-center justify-center transition-all ${
                      normalizeTaskStatus(t.status) === "completed"
                        ? "bg-emerald-500 border-emerald-500"
                        : normalizeTaskStatus(t.status) === "cancelled"
                          ? "bg-gray-200 border-gray-300"
                          : "border-gray-300 hover:border-blue-400 hover:bg-blue-50"
                    }`}
                  >
                    {normalizeTaskStatus(t.status) === "completed" && <Check className="w-2.5 h-2.5 text-white" />}
                  </button>

                  {/* Group tag */}
                  {t.task_group_name && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-500 font-semibold whitespace-nowrap flex-shrink-0 max-w-[84px] truncate ring-1 ring-indigo-100">
                      {t.task_group_name}
                    </span>
                  )}

                  {/* Title */}
                  <span className={`flex-1 text-[12.5px] min-w-0 truncate ${
                    normalizeTaskStatus(t.status) === "completed" ? "line-through text-gray-400" : "text-gray-800 font-medium"
                  }`}>
                    {t.title}
                  </span>

                  {/* Status pill */}
                  <Select value={t.status} onValueChange={v => handleStatusChange(t.id, v)}>
                    <SelectTrigger className={`h-5 text-[10px] border-0 shadow-none w-auto px-2 py-0 rounded-full font-semibold gap-1 flex-shrink-0 ${
                      STATUS_PALETTE[t.status]?.pill ?? "bg-gray-100 text-gray-500"
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${STATUS_PALETTE[t.status]?.dot ?? "bg-gray-400"}`} />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TASK_STATUS_OPTS_INLINE.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                    </SelectContent>
                  </Select>

                  {/* Assignees — always normalized so t.assignees is populated */}
                  <TaskAssigneePicker
                    taskId={t.id}
                    assignees={t.assignees ?? []}
                    users={users}
                    onToggle={handleAssignTask}
                    disabled={normalizeTaskStatus(t.status) === "completed"}
                  />

                  {/* Due date */}
                  <div className="relative hidden md:flex items-center flex-shrink-0">
                    <label
                      title={t.due_date ? `Due: ${new Date(t.due_date).toLocaleDateString("en-US",{month:"short",day:"numeric"})}` : "Set due date"}
                      className={`flex items-center gap-1 text-[10px] cursor-pointer rounded-md px-1.5 py-0.5 transition-colors ${
                        !t.due_date
                          ? "text-gray-300 hover:text-blue-400 hover:bg-blue-50"
                          : isTaskOverdue(t.due_date, t.status)
                            ? "text-red-500 font-semibold bg-red-50"
                            : "text-gray-500 hover:bg-gray-100"
                      }`}
                    >
                      <Calendar className="w-3 h-3 flex-shrink-0" />
                      {t.due_date
                        ? new Date(t.due_date).toLocaleDateString("en-US",{month:"short",day:"numeric"})
                        : <span className="hidden group-hover/task:inline">Due</span>}
                      <input
                        type="date"
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                        value={t.due_date ?? ""}
                        onChange={e => handleDueDateChange(t.id, e.target.value)}
                      />
                    </label>
                  </div>

                  {/* Hover: delete + panels */}
                  <div className="flex items-center gap-0.5 opacity-0 group-hover/task:opacity-100 transition-opacity flex-shrink-0">
                    <button
                      onClick={() => handleDeleteTask(t.id)}
                      className="p-1 rounded-md text-gray-300 hover:text-red-500 hover:bg-red-50 transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <div className="w-px h-3.5 bg-gray-200 mx-0.5" />
                    <button
                      onClick={() => setActivePanel(p => p?.taskId===t.id&&p.tab==="comments"?null:{taskId:t.id,tab:"comments"})}
                      className={`p-1 rounded-md transition-colors ${activePanel?.taskId===t.id&&activePanel.tab==="comments"?"text-blue-600 bg-blue-50":"text-gray-300 hover:text-blue-500 hover:bg-blue-50"}`}
                      title="Comments"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setActivePanel(p => p?.taskId===t.id&&p.tab==="time"?null:{taskId:t.id,tab:"time"})}
                      className={`p-1 rounded-md transition-colors ${activePanel?.taskId===t.id&&activePanel.tab==="time"?"text-amber-600 bg-amber-50":"text-gray-300 hover:text-amber-500 hover:bg-amber-50"}`}
                      title="Time"
                    >
                      <TimerIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setActivePanel(p => p?.taskId===t.id&&p.tab==="files"?null:{taskId:t.id,tab:"files"})}
                      className={`p-1 rounded-md transition-colors ${activePanel?.taskId===t.id&&activePanel.tab==="files"?"text-purple-600 bg-purple-50":"text-gray-300 hover:text-purple-500 hover:bg-purple-50"}`}
                      title="Files"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Expandable detail panel */}
              {activePanel?.taskId === t.id && (
                <div className="border-t border-gray-100 bg-white px-5 py-3">
                  <div className="flex items-center gap-1 mb-3 border-b border-gray-100 pb-2">
                    {([
                      { tab:"comments" as const, icon:MessageSquare, label:"Comments" },
                      { tab:"time"     as const, icon:TimerIcon,     label:"Time"     },
                      { tab:"files"    as const, icon:Paperclip,     label:"Files"    },
                    ]).map(({ tab, icon: Icon, label }) => (
                      <button
                        key={tab}
                        onClick={() => setActivePanel({ taskId: t.id, tab })}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                          activePanel.tab===tab ? "bg-blue-50 text-blue-700" : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        <Icon className="w-3 h-3" /> {label}
                      </button>
                    ))}
                    <button onClick={() => setActivePanel(null)} className="ml-auto text-gray-300 hover:text-gray-500 p-0.5 rounded transition-colors">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {activePanel.tab==="comments" && <TaskCommentThread taskId={t.id} taskTitle={t.title} currentUserId={null} />}
                  {activePanel.tab==="time"     && <TimeTrackingWidget taskId={t.id} currentUserId={null} />}
                  {activePanel.tab==="files"    && <AttachmentZone taskId={t.id} currentUserId={null} compact />}
                </div>
              )}
            </React.Fragment>
          ))}

          {/* ── Add task ── */}
          {adding ? (
            <div className="px-4 py-3 bg-blue-50/60 border-t border-blue-100 space-y-2">
              <Input
                className="h-7 text-sm bg-white"
                placeholder="Task title *"
                autoFocus
                value={newTask.title}
                onChange={e => setNewTask(f => ({ ...f, title: e.target.value }))}
                onKeyDown={e => { if (e.key==="Enter") handleAdd(); if (e.key==="Escape") setAdding(false) }}
              />
              <div className="flex gap-2">
                <Select value={newTask.priority} onValueChange={v => setNewTask(f => ({ ...f, priority: v }))}>
                  <SelectTrigger className="h-7 text-xs flex-1 bg-white"><SelectValue/></SelectTrigger>
                  <SelectContent>
                    {PRIORITY_OPTS_INLINE.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={newTask.assignee_id||"unassigned"} onValueChange={v => setNewTask(f => ({ ...f, assignee_id: v==="unassigned"?"":v }))}>
                  <SelectTrigger className="h-7 text-xs flex-1 bg-white"><SelectValue placeholder="Assignee"/></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {users.map(u => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Input type="date" className="h-7 text-xs flex-1 bg-white" value={newTask.due_date} onChange={e => setNewTask(f => ({ ...f, due_date: e.target.value }))}/>
              </div>
              <div className="flex gap-1.5 justify-end">
                <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => { setAdding(false); setNewTask({ title:"", priority:"medium", assignee_id:"", due_date:"" }) }}>Cancel</Button>
                <Button size="sm" className="h-6 text-xs" onClick={handleAdd} disabled={saving||!newTask.title.trim()}>
                  {saving ? <Loader2 className="w-3 h-3 animate-spin"/> : "Add Task"}
                </Button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setAdding(true)}
              className="flex items-center gap-1.5 w-full pl-5 pr-4 py-2.5 text-xs text-gray-400 hover:text-blue-600 hover:bg-blue-50/50 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add task to <span className="font-semibold ml-0.5">{deliverable.name}</span>
            </button>
          )}
        </div>
      )}

      {/* ── Deliverable attachments ─────────────────────────────────────── */}
      {showDelAttachments && (
        <div className="border-t border-gray-100 bg-white px-5 py-3">
          <AttachmentZone deliverableId={deliverable.id} currentUserId={null} compact />
        </div>
      )}

      {/* ── Apply Template Dialog ───────────────────────────────────────── */}
      <Dialog open={applyTplOpen} onOpenChange={v => { if (!v) { setApplyTplOpen(false); setApplyTplId(null) } }}>
        <DialogContent className="max-w-3xl p-0 gap-0 overflow-hidden">
          {/* Header */}
          <div className="flex items-start justify-between px-5 py-4 border-b border-gray-100">
            <div>
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-500" /> Apply Deliverable Template
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">Applying to: <span className="font-medium text-gray-600">{deliverable.name}</span></p>
            </div>
          </div>

          <div className="flex min-h-[480px] max-h-[620px]">
            {/* ── Left: Template List ── */}
            <div className="w-[260px] flex-shrink-0 border-r border-gray-100 flex flex-col">
              {/* Search */}
              <div className="px-3 py-2.5 border-b border-gray-50">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400" />
                  <input
                    type="text" value={tplSearch} onChange={e => setTplSearch(e.target.value)}
                    placeholder="Search templates..."
                    className="w-full pl-7 pr-3 h-7 text-xs border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white"
                  />
                </div>
              </div>
              {/* List */}
              <div className="flex-1 overflow-y-auto py-1">
                {applyTplLoading ? (
                  <div className="flex items-center justify-center py-12 text-gray-300">
                    <Loader2 className="w-5 h-5 animate-spin" />
                  </div>
                ) : (() => {
                  const filtered = templates.filter(t =>
                    !tplSearch || t.name.toLowerCase().includes(tplSearch.toLowerCase()) ||
                    (t.description ?? "").toLowerCase().includes(tplSearch.toLowerCase()) ||
                    t.category.toLowerCase().includes(tplSearch.toLowerCase())
                  )
                  const same  = filtered.filter(t => t.category === deliverable.type)
                  const other = filtered.filter(t => t.category !== deliverable.type)
                  const CAT_COLOR: Record<string, string> = {
                    design:"bg-violet-100 text-violet-700", video:"bg-red-100 text-red-700",
                    post:"bg-blue-100 text-blue-700",       ads:"bg-amber-100 text-amber-700",
                    copy:"bg-green-100 text-green-700",     other:"bg-gray-100 text-gray-600",
                  }
                  const renderRow = (t: DeliverableTemplate) => {
                    const sel = applyTplId === t.id
                    const groupCount = t.groups.length
                    const taskCount  = t.groups.reduce((s, g) => s + g.tasks.length, 0)
                    return (
                      <button
                        key={t.id}
                        onClick={() => setApplyTplId(t.id)}
                        className={`w-full text-left px-3 py-2.5 border-l-2 transition-all ${
                          sel ? "border-blue-500 bg-blue-50" : "border-transparent hover:bg-gray-50"
                        }`}
                      >
                        <p className={`text-xs font-semibold leading-tight ${sel ? "text-blue-700" : "text-gray-800"}`}>{t.name}</p>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${CAT_COLOR[t.category] ?? "bg-gray-100 text-gray-500"}`}>
                            {t.category}
                          </span>
                          {groupCount > 0 && <span className="text-[9px] text-gray-400">{groupCount}g · {taskCount}t</span>}
                        </div>
                        {t.description && (
                          <p className="text-[10px] text-gray-400 mt-1 line-clamp-2 leading-relaxed">{t.description}</p>
                        )}
                      </button>
                    )
                  }
                  return (
                    <>
                      {same.map(renderRow)}
                      {same.length > 0 && other.length > 0 && (
                        <div className="px-3 py-1.5 text-[9px] text-gray-400 uppercase tracking-widest font-semibold">Other templates</div>
                      )}
                      {other.map(renderRow)}
                      {filtered.length === 0 && (
                        <p className="text-xs text-gray-400 text-center py-8">No templates found</p>
                      )}
                    </>
                  )
                })()}
              </div>
            </div>

            {/* ── Right: Template Preview + Config ── */}
            <div className="flex-1 flex flex-col overflow-hidden">
              {!selectedTpl ? (
                <div className="flex-1 flex items-center justify-center text-gray-300">
                  <div className="text-center">
                    <Layers className="w-10 h-10 mx-auto mb-2 opacity-30" />
                    <p className="text-sm">Select a template to preview</p>
                  </div>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto">
                  {/* Template title */}
                  <div className="flex items-start justify-between px-5 pt-4 pb-3 border-b border-gray-50">
                    <div>
                      <h3 className="text-sm font-bold text-gray-900">{selectedTpl.name}</h3>
                      {selectedTpl.description && (
                        <p className="text-xs text-gray-400 mt-0.5 leading-relaxed max-w-xs">{selectedTpl.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-gray-400 flex-shrink-0">
                      <span className="bg-gray-100 px-2 py-0.5 rounded font-medium">{selectedTpl.groups.length} groups</span>
                      <span className="bg-gray-100 px-2 py-0.5 rounded font-medium">{selectedTpl.groups.reduce((s,g)=>s+g.tasks.length,0)} tasks</span>
                    </div>
                  </div>

                  {/* Existing tasks warning */}
                  {localTasks.length > 0 && (
                    <div className="mx-5 mt-3 flex items-start gap-1.5 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-700">
                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                      <span>This deliverable already has {localTasks.length} task{localTasks.length !== 1 ? "s" : ""}. Template tasks will be added on top.</span>
                    </div>
                  )}

                  {/* Default assignment */}
                  <div className="mx-5 mt-4 mb-3 bg-gray-50 rounded-xl border border-gray-200 px-4 py-3">
                    <div className="flex items-center gap-1.5 mb-3">
                      <User className="w-3.5 h-3.5 text-blue-500" />
                      <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Default Assignment</span>
                      <span className="text-[10px] text-gray-400">— applies to all tasks unless overridden per group</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] text-gray-500 mb-1 block font-medium">Assign to</label>
                        <Select value={tplDefaultAssignee || "__none__"} onValueChange={v => setTplDefaultAssignee(v === "__none__" ? "" : v)}>
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue placeholder="— Unassigned —" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">— Unassigned —</SelectItem>
                            {users.map(u => (
                              <SelectItem key={u.id} value={String(u.id)}>
                                <span className="flex items-center gap-2">
                                  <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold text-white flex-shrink-0 ${colorFor(u.name)}`}>{initials(u.name)}</span>
                                  {u.name}
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <label className="text-[10px] text-gray-500 mb-1 block font-medium">Due date</label>
                        <input
                          type="date" value={tplDefaultDue} onChange={e => setTplDefaultDue(e.target.value)}
                          className="w-full h-8 text-xs border border-gray-200 rounded-lg px-2.5 focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Task groups preview */}
                  {selectedTpl.groups.length > 0 && (
                    <div className="px-5 pb-4">
                      <div className="flex items-center gap-1.5 mb-2">
                        <Layers className="w-3 h-3 text-gray-400" />
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Task Groups Preview</span>
                        <span className="text-[10px] text-gray-400">— optionally override assignment per group</span>
                      </div>
                      <div className="space-y-2">
                        {selectedTpl.groups.map((g, gi) => {
                          const ov = tplGroupOverrides[gi] ?? { assignee_id: "", due_date: "" }
                          const setOv = (k: "assignee_id" | "due_date", v: string) =>
                            setTplGroupOverrides(prev => ({ ...prev, [gi]: { ...ov, [k]: v } }))
                          return (
                            <div key={g.id} className="border border-gray-200 rounded-xl overflow-hidden">
                              <button
                                type="button"
                                className="w-full flex items-center justify-between px-3 py-2 bg-gray-50 hover:bg-gray-100 transition-colors"
                              >
                                <div className="flex items-center gap-2">
                                  <ChevronRight className="w-3 h-3 text-gray-400" />
                                  <span className="text-xs font-semibold text-gray-700">{g.name}</span>
                                </div>
                                <span className="text-[10px] text-gray-400">{g.tasks.length} task{g.tasks.length !== 1 ? "s" : ""}</span>
                              </button>
                              <div className="px-3 py-2.5 bg-white border-t border-gray-100">
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <label className="text-[9px] text-gray-400 mb-1 block uppercase tracking-wide">Override: Assignee</label>
                                    <Select value={ov.assignee_id || "__default__"} onValueChange={v => setOv("assignee_id", v === "__default__" ? "" : v)}>
                                      <SelectTrigger className="h-7 text-xs">
                                        <SelectValue placeholder="Default (unassigned)" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="__default__">
                                          {tplDefaultAssignee
                                            ? `Default (${users.find(u => u.id === Number(tplDefaultAssignee))?.name ?? "assigned"})`
                                            : "Default (unassigned)"}
                                        </SelectItem>
                                        {users.map(u => (
                                          <SelectItem key={u.id} value={String(u.id)}>
                                            <span className="flex items-center gap-2">
                                              <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold text-white flex-shrink-0 ${colorFor(u.name)}`}>{initials(u.name)}</span>
                                              {u.name}
                                            </span>
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  <div>
                                    <label className="text-[9px] text-gray-400 mb-1 block uppercase tracking-wide">Override: Due date</label>
                                    <input
                                      type="date" value={ov.due_date} onChange={e => setOv("due_date", e.target.value)}
                                      className="w-full h-7 text-xs border border-gray-200 rounded-lg px-2 focus:border-blue-400 focus:ring-1 focus:ring-blue-100 outline-none"
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100 bg-gray-50/60">
            <p className="text-xs text-gray-400">
              {selectedTpl ? (
                <>Will create <span className="font-semibold text-gray-700">{selectedTpl.groups.length} groups</span> and <span className="font-semibold text-gray-700">{selectedTpl.groups.reduce((s,g)=>s+g.tasks.length,0)} tasks</span></>
              ) : "Select a template to continue"}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => { setApplyTplOpen(false); setApplyTplId(null) }}>Cancel</Button>
              <Button
                size="sm"
                disabled={!applyTplId || applyTplSaving}
                onClick={handleApplyTemplate}
                className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5"
              >
                {applyTplSaving
                  ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Applying…</>
                  : <><Layers className="w-3.5 h-3.5" />Apply Template</>}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <CompleteOverdueDeliverableModal
        open={showOverdueModal}
        deliverable={deliverable}
        onClose={() => setShowOverdueModal(false)}
        onConfirm={handleCompleteOverdue}
      />
    </div>
  )
}

// ─── Deliverable Detail Slide-Over ───────────────────────────────────────────

function DeliverableDetailPanel({
  deliverable, users, onClose, onDeliverableStatusChange,
}: {
  deliverable: ProdDeliverable
  users: { id: number; name: string }[]
  onClose: () => void
  onDeliverableStatusChange?: (status: string) => void
}) {
  const [status,       setStatus]       = useState<DeliverableStatus>(deliverable.status)
  const [assignedTo,   setAssignedTo]   = useState(deliverable.assigned_to)
  const [assignedTeam, setAssignedTeam] = useState(deliverable.assigned_team)
  const [localTasks,   setLocalTasks]   = useState<ProdTask[]>(deliverable.tasks ?? [])
  const [notes,        setNotes]        = useState(deliverable.notes ?? "")
  const [savingNotes,  setSavingNotes]  = useState(false)
  const [activeTab,    setActiveTab]    = useState<"tasks" | "notes" | "files">("tasks")
  const [addingTask,   setAddingTask]   = useState(false)
  const [newTaskTitle, setNewTaskTitle] = useState("")
  const [savingTask,   setSavingTask]   = useState(false)
  const [showOverdueModal, setShowOverdueModal] = useState(false)

  useEffect(() => {
    setStatus(deliverable.status)
    setAssignedTo(deliverable.assigned_to)
    setAssignedTeam(deliverable.assigned_team)
    setLocalTasks(deliverable.tasks ?? [])
    setNotes(deliverable.notes ?? "")
  }, [deliverable.id])

  const handleStatusChange = async (s: string) => {
    const isPastDue = deliverable.due_date && new Date(deliverable.due_date).getTime() < new Date().setHours(0,0,0,0) && deliverable.status !== "done" && deliverable.status !== "cancelled"
    if ((s === "done" || s === "completed") && isPastDue) {
      setShowOverdueModal(true)
      return
    }
    setStatus(s as DeliverableStatus)
    onDeliverableStatusChange?.(s)
    try {
      await productionApi.updateDeliverable(deliverable.id, { status: s as any })
    } catch {
      setStatus(deliverable.status)
      onDeliverableStatusChange?.(deliverable.status)
    }
  }

  const handleAssign = async (userId: string) => {
    const user = userId && userId !== "__none__" ? users.find(u => u.id === Number(userId)) : null
    setAssignedTo(user?.id ?? null)
    setAssignedTeam(user?.name ?? null)
    try {
      await productionApi.updateDeliverable(deliverable.id, {
        assigned_to: user?.id ?? null,
        assigned_team: user?.name ?? null,
      } as any)
    } catch {}
  }

  const handleSaveNotes = async () => {
    setSavingNotes(true)
    try { await productionApi.updateDeliverable(deliverable.id, { notes } as any) }
    finally { setSavingNotes(false) }
  }

  const handleTaskStatus = async (taskId: number, newStatus: string) => {
    const prev = localTasks
    setLocalTasks(p => p.map(t => t.id === taskId ? { ...t, status: newStatus as TaskStatus } : t))
    try {
      await productionApi.updateTask(taskId, { status: newStatus as any })
      const updated = prev.map(t => t.id === taskId ? { ...t, status: newStatus } : t)
      const active  = updated.filter(t => normalizeTaskStatus(t.status) !== "cancelled")
      if (active.length > 0 && active.every(t => normalizeTaskStatus(t.status) === "completed") && normalizeDeliverableStatus(status) !== "completed") {
        await productionApi.updateDeliverable(deliverable.id, { status: "done" })
        setStatus("done"); onDeliverableStatusChange?.("done")
      }
    } catch { setLocalTasks(prev) }
  }

  const handleAddTask = async () => {
    if (!newTaskTitle.trim()) return
    setSavingTask(true)
    try {
      const res = await productionApi.createTask(deliverable.id, {
        title: newTaskTitle.trim(), priority: "medium",
        type: deliverable.type, status: "pending",
      })
      const created = (res as any)?.data ?? (res as any)
      if (created?.id) { setLocalTasks(p => [...p, created]); setNewTaskTitle(""); setAddingTask(false) }
    } finally { setSavingTask(false) }
  }

  const TYPE_BG: Record<string, string> = {
    design: "bg-violet-50 text-violet-700 ring-1 ring-violet-200",
    video:  "bg-red-50    text-red-700    ring-1 ring-red-200",
    post:   "bg-blue-50   text-blue-700   ring-1 ring-blue-200",
    ads:    "bg-amber-50  text-amber-700  ring-1 ring-amber-200",
    copy:   "bg-green-50  text-green-700  ring-1 ring-green-200",
    other:  "bg-gray-100  text-gray-600   ring-1 ring-gray-200",
  }
  const TYPE_ACCENT: Record<string, string> = {
    design: "bg-violet-500", video: "bg-red-500",  post: "bg-blue-500",
    ads: "bg-amber-500",     copy: "bg-green-500", other: "bg-gray-400",
  }
  const SP: Record<string, { pill: string; dot: string }> = {
    pending:     { pill: "bg-slate-100  text-slate-600  ring-1 ring-slate-200",     dot: "bg-slate-400"   },
    in_progress: { pill: "bg-blue-50   text-blue-700   ring-1 ring-blue-200",      dot: "bg-blue-500"    },
    review:      { pill: "bg-amber-50  text-amber-700  ring-1 ring-amber-200",     dot: "bg-amber-400"   },
    done:        { pill: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200", dot: "bg-emerald-500" },
    cancelled:   { pill: "bg-red-50    text-red-500    ring-1 ring-red-200",       dot: "bg-red-400"     },
  }

  const sp          = SP[status] ?? SP.pending
  const isOverdue   = isDeliverableOverdue(deliverable.due_date, status)
  const activeTasks = localTasks.filter(t => normalizeTaskStatus(t.status) !== "cancelled")
  const doneTasks   = localTasks.filter(t => normalizeTaskStatus(t.status) === "completed").length
  const taskPct     = activeTasks.length > 0 ? Math.round((doneTasks / activeTasks.length) * 100) : 0
  const allDone     = activeTasks.length > 0 && doneTasks === activeTasks.length

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/20 z-40" onClick={onClose} />

      {/* Panel */}
      <div className="fixed right-0 top-0 h-full w-[500px] bg-white shadow-2xl z-50 flex flex-col overflow-hidden border-l border-gray-200">

        {/* Top colour bar */}
        <div className={`h-1 flex-shrink-0 ${TYPE_ACCENT[deliverable.type] ?? "bg-gray-400"}`} />

        {/* ── Header ── */}
        <div className="flex items-start gap-3 px-5 py-4 border-b border-gray-100 flex-shrink-0">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${TYPE_BG[deliverable.type] ?? "bg-gray-100 text-gray-500"}`}>
                {deliverable.type}
              </span>
              {deliverable.period_month && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500 font-medium">{deliverable.period_month}</span>
              )}
              {deliverable.requested_by === "client" && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-teal-50 text-teal-600 font-semibold ring-1 ring-teal-200">Client</span>
              )}
              {deliverable.is_carry_over && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-purple-50 text-purple-500 font-semibold ring-1 ring-purple-200">Carry-over</span>
              )}
              {deliverable.is_extra && (
                <span className="flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded-full bg-red-50 text-red-500 font-semibold ring-1 ring-red-200">
                  <Zap className="w-2.5 h-2.5" />
                  Extra{deliverable.extra_charge ? ` +$${Number(deliverable.extra_charge).toFixed(0)}` : ""}
                </span>
              )}
              {(deliverable.is_completed_late || (status === "done" && deliverable.overdue_reason)) && (
                <span
                  className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300"
                  title={deliverable.overdue_reason ? `Completed late: ${deliverable.overdue_reason}` : "Completed after original due date"}
                >
                  Completed Late
                </span>
              )}
            </div>
            <h2 className="text-base font-bold text-gray-900 leading-tight">{deliverable.name}</h2>
            {deliverable.template_name && (
              <p className="text-[11px] text-gray-400 mt-0.5">Template: {deliverable.template_name}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="flex-shrink-0 p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors mt-0.5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── Meta row ── */}
        <div className="flex items-center gap-2 px-5 py-2.5 border-b border-gray-100 flex-shrink-0 flex-wrap bg-gray-50/60">
          {/* Status */}
          <Select value={status} onValueChange={handleStatusChange}>
            <SelectTrigger className={`h-7 text-[11px] border-0 shadow-none w-auto px-2.5 py-0 rounded-full font-semibold gap-1.5 ${sp.pill}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${sp.dot}`} />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[
                { value: "pending",     label: "Pending"     },
                { value: "in_progress", label: "In Progress" },
                { value: "review",      label: "Review"      },
                { value: "done",        label: "Done"        },
                { value: "cancelled",   label: "Cancelled"   },
              ].map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>

          <span className="w-px h-4 bg-gray-200" />

          {/* Due date */}
          <span className={`flex items-center gap-1 text-[11px] font-medium ${isOverdue ? "text-red-500" : "text-gray-500"}`}>
            <Calendar className="w-3 h-3" />
            {deliverable.due_date
              ? new Date(deliverable.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
              : "No due date"}
          </span>

          <span className="w-px h-4 bg-gray-200" />

          {/* Assignee */}
          <Select value={assignedTo ? String(assignedTo) : "__none__"} onValueChange={handleAssign}>
            <SelectTrigger className="h-7 text-[11px] border-0 shadow-none bg-transparent p-0 w-auto">
              {assignedTeam ? (
                <span className="flex items-center gap-1.5">
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white ${colorFor(assignedTeam)}`}>
                    {initials(assignedTeam)}
                  </span>
                  <span className="text-gray-600 max-w-[100px] truncate">{assignedTeam}</span>
                </span>
              ) : (
                <span className="flex items-center gap-1 text-gray-400">
                  <User className="w-3.5 h-3.5" />
                  <span>Assign</span>
                </span>
              )}
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">— Unassigned —</SelectItem>
              {users.map(u => (
                <SelectItem key={u.id} value={String(u.id)}>
                  <span className="flex items-center gap-2">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white ${colorFor(u.name)}`}>
                      {initials(u.name)}
                    </span>
                    {u.name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <span className="w-px h-4 bg-gray-200" />

          {/* Quota */}
          <span className="flex items-center gap-1 text-[11px] text-gray-500">
            <Coins className="w-3 h-3" />
            {deliverable.quota_consumed} unit{deliverable.quota_consumed !== 1 ? "s" : ""}
          </span>
        </div>

        {/* ── Progress bar ── */}
        {activeTasks.length > 0 && (
          <div className="px-5 py-2.5 border-b border-gray-50 flex-shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${allDone ? "bg-emerald-500" : "bg-blue-500"}`}
                  style={{ width: `${taskPct}%` }}
                />
              </div>
              <span className="text-[11px] text-gray-400 tabular-nums flex-shrink-0">
                {doneTasks}/{activeTasks.length} done · {taskPct}%
              </span>
            </div>
          </div>
        )}

        {/* ── Tabs ── */}
        <div className="flex items-center px-5 border-b border-gray-100 flex-shrink-0">
          {(["tasks", "notes", "files"] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-1 py-2.5 mr-5 text-xs font-semibold border-b-2 -mb-px transition-colors ${
                activeTab === tab
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-gray-400 hover:text-gray-700"
              }`}
            >
              {tab === "tasks" ? `Tasks (${localTasks.length})` : tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {/* ── Scrollable body ── */}
        <div className="flex-1 overflow-y-auto">

          {/* Tasks tab */}
          {activeTab === "tasks" && (
            <div className="px-5 py-4">
              {localTasks.length === 0 ? (
                <div className="text-center py-10 text-gray-300">
                  <ListChecks className="w-8 h-8 mx-auto mb-2" />
                  <p className="text-sm text-gray-400">No tasks yet</p>
                </div>
              ) : (
                <div className="space-y-0.5">
                  {localTasks.map(t => {
                    const ts     = TASK_STATUS[t.status] ?? TASK_STATUS.pending
                    const isDone = normalizeTaskStatus(t.status) === "completed"
                    return (
                      <div key={t.id} className="flex items-start gap-2.5 px-2 py-2.5 rounded-lg hover:bg-gray-50 transition-colors">
                        {/* Priority stripe */}
                        <div className={`w-0.5 flex-shrink-0 self-stretch rounded-full ${
                          t.priority === "urgent" ? "bg-red-500"
                          : t.priority === "high"   ? "bg-orange-400"
                          : t.priority === "medium" ? "bg-yellow-400"
                          : "bg-slate-200"
                        }`} />
                        {/* Checkbox */}
                        <button
                          onClick={() => handleTaskStatus(t.id, isDone ? "pending" : "done")}
                          className={`flex-shrink-0 w-4 h-4 rounded border mt-0.5 flex items-center justify-center transition-all ${
                            isDone ? "bg-emerald-500 border-emerald-500" : "border-gray-300 hover:border-blue-400"
                          }`}
                        >
                          {isDone && <Check className="w-2.5 h-2.5 text-white" />}
                        </button>
                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm leading-snug ${isDone ? "line-through text-gray-400" : "text-gray-800"}`}>
                            {t.title}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="flex items-center gap-1 text-[10px]">
                              <span className={`w-1.5 h-1.5 rounded-full ${ts.dot}`} />
                              <span className="text-gray-400">{ts.label}</span>
                            </span>
                            {t.due_date && (
                              <span className="text-[10px] text-gray-400 flex items-center gap-0.5">
                                <Calendar className="w-2.5 h-2.5" />{fmtDate(t.due_date)}
                              </span>
                            )}
                            {(t.assignees ?? []).length > 0 && (
                              <span className="flex items-center gap-0.5">
                                {(t.assignees ?? []).slice(0, 2).map(a => (
                                  <span key={a.id} className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold text-white ${colorFor(a.name)}`}>
                                    {initials(a.name)}
                                  </span>
                                ))}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Add task */}
              <div className="mt-3 pt-3 border-t border-gray-50">
                {addingTask ? (
                  <div className="flex items-center gap-2">
                    <input
                      autoFocus type="text" value={newTaskTitle}
                      onChange={e => setNewTaskTitle(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === "Enter")  handleAddTask()
                        if (e.key === "Escape") { setAddingTask(false); setNewTaskTitle("") }
                      }}
                      placeholder="Task title…"
                      className="flex-1 h-8 text-sm border border-gray-200 rounded-lg px-2.5 focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none"
                    />
                    <button
                      onClick={handleAddTask}
                      disabled={savingTask || !newTaskTitle.trim()}
                      className="h-8 px-3 bg-blue-600 text-white text-xs rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium transition-colors"
                    >
                      {savingTask ? "…" : "Add"}
                    </button>
                    <button onClick={() => { setAddingTask(false); setNewTaskTitle("") }} className="text-gray-400 hover:text-gray-600">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setAddingTask(true)}
                    className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-blue-600 transition-colors py-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add task
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Notes tab */}
          {activeTab === "notes" && (
            <div className="px-5 py-4">
              <textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                rows={10}
                placeholder="Add notes about this deliverable…"
                className="w-full text-sm border border-gray-200 rounded-xl p-3 resize-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none text-gray-700 leading-relaxed"
              />
              <div className="flex justify-end mt-2">
                <button
                  onClick={handleSaveNotes}
                  disabled={savingNotes || notes === (deliverable.notes ?? "")}
                  className="h-8 px-4 bg-blue-600 text-white text-xs rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium transition-colors"
                >
                  {savingNotes ? "Saving…" : "Save Notes"}
                </button>
              </div>
            </div>
          )}

          {/* Files tab */}
          {activeTab === "files" && (
            <div className="px-5 py-4">
              <AttachmentZone deliverableId={deliverable.id} currentUserId={null} compact />
            </div>
          )}

        </div>
      </div>

      <CompleteOverdueDeliverableModal
        open={showOverdueModal}
        deliverable={deliverable}
        onClose={() => setShowOverdueModal(false)}
        onConfirm={async (reason) => {
          setStatus("done")
          onDeliverableStatusChange?.("done")
          try {
            await productionApi.updateDeliverable(deliverable.id, { status: "done" as any, overdue_reason: reason } as any)
            setShowOverdueModal(false)
          } catch {
            setStatus(deliverable.status)
            onDeliverableStatusChange?.(deliverable.status)
          }
        }}
      />
    </>
  )
}

// ─── Deliverable Board ────────────────────────────────────────────────────────

function DeliverableBoard({
  bundle, users, loading, onRefresh,
}: {
  bundle: ProductionBundle | null
  users: { id: number; name: string }[]
  loading: boolean
  onRefresh: () => void
}) {
  const [showAddDel,        setShowAddDel]        = useState(false)
  const [detailDeliverable, setDetailDeliverable] = useState<ProdDeliverable | null>(null)
  const [localDeliverables, setLocalDeliverables] = useState<ProdDeliverable[]>([])
  const [delSearch,         setDelSearch]         = useState("")
  const [delStatusFilter,   setDelStatusFilter]   = useState("all")
  const [delTypeFilter,     setDelTypeFilter]     = useState("all")

  // Sync from bundle only on initial load or when bundle id changes
  useEffect(() => {
    if (bundle?.deliverables) setLocalDeliverables(bundle.deliverables)
  }, [bundle?.id, bundle?.deliverables])

  const handleDeliverableAdded = (created?: ProdDeliverable) => {
    setShowAddDel(false)
    if (created?.id) {
      setLocalDeliverables(prev => [...prev, { ...created, tasks: created.tasks ?? [] }])
    } else {
      onRefresh()
    }
  }

  const handleDeliverableStatusChange = (id: number, status: string) => {
    setLocalDeliverables(prev => prev.map(d => d.id === id ? { ...d, status: status as any } : d))
  }

  const handleDeliverableDeleted = (id: number) => {
    setLocalDeliverables(prev => prev.filter(d => d.id !== id))
  }

  if (loading) {
    return (
      <div className="mx-5 mb-5 bg-white border border-gray-200 rounded-xl flex items-center justify-center h-32">
        <Loader2 className="w-5 h-5 animate-spin text-gray-300"/>
      </div>
    )
  }

  if (!bundle) {
    return (
      <div className="mx-5 mb-5 bg-white border border-gray-200 rounded-xl py-12 text-center">
        <Layers className="w-8 h-8 text-gray-200 mx-auto mb-2"/>
        <p className="text-sm text-gray-400">Select a contract to see deliverables &amp; tasks</p>
      </div>
    )
  }

  const deliverables = localDeliverables
  const delTypeOptions = [...new Set(deliverables.map(d => normalizeDeliverableType(d.type)).filter(Boolean))].sort()
  const filteredDeliverables = deliverables.filter(d => {
    const q = delSearch.toLowerCase().trim()
    const numericToken = q.replace(/^#/, "")
    const isNumericToken = /^\d+$/.test(numericToken)
    const matchByNumber = isNumericToken && (
      d.id.toString().includes(numericToken) ||
      (d.request_ids ?? []).some((rid) => rid.toString().includes(numericToken))
    )
    const matchSearch = !q || (isNumericToken ? matchByNumber : d.name.toLowerCase().includes(q))
    const matchStatus = delStatusFilter === "all" || normalizeDeliverableStatus(d.status) === delStatusFilter
    const matchType   = delTypeFilter   === "all" || normalizeDeliverableType(d.type) === normalizeDeliverableType(delTypeFilter)
    return matchSearch && matchStatus && matchType
  })

  const sortedDeliverables = useMemo(() => {
    return [...filteredDeliverables].sort((a, b) => {
      const getScore = (d: ProdDeliverable) => {
        const isComplete = ["completed", "done", "cancelled"].includes(normalizeDeliverableStatus(d.status))
        const isAssigned = !!(d.assigned_to || d.assigned_team)
        if (!isComplete && !isAssigned) return 0
        if (!isComplete && isAssigned)  return 1
        if (isComplete && !isAssigned)  return 2
        return 3
      }
      const scoreA = getScore(a)
      const scoreB = getScore(b)
      if (scoreA !== scoreB) return scoreA - scoreB
      return b.id - a.id
    })
  }, [filteredDeliverables])

  return (
    <div className="mx-5 mb-5 space-y-0">
      {/* Section header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-gray-400"/>
          <span className="text-sm font-semibold text-gray-700">Deliverables &amp; Tasks</span>
          <span className="text-[11px] bg-gray-100 text-gray-500 px-1.5 rounded-full">{deliverables.length}</span>
        </div>
        <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => setShowAddDel(true)}>
          <Plus className="w-3 h-3"/> Add Deliverable
        </Button>
      </div>

      {/* Search & Filter bar */}
      {deliverables.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap mb-3">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
            <input
              value={delSearch}
              onChange={e => setDelSearch(e.target.value)}
              placeholder="Search deliverables or #ID…"
              className="w-full h-8 pl-8 pr-3 text-sm border border-gray-200 rounded-lg focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none bg-white"
            />
          </div>
          <Select value={delStatusFilter} onValueChange={setDelStatusFilter}>
            <SelectTrigger className="h-8 text-sm w-36">
              <SelectValue placeholder="Status: All" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Status: All</SelectItem>
              {["pending","in_progress","review","done","cancelled"].map(s => (
                <SelectItem key={s} value={s} className="capitalize">{s.replace("_"," ")}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={delTypeFilter} onValueChange={setDelTypeFilter}>
            <SelectTrigger className="h-8 text-sm w-32">
              <SelectValue placeholder="Type: All" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Type: All</SelectItem>
              {delTypeOptions.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
            </SelectContent>
          </Select>
          {(delSearch || delStatusFilter !== "all" || delTypeFilter !== "all") && (
            <button onClick={() => { setDelSearch(""); setDelStatusFilter("all"); setDelTypeFilter("all") }} className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1">
              <X className="w-3 h-3" /> Clear
            </button>
          )}
        </div>
      )}

      {deliverables.length === 0 ? (
        <div className="bg-white border-2 border-dashed border-gray-200 rounded-xl py-12 text-center">
          <Layers className="w-8 h-8 text-gray-200 mx-auto mb-2"/>
          <p className="text-sm text-gray-400 mb-1">No deliverables yet</p>
          <p className="text-xs text-gray-400">Add a deliverable to start tracking tasks for this contract</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => setShowAddDel(true)}>
            <Plus className="w-3.5 h-3.5 mr-1.5"/> Add Deliverable
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedDeliverables.length === 0 ? (
            <div className="bg-white border border-gray-100 rounded-xl py-10 text-center text-sm text-gray-400">
              No deliverables match your filters.
            </div>
          ) : sortedDeliverables.map(d => (
            <DeliverableRow
              key={d.id}
              deliverable={d}
              users={users}
              bundle={bundle}
              onTaskAdded={() => {}}
              onTaskUpdated={() => {}}
              onTaskDeleted={() => {}}
              onDeliverableChanged={onRefresh}
              onDeliverableStatusChange={status => handleDeliverableStatusChange(d.id, status)}
              onDeliverableDeleted={() => handleDeliverableDeleted(d.id)}
              onOpenDetail={() => setDetailDeliverable(d)}
            />
          ))}
        </div>
      )}

      <AddDeliverableDialog
        mode="add"
        open={showAddDel}
        contractId={bundle.id}
        onClose={() => setShowAddDel(false)}
        onCreated={handleDeliverableAdded}
      />

      {detailDeliverable && (
        <DeliverableDetailPanel
          key={detailDeliverable.id}
          deliverable={localDeliverables.find(d => d.id === detailDeliverable.id) ?? detailDeliverable}
          users={users}
          onClose={() => setDetailDeliverable(null)}
          onDeliverableStatusChange={status => handleDeliverableStatusChange(detailDeliverable.id, status)}
        />
      )}
    </div>
  )
}

// ─── Dashboard Deliverable Row (Overview) ────────────────────────────────────

function DashboardDeliverableRow({ deliverable }: { deliverable: ProdDeliverable }) {
  const [expanded, setExpanded] = useState(false)

  const tasks       = deliverable.tasks ?? []
  const activeTasks = tasks.filter(t => normalizeTaskStatus(t.status) !== "cancelled")
  const doneTasks   = tasks.filter(t => normalizeTaskStatus(t.status) === "completed").length
  const taskPct     = activeTasks.length > 0 ? Math.round((doneTasks / activeTasks.length) * 100) : 0
  const allDone     = activeTasks.length > 0 && doneTasks === activeTasks.length
  const isOverdue   = isPastDueDate(deliverable.due_date)
    && normalizeDeliverableStatus(deliverable.status) !== "completed" && normalizeDeliverableStatus(deliverable.status) !== "cancelled"

  const PRIORITY_RANK: Record<string,number> = { urgent:3, high:2, medium:1, low:0 }
  const nonDone = activeTasks.filter(t => normalizeTaskStatus(t.status) !== "completed")
  const topPriority = nonDone.length > 0
    ? nonDone.reduce((best, t) =>
        (PRIORITY_RANK[t.priority] ?? 0) > (PRIORITY_RANK[best.priority] ?? 0) ? t : best,
        nonDone[0]
      ).priority
    : null
  const ageSource = deliverable.request_date ?? deliverable.assigned_at
  const ageDays = ageSource
    ? Math.floor((Date.now() - new Date(ageSource).getTime()) / 86_400_000)
    : null
  const ageLabel = ageDays == null ? null
    : ageDays < 1 ? "today"
    : ageDays < 7 ? `${ageDays}d`
    : ageDays < 30 ? `${Math.floor(ageDays / 7)}w`
    : `${Math.floor(ageDays / 30)}mo`

  const DSTATUS_DOT: Record<string, string> = {
    pending: "bg-gray-400", in_progress: "bg-blue-500",
    review: "bg-amber-400", done: "bg-emerald-500", cancelled: "bg-red-400",
  }
  const DSTATUS_BADGE: Record<string, string> = {
    pending: "bg-gray-100 text-gray-500", in_progress: "bg-blue-100 text-blue-700",
    review: "bg-amber-100 text-amber-700", done: "bg-emerald-100 text-emerald-700",
    cancelled: "bg-red-50 text-red-400",
  }
  const TASK_STATUS_COLOR: Record<string, string> = {
    pending: "text-gray-500", in_progress: "text-blue-600",
    review: "text-amber-600", done: "text-emerald-600", cancelled: "text-gray-300",
  }

  return (
    <div>
      {/* Deliverable row */}
      <div
        className="flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50/60 transition-colors cursor-pointer"
        onClick={() => tasks.length > 0 && setExpanded(v => !v)}
      >
        {/* Expand toggle */}
        <button className={`text-gray-300 flex-shrink-0 ${tasks.length === 0 ? "invisible" : ""}`}>
          {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
        </button>

        {/* Status dot */}
        <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${DSTATUS_DOT[deliverable.status] ?? "bg-gray-300"}`} />

        {/* Type badge */}
        <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wide flex-shrink-0 ${TYPE_BADGE[deliverable.type] ?? "bg-gray-100 text-gray-500"}`}>
          {deliverable.type}
        </span>

        {/* Name */}
        <span className="flex-1 text-[12px] font-semibold text-gray-800 truncate min-w-0">{deliverable.name}</span>

        {/* Assignee */}
        {deliverable.assigned_team && (
          <span className="flex items-center gap-1 flex-shrink-0">
            <span className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[8px] font-bold text-white flex-shrink-0 ${colorFor(deliverable.assigned_team)}`}>
              {initials(deliverable.assigned_team)}
            </span>
            <span className="text-[10px] text-gray-500 hidden lg:block max-w-[72px] truncate">{deliverable.assigned_team}</span>
          </span>
        )}

        {/* Priority dot */}
        {topPriority && !allDone && (
          <span className={`hidden sm:flex items-center gap-1 text-[10px] font-semibold flex-shrink-0 ${PRIORITY[topPriority]?.text ?? "text-gray-400"}`}>
            <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${PRIORITY[topPriority]?.dot ?? "bg-gray-300"}`} />
            {topPriority.charAt(0).toUpperCase() + topPriority.slice(1)}
          </span>
        )}

        {/* Age badge */}
        {ageLabel && !allDone && (
          <span className="hidden lg:block text-[10px] text-gray-300 flex-shrink-0">{ageLabel} open</span>
        )}

        {/* Task progress pill */}
        {tasks.length > 0 ? (
          <span className={`flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full font-semibold flex-shrink-0 ${
            allDone ? "bg-emerald-50 text-emerald-700" : "bg-blue-50 text-blue-600"
          }`}>
            {allDone && <Check className="w-2 h-2" />}
            {doneTasks}/{activeTasks.length}
            <span className="font-normal opacity-60">{taskPct}%</span>
          </span>
        ) : (
          <span className="text-[10px] text-gray-300 flex-shrink-0">No tasks</span>
        )}

        {/* Status badge */}
        <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold flex-shrink-0 ${DSTATUS_BADGE[deliverable.status] ?? "bg-gray-100 text-gray-500"}`}>
          {deliverable.status.replace("_", " ")}
        </span>

        {/* Due date */}
        <span className={`flex items-center gap-0.5 text-[10px] flex-shrink-0 ${
          isOverdue ? "text-red-500 font-semibold" : "text-gray-400"
        }`}>
          <Calendar className="w-2.5 h-2.5" />
          {fmtDate(deliverable.due_date)}
        </span>
      </div>

      {/* Progress bar */}
      {tasks.length > 0 && (
        <div className="h-0.5 w-full bg-gray-100 overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${allDone ? "bg-emerald-500" : taskPct > 0 ? "bg-blue-500" : "bg-gray-200"}`}
            style={{ width: `${taskPct}%` }}
          />
        </div>
      )}

      {/* Expanded task list */}
      {expanded && tasks.length > 0 && (
        <div className="bg-gray-50/60 border-t border-gray-100 divide-y divide-gray-100/60">
          {tasks.map(t => {
            const assignee = (t.assignees ?? [])[0] ?? (t.assignee_name ? { name: t.assignee_name, id: t.assignee_id ?? 0 } : null)
            const taskOverdue = isTaskOverdue(t.due_date, t.status)
            return (
              <div key={t.id} className="flex items-center gap-1.5 px-7 py-1">
                <span className={`w-3 h-3 rounded border-2 flex-shrink-0 flex items-center justify-center ${
                  normalizeTaskStatus(t.status) === "completed" ? "bg-emerald-500 border-emerald-500" : "border-gray-300"
                }`}>
                  {normalizeTaskStatus(t.status) === "completed" && <Check className="w-1.5 h-1.5 text-white" />}
                </span>

                {t.task_group_name && (
                  <span className="text-[9px] px-1 py-0.5 rounded-full bg-indigo-50 text-indigo-500 font-semibold whitespace-nowrap flex-shrink-0 max-w-[60px] truncate">
                    {t.task_group_name}
                  </span>
                )}

                <span className={`flex-1 text-[11px] font-medium min-w-0 truncate ${
                  normalizeTaskStatus(t.status) === "completed" ? "line-through text-gray-400"
                  : normalizeTaskStatus(t.status) === "cancelled" ? "text-gray-300"
                  : "text-gray-700"
                }`}>{t.title}</span>

                <span className={`text-[9px] font-semibold flex-shrink-0 ${TASK_STATUS_COLOR[t.status] ?? "text-gray-400"}`}>
                  {t.status.replace("_", " ")}
                </span>
                <span className={`text-[9px] flex-shrink-0 hidden sm:block ${PRIORITY[t.priority]?.text ?? "text-gray-400"}`}>
                  {t.priority}
                </span>
                {assignee && (
                  <span title={assignee.name} className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[7px] font-bold text-white flex-shrink-0 ${colorFor(assignee.name)}`}>
                    {initials(assignee.name)}
                  </span>
                )}
                {t.due_date && (
                  <span className={`text-[9px] flex-shrink-0 ${taskOverdue ? "text-red-500 font-semibold" : "text-gray-400"}`}>
                    {new Date(t.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ─── Contract Dashboard (Overview Tab) ───────────────────────────────────────

function ContractDashboard({
  bundle, loading, onAddDeliverable, onManageDeliverables,
  selectedMonth, onSelectMonth,
}: {
  bundle: ProductionBundle | null
  loading: boolean
  onAddDeliverable: () => void
  onManageDeliverables: () => void
  selectedMonth?: string | null
  onSelectMonth?: (m: string | null) => void
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <Loader2 className="w-6 h-6 animate-spin text-gray-300" />
      </div>
    )
  }
  if (!bundle) {
    return (
      <div className="flex-1 flex items-center justify-center text-center py-24">
        <div>
          <LayoutGrid className="w-10 h-10 mx-auto mb-3 text-gray-200" />
          <p className="text-sm text-gray-400 font-medium">Select a contract to view its dashboard</p>
        </div>
      </div>
    )
  }

  const allDeliverables = bundle.deliverables ?? []
  const deliverables = useMemo(() => {
    if (!selectedMonth) return allDeliverables
    return allDeliverables.filter(d => {
      const dKey = getDeliverableMonthKey(d.due_date)
      return dKey === selectedMonth
    })
  }, [allDeliverables, selectedMonth])

  const isLocked     = bundle.status === "completed" || bundle.status === "cancelled"

  return (
    <div className="p-3">
      <div className="grid grid-cols-2 gap-3 items-start">

        {/* ── Left: Milestones ── */}
        <MilestoneTracker
          contractId={bundle.id}
          contractStart={bundle.start_date}
          contractEnd={bundle.end_date}
          canEdit={!isLocked}
          deliverables={deliverables}
          selectedMonth={selectedMonth}
        />

        {/* ── Right: Deliverables ── */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 flex-wrap gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
                <Layers className="w-3.5 h-3.5 text-blue-500" />
              </div>
              <span className="text-sm font-semibold text-gray-800">Deliverables</span>
              <span className="text-[11px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-full font-medium">{deliverables.length}</span>
              {selectedMonth && (
                <div className="flex items-center gap-1.5 ml-1">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                    {bundle.viewing_month_label || selectedMonth}
                  </span>
                  <button
                    onClick={() => onSelectMonth?.(null)}
                    className="text-[10px] text-gray-400 hover:text-gray-700 underline"
                    title="View all deliverables"
                  >
                    All Periods
                  </button>
                </div>
              )}
            </div>
            {!isLocked && (
              <div className="flex items-center gap-2">
                <button
                  onClick={onManageDeliverables}
                  className="text-xs text-blue-600 hover:text-blue-800 font-medium transition-colors"
                >
                  Manage all →
                </button>
                <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={onAddDeliverable}>
                  <Plus className="w-3 h-3" /> Add
                </Button>
              </div>
            )}
          </div>
          {deliverables.length === 0 ? (
            <div className="py-10 text-center">
              <Layers className="w-7 h-7 text-gray-200 mx-auto mb-2" />
              <p className="text-sm text-gray-400">
                {selectedMonth ? `No deliverables due in ${bundle.viewing_month_label || selectedMonth}` : "No deliverables yet"}
              </p>
              {selectedMonth && (
                <button
                  onClick={() => onSelectMonth?.(null)}
                  className="mt-2 text-xs text-blue-600 hover:underline block mx-auto"
                >
                  View All Periods
                </button>
              )}
              {!isLocked && !selectedMonth && (
                <Button variant="outline" size="sm" className="mt-3" onClick={onAddDeliverable}>
                  <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Deliverable
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {deliverables.map(d => <DashboardDeliverableRow key={d.id} deliverable={d} />)}
            </div>
          )}
        </div>

      </div>
    </div>
  )
}

// ─── Right Inbox Panel ────────────────────────────────────────────────────────

function InboxPanel({ items, bundles, loading, onRefresh, onDeliverableCreated, inline = false }: {
  items:InboxItem[]; bundles:ProductionBundle[]; loading:boolean; onRefresh:()=>void; onDeliverableCreated?:()=>void; inline?: boolean
}) {
  const newCount       = items.filter(i=>i.status==="new").length
  const approvedCount  = items.filter(i=>i.status==="approved").length
  const convertedCount = items.filter(i=>i.status==="converted").length
  const total          = Math.max(1, newCount+approvedCount+convertedCount)

  const [converting, setConverting] = useState<InboxItem|null>(null)
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | InboxItem["status"]>("all")
  const [sourceFilter, setSourceFilter] = useState<"all" | string>("all")
  const [pageSize, setPageSize] = useState<12 | 24 | 48>(24)
  const [page, setPage] = useState(1)

  // Accept = approve then immediately open convert dialog (single step)
  const doAccept = async (item: InboxItem) => {
    await productionApi.approveInbox(item.id)
    onRefresh()
    setConverting({ ...item, status: "approved" })
  }
  const doApprove = async (id:number) => { await productionApi.approveInbox(id); onRefresh() }
  const doReject  = async (id:number) => { await productionApi.rejectInbox(id);  onRefresh() }

  const normalizedQuery = query.trim().toLowerCase()
  const filteredItems = items.filter(item => {
    if (statusFilter !== "all" && item.status !== statusFilter) return false
    if (sourceFilter !== "all" && item.source !== sourceFilter) return false
    if (!normalizedQuery) return true

    const haystack = [
      item.title,
      item.client_name,
      item.contract_title,
      item.service_name,
      item.description,
      item.requested_by,
      item.type,
    ].filter(Boolean).join(" ").toLowerCase()

    return haystack.includes(normalizedQuery)
  })

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageStart = (safePage - 1) * pageSize
  const pageEnd = pageStart + pageSize
  const pageItems = filteredItems.slice(pageStart, pageEnd)

  useEffect(() => { setPage(1) }, [query, statusFilter, sourceFilter, pageSize, items.length])

  if (inline) {
    return (
      <div className="px-5 py-4">
        {/* Pipeline summary row */}
        <div className="flex items-center gap-4 mb-4">
          {[
            { label:"New",       count:newCount,       color:"bg-blue-500",    text:"text-blue-600"    },
            { label:"Approved",  count:approvedCount,  color:"bg-amber-500",   text:"text-amber-600"   },
            { label:"Converted", count:convertedCount, color:"bg-emerald-500", text:"text-emerald-600" },
          ].map(s=>(
            <div key={s.label} className={`flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-3 flex-1`}>
              <div className={`w-2.5 h-2.5 rounded-full ${s.color} flex-shrink-0`}/>
              <span className="text-xs text-gray-500">{s.label}</span>
              <span className={`ml-auto text-xl font-bold tabular-nums ${s.text}`}>{s.count}</span>
            </div>
          ))}
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-3 mb-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
            <div className="lg:col-span-6 relative">
              <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <Input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search title, client, contract, service..."
                className="h-9 pl-8 text-sm"
              />
            </div>
            <div className="lg:col-span-2">
              <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="new">New</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="converted">Converted</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="lg:col-span-2">
              <Select value={sourceFilter} onValueChange={(v) => setSourceFilter(v)}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Source" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sources</SelectItem>
                  <SelectItem value="client_portal">Client Portal</SelectItem>
                  <SelectItem value="internal">Internal</SelectItem>
                  <SelectItem value="telegram">Telegram</SelectItem>
                  <SelectItem value="system">System</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="lg:col-span-2">
              <Select value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v) as 12 | 24 | 48)}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Rows" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="12">12 / page</SelectItem>
                  <SelectItem value="24">24 / page</SelectItem>
                  <SelectItem value="48">48 / page</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
            <span>
              Showing {filteredItems.length === 0 ? 0 : pageStart + 1}-{Math.min(pageEnd, filteredItems.length)} of {filteredItems.length} request{filteredItems.length === 1 ? "" : "s"}
            </span>
            {(query || statusFilter !== "all" || sourceFilter !== "all") && (
              <button
                onClick={() => { setQuery(""); setStatusFilter("all"); setSourceFilter("all") }}
                className="text-blue-600 hover:text-blue-700 font-medium"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Items grid */}
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-gray-300"/></div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <InboxIcon className="w-10 h-10 mx-auto mb-2 opacity-20"/>
            <p className="text-sm">No matching requests</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {pageItems.map(item => (
              <div key={item.id} className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-sm transition-shadow">
                <div className="flex items-start gap-3 mb-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-bold flex-shrink-0 ${item.type?TYPE_BADGE[item.type]:"bg-gray-100 text-gray-500"}`}>
                    {item.type?item.type[0].toUpperCase():"?"}
                  </div>
                  <div className="flex-1 min-w-0">
                    {item.service_name && (
                      <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                        <span className="text-[11px] text-violet-600 font-medium">{item.service_name}</span>
                        {item.service_type && (
                          <span className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
                            {item.service_type}
                          </span>
                        )}
                      </div>
                    )}
                    <p className="text-xs text-gray-400 truncate mt-0.5">{item.client_name}</p>
                  </div>
                  <span className="text-[10px] text-gray-400 flex-shrink-0">{fmtDate(item.created_at)}</span>
                </div>
                {item.description && (
                  <p className="text-[11px] text-gray-500 mb-2 line-clamp-3 leading-relaxed whitespace-pre-line border-l-2 border-gray-200 pl-2">{item.description}</p>
                )}
                <div className="flex items-center gap-1 flex-wrap mb-3">
                  {item.type && <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${TYPE_BADGE[item.type]}`}>{item.type}</span>}
                  {item.priority && <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium flex items-center gap-0.5 ${PRIORITY[item.priority]?.text ?? "text-gray-500"} bg-gray-50`}><span className={`w-1.5 h-1.5 rounded-full ${PRIORITY[item.priority]?.dot ?? "bg-gray-300"}`}/>{PRIORITY[item.priority]?.label ?? item.priority}</span>}
                  {item.due_date && <span className="text-[10px] text-gray-500 bg-gray-50 px-1.5 py-0.5 rounded">Due {item.due_date}</span>}
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${SOURCE_COLOR[item.source]}`}>{SOURCE_LABEL[item.source]}</span>
                  <span className={`flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded font-medium ml-auto ${
                    item.status==="new"?"bg-blue-50 text-blue-600":
                    item.status==="approved"?"bg-amber-50 text-amber-600":
                    item.status==="converted"?"bg-emerald-50 text-emerald-600":
                    "bg-red-50 text-red-500"
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full mr-0.5 ${INBOX_DOT[item.status]}`}/>
                    {item.status.charAt(0).toUpperCase()+item.status.slice(1)}
                  </span>
                </div>
                {item.type !== "notification" && item.status==="new" && (
                  <div className="flex gap-1.5">
                    <button onClick={()=>doAccept(item)} className="flex-1 flex items-center justify-center gap-1 text-xs font-medium text-emerald-600 bg-emerald-50 hover:bg-emerald-100 py-1.5 rounded-lg transition-colors">
                      <Check className="w-3 h-3"/> Accept
                    </button>
                    <button onClick={()=>doReject(item.id)} className="flex-1 flex items-center justify-center gap-1 text-xs font-medium text-red-500 bg-red-50 hover:bg-red-100 py-1.5 rounded-lg transition-colors">
                      <X className="w-3 h-3"/> Reject
                    </button>
                  </div>
                )}
                {item.type !== "notification" && item.status==="approved" && (
                  <button onClick={()=>setConverting(item)} className="w-full text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 py-1.5 rounded-lg transition-colors">
                    Convert to Deliverable →
                  </button>
                )}
                {item.type === "notification" && (
                  <p className="text-[10px] text-blue-500 italic">FYI only — no action required.</p>
                )}
              </div>
            ))}
          </div>
        )}

        {!loading && filteredItems.length > 0 && (
          <div className="mt-4 flex items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="h-8"
            >
              Previous
            </Button>
            <span className="text-xs text-gray-500 min-w-20 text-center">Page {safePage} / {totalPages}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="h-8"
            >
              Next
            </Button>
          </div>
        )}

        <AddDeliverableDialog
          open={!!converting}
          mode="convert"
          contractId={converting?.crm_contract_id ?? 0}
          inboxItem={converting}
          onClose={() => setConverting(null)}
          onCreated={() => { setConverting(null); onRefresh(); onDeliverableCreated?.() }}
        />
      </div>
    )
  }

  return (
    <aside className="w-72 flex-shrink-0 border-l border-gray-200 bg-white flex flex-col overflow-hidden">
      {/* Pipeline */}
      <div className="px-4 pt-4 pb-3 border-b border-gray-100">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-semibold text-gray-800">Request Inbox</span>
          <button className="text-gray-400 hover:text-gray-600"><MoreHorizontal className="w-4 h-4"/></button>
        </div>
        <div className="space-y-1.5 mb-3">
          {[
            { label:"New Requests", count:newCount,       color:"bg-blue-500"    },
            { label:"Approved",     count:approvedCount,  color:"bg-amber-500"   },
            { label:"Deliverable",  count:convertedCount, color:"bg-emerald-500" },
          ].map(s=>(
            <div key={s.label} className="flex items-center gap-2">
              <span className="text-[10px] text-gray-500 w-24 truncate">{s.label}</span>
              <div className="flex-1 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                <div className={`h-full rounded-full ${s.color}`} style={{width:`${Math.round((s.count/total)*100)}%`}}/>
              </div>
              <span className={`text-[10px] font-bold tabular-nums ${s.color.replace("bg-","text-")}`}>{s.count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* List header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100">
        <span className="text-xs font-semibold text-gray-700">All Requests</span>
        <button className="flex items-center gap-1 text-[11px] text-gray-400 hover:text-gray-600">
          <Filter className="w-3 h-3"/> Filters
        </button>
      </div>

      {/* Items */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-4 h-4 animate-spin text-gray-300"/></div>
        ) : items.length===0 ? (
          <div className="text-center py-10 text-xs text-gray-400">No requests</div>
        ) : items.map(item=>(
          <div key={item.id} className="px-4 py-3 border-b border-gray-50 hover:bg-gray-50 transition-colors">
            <div className="flex items-start gap-2">
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${item.type?TYPE_BADGE[item.type]:"bg-gray-100 text-gray-500"}`}>
                {item.type?item.type[0].toUpperCase():"?"}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-1">
                  <p className="text-xs font-semibold text-gray-800 leading-tight">{item.title}</p>
                  <span className="text-[10px] text-gray-400 flex-shrink-0">{fmtDate(item.created_at)}</span>
                </div>
                {item.service_name && <p className="text-[10px] text-violet-600 font-medium truncate mt-0.5">{item.service_name}</p>}
                <p className="text-[10px] text-gray-400 truncate mt-0.5">{item.client_name}</p>
                <div className="flex items-center gap-1 flex-wrap mt-1">
                  {item.type && <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${TYPE_BADGE[item.type]}`}>{item.type}</span>}
                  {item.priority && <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium flex items-center gap-0.5 ${PRIORITY[item.priority]?.text ?? "text-gray-500"} bg-gray-50`}><span className={`w-1 h-1 rounded-full ${PRIORITY[item.priority]?.dot ?? "bg-gray-300"}`}/>{PRIORITY[item.priority]?.label}</span>}
                  <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${SOURCE_COLOR[item.source]}`}>{SOURCE_LABEL[item.source]}</span>
                  <span className={`flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded font-medium ${
                    item.status==="new"?"bg-blue-50 text-blue-600":
                    item.status==="approved"?"bg-amber-50 text-amber-600":
                    item.status==="converted"?"bg-emerald-50 text-emerald-600":
                    "bg-red-50 text-red-500"
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full mr-0.5 ${INBOX_DOT[item.status]}`}/>
                    {item.status.charAt(0).toUpperCase()+item.status.slice(1)}
                  </span>
                </div>
              </div>
            </div>
            {item.status==="new" && (
              <div className="flex gap-1 mt-2 ml-9">
                <button onClick={()=>doApprove(item.id)} className="flex items-center gap-0.5 text-[10px] font-medium text-emerald-600 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded transition-colors">
                  <Check className="w-2.5 h-2.5"/> Approve
                </button>
                <button onClick={()=>doReject(item.id)} className="flex items-center gap-0.5 text-[10px] font-medium text-red-500 bg-red-50 hover:bg-red-100 px-2 py-0.5 rounded transition-colors">
                  <X className="w-2.5 h-2.5"/> Reject
                </button>
              </div>
            )}
            {item.status==="approved" && (
              <div className="mt-2 ml-9">
                <button onClick={()=>setConverting(item)} className="text-[10px] font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 px-2 py-0.5 rounded transition-colors">
                  Convert →
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <AddDeliverableDialog
        open={!!converting}
        mode="convert"
        contractId={converting?.crm_contract_id ?? 0}
        inboxItem={converting}
        onClose={() => setConverting(null)}
        onCreated={() => { setConverting(null); onRefresh(); onDeliverableCreated?.() }}
      />
    </aside>
  )
}

// ─── Renew Contract Dialog ────────────────────────────────────────────────────

function RenewDialog({ bundle, open, onClose }: { bundle:ProductionBundle|null; open:boolean; onClose:()=>void }) {
  return (
    <Dialog open={open} onOpenChange={v=>{if(!v)onClose()}}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Renew Contract</DialogTitle></DialogHeader>
        {bundle && (
          <div className="space-y-3 py-1">
            <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
              <p className="text-sm font-medium">{bundle.client_name}</p>
              <p className="text-xs text-gray-500 mt-0.5">{bundle.package_name ?? bundle.contract_type}</p>
            </div>
            <p className="text-sm text-gray-600">
              This will create a new <strong>draft contract</strong> for the same client and package starting from today. The completed contract will remain in the archive.
            </p>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">New Start Date</label>
              <Input className="h-8 text-sm" type="date" defaultValue={new Date().toISOString().slice(0,10)}/>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" className="gap-1.5" onClick={onClose}>
            <RotateCcw className="w-3.5 h-3.5"/> Create Renewal
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── New Request Dialog ───────────────────────────────────────────────────────

function NewRequestDialog({ open, bundles, onClose, onCreated }: {
  open:boolean; bundles:ProductionBundle[]; onClose:()=>void; onCreated:()=>void
}) {
  const [form, setForm] = useState({ crm_contract_id:"", title:"", type:"", description:"", source:"internal", requested_by:"" })
  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState("")
  const set = (k:string,v:string) => setForm(f=>({...f,[k]:v}))

  const submit = async () => {
    if(!form.crm_contract_id||!form.title.trim()){setError("Contract and title required.");return}
    setSaving(true); setError("")
    try {
      await productionApi.createInboxItem({
        crm_contract_id:Number(form.crm_contract_id), title:form.title,
        type:form.type||undefined, description:form.description||undefined,
        source:(form.source as InboxSource)||"internal",
        requested_by:form.requested_by||undefined,
      })
      onCreated(); onClose()
      setForm({ crm_contract_id:"", title:"", type:"", description:"", source:"internal", requested_by:"" })
    } catch { setError("Failed to create request.") }
    finally { setSaving(false) }
  }

  const activeBundles = bundles.filter(b=>["active","pending"].includes(b.status))

  return (
    <Dialog open={open} onOpenChange={v=>{if(!v)onClose()}}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>New Request</DialogTitle></DialogHeader>
        <div className="space-y-3 py-1">
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Contract *</label>
            <Select value={form.crm_contract_id} onValueChange={v=>set("crm_contract_id",v)}>
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select contract…"/></SelectTrigger>
              <SelectContent>
                {activeBundles.map(b=>(
                  <SelectItem key={b.id} value={String(b.id)}>
                    {b.client_name} — {b.package_name??b.contract_type} {fmtMonthRange(b.start_date,b.end_date)?`(${fmtMonthRange(b.start_date,b.end_date)})`:""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Title *</label>
            <Input className="h-8 text-sm" value={form.title} onChange={e=>set("title",e.target.value)} placeholder="What is requested?"/>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Type</label>
              <Select value={form.type} onValueChange={v=>set("type",v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Type…"/></SelectTrigger>
                <SelectContent>
                  {["design","video","post","ads","copy","other"].map(t=><SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Source</label>
              <Select value={form.source} onValueChange={v=>set("source",v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue/></SelectTrigger>
                <SelectContent>
                  <SelectItem value="internal">Internal</SelectItem>
                  <SelectItem value="client_portal">Client Portal</SelectItem>
                  <SelectItem value="telegram">Telegram</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Requested by</label>
            <Input className="h-8 text-sm" value={form.requested_by} onChange={e=>set("requested_by",e.target.value)} placeholder="Name or email"/>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Description</label>
            <textarea className="w-full border border-gray-200 rounded-lg text-sm px-3 py-2 min-h-[64px] resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={form.description} onChange={e=>set("description",e.target.value)} placeholder="Details…"/>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={submit} disabled={saving}>
            {saving&&<Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5"/>}Create Request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

type MainTab = "bundles" | "deliverables" | "taskboard" | "inbox" | "activity"
type TaskBoardDuePreset = "" | "overdue" | "today" | "week"

export default function ContractsPage() {
  const router = useRouter()
  const { user, hasAnyPermission } = useAuth()

  // ── Permission gate ────────────────────────────────────────────────────────
  const canViewContracts = hasAnyPermission(["work.contracts.view", "work.contracts.manage"])

  if (user && !canViewContracts) {
    return (
      <main className="main-content flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-3 p-8">
          <div className="w-16 h-16 mx-auto bg-red-50 rounded-full flex items-center justify-center">
            <Lock className="w-8 h-8 text-red-400" />
          </div>
          <h2 className="text-xl font-bold text-gray-800">Access Denied</h2>
          <p className="text-sm text-gray-500 max-w-xs">
            You don't have permission to view Work Contracts.<br />
            Ask your administrator to grant <code className="bg-gray-100 px-1 rounded text-xs">work.contracts.view</code>.
          </p>
          <button
            onClick={() => router.push("/")}
            className="mt-4 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
          >
            Go to Dashboard
          </button>
        </div>
      </main>
    )
  }

  // ── Seed from page cache → zero spinner on revisit ────────────────────────
  interface ContractsPageCache {
    bundles: ProductionBundle[]
    stats: ProductionStats | null
    users: { id: number; name: string }[]
  }
  const _cache = getPageCache<ContractsPageCache>(PAGE_KEYS.WORK_CONTRACTS)

  const [mainTab,            setMainTab]            = useState<MainTab>("bundles")
  const [taskBoardDuePreset, setTaskBoardDuePreset] = useState<TaskBoardDuePreset>("")
  const [contractFilter,     setContractFilter]     = useState<"active"|"completed">("active")
  const [bundles,            setBundles]            = useState<ProductionBundle[]>(_cache?.bundles ?? [])
  const [stats,              setStats]              = useState<ProductionStats|null>(_cache?.stats ?? null)
  const [inbox,              setInbox]              = useState<InboxItem[]>([])
  const [selectedClientName, setSelectedClientName] = useState<string|null>(() => {
    if (_cache?.bundles?.length) {
      const first = _cache.bundles.find(b => b.status === "active" || b.status === "pending")
      return first ? first.client_name : null
    }
    return null
  })
  const [selectedId,         setSelectedId]         = useState<number|null>(null)
  const [selectedMonthKey,   setSelectedMonthKey]   = useState<string|null>(null)

  const [users,           setUsers]           = useState<{ id: number; name: string }[]>(_cache?.users ?? [])
  const [selectedBundle,  setSelectedBundle]  = useState<ProductionBundle | null>(null)
  const [loadingBundles,  setLoadingBundles]  = useState(!_cache)
  const [loadingBundle,   setLoadingBundle]   = useState(false)
  const [loadingInbox,    setLoadingInbox]    = useState(false)

const [showNewReq,  setShowNewReq]  = useState(false)
  const [showAddDelTab, setShowAddDelTab] = useState(false)
  const [addDelTabKey,  setAddDelTabKey]  = useState(0)
  const [renewBundle, setRenewBundle] = useState<ProductionBundle|null>(null)
  const [sidebarSearch, setSidebarSearch] = useState("")
  const [sidebarFilter, setSidebarFilter] = useState<"all" | "active" | "at_risk" | "completed">("all")
  const [sidebarViewMode, setSidebarViewMode] = useState<"month" | "client">("month")
  const [expandedClients, setExpandedClients] = useState<Set<string>>(new Set())
  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(new Set())
  const [expandedMonthClients, setExpandedMonthClients] = useState<Set<string>>(new Set())

  const toggleClient = (name: string) =>
    setExpandedClients(prev => {
      const next = new Set(prev)
      next.has(name) ? next.delete(name) : next.add(name)
      return next
    })

  const toggleMonth = (key: string) =>
    setExpandedMonths(prev => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })

  const toggleMonthClient = (key: string) =>
    setExpandedMonthClients(prev => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })

  const openTaskBoard = (duePreset: TaskBoardDuePreset = "") => {
    setTaskBoardDuePreset(duePreset)
    setMainTab("taskboard")
  }

  // ── Load data ──────────────────────────────────────────────────────────────

  const loadBundles = useCallback(async () => {
    if (bundles.length === 0) setLoadingBundles(true)
    try {
      const [bRes, sRes, uRes] = await Promise.all([
        productionApi.getBundles({ status: "active,pending,draft,completed,cancelled" }),
        productionApi.getStats(),
        productionApi.getUsers(),
      ])
      const data: ProductionBundle[] = (bRes as any).data ?? []
      const sData: ProductionStats | null = (sRes as any) ?? null
      const uData: { id: number; name: string }[] = ((uRes as any).data ?? []).map((u: any) => ({ id: u.id, name: u.name }))
      if (Array.isArray(data)) {
        setBundles(data)
        setStats(sData)
        setUsers(uData)
        setPageCache(PAGE_KEYS.WORK_CONTRACTS, { bundles: data, stats: sData, users: uData })
        if (!selectedClientName) {
          const first = data.find(b => b.status === "active" || b.status === "pending")
          if (first) setSelectedClientName(first.client_name)
        }
      }
    } catch {}
    finally { setLoadingBundles(false) }
  }, [bundles.length, selectedClientName])

  const loadSelectedBundle = useCallback(async () => {
    if (!selectedId) { setSelectedBundle(null); return }
    setLoadingBundle(true)
    try {
      const res = await productionApi.getBundle(selectedId, {
        month: selectedMonthKey ?? undefined,
      })
      setSelectedBundle((res as any).data ?? null)
    } catch {}
    finally { setLoadingBundle(false) }
  }, [selectedId, selectedMonthKey])

  const loadInbox = useCallback(async () => {
    setLoadingInbox(true)
    try {
      const res = await productionApi.getInbox({ contract_id: selectedId ?? undefined })
      setInbox((res as any).data ?? [])
    } catch {}
    finally { setLoadingInbox(false) }
  }, [selectedId])

  useEffect(() => { loadBundles() }, [])
  useEffect(() => { loadSelectedBundle() }, [loadSelectedBundle])
  // Only load inbox when user actively switches to that tab
  useEffect(() => { if (mainTab === "inbox") loadInbox() }, [mainTab, selectedId])

  // ── Derived data ───────────────────────────────────────────────────────────

  const inboxNewCount = stats?.new_requests ?? 0

  const today = useMemo(() => {
    const t = new Date()
    t.setHours(0, 0, 0, 0)
    return t
  }, [])

  const { activeCount, atRiskCount, completedCount, isAtRisk } = useMemo(() => {
    const checkRisk = (b: ProductionBundle) =>
      ["active", "pending", "draft"].includes(b.status) &&
      !!b.end_date &&
      new Date(b.end_date) < today &&
      !(b.stats.total_tasks > 0 && b.stats.done_tasks === b.stats.total_tasks)

    let act = 0
    let risk = 0
    let comp = 0
    for (const b of bundles) {
      if (checkRisk(b)) risk++
      else if (["active", "pending", "draft"].includes(b.status)) act++
      if (["completed", "cancelled"].includes(b.status)) comp++
    }
    return { activeCount: act, atRiskCount: risk, completedCount: comp, isAtRisk: checkRisk }
  }, [bundles, today])

  const hasRequestWork = useCallback((b: ProductionBundle) => {
    return (b.stats?.total_tasks ?? 0) > 0 ||
           (b.stats?.new_requests ?? 0) > 0 ||
           (b.deliverables && b.deliverables.length > 0) ||
           (b.deliverable_months && b.deliverable_months.length > 0)
  }, [])

  const sidebarFiltered = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase()
    return bundles.filter(b => {
      // Must have actual request due dates/work (do not include empty auto-generated contracts) unless searching
      if (!q && !hasRequestWork(b)) return false

      const matchSearch = !q ||
        (q.startsWith("#") ? b.id.toString().includes(q.slice(1)) :
          b.client_name.toLowerCase().includes(q) ||
          (b.package_name ?? "").toLowerCase().includes(q) ||
          (b.service      ?? "").toLowerCase().includes(q) ||
          b.title.toLowerCase().includes(q))
      const matchStatus =
        sidebarFilter === "all"       ? true :
        sidebarFilter === "active"    ? (["active","pending","draft"].includes(b.status) && !isAtRisk(b)) :
        sidebarFilter === "at_risk"   ? isAtRisk(b) :
        ["completed","cancelled"].includes(b.status)
      return matchSearch && matchStatus
    })
  }, [bundles, sidebarSearch, sidebarFilter, isAtRisk, hasRequestWork])

  const isSingleContract = useCallback((b: ProductionBundle) => {
    return (
      !b.package_id &&
      (b.service === "Single Services" ||
       !b.package_name ||
       b.title.toLowerCase().includes("single"))
    )
  }, [])

  const sidebarMonths = useMemo(() => {
    const curYear = today.getFullYear()
    const curMonth = today.getMonth() + 1

    const monthMap = new Map<string, {
      key: string
      label: string
      isCurrent: boolean
      clientMap: Map<string, {
        clientName: string
        monthlyContracts: Array<{
          bundle: ProductionBundle
          monthKey: string
          deliverablesCount: number
          totalTasks: number
          doneTasks: number
          overdueTasks: number
        }>
        singleContracts: Array<{
          bundle: ProductionBundle
          monthKey: string
          deliverablesCount: number
          totalTasks: number
          doneTasks: number
          overdueTasks: number
        }>
        totalDeliverables: number
        totalTasks: number
        doneTasks: number
        contractsCount: number
      }>
      totalDeliverables: number
      totalTasks: number
      doneTasks: number
      overdueTasks: number
      contractsCount: number
    }>()

    for (const b of sidebarFiltered) {
      if (!hasRequestWork(b)) continue
      const months = getBundleDeliverableMonths(b, curYear, curMonth)
      if (months.length === 0) continue

      for (const mInfo of months) {
        if (!monthMap.has(mInfo.key)) {
          monthMap.set(mInfo.key, {
            key: mInfo.key,
            label: mInfo.label,
            isCurrent: mInfo.isCurrent,
            clientMap: new Map(),
            totalDeliverables: 0,
            totalTasks: 0,
            doneTasks: 0,
            overdueTasks: 0,
            contractsCount: 0,
          })
        }
        const mGrp = monthMap.get(mInfo.key)!
        mGrp.contractsCount++
        mGrp.totalDeliverables += mInfo.totalDeliverables
        mGrp.totalTasks += mInfo.totalTasks
        mGrp.doneTasks += mInfo.doneTasks
        mGrp.overdueTasks += mInfo.overdueTasks

        const cName = b.client_name || "Unknown Client"
        if (!mGrp.clientMap.has(cName)) {
          mGrp.clientMap.set(cName, {
            clientName: cName,
            monthlyContracts: [],
            singleContracts: [],
            totalDeliverables: 0,
            totalTasks: 0,
            doneTasks: 0,
            contractsCount: 0,
          })
        }
        const cGrp = mGrp.clientMap.get(cName)!
        cGrp.contractsCount++
        cGrp.totalDeliverables += mInfo.totalDeliverables
        cGrp.totalTasks += mInfo.totalTasks
        cGrp.doneTasks += mInfo.doneTasks

        const item = {
          bundle: b,
          monthKey: mInfo.key,
          deliverablesCount: mInfo.totalDeliverables,
          totalTasks: mInfo.totalTasks,
          doneTasks: mInfo.doneTasks,
          overdueTasks: mInfo.overdueTasks,
        }

        if (isSingleContract(b)) {
          cGrp.singleContracts.push(item)
        } else {
          cGrp.monthlyContracts.push(item)
        }
      }
    }

    return Array.from(monthMap.values())
      .sort((a, b) => {
        if (a.key === "unscheduled") return 1
        if (b.key === "unscheduled") return -1
        return b.key.localeCompare(a.key)
      })
      .map(mGrp => ({
        key: mGrp.key,
        label: mGrp.label,
        isCurrent: mGrp.isCurrent,
        totalDeliverables: mGrp.totalDeliverables,
        totalTasks: mGrp.totalTasks,
        doneTasks: mGrp.doneTasks,
        overdueTasks: mGrp.overdueTasks,
        contractsCount: mGrp.contractsCount,
        clients: Array.from(mGrp.clientMap.values()).sort((a, b) => a.clientName.localeCompare(b.clientName)),
      }))
  }, [sidebarFiltered, today, hasRequestWork, isSingleContract])

  const sidebarClients = useMemo(() => {
    return Array.from(
      sidebarFiltered.reduce<Map<string, ProductionBundle[]>>((m, b) => {
        if (!m.has(b.client_name)) m.set(b.client_name, [])
        m.get(b.client_name)!.push(b)
        return m
      }, new Map())
    )
  }, [sidebarFiltered])

  const renderContractItem = (
    b: ProductionBundle,
    indent = false,
    typeBadge?: "monthly" | "single",
    itemMonthKey?: string,
    itemDelivCount?: number,
    itemTotalTasks?: number,
    itemDoneTasks?: number,
    itemOverdueTasks?: number,
  ) => {
    const sel        = selectedId === b.id && (!itemMonthKey || !selectedMonthKey || selectedMonthKey === itemMonthKey)
    const atRisk     = isAtRisk(b)
    const isActive   = ["active","pending","draft"].includes(b.status)
    const totalTasks = itemTotalTasks !== undefined ? itemTotalTasks : b.stats.total_tasks
    const doneTasks  = itemDoneTasks !== undefined ? itemDoneTasks : b.stats.done_tasks
    const overdueTasks = itemOverdueTasks !== undefined ? itemOverdueTasks : b.stats.overdue_tasks

    const taskPct    = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0
    const allDone    = totalTasks > 0 && doneTasks === totalTasks
    const daysLeft   = b.end_date ? Math.ceil((new Date(b.end_date).getTime() - today.getTime()) / 86_400_000) : null
    const statusDot  = atRisk        ? "bg-red-400"
                     : b.status === "active"    ? "bg-emerald-400"
                     : b.status === "pending"   ? "bg-amber-400"
                     : b.status === "draft"     ? "bg-blue-400"
                     : "bg-gray-300"
    const delivCount = itemDelivCount !== undefined ? itemDelivCount : (b.stats?.total_deliverables ?? (b.deliverables?.length ?? 0))
    const isMonthly  = typeBadge === "monthly" || (!typeBadge && !isSingleContract(b))

    return (
      <button
        key={`${b.id}_${itemMonthKey ?? "all"}`}
        onClick={() => {
          setSelectedId(b.id)
          setSelectedMonthKey(itemMonthKey ?? null)
          setSelectedClientName(b.client_name)
          setMainTab("bundles")
          if (itemMonthKey) {
            setExpandedMonths(new Set([itemMonthKey]))
            setExpandedMonthClients(new Set([`${itemMonthKey}_${b.client_name}`]))
          }
        }}
        className={`w-full text-left py-2 transition-all border-l-[3px] border-b border-gray-100/60 last:border-b-0 ${
          indent ? "pl-7 pr-3" : "pl-6 pr-3"
        } ${
          sel
            ? "border-blue-500 bg-blue-50/90 shadow-xs"
            : atRisk
              ? "border-transparent hover:bg-red-50/60"
              : "border-transparent hover:bg-gray-50"
        }`}
      >
        <div className="flex items-start gap-2">
          <span className={`w-1.5 h-1.5 rounded-full mt-1 flex-shrink-0 ${statusDot}`} />
          <div className="flex-1 min-w-0">
            {/* Category header tag: Monthly Contract(Deliveries) / Single Contract (Deliveries) */}
            <div className="flex items-center justify-between gap-1 mb-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded leading-none flex-shrink-0 ${
                  isMonthly
                    ? "bg-purple-100 text-purple-700 border border-purple-200"
                    : "bg-blue-100 text-blue-700 border border-blue-200"
                }`}>
                  {isMonthly ? "Monthly Contract" : "Single Contract"}
                </span>
                <span className="text-[10px] font-semibold text-gray-500 truncate">
                  ({delivCount} {delivCount === 1 ? "Delivery" : "Deliveries"})
                </span>
              </div>
              {b.value > 0 && (
                <span className={`text-[10px] font-bold flex-shrink-0 tabular-nums ${
                  sel ? "text-blue-600" : "text-gray-400"
                }`}>
                  {fmtMoney(b.value, b.currency)}
                </span>
              )}
            </div>

            {/* Name + month range */}
            <div className="flex items-start justify-between gap-1">
              <p className={`text-[11px] font-semibold leading-tight truncate ${
                sel ? "text-blue-700 font-bold" : atRisk ? "text-red-700" : "text-gray-800"
              }`}>
                {isMonthly ? (b.package_name ?? b.title) : (b.service ?? b.title)}
                {fmtMonthRange(b.start_date, b.end_date) && (
                  <span className={`ml-1 text-[9px] font-medium ${sel ? "text-blue-400" : atRisk ? "text-red-400" : "text-gray-400"}`}>
                    {fmtMonthRange(b.start_date, b.end_date)}
                  </span>
                )}
              </p>
            </div>

            {/* Sub-line for days left if at risk */}
            {atRisk && daysLeft !== null && (
              <div className="mt-0.5">
                <span className="text-[9px] font-bold text-red-500 bg-red-50 px-1 py-0.2 rounded">
                  {Math.abs(daysLeft)}d overdue
                </span>
              </div>
            )}

            {/* Progress bar */}
            {isActive && totalTasks > 0 && (
              <div className="mt-1.5">
                <div className="flex items-center gap-1.5">
                  <div className="flex-1 h-1 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        allDone ? "bg-emerald-500" : atRisk ? "bg-red-400" : isMonthly ? "bg-purple-500" : "bg-blue-500"
                      }`}
                      style={{ width: `${taskPct}%` }}
                    />
                  </div>
                  <span className="text-[9px] text-gray-400 tabular-nums flex-shrink-0">
                    {doneTasks}/{totalTasks} tasks
                  </span>
                </div>
              </div>
            )}

            {/* Alert badges */}
            {(overdueTasks > 0 || b.stats.today_tasks > 0 || b.stats.week_tasks > 0 || b.stats.new_requests > 0 || b.stats.in_review > 0) && (
              <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                {overdueTasks > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-red-600 bg-red-50 px-1.5 py-0.5 rounded-full">
                    ⚠ {overdueTasks} overdue
                  </span>
                )}
                {b.stats.today_tasks > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-full">
                    ◷ {b.stats.today_tasks} today
                  </span>
                )}
                {b.stats.week_tasks > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded-full">
                    ◷ {b.stats.week_tasks} this week
                  </span>
                )}
                {b.stats.in_review > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-full">
                    ● {b.stats.in_review} review
                  </span>
                )}
                {b.stats.new_requests > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded-full">
                    ● {b.stats.new_requests} req
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </button>
    )
  }

  return (
    <div className="flex-1 flex h-[calc(100vh-85px)] overflow-hidden bg-[#F8FAFC]">

      {/* ── SIDEBAR: All contracts ─────────────────────────────────── */}
      <aside className="w-[272px] flex-shrink-0 border-r border-gray-200 bg-white flex flex-col overflow-hidden">

        {/* Header */}
        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 mb-0.5">
              <h2 className="text-sm font-bold text-gray-900">Contracts</h2>
              <span className="text-[10px] text-gray-400 font-semibold">({sidebarFiltered.length})</span>
            </div>
            <p className="text-[10px] text-gray-400">
              {activeCount} active{atRiskCount > 0 && <span className="text-red-500 font-semibold"> · {atRiskCount} at risk</span>} · {completedCount} archived
            </p>
          </div>

          {/* Month / Client Mode Switcher */}
          <div className="flex items-center rounded-md border border-gray-200 p-0.5 bg-gray-50 text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => setSidebarViewMode("month")}
              title="Group by Month (Request Due Dates)"
              className={`px-2 py-0.5 rounded transition-all flex items-center gap-1 ${
                sidebarViewMode === "month"
                  ? "bg-white text-blue-600 shadow-xs font-bold"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              <Calendar className="w-3 h-3" />
              <span>Month</span>
            </button>
            <button
              type="button"
              onClick={() => setSidebarViewMode("client")}
              title="Group by Client"
              className={`px-2 py-0.5 rounded transition-all flex items-center gap-1 ${
                sidebarViewMode === "client"
                  ? "bg-white text-blue-600 shadow-xs font-bold"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              <Users className="w-3 h-3" />
              <span>Client</span>
            </button>
          </div>
        </div>

        {/* Search + filter */}
        <div className="px-3 pt-2.5 pb-2 border-b border-gray-100 space-y-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400" />
            <input
              type="text"
              placeholder="Search contracts…"
              value={sidebarSearch}
              onChange={e => setSidebarSearch(e.target.value)}
              className="w-full pl-7 pr-3 h-7 text-xs border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white"
            />
          </div>
          <div className="flex gap-1">
            {([
              { key: "active",    label: "Active",    count: activeCount    },
              { key: "at_risk",   label: "At Risk",   count: atRiskCount    },
              { key: "completed", label: "Done",      count: completedCount },
              { key: "all",       label: "All",       count: bundles.length },
            ] as const).map(f => (
              <button
                key={f.key}
                onClick={() => setSidebarFilter(f.key)}
                className={`relative flex-1 py-1 rounded-md text-[10px] font-semibold transition-all ${
                  sidebarFilter === f.key
                    ? f.key === "at_risk"
                      ? "bg-red-500 text-white shadow-sm"
                      : "bg-blue-600 text-white shadow-sm"
                    : f.key === "at_risk" && atRiskCount > 0
                      ? "bg-red-50 text-red-600 hover:bg-red-100"
                      : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                }`}
              >
                {f.label}
                {f.key === "at_risk" && atRiskCount > 0 && sidebarFilter !== "at_risk" && (
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center">
                    {atRiskCount}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Contract list */}
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {loadingBundles ? (
            <div className="flex justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-gray-300"/></div>
          ) : sidebarFiltered.length === 0 ? (
            <div className="text-center py-12">
              <Layers className="w-8 h-8 mx-auto mb-2 text-gray-200"/>
              <p className="text-xs text-gray-400">{sidebarSearch ? "No results" : "No contracts with request due dates"}</p>
            </div>
          ) : sidebarViewMode === "month" ? (
            /* ── MONTH VIEW: Month > Company or Client > Monthly Contract(Deliveries), Single Contract (Deliveries) ── */
            sidebarMonths.map(grp => {
              const isCollapsed = !expandedMonths.has(grp.key)
              return (
                <div key={grp.key} className="border-b border-gray-100/90 last:border-b-0">
                  {/* Level 1: Month Group Header */}
                  <button
                    type="button"
                    onClick={() => toggleMonth(grp.key)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 transition-colors group text-left border-b ${
                      grp.isCurrent
                        ? "bg-emerald-50/70 border-emerald-100 hover:bg-emerald-50"
                        : "bg-slate-50 border-gray-100 hover:bg-slate-100/70"
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-md flex-shrink-0 flex items-center justify-center text-[9px] font-bold ${
                      grp.isCurrent
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "bg-blue-600/10 text-blue-700"
                    }`}>
                      <Calendar className="w-3 h-3" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className={`text-[11px] font-bold truncate ${
                          grp.isCurrent ? "text-emerald-800" : "text-gray-900"
                        }`}>
                          {grp.label}
                        </p>
                        {grp.isCurrent && (
                          <span className="text-[8px] font-black uppercase px-1 py-0.2 rounded-full bg-emerald-500 text-white leading-none">
                            Current
                          </span>
                        )}
                      </div>
                      <p className="text-[9px] text-gray-500 font-medium leading-tight">
                        {grp.clients.length} {grp.clients.length === 1 ? "client" : "clients"}
                        {grp.totalDeliverables > 0 && ` · ${grp.totalDeliverables} deliveries`}
                        {grp.totalTasks > 0 && ` · ${grp.doneTasks}/${grp.totalTasks} tasks`}
                      </p>
                    </div>

                    <ChevronDown className={`w-3.5 h-3.5 text-gray-400 flex-shrink-0 transition-transform duration-200 ${
                      isCollapsed ? "-rotate-90" : ""
                    }`} />
                  </button>

                  {/* Level 2 & Level 3: Company or Client > Contracts */}
                  {!isCollapsed && grp.clients.map(cGrp => {
                    const clientKey = `${grp.key}_${cGrp.clientName}`
                    const isClientCollapsed = !expandedMonthClients.has(clientKey)
                    return (
                      <div key={clientKey} className="border-b border-gray-50 last:border-b-0">
                        {/* Level 2: Company or Client Header */}
                        <button
                          type="button"
                          onClick={() => toggleMonthClient(clientKey)}
                          className="w-full flex items-center gap-2 pl-4 pr-3 py-1.5 bg-gray-50/60 hover:bg-gray-100/70 transition-colors text-left group"
                        >
                          <div className={`w-4 h-4 rounded flex items-center justify-center text-white text-[8px] font-bold flex-shrink-0 ${colorFor(cGrp.clientName)}`}>
                            {initials(cGrp.clientName)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[11px] font-bold text-gray-800 truncate group-hover:text-blue-600 transition-colors">
                              {cGrp.clientName}
                            </p>
                          </div>
                          <span className="text-[9px] font-semibold text-gray-400 flex-shrink-0">
                            {cGrp.totalDeliverables > 0 ? `${cGrp.totalDeliverables} deliv.` : `${cGrp.contractsCount} c.`}
                          </span>
                          <ChevronRight className={`w-3 h-3 text-gray-400 transition-transform duration-200 flex-shrink-0 ${
                            !isClientCollapsed ? "rotate-90" : ""
                          }`} />
                        </button>

                        {/* Level 3: Monthly Contracts & Single Contracts */}
                        {!isClientCollapsed && (
                          <div className="bg-white">
                            {cGrp.monthlyContracts.map(item =>
                              renderContractItem(item.bundle, true, "monthly", item.monthKey, item.deliverablesCount, item.totalTasks, item.doneTasks, item.overdueTasks)
                            )}
                            {cGrp.singleContracts.map(item =>
                              renderContractItem(item.bundle, true, "single", item.monthKey, item.deliverablesCount, item.totalTasks, item.doneTasks, item.overdueTasks)
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )
            })
          ) : (
            /* ── CLIENT VIEW: Classic grouping ── */
            sidebarClients.map(([client, contracts]) => {
              const clientActive  = contracts.filter(b => ["active","pending","draft"].includes(b.status)).length
              const clientAtRisk  = contracts.filter(isAtRisk).length
              const isCollapsed   = !expandedClients.has(client)
              return (
                <div key={client}>
                  {/* Client group header — click to collapse */}
                  <button
                    onClick={() => toggleClient(client)}
                    className="w-full flex items-center gap-2 px-3 py-2 mt-1.5 hover:bg-gray-50 transition-colors group"
                  >
                    <div className={`w-5 h-5 rounded flex-shrink-0 flex items-center justify-center text-white text-[8px] font-bold ${colorFor(client)}`}>
                      {initials(client)}
                    </div>
                    <p className="text-[11px] font-semibold text-gray-600 flex-1 truncate text-left">{client}</p>
                    {clientAtRisk > 0 && (
                      <span className="text-[9px] bg-red-50 text-red-500 font-bold px-1.5 py-0.5 rounded-full">⚠ {clientAtRisk}</span>
                    )}
                    {clientActive > 0 && (
                      <span className="text-[9px] bg-emerald-50 text-emerald-600 px-1.5 py-0.5 rounded-full font-medium">{clientActive}</span>
                    )}
                    <ChevronDown className={`w-3 h-3 text-gray-300 flex-shrink-0 transition-transform duration-200 ${
                      isCollapsed ? "-rotate-90" : ""
                    }`} />
                  </button>
                  {/* Contract rows */}
                  {!isCollapsed && contracts.map(b => renderContractItem(b, true))}
                </div>
              )
            })
          )}
        </div>

        {/* Sidebar footer stats */}
        {stats && (
          <div className="border-t border-gray-100 px-3 py-2.5 bg-gray-50/50">
            <div className="flex items-center divide-x divide-gray-200">
              <div className="flex-1 text-center pr-2">
                <p className={`text-base font-black tabular-nums leading-none ${stats.overdue_tasks > 0 ? "text-red-500" : "text-gray-300"}`}>
                  {stats.overdue_tasks}
                </p>
                <p className="text-[9px] text-gray-400 mt-0.5">Overdue</p>
              </div>
              <div className="flex-1 text-center px-2">
                <p className={`text-base font-black tabular-nums leading-none ${stats.new_requests > 0 ? "text-blue-500" : "text-gray-300"}`}>
                  {stats.new_requests}
                </p>
                <p className="text-[9px] text-gray-400 mt-0.5">Requests</p>
              </div>
              <div className="flex-1 text-center pl-2">
                <p className="text-base font-black tabular-nums leading-none text-emerald-600">{stats.active_contracts}</p>
                <p className="text-[9px] text-gray-400 mt-0.5">Active</p>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* ── MAIN PANEL ──────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Selected contract header (only when a contract is selected) */}
        {selectedBundle && (
          <header className="bg-white border-b border-gray-200 flex-shrink-0 px-5 py-3">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              {/* Contract identity */}
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-9 h-9 rounded-xl flex-shrink-0 flex items-center justify-center text-white text-[12px] font-bold ${colorFor(selectedBundle.client_name)}`}>
                  {initials(selectedBundle.client_name)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={() => {
                        setSelectedId(null)
                        setSelectedMonthKey(null)
                        setSelectedClientName(null)
                        setExpandedMonths(new Set())
                        setExpandedMonthClients(new Set())
                        setExpandedClients(new Set())
                      }}
                      className="flex items-center gap-1 text-[10px] text-gray-600 hover:text-blue-700 font-semibold bg-gray-100 hover:bg-blue-50 px-2 py-0.5 rounded-full transition-colors flex-shrink-0 border border-gray-200"
                      title="Return to Overview Dashboard"
                    >
                      <LayoutGrid className="w-2.5 h-2.5 text-gray-500" /> All Contracts
                    </button>
                    <h1 className="text-sm font-bold text-gray-900 leading-tight truncate">
                      {selectedBundle.package_name ?? selectedBundle.service ?? selectedBundle.title}
                      {selectedMonthKey && (
                        <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded bg-blue-100 text-blue-800 border border-blue-200">
                          <Calendar className="w-3 h-3 text-blue-600" />
                          {selectedBundle.viewing_month_label || (selectedMonthKey === "unscheduled" ? "Unscheduled" : selectedMonthKey)}
                        </span>
                      )}
                    </h1>
                    <StatusBadge status={selectedBundle.status}/>
                    {selectedMonthKey && (
                      <button
                        onClick={() => setSelectedMonthKey(null)}
                        className="text-[10px] text-blue-600 hover:text-blue-800 font-medium underline"
                        title="Show all deliverables across all dates"
                      >
                        All Periods
                      </button>
                    )}
                    <button
                      onClick={() => router.push(`/work/contracts/${selectedBundle.id}`)}
                      className="flex items-center gap-1 text-[10px] text-blue-600 hover:text-blue-800 font-semibold bg-blue-50 hover:bg-blue-100 px-2 py-0.5 rounded-full transition-colors flex-shrink-0"
                    >
                      <Eye className="w-2.5 h-2.5" /> View Contract
                    </button>
                  </div>
                  <p className="text-[11px] text-gray-400 leading-tight mt-0.5">
                    {selectedBundle.client_name}
                    {" · "}{fmtMoney(selectedBundle.value, selectedBundle.currency)}
                    {selectedBundle.start_date && (
                      <span className="ml-1 text-gray-500 font-medium">
                        · Contract Period: {fmtMonthRange(selectedBundle.start_date, selectedBundle.end_date)}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {/* Stats + Quota inline with contract identity */}
              {(() => {
                const isLocked = selectedBundle.status === "completed" || selectedBundle.status === "cancelled"
                return (
                  <div className="flex items-center gap-2 flex-wrap">
                    {[
                      { label: "Tasks",   value: selectedBundle.stats.total_tasks,   color: "text-blue-600"    },
                      { label: "Done",    value: selectedBundle.stats.done_tasks,    color: "text-emerald-600" },
                      { label: "Review",  value: selectedBundle.stats.in_review,     color: "text-amber-600"   },
                      { label: "Overdue", value: selectedBundle.stats.overdue_tasks, color: selectedBundle.stats.overdue_tasks > 0 ? "text-red-600" : "text-gray-400" },
                    ].map((s, i) => (
                      <React.Fragment key={s.label}>
                        {i > 0 && <span className="w-px h-4 bg-gray-200 flex-shrink-0" />}
                        <div className="flex items-baseline gap-1">
                          <span className={`text-sm font-black tabular-nums ${s.color}`}>{s.value}</span>
                          <span className="text-[10px] text-gray-400">{s.label}</span>
                        </div>
                      </React.Fragment>
                    ))}
                    {selectedBundle.quota_usage.length > 0 && (
                      <>
                        <span className="w-px h-4 bg-gray-200 flex-shrink-0" />
                        <div className="flex items-center gap-2 flex-wrap">
                          {selectedBundle.quota_usage.map(q => (
                            <QuotaBar key={q.type} type={q.type} used={q.used} total={q.total} locked={isLocked} />
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )
              })()}
            </div>
          </header>
        )}

        {/* ── Main content: Contract Dashboard or Overview Dashboard ── */}
        <div className="flex-1 overflow-y-auto">
          {!selectedId ? (
            <ContractsOverviewDashboard
              bundles={bundles}
              stats={stats}
              onSelectContract={(id, monthKey) => {
                setSelectedId(id)
                setSelectedMonthKey(monthKey ?? null)
                const b = bundles.find(x => x.id === id)
                if (b) {
                  setSelectedClientName(b.client_name)
                  if (monthKey) {
                    setExpandedMonths(new Set([monthKey]))
                    setExpandedMonthClients(new Set([`${monthKey}_${b.client_name}`]))
                  }
                }
              }}
              onOpenNewRequest={() => setShowNewReq(true)}
              onOpenTaskBoard={(preset) => {
                router.push(preset ? `/work/contracts/task-board?duePreset=${preset}` : "/work/contracts/task-board")
              }}
              onOpenDeliverables={() => router.push("/work/contracts/deliverables")}
              onOpenInbox={() => router.push("/work/contracts/inbox")}
            />
          ) : (
            <ContractDashboard
              bundle={selectedBundle}
              loading={loadingBundle}
              selectedMonth={selectedMonthKey}
              onSelectMonth={(m) => setSelectedMonthKey(m)}
              onAddDeliverable={() => setShowAddDelTab(true)}
              onManageDeliverables={() => router.push(`/work/contracts/deliverables${selectedId ? `?contractId=${selectedId}` : ""}`)}
            />
          )}
        </div>
      </div>

      <AddDeliverableDialog
        mode="add"
        open={showAddDelTab}
        contractId={selectedId ?? 0}
        onClose={() => setShowAddDelTab(false)}
        onCreated={() => { setShowAddDelTab(false); setAddDelTabKey(k => k + 1); loadSelectedBundle(); loadBundles() }}
      />

      <NewRequestDialog
        open={showNewReq}
        bundles={bundles}
        onClose={() => setShowNewReq(false)}
        onCreated={() => { loadInbox(); loadBundles() }}
      />

      <RenewDialog
        bundle={renewBundle}
        open={!!renewBundle}
        onClose={() => setRenewBundle(null)}
      />
    </div>
  )
}
