"use client"

import React, { useEffect, useState, useCallback, useRef, useMemo, Suspense } from "react"
import Link from "next/link"
import { useSearchParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { appConfirm } from "@/lib/app-dialog"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import {
  ListChecks, Inbox, RefreshCw, Loader2, Plus,
  Check, X, ArrowRight, MessageSquare, Globe, Users, LayoutGrid,
  Bell, ShoppingCart, Filter, AlertCircle, Search, ChevronDown,
  ChevronRight, Clock, Zap, Flag, Building2, User, Calendar as CalendarIcon,
  TrendingUp, ShieldCheck, XCircle
} from "lucide-react"
import {
  productionApi,
  classifyClientRequest,
  type InboxItem, type InboxStatus, type InboxSource,
  type ProductionBundle,
} from "@/lib/production-api"
import { getPageCache, setPageCache, PAGE_KEYS } from "@/lib/page-cache"
import InboxFunctionSidebar, { type InboxSidebarStats } from "@/components/work/InboxFunctionSidebar"
import InboxDetailSidePanel from "@/components/work/InboxDetailSidePanel"
import AddDeliverableDialog from "@/components/work/AddDeliverableDialog"

// ─── Constants & Helpers ──────────────────────────────────────────────────────

const AVATAR_COLORS = [
  "bg-slate-700","bg-teal-600","bg-violet-600","bg-blue-700",
  "bg-rose-600","bg-amber-600","bg-emerald-600","bg-indigo-600",
]
const colorFor = (s?: string | null) => { let h = 0; for (const c of (s || "")) h += c.charCodeAt(0); return AVATAR_COLORS[h % AVATAR_COLORS.length] }
const initials = (s?: string | null) => (s || "").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "?"

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const fmtMonthKey = (key: string) => {
  const [y, m] = key.split("-").map(Number)
  if (y && m && MONTH_NAMES[m - 1]) {
    return `${MONTH_NAMES[m - 1]} ${y}`
  }
  return key
}

const CATEGORY_COLORS: Record<string, string> = {
  "Performance Marketing" : "bg-amber-100 text-amber-700",
  "Photo Shooting"        : "bg-purple-100 text-purple-700",
  "Content Creation"      : "bg-green-100 text-green-700",
  "Design Production"     : "bg-violet-100 text-violet-700",
  "Video Production"      : "bg-red-100 text-red-700",
  "Social Media"          : "bg-blue-100 text-blue-700",
  "Digital Marketing"     : "bg-indigo-100 text-indigo-700",
  "IT Support"            : "bg-teal-100 text-teal-700",
  "Strategy and Planning" : "bg-cyan-100 text-cyan-700",
  "Artworks logo"         : "bg-fuchsia-100 text-fuchsia-700",
  "System Alert"          : "bg-purple-100 text-purple-700",
  "Service Not Specified" : "bg-slate-100 text-slate-600 border border-slate-200",
  design : "bg-violet-100 text-violet-700",
  video  : "bg-red-100    text-red-700",
  post   : "bg-blue-100   text-blue-700",
  ads    : "bg-amber-100  text-amber-700",
  copy   : "bg-green-100  text-green-700",
  other  : "bg-gray-100   text-gray-600",
}

function getServiceBadgeColor(name?: string | null): string {
  if (!name) return "bg-gray-100 text-gray-600";
  if (CATEGORY_COLORS[name]) return CATEGORY_COLORS[name];
  const match = Object.keys(CATEGORY_COLORS).find(k => k.toLowerCase() === name.toLowerCase());
  if (match) return CATEGORY_COLORS[match];
  return "bg-indigo-50 text-indigo-700 border border-indigo-100";
}

const SOURCE_ICONS: Record<string, React.ElementType> = {
  client_portal : Globe,
  telegram      : MessageSquare,
  internal      : Users,
  system        : Bell,
}

const SOURCE_COLORS: Record<string, string> = {
  client_portal : "bg-blue-100 text-blue-700",
  telegram      : "bg-sky-100  text-sky-700",
  internal      : "bg-gray-100 text-gray-600",
  system        : "bg-purple-100 text-purple-700",
}

const CATEGORY_OPTS = [
  "Performance Marketing",
  "Photo Shooting",
  "Content Creation",
  "Design Production",
  "Video Production",
  "Social Media",
  "Digital Marketing",
]
const TYPE_OPTS = ["design","video","post","ads","copy","other"]

const PRIORITY_DOT: Record<string, string> = {
  low    : "bg-gray-300",
  medium : "bg-blue-400",
  high   : "bg-orange-500",
  urgent : "bg-red-500",
}

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" })

const fmtRelative = (d: string) => {
  const diff = Date.now() - new Date(d).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1)   return "Just now"
  if (mins < 60)  return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)   return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 7)   return `${days}d ago`
  return fmtDate(d)
}

