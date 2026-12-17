"use client"

import { useEffect, useState, useCallback, useMemo, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { useAuth } from "@/contexts/auth-context"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import {
  Layers, Search, Loader2, Plus, Pencil, Trash2,
  Calendar, Users, RefreshCw, ChevronDown, ChevronRight, ChevronUp,
  CheckCircle2, Circle, Clock, AlertTriangle, Zap, ArrowRight, Eye, CalendarClock,
  Check, Filter, TrendingUp, Building2, Package, Sparkles
} from "lucide-react"
import {
  productionApi,
  type ProdDeliverable, type ProdTask, type DeliverableType, type DeliverableStatus, type TaskStatus,
  type ProductionBundle,
} from "@/lib/production-api"
import { appConfirm } from "@/lib/app-dialog"
import { serviceCategoriesApi, serviceRequestFieldsApi, type ServiceCategory } from "@/lib/admin-api"
import { deliverableTemplateApi, type DeliverableTemplate } from "@/lib/deliverable-template-api"
import { getPageCache, PAGE_KEYS } from "@/lib/page-cache"
import DeliverableDetailSidePanel from "./DeliverableDetailSidePanel"
import CompleteOverdueDeliverableModal from "./CompleteOverdueDeliverableModal"
import { TaskIdBadge } from "./TaskIdBadge"
import { DeliverableIdBadge } from "./DeliverableIdBadge"

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

const fmtMonthKey = (key: string) => {
  const [y, m] = key.split("-").map(Number)
  if (y && m && MONTH_NAMES[m - 1]) {
    return `${MONTH_NAMES[m - 1]} ${y}`
  }
  return key
}

// ─── Constants ────────────────────────────────────────────────────────────────

const TYPE_BADGE: Record<string, string> = {
  design                 : "bg-violet-100 text-violet-700",
  video                  : "bg-red-100    text-red-700",
  production             : "bg-violet-100 text-violet-700",
  posting                : "bg-sky-100    text-sky-700",
  post                   : "bg-blue-100   text-blue-700",
  "content-creation"     : "bg-blue-100   text-blue-700",
  "social-media"         : "bg-blue-100   text-blue-700",
  ads                    : "bg-amber-100  text-amber-700",
  "digital-marketing"    : "bg-amber-100  text-amber-700",
  "performance-marketing": "bg-amber-100 text-amber-700",
  copy                   : "bg-green-100  text-green-700",
  "it-support"           : "bg-slate-100  text-slate-700",
  it_support             : "bg-slate-100  text-slate-700",
  other                  : "bg-gray-100   text-gray-600",
}

const formatTypeLabel = (type: string | null | undefined): string => {
  if (!type) return "Other"
  const t = type.toLowerCase().trim()
  if (t === "it-support" || t === "it_support") return "IT Support"
  if (t === "content-creation") return "Content Creation"
  if (t === "social-media") return "Social Media"
  if (t === "digital-marketing") return "Digital Marketing"
  if (t === "performance-marketing") return "Performance Marketing"
  if (t === "production") return "🎬 Production"
  if (t === "posting") return "📢 Posting"
  if (t === "video") return "Video"
  if (t === "design") return "Design"
  if (t === "post") return "Post"
  if (t === "ads") return "Ads"
  if (t === "copy") return "Copy"
  return type.replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase())
}

const STATUS_BADGE: Record<string, string> = {
  pending     : "bg-gray-100    text-gray-500",
  in_progress : "bg-blue-100   text-blue-700",
  review      : "bg-amber-100  text-amber-700",
  done        : "bg-emerald-100 text-emerald-700",
  cancelled   : "bg-red-50      text-red-400",
}

const STATUS_DOT: Record<string, string> = {
  pending     : "bg-gray-400",
  in_progress : "bg-blue-500",
  review      : "bg-amber-500",
  done        : "bg-emerald-500",
  cancelled   : "bg-red-400",
}

const STATUS_OPTS: { value: DeliverableStatus; label: string }[] = [
  { value: "pending",     label: "Pending"     },
  { value: "in_progress", label: "In Progress" },
  { value: "review",      label: "Review"      },
  { value: "done",        label: "Done"        },
  { value: "cancelled",   label: "Cancelled"   },
]

const TYPE_OPTS: DeliverableType[] = ["design","video","post","ads","copy","other"]

const PRIORITY_RANK: Record<string,number> = { urgent:3, high:2, medium:1, low:0 }
const PRIORITY_DOT: Record<string,string> = {
  urgent: "bg-red-500", high: "bg-orange-400", medium: "bg-yellow-400", low: "bg-slate-300",
}
const PRIORITY_TEXT: Record<string,string> = {
  urgent: "text-red-600", high: "text-orange-500", medium: "text-yellow-600", low: "text-gray-400",
}
const PRIORITY_STRIPE: Record<string,string> = {
  urgent:"bg-red-500", high:"bg-orange-400", medium:"bg-yellow-400", low:"bg-slate-300",
}
const parseDateOnly = (value: string | null | undefined) => {
  if (!value) return null
  const raw = String(value).slice(0, 10)
  const [y, m, d] = raw.split("-").map(Number)
  if (y && m && d) {
    return new Date(y, m - 1, d)
  }
  const parsed = new Date(value)
  parsed.setHours(0, 0, 0, 0)
  return parsed
}
const startOfToday = () => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}
const isPastDueDate = (value: string | null | undefined) => {
  const due = parseDateOnly(value)
  if (!due) return false
  return due.getTime() < startOfToday().getTime()
}

function resolveDeliverableMonthKey(
  d: FlatDeliverable,
  bundleMap: Map<number, ProductionBundle>,
  curY: number,
  curM: number
): {
  key: string
  label: string
  year: number
  month: number
  isCurrent: boolean
  isLastMonth: boolean
  isFuture: boolean
} {
  const b = bundleMap.get(d.contract_id)
  const titleToCheck = b?.title ?? d.contract_title ?? ""
  const match = titleToCheck.match(/(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[_\s]+(\d{4})/i)
  if (match) {
    const mStr = match[1].toLowerCase().slice(0, 3)
    const y = parseInt(match[2], 10)
    const mIdx = SHORT_MONTHS.findIndex(sm => sm.toLowerCase() === mStr)
    if (mIdx !== -1 && y) {
      const m = mIdx + 1
      const isCur = y === curY && m === curM
      const lastMonthNum = curM === 1 ? 12 : curM - 1
      const lastMonthYear = curM === 1 ? curY - 1 : curY
      const isLast = y === lastMonthYear && m === lastMonthNum
      const isFut = y > curY || (y === curY && m > curM)
      return {
        key: `${y}-${String(m).padStart(2, "0")}`,
        label: `${MONTH_NAMES[mIdx]} ${y}`,
        year: y,
        month: m,
        isCurrent: isCur,
        isLastMonth: isLast,
        isFuture: isFut,
      }
    }
  }

  if (d.period_month && /^\d{4}-\d{2}$/.test(d.period_month)) {
    const [y, m] = d.period_month.split("-").map(Number)
    if (y && m && m >= 1 && m <= 12) {
      const isCur = y === curY && m === curM
      const lastMonthNum = curM === 1 ? 12 : curM - 1
      const lastMonthYear = curM === 1 ? curY - 1 : curY
      const isLast = y === lastMonthYear && m === lastMonthNum
      const isFut = y > curY || (y === curY && m > curM)
      return {
        key: `${y}-${String(m).padStart(2, "0")}`,
        label: `${MONTH_NAMES[m - 1]} ${y}`,
        year: y,
        month: m,
        isCurrent: isCur,
        isLastMonth: isLast,
        isFuture: isFut,
      }
    }
  }

  if (d.due_date) {
    const raw = String(d.due_date).slice(0, 10)
    const [y, m] = raw.split("-").map(Number)
    if (y && m && m >= 1 && m <= 12) {
      const isCur = y === curY && m === curM
      const lastMonthNum = curM === 1 ? 12 : curM - 1
      const lastMonthYear = curM === 1 ? curY - 1 : curY
      const isLast = y === lastMonthYear && m === lastMonthNum
      const isFut = y > curY || (y === curY && m > curM)
      return {
        key: `${y}-${String(m).padStart(2, "0")}`,
        label: `${MONTH_NAMES[m - 1]} ${y}`,
        year: y,
        month: m,
        isCurrent: isCur,
        isLastMonth: isLast,
        isFuture: isFut,
      }
    }
  }

  if (b?.start_date) {
    const raw = String(b.start_date).slice(0, 10)
    const [y, m] = raw.split("-").map(Number)
    if (y && m && m >= 1 && m <= 12) {
      const isCur = y === curY && m === curM
      const lastMonthNum = curM === 1 ? 12 : curM - 1
      const lastMonthYear = curM === 1 ? curY - 1 : curY
      const isLast = y === lastMonthYear && m === lastMonthNum
      const isFut = y > curY || (y === curY && m > curM)
      return {
        key: `${y}-${String(m).padStart(2, "0")}`,
        label: `${MONTH_NAMES[m - 1]} ${y}`,
        year: y,
        month: m,
        isCurrent: isCur,
        isLastMonth: isLast,
        isFuture: isFut,
      }
    }
  }

  return {
    key: "9999-99",
    label: "Ongoing Deliverables",
    year: 9999,
    month: 99,
    isCurrent: false,
    isLastMonth: false,
    isFuture: false,
  }
}

// ─── Flat deliverable row (enriched with contract/client) ─────────────────────

interface FlatDeliverable extends ProdDeliverable {
  client_name: string
  contract_title: string
  contract_id: number
  priority?: string
}

// ─── helpers ──────────────────────────────────────────────────────────────────
const colorFor = (s: string) => {
  const COLORS = ["bg-slate-700","bg-teal-600","bg-violet-600","bg-blue-700","bg-rose-600","bg-amber-600","bg-emerald-600","bg-indigo-600"]
  let h = 0; for (const c of s) h += c.charCodeAt(0)
  return COLORS[h % COLORS.length]
}
const initials = (s: string) => s.split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase()

function formatLocalDate(dateStr: string | null | undefined, opts: Intl.DateTimeFormatOptions) {
  if (!dateStr) return null
  const raw = String(dateStr).slice(0, 10)
  const [y, m, d] = raw.split("-").map(Number)
  if (y && m && d) {
    return new Date(y, m - 1, d).toLocaleDateString("en-US", opts)
  }
  return new Date(dateStr).toLocaleDateString("en-US", opts)
}

// Parse "Label: Value\nLabel: Value" notes into key-value pairs
function parseNotes(notes: string): { label: string; value: string }[] {
  return notes.split("\n").map(line => {
    const idx = line.indexOf(": ")
    if (idx === -1) return null
    return { label: line.slice(0, idx).trim(), value: line.slice(idx + 2).trim() }
  }).filter(Boolean) as { label: string; value: string }[]
}

// ─── Edit / View Deliverable Dialog ──────────────────────────────────────────

function EditDialog({
  item, open, onClose, onSaved, defaultMode = "view",
}: {
  item: FlatDeliverable | null
  open: boolean
  onClose: () => void
  onSaved: () => void
  defaultMode?: "view" | "edit"
}) {
  const [mode, setMode]           = useState<"view"|"edit">(defaultMode)
  const [form, setForm]           = useState<Partial<ProdDeliverable>>({})
  const [saving, setSaving]       = useState(false)
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [templates, setTemplates] = useState<DeliverableTemplate[]>([])
  const [allFields, setAllFields] = useState<Record<string, Array<{ key:string; label:string; type:string; options:string[]|null; placeholder:string|null }>>>({})
  const [dynamicVals, setDynamicVals] = useState<Record<string,string>>({})
  const [plainNoteText, setPlainNoteText] = useState("")
  const [staffList, setStaffList] = useState<{id:number;name:string}[]>([])
  const [fieldsLoading, setFieldsLoading] = useState(false)

  const set    = (k: string, v: any)    => setForm(f => ({ ...f, [k]: v }))
  const setDyn = (k: string, v: string) => setDynamicVals(p => ({ ...p, [k]: v }))

  const selectedCat   = categories.find(c => c.slug === form.type || c.name.toLowerCase() === form.type?.toLowerCase())
  const dynamicFields = selectedCat ? (allFields[selectedCat.name] ?? []) : []

  // Populate form when item changes
  useEffect(() => {
    if (item) {
      setForm({ ...item })
      setPlainNoteText(item.notes ?? "")  // will be refined once allFields loads
      setDynamicVals({})
      setMode(defaultMode)
    }
  }, [item, defaultMode])

  // Load categories + staff when dialog opens
  useEffect(() => {
    if (!open) return
    setFieldsLoading(true)
    Promise.all([
      serviceCategoriesApi.getList(true),
      serviceRequestFieldsApi.getAll(),
      productionApi.getUsers(),
      deliverableTemplateApi.getAll(),
    ]).then(([catsRes, fieldsRes, usersRes, tplRes]) => {
      const cats = (catsRes as any)?.data ?? (catsRes as any) ?? []
      setCategories(Array.isArray(cats) ? cats : [])
      const raw: Record<string, any[]> = (fieldsRes as any)?.data ?? fieldsRes ?? {}
      const mapped: Record<string, Array<{ key:string; label:string; type:string; options:string[]|null; placeholder:string|null }>> = {}
      for (const [cat, flds] of Object.entries(raw)) {
        mapped[cat] = (flds as any[]).map(f => ({
          key: f.field_key, label: f.label, type: f.field_type,
          options: f.options ?? null, placeholder: f.placeholder ?? null,
        }))
      }
      setAllFields(mapped)
      const staff = ((usersRes as any)?.data ?? []).map((u: any) => ({ id: u.id, name: u.name }))
      setStaffList(staff)
      const tpls = ((tplRes as any)?.data ?? []).filter((t: DeliverableTemplate) => t.is_active)
      setTemplates(tpls)
    }).catch(() => {}).finally(() => setFieldsLoading(false))
  }, [open])

  // Pre-populate dynamic field values from saved notes once fields are loaded
  useEffect(() => {
    if (!item?.notes || Object.keys(allFields).length === 0) return
    // Build a label→key map across all categories
    const labelMap: Record<string, string> = {}
    for (const flds of Object.values(allFields)) {
      for (const f of flds) labelMap[f.label.toLowerCase()] = f.key
    }
    const parsed: Record<string, string> = {}
    for (const line of item.notes.split("\n")) {
      const idx = line.indexOf(": ")
      if (idx === -1) continue
      const label = line.slice(0, idx).trim().toLowerCase()
      const value = line.slice(idx + 2).trim()
      const key   = labelMap[label]
      if (key && value) parsed[key] = value
    }
    setDynamicVals(parsed)
    // Strip field lines from the plain notes textarea
    const knownLabels = new Set(Object.values(allFields).flatMap(flds => flds.map(f => f.label.toLowerCase())))
    const plain = item.notes.split("\n")
      .filter(l => {
        const idx = l.indexOf(": ")
        if (idx === -1) return true
        return !knownLabels.has(l.slice(0, idx).trim().toLowerCase())
      })
      .join("\n").trim()
    setPlainNoteText(plain)
  }, [item, allFields])

  const handleSave = async () => {
    if (!item) return
    setSaving(true)
    try {
      const dynNote = dynamicFields
        .filter(f => dynamicVals[f.key])
        .map(f => `${f.label}: ${dynamicVals[f.key]}`)
        .join("\n")
      await productionApi.updateDeliverable(item.id, {
        ...form,
        notes: [plainNoteText.trim(), dynNote].filter(Boolean).join("\n") || undefined,
      } as any)
      onSaved(); onClose()
    } finally { setSaving(false) }
  }

  const parsedNotes = item?.notes ? parseNotes(item.notes) : []
  const plainNotes  = item?.notes
    ? item.notes.split("\n").filter(l => !l.match(/^.+: .+$/)).join("\n").trim()
    : ""

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <DialogTitle>{mode === "view" ? "Deliverable Details" : "Edit Deliverable"}</DialogTitle>
            <div className="flex gap-1">
              <button
                onClick={() => setMode("view")}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  mode === "view" ? "bg-gray-100 text-gray-800" : "text-gray-400 hover:text-gray-600"
                }`}
              >View</button>
              <button
                onClick={() => setMode("edit")}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  mode === "edit" ? "bg-blue-100 text-blue-700" : "text-gray-400 hover:text-gray-600"
                }`}
              >Edit</button>
            </div>
          </div>
        </DialogHeader>

        {/* ── VIEW MODE ── */}
        {mode === "view" && item && (
          <div className="space-y-4 py-1">
            {/* Name + status */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-base font-semibold text-gray-900">{item.name}</p>
                <p className="text-xs text-gray-500 mt-0.5">{item.client_name} — {item.contract_title}</p>
              </div>
              <span className={`text-xs px-2 py-1 rounded-full font-medium flex-shrink-0 ${
                STATUS_BADGE[item.status] ?? "bg-gray-100 text-gray-500"
              }`}>{item.status.replace(/_/g," ")}</span>
            </div>

            {/* Meta grid */}
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs text-gray-400 mb-1">Type</p>
                <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${
                  TYPE_BADGE[item.type] ?? "bg-gray-100 text-gray-600"
                }`}>{formatTypeLabel(item.type)}</span>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs text-gray-400 mb-1">Due Date</p>
                <p className="text-sm font-medium text-gray-800">
                  {item.due_date
                    ? formatLocalDate(item.due_date, { day:"numeric", month:"short", year:"numeric" })
                    : <span className="text-gray-400">Not set</span>}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs text-gray-400 mb-1">Assigned To</p>
                {item.assigned_team ? (
                  <div className="flex items-center gap-2">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white ${
                      colorFor(item.assigned_team)
                    }`}>{initials(item.assigned_team)}</div>
                    <p className="text-sm font-medium text-gray-800">{item.assigned_team}</p>
                  </div>
                ) : <span className="text-gray-400 text-sm">Unassigned</span>}
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs text-gray-400 mb-1">Period / Quota</p>
                <p className="text-sm font-medium text-gray-800">
                  {item.period_month ?? "—"} &nbsp;·&nbsp; {item.quota_consumed} unit{item.quota_consumed !== 1 ? "s" : ""}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3 col-span-2">
                <p className="text-xs text-gray-400 mb-1">Service Template</p>
                {item.template_name ? (
                  <div className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-primary shrink-0" />
                    <p className="text-sm font-medium text-gray-800">{item.template_name}</p>
                  </div>
                ) : (
                  <span className="text-sm text-gray-400">None assigned</span>
                )}
              </div>
            </div>

            {/* Completion & Overdue Details */}
            {(item.is_completed_late || item.overdue_reason || item.completed_at) && (
              <div className="bg-amber-50/80 border border-amber-200 rounded-lg p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-600" />
                    Completion Record
                  </span>
                  {(item.is_completed_late || item.overdue_reason) && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900 border border-amber-300">
                      Completed Late
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-gray-700 pt-1">
                  <div>
                    <span className="text-gray-400 block text-[11px]">Original Due Date</span>
                    <span className="font-medium text-gray-800">
                      {item.original_due_date ? formatLocalDate(item.original_due_date, { day:"numeric", month:"short", year:"numeric" }) : (item.due_date ? formatLocalDate(item.due_date, { day:"numeric", month:"short", year:"numeric" }) : "—")}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[11px]">Completed At</span>
                    <span className="font-medium text-gray-800">
                      {item.completed_at ? formatLocalDate(item.completed_at, { day:"numeric", month:"short", year:"numeric" }) : "—"}
                    </span>
                  </div>
                </div>
                {item.overdue_reason && (
                  <div className="pt-1.5 border-t border-amber-200/60">
                    <span className="text-[11px] font-semibold text-amber-900 block">Reason for Delay:</span>
                    <p className="text-xs text-amber-800 italic mt-0.5 leading-relaxed">&ldquo;{item.overdue_reason}&rdquo;</p>
                  </div>
                )}
              </div>
            )}

            {/* Dynamic fields (parsed from notes) */}
            {parsedNotes.length > 0 && (
              <div className="rounded-lg border border-dashed border-indigo-200 bg-indigo-50/40 p-3 space-y-2">
                <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wide">Request Details</p>
                <div className="grid grid-cols-1 gap-1.5">
                  {parsedNotes.map((kv, i) => (
                    <div key={i} className="flex items-start gap-2 text-sm">
                      <span className="text-gray-400 text-xs min-w-[120px] flex-shrink-0 mt-0.5">{kv.label}</span>
                      <span className="font-medium text-gray-800 break-words">{kv.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Plain notes */}
            {plainNotes && (
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs text-gray-400 mb-1">Notes</p>
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{plainNotes}</p>
              </div>
            )}
          </div>
        )}

        {/* ── EDIT MODE ── */}
        {mode === "edit" && (
          <div className="space-y-3 py-1">
            {/* Name */}
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Name</label>
              <Input className="h-8 text-sm" value={form.name ?? ""} onChange={e => set("name", e.target.value)} />
            </div>

            {/* Type + Status */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Type / Category</label>
                {fieldsLoading ? (
                  <div className="flex items-center gap-2 h-8 text-xs text-gray-400">
                    <Loader2 className="w-3 h-3 animate-spin" /> Loading…
                  </div>
                ) : (
                  <Select value={form.type ?? ""} onValueChange={v => { set("type", v); setDynamicVals({}) }}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {categories.length > 0
                        ? categories.map(c => (
                            <SelectItem key={c.id} value={c.slug}>
                              <span className="flex items-center gap-2">
                                <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ background: c.colour }} />
                                {c.name}
                              </span>
                            </SelectItem>
                          ))
                        : TYPE_OPTS.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)
                      }
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Status</label>
                <Select value={form.status ?? ""} onValueChange={v => set("status", v)}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Due Date + Quota */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Due Date</label>
                <Input className="h-8 text-sm" type="date" value={form.due_date?.slice(0,10) ?? ""} onChange={e => set("due_date", e.target.value || null)} />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Quota Units</label>
                <Input className="h-8 text-sm" type="number" min={0} value={form.quota_consumed ?? 1} onChange={e => set("quota_consumed", Number(e.target.value))} />
              </div>
            </div>

            {/* Assigned To — staff picker */}
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Assigned To</label>
              {staffList.length > 0 ? (
                <Select
                  value={form.assigned_to ? String(form.assigned_to) : (staffList.find(s => s.name === (form.assigned_to_name || form.assigned_team))?.id ? String(staffList.find(s => s.name === (form.assigned_to_name || form.assigned_team))!.id) : (form.assigned_team || "__none__"))}
                  onValueChange={v => {
                    if (v === "__none__") {
                      set("assigned_to", null)
                      set("assigned_team", "")
                    } else {
                      const staff = staffList.find(u => String(u.id) === v || u.name === v)
                      if (staff) {
                        set("assigned_to", staff.id)
                        set("assigned_team", staff.name)
                      } else {
                        set("assigned_team", v)
                      }
                    }
                  }}
                >
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select staff…" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">— Unassigned —</SelectItem>
                    {staffList.map(u => (
                      <SelectItem key={u.id} value={String(u.id)}>
                        <span className="flex items-center gap-2">
                          <span className={`inline-flex w-5 h-5 rounded-full items-center justify-center text-[9px] font-bold text-white shrink-0 ${colorFor(u.name)}`}>
                            {initials(u.name)}
                          </span>
                          {u.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input className="h-8 text-sm" value={form.assigned_team ?? ""} onChange={e => set("assigned_team", e.target.value)} placeholder="e.g. Design Team" />
              )}
            </div>

            {/* Dynamic request fields */}
            {dynamicFields.length > 0 && (
              <div className="rounded-lg border border-dashed border-indigo-200 bg-indigo-50/40 p-3 space-y-3">
                <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wide">
                  {selectedCat?.name} Details
                </p>
                <div className="grid grid-cols-2 gap-3">
              {dynamicFields.map(field => (
                  <div key={field.key} className={field.type === "textarea" || (field.type === "multiselect" && (field.options?.length ?? 0) > 4) ? "col-span-2" : ""}>
                    <label className="text-xs font-medium text-gray-600 mb-1 block">{field.label}</label>
                    {field.type === "textarea" ? (
                      <textarea
                        className="w-full border border-gray-200 rounded-lg text-sm px-3 py-2 min-h-[60px] resize-none focus:outline-none focus:ring-2 focus:ring-indigo-400"
                        placeholder={field.placeholder ?? ""}
                        value={dynamicVals[field.key] ?? ""}
                        onChange={e => setDyn(field.key, e.target.value)}
                      />
                    ) : field.type === "select" && field.options ? (
                      <Select value={dynamicVals[field.key] ?? ""} onValueChange={v => setDyn(field.key, v)}>
                        <SelectTrigger className="h-8 text-sm"><SelectValue placeholder={field.placeholder ?? "Select…"} /></SelectTrigger>
                        <SelectContent>
                          {field.options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    ) : field.type === "multiselect" && field.options ? (
                      <div className="flex flex-wrap gap-1.5">
                        {field.options.map(o => {
                          const selected = (dynamicVals[field.key] ?? "").split(",").filter(Boolean).includes(o)
                          return (
                            <button key={o} type="button"
                              onClick={() => {
                                const cur = (dynamicVals[field.key] ?? "").split(",").filter(Boolean)
                                const next = selected ? cur.filter(x => x !== o) : [...cur, o]
                                setDyn(field.key, next.join(","))
                              }}
                              className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                                selected ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-gray-600 border-gray-300 hover:border-indigo-400"
                              }`}
                            >{o}</button>
                          )
                        })}
                      </div>
                    ) : (
                      <Input
                        className="h-8 text-sm"
                        type={field.type === "number" ? "number" : "text"}
                        placeholder={field.placeholder ?? ""}
                        value={dynamicVals[field.key] ?? ""}
                        onChange={e => setDyn(field.key, e.target.value)}
                      />
                    )}
                  </div>
                ))}
              </div>
              </div>
            )}

            {/* Service Template */}
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Service Template</label>
              <Select
                value={form.deliverable_template_id ? String(form.deliverable_template_id) : "__none__"}
                onValueChange={v => set("deliverable_template_id", v === "__none__" ? null : Number(v))}
              >
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue placeholder="No template…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— No template —</SelectItem>
                  {(() => {
                    const curSlug    = form.type ?? ""
                    const curCatName = categories.find(c => c.slug === curSlug)?.name ?? ""
                    const matched    = templates.filter(t =>
                      !curSlug || t.category === curSlug || t.category === curCatName
                    )
                    const list = matched.length > 0 ? matched : templates
                    return list.map(t => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        <span className="flex items-center gap-2">
                          <Layers className="w-3 h-3 text-primary shrink-0" />
                          {t.name}
                        </span>
                      </SelectItem>
                    ))
                  })()}
                </SelectContent>
              </Select>
            </div>

            {/* Notes */}
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Notes</label>
              <textarea
                className="w-full border border-gray-200 rounded-lg text-sm px-3 py-2 min-h-[56px] resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={plainNoteText} onChange={e => setPlainNoteText(e.target.value)}
                placeholder="Any additional notes…"
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
          {mode === "edit" && (
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />} Save
            </Button>
          )}
          {mode === "view" && (
            <Button size="sm" variant="outline" onClick={() => setMode("edit")}>
              <Pencil className="w-3.5 h-3.5 mr-1.5" /> Edit
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export interface DeliverablesSidebarStats {
  total: number
  done: number
  overdue: number
  week: number
  review: number
  unassigned: number
  currentMonth: number
  clients: { name: string; count: number }[]
  types: { type: string; count: number }[]
  months: { key: string; label: string; count: number; isCurrent: boolean }[]
}

interface Props {
  contractId?: number | null
  hideContractFilter?: boolean
  className?: string
  onAddClick?: () => void
  refreshKey?: number
  initialBundles?: ProductionBundle[]
  externalQueue?: string
  externalClient?: string
  externalType?: string
  externalMonth?: string
  onQueueChange?: (queue: string) => void
  onStatsCalculated?: (stats: DeliverablesSidebarStats) => void
}

export default function DeliverablePanel({
  contractId,
  hideContractFilter,
  className,
  onAddClick,
  refreshKey,
  initialBundles,
  externalQueue,
  externalClient,
  externalType,
  externalMonth,
  onQueueChange,
  onStatsCalculated,
}: Props) {
  const { user, roles, permissions } = useAuth()
  const [bundles,      setBundles]      = useState<ProductionBundle[]>(() => {
    if (initialBundles && initialBundles.length > 0) return initialBundles
    const cached = getPageCache<{ bundles?: ProductionBundle[] }>(PAGE_KEYS.WORK_CONTRACTS)
    return cached?.bundles ?? []
  })
  const [deliverables, setDeliverables] = useState<FlatDeliverable[]>([])
  const [loading,      setLoading]      = useState(true)
  const [loadError,    setLoadError]    = useState("")
  const [refreshing,   setRefreshing]   = useState(false)

  // Check if current user has rights to assign or reassign deliverables
  const canAssignDeliverable = useMemo(() => {
    if (!user) return false
    const roleList = (roles || []).map(r => String(r).toLowerCase().replace(/[-_]/g, ''))
    const isAdminOrManager = roleList.some(r => [
      'admin', 'superadmin', 'manager', 'productionmanager',
      'operationdirector', 'director', 'owner', 'hr', 'productionstaff', 'crmmanager', 'crmstaff'
    ].includes(r))
    if (isAdminOrManager) return true
    const permList = (permissions || []).map(p => String(p).toLowerCase())
    if (permList.some(p => p.includes('deliverable') || p.includes('production') || p.includes('assign') || p.includes('task') || p.includes('edit'))) return true
    return false
  }, [user, roles, permissions])

  // Filters
  const [fStatus,   setFStatus]   = useState("")
  const [fType,     setFType]     = useState(externalType || "")
  const [fContract, setFContract] = useState(contractId ? String(contractId) : "")
  const [fTeam,     setFTeam]     = useState("")
  const [fAssignee, setFAssignee] = useState("")  // "" | "unassigned" | user id string
  const [fDue,      setFDue]      = useState("")  // "" | "overdue" | "today" | "week"
  const [fMonth,    setFMonth]    = useState(externalMonth || "")  // "" | "YYYY-MM"
  const [fClient,   setFClient]   = useState(externalClient || "")
  const [search,    setSearch]    = useState("")

  // Sync external filters from function sidebar
  useEffect(() => {
    if (externalClient !== undefined) setFClient(externalClient || "")
  }, [externalClient])

  useEffect(() => {
    if (externalType !== undefined) setFType(externalType || "")
  }, [externalType])

  useEffect(() => {
    if (externalMonth !== undefined) setFMonth(externalMonth || "")
  }, [externalMonth])

  useEffect(() => {
    if (!externalQueue) return
    if (externalQueue === "all") {
      setScopeFilter("all")
      setFDue("")
      setFStatus("")
      setFAssignee("")
    } else if (externalQueue === "current") {
      setScopeFilter("current")
      setFDue("")
      setFStatus("")
    } else if (externalQueue === "overdue") {
      setScopeFilter("overdue")
      setFDue("overdue")
      setFStatus("")
    } else if (externalQueue === "week") {
      setScopeFilter("all")
      setFDue("week")
      setFStatus("")
    } else if (externalQueue === "review") {
      setScopeFilter("review")
      setFStatus("review")
      setFDue("")
    } else if (externalQueue === "unassigned") {
      setScopeFilter("all")
      setFAssignee("unassigned")
    } else if (externalQueue === "done") {
      setScopeFilter("all")
      setFStatus("done")
      setFDue("")
    }
  }, [externalQueue])

  const monthOptions = useMemo(() => {
    const defaultMonths = ["2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09"]
    const keys = new Set<string>(defaultMonths)
    deliverables.forEach(d => {
      if (d.due_date) keys.add(d.due_date.slice(0, 7))
      if (d.period_month) keys.add(d.period_month)
    })
    return Array.from(keys).sort().reverse()
  }, [deliverables])

  // UI state
  const [selectedDeliverable, setSelectedDeliverable] = useState<FlatDeliverable | null>(null)
  const [editItem,          setEditItem]          = useState<FlatDeliverable | null>(null)
  const [editMode,          setEditMode]          = useState<"view"|"edit">("view")
  const [expanded,          setExpanded]          = useState<Set<number>>(new Set()) // subtasks expanded
  const [scopeFilter,       setScopeFilter]       = useState<"all" | "current" | "overdue" | "review">(() => {
    if (externalQueue === "all" || externalQueue === "overdue" || externalQueue === "review") {
      return externalQueue
    }
    return "current"
  })
  const [expandedMonths,    setExpandedMonths]    = useState<Set<string>>(new Set())
  const [expandedCompanies, setExpandedCompanies] = useState<Set<string>>(new Set())

  const hydrateDeliverable = useCallback(async (d: FlatDeliverable) => {
    try {
      const bundleRes = await productionApi.getBundle(d.contract_id)
      const bundle = (bundleRes as any)?.data as ProductionBundle | undefined
      if (!bundle) return
      const fresh = (bundle.deliverables ?? []).find(x => x.id === d.id)
      if (!fresh) return
      const enriched: FlatDeliverable = {
        ...d,
        ...fresh,
        client_name: bundle.client_name ?? d.client_name,
        contract_title: bundle.package_name ?? bundle.title ?? d.contract_title,
        contract_id: bundle.id ?? d.contract_id,
      }
      setSelectedDeliverable(prev => prev && prev.id === d.id ? enriched : prev)
    } catch {
      // Keep optimistic modal payload if refresh fails.
    }
  }, [])

  const openView = (d: FlatDeliverable) => {
    setSelectedDeliverable(d)
    void hydrateDeliverable(d)
  }
  const openEdit = (d: FlatDeliverable) => {
    setSelectedDeliverable(d)
    void hydrateDeliverable(d)
  }

  // Sync contractId prop → filter
  useEffect(() => {
    setFContract(contractId ? String(contractId) : "")
  }, [contractId])

  // Sync initialBundles prop when changed
  useEffect(() => {
    if (initialBundles && initialBundles.length > 0) setBundles(initialBundles)
  }, [initialBundles])

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true); else setRefreshing(true)
    setLoadError("")
    try {
      // Load bundle list
      const bundlesRes = await productionApi.getBundles({ status: "active,pending,draft,completed" })
      const allBundles: ProductionBundle[] = (bundlesRes as any).data ?? []
      setBundles(allBundles)

      let flat: FlatDeliverable[] = []
      if (contractId) {
        // Single contract: only fetch that one bundle
        const singleRes = await productionApi.getBundle(contractId).catch(() => null)
        const fb = (singleRes as any)?.data as ProductionBundle | null
        if (fb) {
          for (const d of fb.deliverables ?? []) {
            flat.push({ ...d, client_name: fb.client_name, contract_title: fb.package_name ?? fb.title, contract_id: fb.id })
          }
        }
      } else {
        // All contracts: load all deliverables in ONE bulk query instead of 50 separate requests!
        const allDelivRes = await productionApi.getMyDeliverables(true).catch(() => null)
        const delivList = (allDelivRes as any)?.data ?? []
        flat = delivList.map((d: any) => ({
          ...d,
          client_name: d.client_name ?? d.contract?.client_name ?? "",
          contract_title: d.contract_title ?? d.contract?.title ?? "",
          contract_id: d.crm_contract_id ?? d.contract?.id ?? 0,
        }))
      }
      setDeliverables(flat)
      setSelectedDeliverable(prev => prev ? (flat.find(x => x.id === prev.id) ?? prev) : null)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load deliverables")
    } finally {
      setLoading(false); setRefreshing(false)
    }
  }, [contractId])

  // Staff list for inline assignment
  const [staffList, setStaffList] = useState<{ id: number; name: string }[]>([])
  useEffect(() => {
    productionApi.getUsers()
      .then(r => setStaffList(((r as any).data ?? []).map((u: any) => ({ id: u.id, name: u.name }))))
      .catch(() => {})
  }, [])

  useEffect(() => { load() }, [load, refreshKey])

  const handleAssignDeliverable = async (id: number, staffIdOrName: string) => {
    let newUserId: number | null = null
    let newUserName: string | null = null

    if (staffIdOrName && staffIdOrName !== "__none__") {
      const matched = staffList.find(u => String(u.id) === staffIdOrName || u.name === staffIdOrName)
      if (matched) {
        newUserId = matched.id
        newUserName = matched.name
      } else {
        newUserName = staffIdOrName
      }
    }

    // Optimistic UI update
    setDeliverables(prev => prev.map(d => {
      if (d.id !== id) return d
      return {
        ...d,
        assigned_to: newUserId,
        assigned_to_name: newUserName,
        assigned_team: newUserName,
      }
    }))

    try {
      await productionApi.updateDeliverable(id, {
        assigned_to: newUserId,
        assigned_team: newUserName || null,
      } as any)
    } catch {
      load(true) // rollback on error
    }
  }

  const handleDelete = async (id: number) => {
    if (!(await appConfirm("Delete this deliverable?"))) return
    await productionApi.deleteDeliverable(id)
    await load(true)
  }

  const [overdueTargetDeliverable, setOverdueTargetDeliverable] = useState<ProdDeliverable | null>(null)

  const handleStatusChange = async (id: number, status: DeliverableStatus) => {
    const target = deliverables.find(d => d.id === id)
    const isPastDue = target?.due_date && new Date(target.due_date).getTime() < new Date().setHours(0,0,0,0) && target.status !== "done" && target.status !== "cancelled"
    const activeTasks = (target?.tasks ?? []).filter(t => t.status !== "cancelled")
    const allTasksDone = activeTasks.length > 0 && activeTasks.every(t => t.status === "done")
    if ((status === "done" || (status as any) === "completed") && isPastDue && !allTasksDone) {
      setOverdueTargetDeliverable(target)
      return
    }
    await productionApi.updateDeliverable(id, { status })
    await load(true)
  }

  const handleConfirmOverdueCompletion = async (reason: string) => {
    if (!overdueTargetDeliverable) return
    await productionApi.updateDeliverable(overdueTargetDeliverable.id, {
      status: "done",
      overdue_reason: reason,
    } as any)
    setOverdueTargetDeliverable(null)
    await load(true)
  }

  const toggleExpand = (id: number) =>
    setExpanded(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next })

  // Task management state (for cross-contract view)
  const [addingTaskFor, setAddingTaskFor] = useState<number|null>(null)
  const [newTaskTitle,  setNewTaskTitle]  = useState("")
  const [savingTask,    setSavingTask]    = useState(false)

  const handlePanelAddTask = async (deliverableId: number) => {
    if (!newTaskTitle.trim()) return
    setSavingTask(true)
    try {
      await productionApi.createTask(deliverableId, { title: newTaskTitle.trim(), status: "pending", priority: "medium" })
      setAddingTaskFor(null)
      setNewTaskTitle("")
      load(true)
    } finally { setSavingTask(false) }
  }

  // All unique teams for filter
  const teams = useMemo(
    () => Array.from(new Set(deliverables.map(d => d.assigned_team).filter(Boolean))) as string[],
    [deliverables]
  )

  const filtered = useMemo(() => {
    return deliverables.filter(d => {
      if (fStatus   && d.status !== fStatus)                           return false
      if (fType     && d.type !== fType)                               return false
      if (fContract && String(d.contract_id) !== fContract)            return false
      if (fClient   && d.client_name.toLowerCase() !== fClient.toLowerCase()) return false
      if (fTeam     && d.assigned_team !== fTeam)                      return false
      if (fAssignee) {
        if (fAssignee === "unassigned") {
          if (d.assigned_to || d.assigned_team) return false
        } else {
          if (String(d.assigned_to) !== fAssignee) return false
        }
      }
      if (fMonth) {
        const monthKey = d.due_date ? d.due_date.slice(0, 7) : d.period_month
        if (monthKey !== fMonth) return false
      }
      if (search && !d.name.toLowerCase().includes(search.toLowerCase())
        && !d.client_name.toLowerCase().includes(search.toLowerCase())) return false
      if (fDue) {
        const isActive = d.status !== "done" && d.status !== "cancelled"
        if (!isActive) return false
        const now = startOfToday()
        const todayEnd = new Date(now); todayEnd.setHours(23, 59, 59, 999)
        const weekEnd  = new Date(now); weekEnd.setDate(weekEnd.getDate() + 7)
        const due = parseDateOnly(d.due_date)
        if (fDue === "overdue") { if (!due || due >= now) return false }
        if (fDue === "today")   { if (!due || due < now || due > todayEnd) return false }
        if (fDue === "week")    { if (!due || due <= todayEnd || due > weekEnd) return false }
      }
      return true
    })
  }, [deliverables, fStatus, fType, fContract, fClient, fTeam, fAssignee, fMonth, search, fDue])

  // Memoized bundle map
  const bundleMap = useMemo(() => {
    const map = new Map<number, ProductionBundle>()
    for (const b of bundles) {
      if (b.id) map.set(b.id, b)
    }
    return map
  }, [bundles])

  const { curY, curM } = useMemo(() => {
    const d = new Date()
    return { curY: d.getFullYear(), curM: d.getMonth() + 1 }
  }, [])

  // Calculate and push stats to external Function Sidebar
  useEffect(() => {
    if (!onStatsCalculated || deliverables.length === 0) return

    const nowD = startOfToday()
    const todayEndD = new Date(nowD); todayEndD.setHours(23, 59, 59, 999)
    const weekEndD  = new Date(nowD); weekEndD.setDate(weekEndD.getDate() + 7)

    const total = deliverables.length
    const done = deliverables.filter(d => d.status === "done").length
    const active = deliverables.filter(d => d.status !== "done" && d.status !== "cancelled")
    const overdue = active.filter(d => isPastDueDate(d.due_date)).length
    const week = active.filter(d => {
      const due = parseDateOnly(d.due_date)
      return due && due > todayEndD && due <= weekEndD
    }).length
    const review = deliverables.filter(d => d.status === "review").length
    const unassigned = deliverables.filter(d => !d.assigned_to && !d.assigned_team).length

    const currentMonth = deliverables.filter(d => {
      const info = resolveDeliverableMonthKey(d, bundleMap, curY, curM)
      return info.isCurrent
    }).length

    const clientMap: Record<string, number> = {}
    for (const d of deliverables) {
      const c = d.client_name || "Unassigned"
      clientMap[c] = (clientMap[c] || 0) + 1
    }
    const clients = Object.entries(clientMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)

    const typeMap: Record<string, number> = {}
    for (const d of deliverables) {
      const t = d.type || "other"
      typeMap[t] = (typeMap[t] || 0) + 1
    }
    const types = Object.entries(typeMap)
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count)

    const monthMap: Record<string, { label: string; count: number; isCurrent: boolean; year: number; month: number }> = {}
    for (const d of deliverables) {
      const info = resolveDeliverableMonthKey(d, bundleMap, curY, curM)
      if (!monthMap[info.key]) {
        monthMap[info.key] = { label: info.label, count: 0, isCurrent: info.isCurrent, year: info.year, month: info.month }
      }
      monthMap[info.key].count++
    }
    const months = Object.entries(monthMap)
      .map(([key, data]) => ({ key, label: data.label, count: data.count, isCurrent: data.isCurrent, year: data.year, month: data.month }))
      .sort((a, b) => {
        if (a.isCurrent && !b.isCurrent) return -1
        if (!a.isCurrent && b.isCurrent) return 1
        if (a.year !== b.year) return b.year - a.year
        return b.month - a.month
      })

    onStatsCalculated({
      total,
      done,
      overdue,
      week,
      review,
      unassigned,
      currentMonth,
      clients,
      types,
      months,
    })
  }, [deliverables, onStatsCalculated, bundleMap, curY, curM])

  interface CompanyGroup {
    client: string
    contractId: number
    contractTitle: string
    items: FlatDeliverable[]
    doneCount: number
    totalCount: number
    overdueCount: number
  }

  interface MonthGroup {
    key: string
    label: string
    year: number
    month: number
    isCurrent: boolean
    isLastMonth: boolean
    isFuture: boolean
    companies: CompanyGroup[]
    totalCount: number
    doneCount: number
    overdueCount: number
  }

  const monthGroups = useMemo<MonthGroup[]>(() => {
    const map = new Map<string, {
      info: ReturnType<typeof resolveDeliverableMonthKey>
      companyMap: Map<string, CompanyGroup>
    }>()

    for (const d of filtered) {
      const monthInfo = resolveDeliverableMonthKey(d, bundleMap, curY, curM)
      if (!map.has(monthInfo.key)) {
        map.set(monthInfo.key, {
          info: monthInfo,
          companyMap: new Map()
        })
      }
      const mEntry = map.get(monthInfo.key)!
      const companyKey = d.client_name || "Unassigned Client"
      if (!mEntry.companyMap.has(companyKey)) {
        mEntry.companyMap.set(companyKey, {
          client: companyKey,
          contractId: d.contract_id,
          contractTitle: d.contract_title || "Standard Contract",
          items: [],
          doneCount: 0,
          totalCount: 0,
          overdueCount: 0,
        })
      }
      const cEntry = mEntry.companyMap.get(companyKey)!
      cEntry.items.push(d)
      cEntry.totalCount++
      if (d.status === "done") cEntry.doneCount++
      if (d.status !== "done" && d.status !== "cancelled" && isPastDueDate(d.due_date)) {
        cEntry.overdueCount++
      }
    }

    const list: MonthGroup[] = []
    for (const [key, data] of map.entries()) {
      const companies = Array.from(data.companyMap.values()).sort((a, b) => a.client.localeCompare(b.client))
      const totalCount = companies.reduce((acc, c) => acc + c.totalCount, 0)
      const doneCount = companies.reduce((acc, c) => acc + c.doneCount, 0)
      const overdueCount = companies.reduce((acc, c) => acc + c.overdueCount, 0)
      list.push({
        key,
        label: data.info.label,
        year: data.info.year,
        month: data.info.month,
        isCurrent: data.info.isCurrent,
        isLastMonth: data.info.isLastMonth,
        isFuture: data.info.isFuture,
        companies,
        totalCount,
        doneCount,
        overdueCount,
      })
    }

    // Sort: Current month first, then descending by year & month
    return list.sort((a, b) => {
      if (a.isCurrent && !b.isCurrent) return -1
      if (!a.isCurrent && b.isCurrent) return 1
      if (a.year !== b.year) return b.year - a.year
      return b.month - a.month
    })
  }, [filtered, bundleMap, curY, curM])

  const displayedMonthGroups = useMemo(() => {
    if (scopeFilter === "current") {
      const cur = monthGroups.filter(m => m.isCurrent)
      if (cur.length > 0) return cur
      const last = monthGroups.filter(m => m.isLastMonth)
      return last.length > 0 ? last : monthGroups.slice(0, 1)
    }
    if (scopeFilter === "overdue") {
      return monthGroups.filter(m => m.overdueCount > 0)
    }
    if (scopeFilter === "review") {
      return monthGroups.filter(m => m.companies.some(c => c.items.some(d => d.status === "review")))
    }
    return monthGroups
  }, [monthGroups, scopeFilter])

  // Auto-expand current month on initial load so deliverables are immediately visible
  const hasInitializedExpansion = useRef(false)
  useEffect(() => {
    if (!hasInitializedExpansion.current && monthGroups.length > 0) {
      hasInitializedExpansion.current = true
      const currentMonth = monthGroups.find(m => m.isCurrent) || monthGroups[0]
      if (currentMonth) {
        setExpandedMonths(new Set([currentMonth.key]))
        const compKeys = new Set(currentMonth.companies.map(c => `${currentMonth.key}__${c.client}`))
        setExpandedCompanies(compKeys)
      }
    }
  }, [monthGroups])

  const toggleMonth = (key: string) => {
    setExpandedMonths(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const toggleCompany = (compKey: string) => {
    setExpandedCompanies(prev => {
      const next = new Set(prev)
      if (next.has(compKey)) next.delete(compKey)
      else next.add(compKey)
      return next
    })
  }

  const collapseAllGroups = () => {
    setExpandedMonths(new Set())
    setExpandedCompanies(new Set())
    setExpanded(new Set())
  }

  const expandAllGroups = () => {
    const allMonths = new Set(monthGroups.map(m => m.key))
    const allComps = new Set<string>()
    for (const m of monthGroups) {
      for (const c of m.companies) {
        allComps.add(`${m.key}__${c.client}`)
      }
    }
    setExpandedMonths(allMonths)
    setExpandedCompanies(allComps)
  }

  // Stats summary (from ALL deliverables, not filtered — so KPI cards show true totals)
  const totalCount    = deliverables.length
  const doneCount     = deliverables.filter(d => d.status === "done").length
  const activeAll     = deliverables.filter(d => d.status !== "done" && d.status !== "cancelled")
  const bannerOverdue = activeAll.filter(d => isPastDueDate(d.due_date)).length
  const nowBanner     = startOfToday()
  const todayEndBanner = new Date(nowBanner); todayEndBanner.setHours(23, 59, 59, 999)
  const weekEndBanner  = new Date(nowBanner); weekEndBanner.setDate(weekEndBanner.getDate() + 7)
  const bannerToday   = activeAll.filter(d => { const due = parseDateOnly(d.due_date); return due && due >= nowBanner && due <= todayEndBanner }).length
  const bannerWeek    = activeAll.filter(d => { const due = parseDateOnly(d.due_date); return due && due > todayEndBanner && due <= weekEndBanner }).length

  const hasFilters = !!(fStatus || fType || fContract || fTeam || fAssignee || fDue || fMonth || search || (contractId ? false : scopeFilter !== "current"))

  // Helper to render an individual deliverable row
  const renderDeliverableRow = (d: FlatDeliverable) => {
    const isExpanded = expanded.has(d.id)
    const taskCount  = d.tasks?.length ?? 0
    const tasksDone  = (d.tasks ?? []).filter(t => t.status === "done").length
    const pastDue    = isPastDueDate(d.due_date) && d.status !== "done" && d.status !== "cancelled"
    const isDone     = d.status === "done"
    const isSelected = selectedDeliverable?.id === d.id

    return (
      <div
        key={d.id}
        className={`border-b border-gray-100 last:border-0 transition-colors group ${
          isSelected ? "bg-blue-50/80 border-l-4 border-l-blue-600 shadow-2xs" : "hover:bg-slate-50/60"
        }`}
      >
        <div
          className="flex items-center gap-2.5 px-4 py-3 cursor-pointer"
          onClick={() => openView(d)}
        >
          {/* Priority stripe */}
          <div className={`w-1 h-7 rounded-full flex-shrink-0 ${PRIORITY_STRIPE[d.priority || "medium"] ?? "bg-slate-200"}`} />

          {/* Subtask expand chevron */}
          <button
            onClick={(e) => { e.stopPropagation(); toggleExpand(d.id) }}
            className="p-1 text-gray-400 hover:text-blue-600 rounded transition-colors flex-shrink-0"
            title={isExpanded ? "Collapse subtasks" : "Expand subtasks"}
          >
            {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>

          {/* Main Deliverable Title & Type */}
          <div className="flex-1 min-w-0 pr-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-xs font-semibold ${isDone ? "line-through text-gray-400" : isSelected ? "text-blue-900 font-bold" : "text-gray-800"}`}>
                <span className="font-mono font-bold text-slate-500 mr-1.5">#{d.id} -</span>
                {d.name}
              </span>
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${TYPE_BADGE[d.type] ?? "bg-gray-100 text-gray-600"}`}>
                {formatTypeLabel(d.type)}
              </span>
            </div>
          </div>

          {/* Inline Staff Assignment */}
          <div className="flex-shrink-0" onClick={e => e.stopPropagation()}>
            <Select
              value={d.assigned_to ? String(d.assigned_to) : (d.assigned_team || "__none__")}
              onValueChange={v => handleAssignDeliverable(d.id, v)}
              disabled={!canAssignDeliverable}
            >
              <SelectTrigger className={`h-6 text-[11px] border border-gray-200 shadow-none px-2 py-0 gap-1.5 w-auto max-w-[130px] rounded-lg transition-colors ${
                d.assigned_to || d.assigned_team ? "bg-white text-gray-800 font-medium" : "bg-gray-50 text-gray-400 italic"
              }`}>
                <Users className="w-3 h-3 text-gray-400 flex-shrink-0" />
                <SelectValue placeholder="Unassigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Unassigned</SelectItem>
                {staffList.map(u => (
                  <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Due date pill */}
          <div className="flex-shrink-0 hidden sm:block">
            {d.due_date ? (
              <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md ${
                pastDue
                  ? "bg-red-50 text-red-600 border border-red-200 font-bold"
                  : "bg-gray-50 text-gray-500 border border-gray-200"
              }`}>
                <Calendar className="w-3 h-3" />
                {new Date(d.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                {pastDue && <span className="text-[10px] font-bold text-red-600 ml-0.5">!</span>}
              </span>
            ) : (
              <span className="text-[11px] text-gray-300 italic px-2">No due date</span>
            )}
          </div>

          {/* Deliverable Status Select */}
          <div className="flex-shrink-0" onClick={e => e.stopPropagation()}>
            <Select
              value={d.status}
              onValueChange={v => handleStatusChange(d.id, v as DeliverableStatus)}
            >
              <SelectTrigger className={`h-6 text-[11px] font-semibold border-0 shadow-none px-2 py-0 rounded-full gap-1 w-auto flex-shrink-0 ${STATUS_BADGE[d.status] ?? "bg-gray-100 text-gray-600"}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[d.status] ?? "bg-gray-400"}`} />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTS.map(o => (
                  <SelectItem key={o.value} value={o.value}>
                    <div className="flex items-center gap-1.5">
                      <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[o.value] ?? "bg-gray-400"}`} />
                      <span>{o.label}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Completed Late Badge */}
          {(d.is_completed_late || (d.status === "done" && d.overdue_reason)) && (
            <span
              className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 flex-shrink-0 cursor-help"
              title={d.overdue_reason ? `Completed late: ${d.overdue_reason}` : "Completed after original due date"}
            >
              Completed Late
            </span>
          )}

          {/* Subtasks Count Button */}
          <button
            onClick={(e) => { e.stopPropagation(); toggleExpand(d.id); openView(d) }}
            className={`flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full flex-shrink-0 transition-colors ${
              isExpanded
                ? "bg-blue-100 text-blue-700"
                : taskCount > 0
                  ? "bg-blue-50 text-blue-600 hover:bg-blue-100"
                  : "bg-gray-50 text-gray-400 hover:bg-gray-100"
            }`}
          >
            {taskCount > 0 ? `${tasksDone}/${taskCount} tasks` : "+ Tasks"}
          </button>

          {/* Actions */}
          <div className="flex items-center gap-1 opacity-60 group-hover:opacity-100 transition-opacity flex-shrink-0" onClick={e => e.stopPropagation()}>
            <button
              className={`p-1 rounded transition-colors ${isSelected ? "text-blue-600 bg-blue-100" : "text-gray-400 hover:text-indigo-600 hover:bg-indigo-50"}`}
              title="View details side panel"
              onClick={() => openView(d)}
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
            <button
              className="p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
              title="Edit"
              onClick={() => openEdit(d)}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            {d.contract_period_id && d.status !== "done" && d.status !== "cancelled" && (
              <button
                className="p-1 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded transition-colors"
                title="Carry over to next month"
                onClick={async () => {
                  if (!(await appConfirm(`Carry over "${d.name}" to next month?`))) return
                  await productionApi.carryOverDeliverable(d.id)
                  load(true)
                }}
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              className="p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
              title="Delete"
              onClick={() => handleDelete(d.id)}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Subtask checklist drawer */}
        {isExpanded && (
          <div className="bg-slate-50/80 border-t border-gray-100 pl-8 pr-4 py-2">
            {(d.tasks ?? []).map(t => (
              <div key={t.id} className="flex items-center gap-2 py-1.5 border-b border-gray-100/60 last:border-0">
                <div className={`w-1 h-3 rounded-full flex-shrink-0 ${PRIORITY_STRIPE[t.priority] ?? "bg-slate-200"}`} />
                <button
                  onClick={() => {
                    const next: TaskStatus = t.status === "done" ? "in_progress" : "done"
                    productionApi.updateTask(t.id, { status: next }).then(() => load(true))
                  }}
                  className="flex-shrink-0 hover:scale-110 transition-transform"
                  title={t.status === "done" ? "Mark not done" : "Mark done"}
                >
                  {t.status === "done" ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-gray-300 hover:text-blue-400" />
                  )}
                </button>
                <div className="flex items-center gap-1.5 flex-1 min-w-0">
                  <TaskIdBadge id={t.id} taskCode={t.task_code} size="xs" />
                  <p className={`text-[12px] flex-1 min-w-0 truncate ${t.status === "done" ? "line-through text-gray-400" : "text-gray-700"}`}>
                    {t.title}
                  </p>
                </div>
                {t.assignee_name && (
                  <span className="text-[10px] text-gray-400 hidden md:block">{t.assignee_name}</span>
                )}
                {t.due_date && (
                  <span className="text-[10px] text-gray-400 hidden md:block whitespace-nowrap">
                    {new Date(t.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </span>
                )}
                <Select
                  value={t.status}
                  onValueChange={v => productionApi.updateTask(t.id, { status: v as TaskStatus }).then(() => load(true))}
                >
                  <SelectTrigger className={`h-5 text-[10px] border-0 p-0 shadow-none bg-transparent gap-1 w-auto flex-shrink-0 font-medium ${
                    t.status === "done"        ? "text-emerald-600" :
                    t.status === "in_progress" ? "text-blue-600"    :
                    t.status === "review"      ? "text-amber-600"   :
                    t.status === "cancelled"   ? "text-red-400"     : "text-gray-500"
                  }`}>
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
              </div>
            ))}

            {/* Inline add task input */}
            {addingTaskFor === d.id ? (
              <div className="mt-2 flex items-center gap-2 bg-blue-50/70 p-2 rounded-lg border border-blue-100">
                <Input
                  className="h-7 text-xs flex-1 bg-white"
                  placeholder="Subtask title…"
                  autoFocus
                  value={newTaskTitle}
                  onChange={e => setNewTaskTitle(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter") handlePanelAddTask(d.id)
                    if (e.key === "Escape") { setAddingTaskFor(null); setNewTaskTitle("") }
                  }}
                />
                <Button size="sm" className="h-7 text-xs px-2.5" onClick={() => handlePanelAddTask(d.id)} disabled={savingTask || !newTaskTitle.trim()}>
                  {savingTask ? <Loader2 className="w-3 h-3 animate-spin" /> : "Add"}
                </Button>
                <Button variant="ghost" size="sm" className="h-7 text-xs px-1.5" onClick={() => { setAddingTaskFor(null); setNewTaskTitle("") }}>✕</Button>
              </div>
            ) : (
              <button
                onClick={() => { setAddingTaskFor(d.id); setNewTaskTitle("") }}
                className="mt-1 flex items-center gap-1 text-[11px] text-gray-400 hover:text-blue-600 hover:bg-blue-50/50 px-2 py-1 rounded transition-colors"
              >
                <Plus className="w-3 h-3" /> Add subtask
              </button>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className={`flex flex-col h-full overflow-hidden ${className ?? ""}`}>

      {/* ── Executive Command Center KPI Cards ────────────────────── */}
      {!loading && !contractId && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-5 pt-3.5 pb-2.5 bg-slate-50/60 border-b border-gray-100 flex-shrink-0">
          {/* Total Work */}
          <div
            onClick={() => { setScopeFilter("all"); setFDue(""); setFStatus(""); onQueueChange?.("all") }}
            className={`p-3 rounded-xl border transition-all cursor-pointer ${
              scopeFilter === "all" && !fDue && !fStatus
                ? "bg-white border-blue-500 shadow-xs ring-1 ring-blue-500/20"
                : "bg-white/80 border-gray-200 hover:border-gray-300 hover:bg-white"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Total Deliverables</span>
              <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
                <Package className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-xl font-bold text-gray-900">{totalCount}</div>
            <p className="text-[11px] text-gray-400 mt-0.5">Across all client bundles</p>
          </div>

          {/* Velocity / Completion */}
          <div
            onClick={() => { setFStatus(fStatus === "done" ? "" : "done") }}
            className={`p-3 rounded-xl border transition-all cursor-pointer ${
              fStatus === "done"
                ? "bg-white border-emerald-500 shadow-xs ring-1 ring-emerald-500/20"
                : "bg-white/80 border-gray-200 hover:border-gray-300 hover:bg-white"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Completion Velocity</span>
              <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
                <TrendingUp className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-gray-900">{totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0}%</span>
              <span className="text-xs text-gray-400 font-medium">({doneCount}/{totalCount})</span>
            </div>
            <p className="text-[11px] text-emerald-600 font-medium mt-0.5">Fully verified & delivered</p>
          </div>

          {/* Overdue */}
          <div
            onClick={() => { setScopeFilter("overdue"); setFDue(fDue === "overdue" ? "" : "overdue"); onQueueChange?.("overdue") }}
            className={`p-3 rounded-xl border transition-all cursor-pointer ${
              fDue === "overdue"
                ? "bg-red-50/50 border-red-500 shadow-xs ring-1 ring-red-500/20"
                : bannerOverdue > 0
                  ? "bg-white border-red-200 hover:border-red-300 hover:bg-red-50/20"
                  : "bg-white/80 border-gray-200 hover:border-gray-300"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Past Deadline</span>
              <div className={`p-1.5 rounded-lg ${bannerOverdue > 0 ? "bg-red-100 text-red-600" : "bg-gray-100 text-gray-400"}`}>
                <AlertTriangle className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className={`text-xl font-bold ${bannerOverdue > 0 ? "text-red-600" : "text-gray-900"}`}>{bannerOverdue}</div>
            <p className={`text-[11px] font-medium mt-0.5 ${bannerOverdue > 0 ? "text-red-500" : "text-gray-400"}`}>
              {bannerOverdue > 0 ? "Requires urgent attention" : "All deliverables on schedule"}
            </p>
          </div>

          {/* Due This Week */}
          <div
            onClick={() => { setFDue(fDue === "week" ? "" : "week") }}
            className={`p-3 rounded-xl border transition-all cursor-pointer ${
              fDue === "week"
                ? "bg-blue-50/50 border-blue-500 shadow-xs ring-1 ring-blue-500/20"
                : bannerWeek > 0
                  ? "bg-white border-blue-200 hover:border-blue-300 hover:bg-blue-50/20"
                  : "bg-white/80 border-gray-200 hover:border-gray-300"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Due This Week</span>
              <div className={`p-1.5 rounded-lg ${bannerWeek > 0 ? "bg-blue-100 text-blue-600" : "bg-gray-100 text-gray-400"}`}>
                <CalendarClock className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className={`text-xl font-bold ${bannerWeek > 0 ? "text-blue-600" : "text-gray-900"}`}>{bannerWeek}</div>
            <p className={`text-[11px] font-medium mt-0.5 ${bannerWeek > 0 ? "text-blue-500" : "text-gray-400"}`}>
              {bannerWeek > 0 ? "Next 7 calendar days" : "No deliverables due soon"}
            </p>
          </div>
        </div>
      )}

      {/* ── Toolbar ─────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 px-5 py-2.5 bg-white border-b border-gray-100 flex-shrink-0 flex-wrap">
        {/* Scope Filter Chips */}
        {!contractId && (
          <div className="flex items-center gap-1 bg-gray-100/80 p-0.5 rounded-lg mr-1">
            <button
              onClick={() => { setScopeFilter("all"); setFDue(""); setFStatus(""); onQueueChange?.("all") }}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                scopeFilter === "all" && !fDue && !fStatus ? "bg-white text-gray-900 shadow-2xs" : "text-gray-500 hover:text-gray-900"
              }`}
            >
              All Months
            </button>
            <button
              onClick={() => { setScopeFilter("current"); setFDue(""); setFStatus(""); onQueueChange?.("current") }}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                scopeFilter === "current" ? "bg-white text-emerald-700 shadow-2xs" : "text-gray-500 hover:text-gray-900"
              }`}
            >
              Current Month
            </button>
            <button
              onClick={() => { setScopeFilter("overdue"); setFDue("overdue"); onQueueChange?.("overdue") }}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors flex items-center gap-1 ${
                scopeFilter === "overdue" || fDue === "overdue" ? "bg-red-50 text-red-700 shadow-2xs font-bold" : "text-gray-500 hover:text-gray-900"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
              Overdue
            </button>
            <button
              onClick={() => { setScopeFilter("review"); setFStatus("review"); onQueueChange?.("review") }}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors flex items-center gap-1 ${
                scopeFilter === "review" || fStatus === "review" ? "bg-amber-50 text-amber-700 shadow-2xs font-bold" : "text-gray-500 hover:text-gray-900"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              In Review
            </button>
          </div>
        )}

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <Input
            className="h-8 pl-8 text-sm w-44" placeholder="Search deliverables…"
            value={search} onChange={e => setSearch(e.target.value)}
          />
        </div>

        {/* Status filter */}
        <Select value={fStatus || "all"} onValueChange={v => setFStatus(v === "all" ? "" : v)}>
          <SelectTrigger className={`h-8 text-sm w-32 ${fStatus ? "border-blue-400 text-blue-700" : ""}`}>
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Status: All</SelectItem>
            {STATUS_OPTS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>

        {/* Type filter */}
        <Select value={fType || "all"} onValueChange={v => setFType(v === "all" ? "" : v)}>
          <SelectTrigger className={`h-8 text-sm w-28 ${fType ? "border-blue-400 text-blue-700" : ""}`}>
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Type: All</SelectItem>
            {TYPE_OPTS.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
          </SelectContent>
        </Select>

        {/* Due filter */}
        <Select value={fDue || "all"} onValueChange={v => setFDue(v === "all" ? "" : v)}>
          <SelectTrigger className={`h-8 text-sm w-28 ${fDue ? "border-blue-400 text-blue-700" : ""}`}>
            <SelectValue placeholder="Due" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Due: All</SelectItem>
            <SelectItem value="overdue">Overdue</SelectItem>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="week">This Week</SelectItem>
          </SelectContent>
        </Select>

        {/* Assignee filter */}
        <Select value={fAssignee || "all"} onValueChange={v => setFAssignee(v === "all" ? "" : v)}>
          <SelectTrigger className={`h-8 text-sm w-32 ${fAssignee ? "border-blue-400 text-blue-700" : ""}`}>
            <SelectValue placeholder="Assignee" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Assignee: All</SelectItem>
            <SelectItem value="unassigned">Unassigned</SelectItem>
            {staffList.map(u => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
          </SelectContent>
        </Select>

        {/* Team filter */}
        {teams.length > 0 && (
          <Select value={fTeam || "all"} onValueChange={v => setFTeam(v === "all" ? "" : v)}>
            <SelectTrigger className={`h-8 text-sm w-28 ${fTeam ? "border-blue-400 text-blue-700" : ""}`}>
              <SelectValue placeholder="Team" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Team: All</SelectItem>
              {teams.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        )}

        {/* Contract filter (only when not scoped) */}
        {!hideContractFilter && (
          <Select value={fContract || "all"} onValueChange={v => setFContract(v === "all" ? "" : v)}>
            <SelectTrigger className={`h-8 text-sm w-44 ${fContract ? "border-blue-400 text-blue-700" : ""}`}>
              <SelectValue placeholder="Contract" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Contract: All</SelectItem>
              {bundles.filter(b => ["active","pending","draft"].includes(b.status)).map(b => (
                <SelectItem key={b.id} value={String(b.id)}>{b.client_name} — {b.package_name ?? b.title}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Reset filter button */}
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs text-gray-500 hover:text-gray-900 px-2"
            onClick={() => {
              setFStatus("")
              setFType("")
              setFContract(contractId ? String(contractId) : "")
              setFTeam("")
              setFAssignee("")
              setFDue("")
              setFMonth("")
              setSearch("")
              setScopeFilter("current")
              onQueueChange?.("current")
            }}
          >
            Clear Filters
          </Button>
        )}

        {/* Right: actions + expand/collapse */}
        <div className="ml-auto flex items-center gap-2">
          {/* Collapse All / Expand All buttons */}
          {!contractId && (
            <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-lg p-0.5">
              <button
                type="button"
                onClick={collapseAllGroups}
                className="px-2.5 py-1 text-xs font-semibold text-gray-600 hover:text-gray-900 hover:bg-white rounded transition-colors flex items-center gap-1"
                title="Collapse all months and companies"
              >
                <ChevronUp className="w-3 h-3 text-gray-500" />
                <span>Collapse All</span>
              </button>
              <span className="text-gray-300">|</span>
              <button
                type="button"
                onClick={expandAllGroups}
                className="px-2.5 py-1 text-xs font-semibold text-gray-600 hover:text-gray-900 hover:bg-white rounded transition-colors flex items-center gap-1"
                title="Expand all months and companies"
              >
                <ChevronDown className="w-3 h-3 text-gray-500" />
                <span>Expand All</span>
              </button>
            </div>
          )}

          {onAddClick && (
            <Button size="sm" className="h-8 text-xs gap-1.5" onClick={onAddClick}>
              <Plus className="w-3.5 h-3.5" /> Add Deliverable
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => load(true)} disabled={refreshing} className="h-8 w-8 p-0">
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* ── Content ──────────────────────────────────────────────── */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        <div className="flex-1 overflow-y-auto px-5 py-4 min-w-0">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 className="w-7 h-7 animate-spin text-gray-300" />
          </div>
        ) : loadError ? (
          <div className="text-center py-16">
            <Layers className="w-10 h-10 mx-auto mb-3 opacity-30 text-red-300" />
            <p className="text-sm font-medium text-red-500">Failed to load deliverables</p>
            <p className="text-xs text-gray-400 mt-1">{loadError}</p>
            <button onClick={() => load()} className="mt-3 text-xs text-blue-600 underline">Retry</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <Layers className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm font-medium">
              {hasFilters ? "No deliverables match the current filters" : "No deliverables yet"}
            </p>
            {!hasFilters && (
              <p className="text-xs text-gray-400 mt-1">Deliverables will appear here once requests are converted</p>
            )}
          </div>
        ) : contractId ? (
          /* Scoped Single Contract View: Simple direct list */
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-2xs divide-y divide-gray-100">
            {filtered.map(d => renderDeliverableRow(d))}
          </div>
        ) : (
          /* Hierarchical Month > Company > Deliverable View */
          <div className="space-y-3.5">
            {displayedMonthGroups.map(m => {
              const isMonthExpanded = expandedMonths.has(m.key)
              const pct = m.totalCount > 0 ? Math.round((m.doneCount / m.totalCount) * 100) : 0

              return (
                <div key={m.key} className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-2xs transition-shadow">
                  {/* Level 1: Month Accordion Header */}
                  <div
                    onClick={() => toggleMonth(m.key)}
                    className="flex items-center gap-3 px-4 py-3 bg-white hover:bg-slate-50 border-b border-gray-200 cursor-pointer select-none transition-colors"
                  >
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      <Calendar className="w-4 h-4 text-gray-400 flex-shrink-0" />
                      <span className="text-sm font-bold text-gray-900 truncate">
                        {m.label}
                      </span>
                      {m.isCurrent && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Current
                        </span>
                      )}
                      {m.isLastMonth && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                          Last Month
                        </span>
                      )}
                      {m.overdueCount > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200">
                          {m.overdueCount} overdue
                        </span>
                      )}
                    </div>

                    {/* Deliverable Count Badge */}
                    <span className="text-xs text-gray-500 font-medium whitespace-nowrap hidden sm:inline">
                      {m.totalCount} {m.totalCount === 1 ? "deliverable" : "deliverables"}
                    </span>

                    {/* Progress Bar & Ratio */}
                    <div className="flex items-center gap-2.5 flex-shrink-0">
                      <div className="w-24 h-1.5 bg-gray-100 rounded-full overflow-hidden hidden md:block">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-gray-600 min-w-[38px] text-right">
                        {m.doneCount}/{m.totalCount}
                      </span>
                      <span className="text-xs text-blue-600 font-medium flex items-center gap-0.5 ml-1">
                        {isMonthExpanded ? (
                          <><span>Collapse</span> <ChevronUp className="w-3.5 h-3.5" /></>
                        ) : (
                          <><span>Expand</span> <ChevronRight className="w-3.5 h-3.5" /></>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Level 2: Inside Month — Companies */}
                  {isMonthExpanded && (
                    <div className="p-3 bg-slate-50/50 space-y-3">
                      {m.companies.map(c => {
                        const compKey = `${m.key}__${c.client}`
                        const isCompExpanded = expandedCompanies.has(compKey)
                        const compPct = c.totalCount > 0 ? Math.round((c.doneCount / c.totalCount) * 100) : 0

                        return (
                          <div key={compKey} className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-2xs">
                            {/* Company Header */}
                            <div
                              onClick={() => toggleCompany(compKey)}
                              className="flex items-center gap-3 px-3.5 py-2.5 bg-gray-50/70 hover:bg-gray-100/70 cursor-pointer select-none transition-colors border-b border-gray-100"
                            >
                              <div className="flex items-center gap-2 flex-1 min-w-0">
                                <Building2 className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                                <div className="min-w-0">
                                  <span className="text-xs font-bold text-gray-800 mr-2">
                                    {c.client}
                                  </span>
                                  <span className="text-[11px] text-gray-400 truncate hidden sm:inline">
                                    {c.contractTitle}
                                  </span>
                                </div>
                                {c.overdueCount > 0 && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-50 text-red-600 border border-red-200">
                                    {c.overdueCount} overdue
                                  </span>
                                )}
                              </div>

                              <span className="text-[11px] text-gray-500 font-medium">
                                {c.totalCount} {c.totalCount === 1 ? "deliverable" : "deliverables"}
                              </span>

                              <div className="flex items-center gap-2 flex-shrink-0">
                                <div className="w-16 h-1.5 bg-gray-200 rounded-full overflow-hidden hidden sm:block">
                                  <div
                                    className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                                    style={{ width: `${compPct}%` }}
                                  />
                                </div>
                                <span className="text-[11px] font-semibold text-gray-600 min-w-[32px] text-right">
                                  {c.doneCount}/{c.totalCount}
                                </span>
                                <span className="text-[11px] text-gray-500 font-medium flex items-center gap-0.5 ml-1">
                                  {isCompExpanded ? (
                                    <><span>Collapse</span> <ChevronUp className="w-3 h-3 text-gray-400" /></>
                                  ) : (
                                    <><span>Expand</span> <ChevronRight className="w-3 h-3 text-gray-400" /></>
                                  )}
                                </span>
                              </div>
                            </div>

                            {/* Level 3: Deliverables List for this Company */}
                            {isCompExpanded && (
                              <div className="divide-y divide-gray-100">
                                {c.items.map(d => renderDeliverableRow(d))}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
        </div>

        {/* ── Detail View Side Panel ── */}
        {selectedDeliverable && (
          <DeliverableDetailSidePanel
            deliverable={selectedDeliverable}
            onClose={() => setSelectedDeliverable(null)}
            onUpdated={(updated) => {
              if (updated) setSelectedDeliverable(updated)
              load(true)
            }}
            onDeleted={(id) => {
              setSelectedDeliverable(null)
              load(true)
            }}
            staffList={staffList}
            canAssign={canAssignDeliverable}
          />
        )}
      </div>

      {/* Dialogs */}
      <EditDialog
        item={editItem}
        open={!!editItem}
        onClose={() => setEditItem(null)}
        defaultMode={editMode}
        onSaved={() => load(true)}
      />

      <CompleteOverdueDeliverableModal
        open={!!overdueTargetDeliverable}
        deliverable={overdueTargetDeliverable}
        onClose={() => setOverdueTargetDeliverable(null)}
        onConfirm={handleConfirmOverdueCompletion}
      />
    </div>
  )
}