// ─── New Request Dialog ───────────────────────────────────────────────────────

function NewRequestDialog({
  open, bundles, onClose, onCreated,
}: {
  open: boolean
  bundles: ProductionBundle[]
  onClose: () => void
  onCreated: () => void
}) {
  const activeBundles = bundles.filter(b => ["active","pending"].includes(b.status))
  const [form, setForm] = useState({
    crm_contract_id: "", title: "", type: "", description: "",
    source: "internal", requested_by: "", priority: "medium",
  })
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState("")
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  useEffect(() => {
    if (open) {
      setForm({ crm_contract_id: "", title: "", type: "", description: "", source: "internal", requested_by: "", priority: "medium" })
      setError("")
    }
  }, [open])

  const handleSubmit = async () => {
    if (!form.crm_contract_id) { setError("Please select a contract."); return }
    if (!form.title.trim())    { setError("Title is required."); return }
    setSaving(true); setError("")
    try {
      await productionApi.createInboxItem({
        crm_contract_id : Number(form.crm_contract_id),
        title           : form.title,
        type            : form.type     || undefined,
        description     : form.description || undefined,
        source          : (form.source as InboxSource) || "internal",
        requested_by    : form.requested_by || undefined,
        priority        : form.priority || undefined,
      })
      onCreated(); onClose()
    } catch (e: any) { setError(e?.message ?? e?.error ?? "Failed to create request.") }
    finally { setSaving(false) }
  }

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-600" /> New Request
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-1">
          {error && (
            <div className="flex items-start gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />{error}
            </div>
          )}
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Contract *</label>
            <Select value={form.crm_contract_id} onValueChange={v => set("crm_contract_id", v)}>
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select contract…" /></SelectTrigger>
              <SelectContent>
                {activeBundles.length === 0
                  ? <div className="px-3 py-4 text-xs text-gray-400 text-center">No active contracts</div>
                  : activeBundles.map(b => <SelectItem key={b.id} value={String(b.id)}>{b.client_name} — {b.title}</SelectItem>)
                }
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Title *</label>
            <Input className="h-8 text-sm" value={form.title} onChange={e => set("title", e.target.value)} placeholder="What is requested?" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Category</label>
              <Select value={form.type || "__none__"} onValueChange={v => set("type", v === "__none__" ? "" : v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Category…" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— None —</SelectItem>
                  {CATEGORY_OPTS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  {TYPE_OPTS.map(t => <SelectItem key={t} value={t}>{t.charAt(0).toUpperCase()+t.slice(1)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Priority</label>
              <Select value={form.priority} onValueChange={v => set("priority", v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Source</label>
              <Select value={form.source} onValueChange={v => set("source", v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="internal">Internal</SelectItem>
                  <SelectItem value="client_portal">Client Portal</SelectItem>
                  <SelectItem value="telegram">Telegram</SelectItem>
                  <SelectItem value="system">System</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Requested by</label>
              <Input className="h-8 text-sm" value={form.requested_by} onChange={e => set("requested_by", e.target.value)} placeholder="Name or contact" />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Description</label>
            <textarea
              className="w-full border border-gray-200 rounded-lg text-sm px-3 py-2 min-h-[72px] resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={form.description} onChange={e => set("description", e.target.value)} placeholder="Details about this request…"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSubmit} disabled={saving} className="bg-blue-600 hover:bg-blue-700">
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />} Create Request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Notification Row ─────────────────────────────────────────────────────────

function NotificationRow({ item, onDelete }: { item: InboxItem; onDelete: (id: number) => void }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 bg-blue-50 border border-blue-100 rounded-xl">
      <div className="flex-shrink-0 w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center">
        <ShoppingCart className="w-3.5 h-3.5 text-blue-600" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wide text-blue-600 bg-blue-100 px-1.5 py-0.5 rounded">Purchase Alert</span>
          <span className="text-xs font-semibold text-gray-800 truncate">{item.title}</span>
        </div>
        <p className="text-[11px] text-gray-500 mt-0.5 truncate">{item.client_name} · {item.contract_title}</p>
      </div>
      <span className="text-[10px] text-gray-400 flex-shrink-0">{fmtRelative(item.created_at)}</span>
      <button className="flex-shrink-0 w-6 h-6 flex items-center justify-center text-gray-300 hover:text-red-500 rounded transition-colors" onClick={() => onDelete(item.id)} title="Dismiss">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}

// ─── Inbox Request Card ───────────────────────────────────────────────────────

function InboxRequestCard({
  item,
  onSelect,
  onApprove,
  onReject,
  onConvert,
  onDelete,
  isSelected,
}: {
  item: InboxItem
  onSelect: (item: InboxItem) => void
  onApprove: (id: number) => Promise<void>
  onReject: (id: number) => Promise<void>
  onConvert: (item: InboxItem) => void
  onDelete: (id: number) => void
  isSelected?: boolean
}) {
  const [acting, setActing] = useState(false)
  const SourceIcon = SOURCE_ICONS[item.source] ?? Users
  const queue = classifyClientRequest(item)
  const isUrgent = item.priority === "urgent" || item.priority === "high"

  const act = async (fn: () => Promise<void>) => {
    setActing(true)
    try { await fn() } finally { setActing(false) }
  }

  return (
    <div
      onClick={() => onSelect(item)}
      className={`bg-white border rounded-xl p-3.5 shadow-2xs hover:shadow-md transition-all cursor-pointer group ${
        acting ? "opacity-60 pointer-events-none" : ""
      } ${
        isSelected
          ? "border-blue-500 ring-2 ring-blue-500/20 shadow-xs"
          : isUrgent ? "border-orange-200 hover:border-blue-300" : "border-slate-200 hover:border-slate-300"
      }`}
    >
      {/* Top Header: Title + Client + Action Buttons */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2 flex-1 min-w-0">
          <span className={`mt-1.5 flex-shrink-0 w-2 h-2 rounded-full ${PRIORITY_DOT[item.priority ?? "medium"] ?? "bg-gray-300"}`} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-sm font-bold leading-snug break-words ${isSelected ? "text-blue-900" : "text-gray-900"}`}>
                {item.title}
              </span>
              {item.priority === "urgent" && (
                <span className="flex-shrink-0 text-[9px] font-bold uppercase tracking-wide text-red-600 bg-red-50 border border-red-200 px-1 py-0.5 rounded">
                  Urgent
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 mt-1 text-[11px] text-gray-500">
              <Building2 className="w-3 h-3 text-gray-400 flex-shrink-0" />
              <span className="font-semibold text-gray-700 truncate max-w-[200px]">{item.client_name}</span>
              {item.contract_title && (
                <>
                  <span className="text-gray-300">·</span>
                  <span className="text-gray-500 truncate max-w-[160px]">{item.contract_title}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex-shrink-0 flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
          {acting && <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" />}
          {queue === "new" && !acting && (
            <>
              <button
                className="h-7 px-2 text-xs font-medium text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1"
                onClick={() => act(() => onReject(item.id))}
                title="Reject request"
              >
                <X className="w-3 h-3" /> Reject
              </button>
              <button
                className="h-7 px-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors flex items-center gap-1 shadow-2xs"
                onClick={() => act(() => onApprove(item.id))}
                title="Approve request"
              >
                <Check className="w-3 h-3" /> Approve
              </button>
            </>
          )}

          {queue === "approved" && !acting && (
            <>
              <button
                className="h-7 px-2 text-xs font-medium text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1"
                onClick={() => act(() => onReject(item.id))}
                title="Reject request"
              >
                <X className="w-3 h-3" /> Reject
              </button>
              <button
                className="h-7 px-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors flex items-center gap-1 shadow-2xs"
                onClick={() => onConvert(item)}
                title="Convert to Deliverable"
              >
                <ArrowRight className="w-3 h-3" /> Convert
              </button>
            </>
          )}

          {queue === "converted" && (
            <span className="text-[11px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md flex items-center gap-1">
              <Check className="w-3.5 h-3.5 text-emerald-600" /> #{item.converted_deliverable_id}
            </span>
          )}

          {queue === "rejected" && (
            <span className="text-[11px] text-red-500 font-medium px-2 py-0.5 bg-red-50 rounded-md">
              Rejected
            </span>
          )}

          <button
            className="w-7 h-7 flex items-center justify-center text-gray-300 hover:text-red-500 rounded-lg hover:bg-red-50 transition-colors"
            onClick={() => onDelete(item.id)}
            title="Move to trash"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom Metadata & Badges Bar */}
      <div className="flex items-center gap-2 mt-2.5 pt-2.5 border-t border-gray-100 flex-wrap text-xs">
        {/* Service Name primary badge */}
        <span
          className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${getServiceBadgeColor(
            item.service_name || (item.type === "notification" ? "System Alert" : "Service Not Specified")
          )}`}
        >
          {item.service_name || (item.type === "notification" ? "System Alert" : "Service Not Specified")}
        </span>

        {/* Service Type secondary badge (if present) */}
        {item.service_type && (
          <span className="text-[10px] px-1.5 py-0.5 rounded-md font-medium bg-slate-100 text-slate-700 border border-slate-200">
            {item.service_type}
          </span>
        )}

        {/* Source badge */}
        <span className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md font-medium ${SOURCE_COLORS[item.source] ?? "bg-gray-100 text-gray-500"}`}>
          <SourceIcon className="w-3 h-3" />
          <span className="capitalize">{item.source.replace(/_/g, " ")}</span>
        </span>

        {/* Requester / Assignee */}
        {(item.assigned_to_name || item.requested_by) && (
          <span className="text-[11px] text-slate-500 flex items-center gap-1">
            <Users className="w-3 h-3 text-slate-400" />
            <span className="truncate max-w-[130px] font-medium">{item.assigned_to_name || item.requested_by}</span>
          </span>
        )}

        {/* Right side metadata */}
        <div className="ml-auto flex items-center gap-2 text-[11px] text-gray-400">
          <span>{fmtRelative(item.created_at)}</span>
          {item.due_date && (
            <span className="flex items-center gap-1 text-gray-600 font-medium bg-gray-50 border border-gray-200 px-1.5 py-0.5 rounded">
              <Clock className="w-3 h-3 text-gray-400" />
              <span>{fmtDate(item.due_date)}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Main Inbox Page Content ──────────────────────────────────────────────────

function InboxContent() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const [bundles, setBundles] = useState<ProductionBundle[]>(() => {
    const cached = getPageCache<{ bundles?: ProductionBundle[] }>(PAGE_KEYS.WORK_CONTRACTS)
    return cached?.bundles ?? []
  })
  const [items, setItems] = useState<InboxItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Function Menu Sidebar States (Defaults to "new" incoming requests)
  const [activeQueue, setActiveQueue] = useState(() => searchParams.get("queue") || "new")
  const [activeClient, setActiveClient] = useState("")
  const [activeSource, setActiveSource] = useState("")
  const [activeCategory, setActiveCategory] = useState("")
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)

  // Sliding Side Detail Panel state (No Popups!)
  const [selectedItem, setSelectedItem] = useState<InboxItem | null>(null)

  // Modals for Actions
  const [showNew, setShowNew] = useState(false)
  const [convertItem, setConvertItem] = useState<InboxItem | null>(null)

  // Toolbar Filters
  const [search, setSearch] = useState("")
  const [fPriority, setFPriority] = useState("")
  const [fContract, setFContract] = useState("")
  const [fMonth, setFMonth] = useState("")
  const [fDueFrom, setFDueFrom] = useState("")
  const [fDueTo, setFDueTo] = useState("")

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true); else setRefreshing(true)
    setError(null)
    try {
      const [itemsRes, bundlesRes] = await Promise.all([
        productionApi.getInbox({
          contract_id : fContract ? Number(fContract) : undefined,
          source      : activeSource || undefined,
        }),
        productionApi.getBundles({ status: "active,pending,draft,completed" }),
      ])
      const itemList = (itemsRes as any).data ?? []
      const bundleList = (bundlesRes as any).data ?? []
      setItems(itemList)
      setBundles(bundleList)
      setSelectedItem(prev => prev ? (itemList.find((x: any) => x.id === prev.id) ?? prev) : null)
      const existing = getPageCache<any>(PAGE_KEYS.WORK_CONTRACTS) || {}
      setPageCache(PAGE_KEYS.WORK_CONTRACTS, { ...existing, bundles: bundleList })
    } catch (err: any) {
      setError(err?.message || "Unable to load incoming requests.")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [fContract, activeSource])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    const onContractsRefresh = () => { load(true) }
    window.addEventListener("work:contracts-refresh", onContractsRefresh)
    window.addEventListener("app:refresh", onContractsRefresh)
    return () => {
      window.removeEventListener("work:contracts-refresh", onContractsRefresh)
      window.removeEventListener("app:refresh", onContractsRefresh)
    }
  }, [load])

  const notifyChange = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("work:contracts-refresh"))
    }
  }

  const handleApprove = async (id: number) => {
    try {
      await productionApi.approveInbox(id)
      notifyChange()
      await load(true)
    } catch (e: any) { alert(e?.message ?? "Failed to approve.") }
  }

  const handleReject = async (id: number) => {
    try {
      await productionApi.rejectInbox(id)
      notifyChange()
      await load(true)
    } catch (e: any) { alert(e?.message ?? "Failed to reject.") }
  }

  const handleDelete = async (id: number) => {
    if (!(await appConfirm("Move this inbox item to Recycle Bin?"))) return
    try {
      await productionApi.deleteInbox(id)
      if (selectedItem?.id === id) setSelectedItem(null)
      notifyChange()
      await load(true)
    } catch (e: any) { alert(e?.message ?? "Failed to delete.") }
  }

  // Calculate sidebar stats using centralized canonical classification
  const sidebarStats = useMemo<InboxSidebarStats>(() => {
    const total = items.length
    const newCount = items.filter(i => classifyClientRequest(i) === "new").length
    const approvedCount = items.filter(i => classifyClientRequest(i) === "approved").length
    const convertedCount = items.filter(i => classifyClientRequest(i) === "converted").length
    const rejectedCount = items.filter(i => classifyClientRequest(i) === "rejected").length
    const notifCount = items.filter(i => classifyClientRequest(i) === "notification").length

    const clientMap: Record<string, number> = {}
    for (const i of items) {
      const c = i.client_name || "Unassigned"
      clientMap[c] = (clientMap[c] || 0) + 1
    }
    const clients = Object.entries(clientMap).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)

    const sourceMap: Record<string, number> = {}
    for (const i of items) {
      const s = i.source || "internal"
      sourceMap[s] = (sourceMap[s] || 0) + 1
    }
    const sources = Object.entries(sourceMap).map(([source, count]) => ({ source, count }))

    const catMap: Record<string, number> = {}
    for (const i of items) {
      const cat = i.service_name || i.service_category || (i.type === "notification" ? "System Alert" : "Service Not Specified")
      catMap[cat] = (catMap[cat] || 0) + 1
    }
    const categories = Object.entries(catMap).map(([category, count]) => ({ category, count }))

    return {
      total,
      newCount,
      approvedCount,
      convertedCount,
      rejectedCount,
      notifCount,
      clients,
      sources,
      categories,
    }
  }, [items])

  // Filtered items using the exact same centralized classification
  const visibleItems = useMemo(() => {
    return items.filter(i => {
      // Single source of truth queue filter
      if (activeQueue !== "all") {
        if (classifyClientRequest(i) !== activeQueue) return false
      }

      // Client filter
      if (activeClient && (i.client_name ?? "").toLowerCase() !== activeClient.toLowerCase()) return false

      // Source filter
      if (activeSource && i.source !== activeSource) return false

      // Category / Service filter
      if (activeCategory) {
        const cat = (i.service_name || i.service_category || i.type || "").toLowerCase()
        if (!cat.includes(activeCategory.toLowerCase())) return false
      }

      // Priority filter
      if (fPriority && i.priority !== fPriority) return false

      // Contract filter
      if (fContract && String(i.crm_contract_id) !== fContract) return false

      // Due Date Range filter (From -> To)
      if (fDueFrom || fDueTo) {
        const dueStr = i.due_date ? String(i.due_date).slice(0, 10) : ""
        if (!dueStr) return false
        if (fDueFrom && dueStr < fDueFrom) return false
        if (fDueTo && dueStr > fDueTo) return false
      }

      // Search
      if (search) {
        const q = search.toLowerCase().trim()
        const qNoHash = q.replace(/^#/, "")
        const hit =
          String(i.id).includes(qNoHash) ||
          i.title.toLowerCase().includes(q) ||
          (i.service_name?.toLowerCase().includes(q) ?? false) ||
          (i.service_type?.toLowerCase().includes(q) ?? false) ||
          (i.client_name?.toLowerCase().includes(q) ?? false) ||
          (i.contract_title?.toLowerCase().includes(q) ?? false) ||
          (i.description?.toLowerCase().includes(q) ?? false) ||
          (i.requested_by?.toLowerCase().includes(q) ?? false)
        if (!hit) return false
      }

      return true
    }).sort((a, b) => {
      if (fDueFrom || fDueTo) {
        const da = a.due_date ? String(a.due_date).slice(0, 10) : "9999-12-31"
        const db = b.due_date ? String(b.due_date).slice(0, 10) : "9999-12-31"
        if (da !== db) return da.localeCompare(db)
      }
      const pr = { urgent: 0, high: 1, medium: 2, low: 3 }
      const pa = pr[a.priority as keyof typeof pr] ?? 2
      const pb = pr[b.priority as keyof typeof pr] ?? 2
      if (pa !== pb) return pa - pb
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })
  }, [items, activeQueue, activeClient, activeSource, activeCategory, fPriority, fContract, fDueFrom, fDueTo, search])

  const hasFilters = !!(activeClient || activeSource || activeCategory || fPriority || fContract || fDueFrom || fDueTo || search || (activeQueue !== "new" && activeQueue !== "all"))

  return (
    <div className="flex-1 flex h-[calc(100vh-85px)] overflow-hidden bg-[#F8FAFC]">
      {/* ── Operations & Queues Function Menu Sidebar ── */}
      <InboxFunctionSidebar
        stats={sidebarStats}
        activeQueue={activeQueue}
        onSelectQueue={setActiveQueue}
        activeClient={activeClient}
        onSelectClient={setActiveClient}
        activeSource={activeSource}
        onSelectSource={setActiveSource}
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        onNewRequest={() => setShowNew(true)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
      />

      {/* ── Main Inbox Content Area + Detail Side Panel ── */}
      <div className="flex flex-1 overflow-hidden min-w-0 flex-col">
        {/* ── Executive Command Center KPI Cards ── */}
        {!loading && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-5 pt-3.5 pb-2.5 bg-slate-50/60 border-b border-gray-100 flex-shrink-0">
            {/* Total Requests */}
            <div
              onClick={() => setActiveQueue("all")}
              className={`p-3 rounded-xl border transition-all cursor-pointer ${
                activeQueue === "all"
                  ? "bg-white border-blue-500 shadow-xs ring-1 ring-blue-500/20"
                  : "bg-white/80 border-gray-200 hover:border-gray-300 hover:bg-white"
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Total Requests</span>
                <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
                  <Inbox className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="text-xl font-bold text-gray-900">{sidebarStats.total}</div>
              <p className="text-[11px] text-gray-400 mt-0.5">Across all client portals</p>
            </div>

            {/* New Incoming */}
            <div
              onClick={() => setActiveQueue("new")}
              className={`p-3 rounded-xl border transition-all cursor-pointer ${
                activeQueue === "new"
                  ? "bg-white border-blue-500 shadow-xs ring-1 ring-blue-500/20"
                  : sidebarStats.newCount > 0
                    ? "bg-white border-blue-200 hover:border-blue-300 hover:bg-blue-50/20"
                    : "bg-white/80 border-gray-200 hover:border-gray-300"
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">New Incoming</span>
                <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
                  <Clock className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="text-xl font-bold text-blue-600">{sidebarStats.newCount}</div>
              <p className="text-[11px] text-blue-500 font-medium mt-0.5">Awaiting triage & review</p>
            </div>

            {/* Ready to Convert */}
            <div
              onClick={() => setActiveQueue("approved")}
              className={`p-3 rounded-xl border transition-all cursor-pointer ${
                activeQueue === "approved"
                  ? "bg-white border-amber-500 shadow-xs ring-1 ring-amber-500/20"
                  : sidebarStats.approvedCount > 0
                    ? "bg-white border-amber-200 hover:border-amber-300 hover:bg-amber-50/20"
                    : "bg-white/80 border-gray-200 hover:border-gray-300"
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Ready to Convert</span>
                <div className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="text-xl font-bold text-amber-700">{sidebarStats.approvedCount}</div>
              <p className="text-[11px] text-amber-600 font-medium mt-0.5">Approved & ready for production</p>
            </div>

            {/* Converted Rate */}
            <div
              onClick={() => setActiveQueue("converted")}
              className={`p-3 rounded-xl border transition-all cursor-pointer ${
                activeQueue === "converted"
                  ? "bg-white border-emerald-500 shadow-xs ring-1 ring-emerald-500/20"
                  : "bg-white/80 border-gray-200 hover:border-gray-300 hover:bg-white"
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Conversion Velocity</span>
                <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
                  <TrendingUp className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-bold text-gray-900">
                  {sidebarStats.total > 0 ? Math.round((sidebarStats.convertedCount / sidebarStats.total) * 100) : 0}%
                </span>
                <span className="text-xs text-gray-400 font-medium">({sidebarStats.convertedCount}/{sidebarStats.total})</span>
              </div>
              <p className="text-[11px] text-emerald-600 font-medium mt-0.5">Transferred to deliverables</p>
            </div>
          </div>
        )}

        {/* ── Toolbar ── */}
        <div className="flex items-center gap-2 px-5 py-2.5 bg-white border-b border-gray-100 flex-shrink-0 flex-wrap">
          {/* Scope Chips */}
          <div className="flex items-center gap-1 bg-gray-100/80 p-0.5 rounded-lg mr-1">
            <button
              onClick={() => setActiveQueue("all")}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                activeQueue === "all" ? "bg-white text-gray-900 shadow-2xs" : "text-gray-500 hover:text-gray-900"
              }`}
            >
              All
            </button>
            <button
              onClick={() => setActiveQueue("new")}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors flex items-center gap-1 ${
                activeQueue === "new" ? "bg-white text-blue-700 shadow-2xs" : "text-gray-500 hover:text-gray-900"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
              New ({sidebarStats.newCount})
            </button>
            <button
              onClick={() => setActiveQueue("approved")}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors flex items-center gap-1 ${
                activeQueue === "approved" ? "bg-white text-amber-700 shadow-2xs font-semibold" : "text-gray-500 hover:text-gray-900"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              Approved ({sidebarStats.approvedCount})
            </button>
            <button
              onClick={() => setActiveQueue("converted")}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors flex items-center gap-1 ${
                activeQueue === "converted" ? "bg-white text-emerald-700 shadow-2xs" : "text-gray-500 hover:text-gray-900"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Converted ({sidebarStats.convertedCount})
            </button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <Input
              className="h-8 pl-8 text-sm w-44" placeholder="Search requests…"
              value={search} onChange={e => setSearch(e.target.value)}
            />
          </div>

          {/* Priority Filter */}
          <Select value={fPriority || "all"} onValueChange={v => setFPriority(v === "all" ? "" : v)}>
            <SelectTrigger className={`h-8 text-sm w-28 ${fPriority ? "border-blue-400 text-blue-700" : ""}`}>
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Priority: All</SelectItem>
              <SelectItem value="urgent">Urgent</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>

          {/* Contract filter */}
          <Select value={fContract || "all"} onValueChange={v => setFContract(v === "all" ? "" : v)}>
            <SelectTrigger className={`h-8 text-sm w-44 ${fContract ? "border-blue-400 text-blue-700" : ""}`}>
              <SelectValue placeholder="Contract" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Contract: All</SelectItem>
              {bundles.map(b => (
                <SelectItem key={b.id} value={String(b.id)}>{b.client_name} — {b.title}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Due Date Range Filter (From -> To) */}
          <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-md px-2 h-8">
            <span className="text-[11px] font-medium text-gray-500 whitespace-nowrap">Due:</span>
            <input
              type="date"
              aria-label="Due date from"
              title="Due date from"
              value={fDueFrom}
              onChange={e => setFDueFrom(e.target.value)}
              className={`text-xs bg-transparent outline-none w-[112px] ${fDueFrom ? "text-blue-700 font-semibold" : "text-gray-600"}`}
            />
            <span className="text-xs text-gray-400">→</span>
            <input
              type="date"
              aria-label="Due date to"
              title="Due date to"
              value={fDueTo}
              min={fDueFrom || undefined}
              onChange={e => setFDueTo(e.target.value)}
              className={`text-xs bg-transparent outline-none w-[112px] ${fDueTo ? "text-blue-700 font-semibold" : "text-gray-600"}`}
            />
            {(fDueFrom || fDueTo) && (
              <button
                type="button"
                title="Clear due date filter"
                onClick={() => { setFDueFrom(""); setFDueTo("") }}
                className="text-gray-400 hover:text-gray-700 text-xs leading-none px-0.5"
              >
                ×
              </button>
            )}
          </div>

          {/* Clear Filters Button */}
          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-xs text-gray-500 hover:text-gray-900 px-2"
              onClick={() => {
                setActiveQueue("new")
                setActiveClient("")
                setActiveSource("")
                setActiveCategory("")
                setFPriority("")
                setFContract("")
                setFDueFrom("")
                setFDueTo("")
                setSearch("")
              }}
            >
              Clear Filters
            </Button>
          )}

          {/* Action buttons */}
          <div className="ml-auto flex items-center gap-2">
            <Button
              size="sm"
              className="h-8 text-xs gap-1.5 bg-blue-600 hover:bg-blue-700"
              onClick={() => setShowNew(true)}
            >
              <Plus className="w-3.5 h-3.5" /> New Request
            </Button>
            <Button variant="ghost" size="sm" onClick={() => load(true)} disabled={refreshing} className="h-8 w-8 p-0">
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>

        {/* ── Requests Content Area + Side Detail Panel ── */}
        <div className="flex-1 flex overflow-hidden min-h-0">
          <div className="flex-1 overflow-y-auto px-5 py-4 min-w-0">
            {loading ? (
              <div className="flex flex-col items-center justify-center h-48 text-gray-400 gap-2">
                <Loader2 className="w-7 h-7 animate-spin text-blue-500" />
                <p className="text-xs font-medium text-slate-500">Loading incoming requests…</p>
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center py-20 text-center gap-3">
                <AlertCircle className="w-10 h-10 text-red-400 opacity-80" />
                <div>
                  <p className="text-sm font-semibold text-slate-700">Unable to load incoming requests</p>
                  <p className="text-xs text-slate-400 mt-0.5">{error}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => load()} className="gap-1.5 text-xs">
                  <RefreshCw className="w-3.5 h-3.5" /> Retry
                </Button>
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="text-center py-20 text-gray-400">
                <Inbox className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm font-medium">
                  {hasFilters ? "No requests match the current filters" : "Inbox is empty"}
                </p>
                {!hasFilters && (
                  <p className="text-xs text-gray-400 mt-1">
                    Incoming client tickets and portal requests will appear here
                  </p>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                {visibleItems.map(item =>
                  item.type === "notification" ? (
                    <NotificationRow key={item.id} item={item} onDelete={handleDelete} />
                  ) : (
                    <InboxRequestCard
                      key={item.id}
                      item={item}
                      onSelect={i => setSelectedItem(i)}
                      onApprove={handleApprove}
                      onReject={handleReject}
                      onConvert={i => setConvertItem(i)}
                      onDelete={handleDelete}
                      isSelected={selectedItem?.id === item.id}
                    />
                  )
                )}
              </div>
            )}
          </div>

          {/* ── Sliding Detail View Side Panel (No Popups!) ── */}
          {selectedItem && (
            <InboxDetailSidePanel
              item={selectedItem}
              onClose={() => setSelectedItem(null)}
              onApproved={handleApprove}
              onRejected={handleReject}
              onConvert={i => setConvertItem(i)}
              onDeleted={handleDelete}
            />
          )}
        </div>
      </div>

      {/* ── New Request Dialog ── */}
      <NewRequestDialog
        open={showNew}
        bundles={bundles}
        onClose={() => setShowNew(false)}
        onCreated={() => {
          notifyChange()
          load(true)
        }}
      />

      {/* ── Convert Deliverable Dialog ── */}
      {convertItem && (
        <AddDeliverableDialog
          mode="convert"
          open={!!convertItem}
          contractId={convertItem.crm_contract_id ?? 0}
          inboxItem={convertItem}
          onClose={() => setConvertItem(null)}
          onCreated={() => {
            notifyChange()
            load(true)
            setConvertItem(null)
          }}
        />
      )}
    </div>
  )
}

export default function InboxPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center min-h-[50vh] text-slate-400">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-2" />
      </div>
    }>
      <InboxContent />
    </Suspense>
  )
}
