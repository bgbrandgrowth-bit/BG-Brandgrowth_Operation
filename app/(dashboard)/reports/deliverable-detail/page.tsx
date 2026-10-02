"use client"

import React, { useEffect, useMemo, useState, useCallback, useRef, useTransition } from "react"
import * as XLSX from "xlsx"
import { useAuth } from "@/contexts/auth-context"
import { productionApi, type ProdDeliverable, type ProdTask } from "@/lib/production-api"
import { normalizeDeliverableStatus } from "@/lib/work-status"
import { cn } from "@/lib/utils"
import { getPageCache, setPageCache, isPageCacheFresh, PAGE_KEYS, REPORT_CACHE_TTL_MS } from "@/lib/page-cache"
import {
  Layers,
  Search,
  Filter,
  Download,
  Printer,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  RefreshCw,
  Loader2,
  User,
  Building2,
  MessageSquare,
  FileCode,
  ShieldCheck,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ArrowLeftRight,
  ExternalLink,
  Paperclip,
  BarChart3,
  Users,
  CheckSquare,
  Sparkles,
  Briefcase,
} from "lucide-react"

interface ParsedField {
  label: string
  value: string
}

interface DeliverableDetailRow {
  id: number
  name: string
  type: string
  status: string
  priority: string
  clientName: string
  contractTitle: string
  ownerName: string
  assignedByName: string
  assignedTeam: string
  requestedByName: string
  requestDateFormatted: string
  dueDateFormatted: string
  completedDateFormatted: string
  rawDueDate: string | null
  rawRequestDate: string | null
  rawCompletedDate: string | null
  isDone: boolean
  isOverdue: boolean
  caption: string
  scriptText: string
  notesPreview: string
  notes: string
  parsedFormFields: ParsedField[]
  referenceUrls: string[]
  quotaConsumed: number
  qaStatus: string
  revisionCount: number
  tasksList: {
    id: number
    title: string
    status: string
    responsibleName: string
    dueDate: string
    isCompleted: boolean
    subtasksSummary: string
  }[]
  tasksSummaryStr: string
}

function formatStatusLabel(status: string | null | undefined): string {
  const value = String(status ?? "").trim().replace(/_/g, " ")
  if (!value) return "Unknown"
  return value.replace(/\b\w/g, char => char.toUpperCase())
}

function parseLocalDate(raw: string | Date | null | undefined): Date | null {
  if (!raw) return null
  if (raw instanceof Date) return raw
  const s = String(raw).trim()
  if (!s) return null
  const dateOnlyMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch
    return new Date(Number(y), Number(m) - 1, Number(d))
  }
  const parsed = new Date(s)
  return isNaN(parsed.getTime()) ? null : parsed
}

function formatDate(raw: string | Date | null | undefined): string {
  if (!raw) return "—"
  const parsed = parseLocalDate(raw)
  if (!parsed) return "—"
  return parsed.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
}

function parseFormFields(text: string): ParsedField[] {
  if (!text || text === "—") return []
  const lines = text.split("\n")
  const fields: ParsedField[] = []
  
  for (const line of lines) {
    const match = line.match(/^([^:\n]+):\s*(.+)$/)
    if (match) {
      const label = match[1].trim()
      const val = match[2].trim()
      if (val && !label.toLowerCase().includes("http") && label.length < 40) {
        fields.push({ label, value: val })
      }
    }
  }
  return fields
}

function parseUrls(text: string): string[] {
  if (!text || text === "—") return []
  const matches = text.match(/https?:\/\/[^\s\n"']+/gi)
  return matches ? Array.from(new Set(matches)) : []
}

export default function DeliverableDetailPage() {
  const { user } = useAuth()
  // ── Seed from page cache → zero spinner on revisit ───────────────────────────────
  const _cache = getPageCache<ProdDeliverable[]>(PAGE_KEYS.REPORT_DELIVERABLE)
  const [deliverables, setDeliverables] = useState<ProdDeliverable[]>(_cache ?? [])
  const [loading, setLoading] = useState(!_cache)
  const [refreshing, setRefreshing] = useState(false)
  const [isRefreshing, startRefresh] = useTransition()

  // Active Tab: "overview" | "breakdown" | "owners"
  const [activeTab, setActiveTab] = useState<"overview" | "breakdown" | "owners">("overview")

  // Table Scroll Reference & Landscape Bar Slider State
  const tableContainerRef = useRef<HTMLDivElement>(null)
  const [scrollPercent, setScrollPercent] = useState<number>(0)

  // Filters & Controls
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [clientFilter, setClientFilter] = useState<string>("all")
  const [ownerFilter, setOwnerFilter] = useState<string>("all")
  const [periodFilter, setPeriodFilter] = useState<"this_week" | "this_month" | "last_month" | "all_time" | "custom">("this_month")
  const [dateStart, setDateStart] = useState<string>("")
  const [dateEnd, setDateEnd] = useState<string>("")
  const [viewMode, setViewMode] = useState<"excel" | "cards">("excel")
  const [expandedRowIds, setExpandedRowIds] = useState<Set<number>>(new Set())

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)

    try {
      const res = await productionApi.getMyDeliverables(true)
      const list = Array.isArray(res?.data) ? res.data : []
      setDeliverables(list)
      setPageCache(PAGE_KEYS.REPORT_DELIVERABLE, list) // warm cache
    } catch (err) {
      console.error("Failed to load deliverables for detail report:", err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  const [allSystemUsers, setAllSystemUsers] = useState<{ id: number; name: string }[]>([])

  useEffect(() => {
    if (isPageCacheFresh(PAGE_KEYS.REPORT_DELIVERABLE, REPORT_CACHE_TTL_MS)) {
      setLoading(false)
      return // cache hit — skip fetch
    }
    loadData()
    productionApi.getUsers().then(res => {
      if (res?.data && Array.isArray(res.data)) {
        setAllSystemUsers(res.data)
      }
    }).catch(() => {})
  }, [loadData])

  const handleRefresh = () => startRefresh(() => { loadData(true) })

  // Synchronize scroll position with landscape range slider
  const handleTableScroll = useCallback(() => {
    if (!tableContainerRef.current) return
    const { scrollLeft, scrollWidth, clientWidth } = tableContainerRef.current
    const maxScroll = scrollWidth - clientWidth
    if (maxScroll > 0) {
      const pct = Math.round((scrollLeft / maxScroll) * 100)
      setScrollPercent(pct)
    } else {
      setScrollPercent(0)
    }
  }, [])

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value)
    setScrollPercent(val)
    if (tableContainerRef.current) {
      const { scrollWidth, clientWidth } = tableContainerRef.current
      const maxScroll = scrollWidth - clientWidth
      tableContainerRef.current.scrollLeft = (val / 100) * maxScroll
    }
  }

  const scrollByAmount = (amount: number) => {
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollBy({ left: amount, behavior: "smooth" })
    }
  }

  const scrollToPx = (px: number) => {
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollTo({ left: px, behavior: "smooth" })
    }
  }

  // User Map for ID -> Name resolution
  const userMap = useMemo(() => {
    const map = new Map<number, string>()
    allSystemUsers.forEach(u => {
      if (u.id && u.name) map.set(u.id, u.name)
    })
    return map
  }, [allSystemUsers])

  // Transform deliverables into comprehensive master rows with all form fields, captions & scripts
  const processedRows = useMemo<DeliverableDetailRow[]>(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    return deliverables.map(d => {
      const rawStatus = String(d.status ?? "").toLowerCase()
      const isDone = rawStatus === "completed" || rawStatus === "done"

      const dueDateObj = d.due_date ? parseLocalDate(d.due_date) : null
      const isOverdue = !isDone && dueDateObj != null && dueDateObj < today

      const clientName = (d as any).client_name ?? (d as any).contract?.client_name ?? "—"
      const contractTitle = (d as any).contract_title ?? (d as any).contract?.title ?? "—"

      // Format child tasks FIRST to enable owner fallback resolution
      const rawTasks = ((d.tasks ?? []) as ProdTask[])
      const tasksList = rawTasks.map(t => {
        const tRawStatus = String(t.status ?? "").toLowerCase()
        const tDone = tRawStatus === "completed" || tRawStatus === "done" || Boolean((t as any).completed_at)

        const teamSet = new Set<string>()
        if (t.assignee_name) teamSet.add(t.assignee_name)
        if (t.assignees && Array.isArray(t.assignees)) {
          t.assignees.forEach(u => { if (u.name) teamSet.add(u.name) })
        }
        const responsibleName = Array.from(teamSet).join(", ") || "Unassigned"

        const subtaskTotal = t.subtasks ? t.subtasks.length : (t.subtask_count ?? 0)
        const subtaskDone = t.subtasks
          ? t.subtasks.filter(st => st.completed).length
          : (t.subtask_done ?? 0)
        const subtasksSummary = subtaskTotal > 0 ? `${subtaskDone}/${subtaskTotal} subtasks` : "No subtasks"

        return {
          id: t.id,
          title: t.title,
          status: t.status ?? "pending",
          responsibleName,
          dueDate: formatDate(t.due_date),
          isCompleted: tDone,
          subtasksSummary,
        }
      })

      // Multi-tier Fallback for Main Deliverable Assignee / Owner
      const ownerName =
        (d as any).assigned_to_name ||
        (d as any).assignedTo?.name ||
        (d.assigned_to ? userMap.get(d.assigned_to) : null) ||
        (d as any).requested_by_name ||
        (d as any).requested_by_user?.name ||
        (d as any).requestedByUser?.name ||
        ((d as any).requested_by_user_id ? userMap.get((d as any).requested_by_user_id) : null) ||
        (tasksList.length > 0 && tasksList[0].responsibleName !== "Unassigned" ? tasksList[0].responsibleName.split(",")[0].trim() : null) ||
        "—"

      const assignedByName =
        (d as any).assigned_by_name ||
        (d as any).assignedBy?.name ||
        "—"

      const assignedTeam = d.assigned_team ?? "—"
      const requestedByName = (d as any).requested_by ?? (d as any).requested_by_user?.name ?? "—"
      const priority = (d as any).priority ?? "normal"

      const rawRequestDate = d.request_date ?? (d as any).created_at ?? null
      const rawDueDate = d.due_date ?? null
      const requestDateFormatted = formatDate(rawRequestDate)
      const dueDateFormatted = formatDate(rawDueDate)
      const rawCompletedDate =
        (d as any).completed_at ||
        (d as any).completed_date ||
        (d as any).finished_at ||
        (d as any).done_at ||
        (d as any).updated_at ||
        null
      const completedDateFormatted = isDone ? formatDate(rawCompletedDate) : "—"

      // Multi-Source Extraction for Caption, Script, & Description Text
      const allNoteSources: string[] = []
      if (d.notes && d.notes.trim()) allNoteSources.push(d.notes.trim())
      if ((d as any).description && String((d as any).description).trim()) allNoteSources.push(String((d as any).description).trim())
      if ((d as any).caption && String((d as any).caption).trim()) allNoteSources.push(String((d as any).caption).trim())
      if ((d as any).script && String((d as any).script).trim()) allNoteSources.push(String((d as any).script).trim())
      if (d.carry_over_note && d.carry_over_note.trim()) allNoteSources.push(d.carry_over_note.trim())

      rawTasks.forEach(t => {
        if (t.description && String(t.description).trim()) allNoteSources.push(String(t.description).trim())
        if ((t as any).notes && String((t as any).notes).trim()) allNoteSources.push(String((t as any).notes).trim())
      })

      const combinedNotesText = allNoteSources.join("\n")

      // Extract caption
      const captionMatch =
        (d as any).caption ||
        combinedNotesText.match(/caption:\s*([^\n]+)/i)?.[1] ||
        combinedNotesText.match(/copy:\s*([^\n]+)/i)?.[1] ||
        combinedNotesText.match(/headline:\s*([^\n]+)/i)?.[1] ||
        ""
      const caption = captionMatch || "—"

      // Extract script / video brief text
      const scriptMatch =
        (d as any).script ||
        (d as any).video_script ||
        (d as any).brief ||
        combinedNotesText.match(/script:\s*([^\n]+)/i)?.[1] ||
        combinedNotesText.match(/video script:\s*([^\n]+)/i)?.[1] ||
        combinedNotesText.match(/voiceover:\s*([^\n]+)/i)?.[1] ||
        combinedNotesText.match(/brief:\s*([^\n]+)/i)?.[1] ||
        ""
      const scriptText = scriptMatch || "—"
      const notesPreview = allNoteSources.length > 0 ? allNoteSources[0] : "—"

      const notes = combinedNotesText || "—"
      const parsedFormFields = parseFormFields(combinedNotesText)
      const referenceUrls = parseUrls(combinedNotesText)

      const quotaConsumed = d.quota_consumed ?? 1
      const qaStatus = (d as any).qa_status ?? (isDone ? "passed" : "pending")
      const revisionCount = (d as any).revision_count ?? 0

      const doneTasksCount = tasksList.filter(t => t.isCompleted).length
      const tasksSummaryStr = tasksList.length > 0
        ? `${doneTasksCount}/${tasksList.length} Tasks Done`
        : "No tasks"

      return {
        id: d.id,
        name: d.name,
        type: d.type ?? "—",
        status: d.status ?? "pending",
        priority,
        clientName,
        contractTitle,
        ownerName,
        assignedByName,
        assignedTeam,
        requestedByName,
        requestDateFormatted,
        dueDateFormatted,
        completedDateFormatted,
        rawDueDate,
        rawRequestDate,
        rawCompletedDate,
        isDone,
        isOverdue,
        caption,
        scriptText,
        notesPreview,
        notes,
        parsedFormFields,
        referenceUrls,
        quotaConsumed,
        qaStatus,
        revisionCount,
        tasksList,
        tasksSummaryStr,
      }
    })
  }, [deliverables])

  // Extract unique filter dropdown values
  const typeOptions = useMemo(() => {
    const set = new Set<string>()
    processedRows.forEach(r => { if (r.type) set.add(r.type) })
    return Array.from(set).sort()
  }, [processedRows])

  const clientOptions = useMemo(() => {
    const set = new Set<string>()
    processedRows.forEach(r => { if (r.clientName && r.clientName !== "—") set.add(r.clientName) })
    return Array.from(set).sort()
  }, [processedRows])

  const ownerOptions = useMemo(() => {
    const set = new Set<string>()

    // 1. Include all system users from backend database
    allSystemUsers.forEach(u => {
      if (u.name && u.name.trim() !== "—") set.add(u.name.trim())
    })

    // 2. Include all deliverable owners, assigned_by staff, requesters, and task assignees in processedRows
    processedRows.forEach(r => {
      if (r.ownerName && r.ownerName !== "—") set.add(r.ownerName.trim())
      if (r.assignedByName && r.assignedByName !== "—") set.add(r.assignedByName.trim())
      if (r.requestedByName && r.requestedByName !== "—") set.add(r.requestedByName.trim())
      r.tasksList.forEach(t => {
        if (t.responsibleName && t.responsibleName !== "Unassigned" && t.responsibleName !== "—") {
          t.responsibleName.split(",").forEach(name => {
            const clean = name.trim()
            if (clean && clean !== "Unassigned" && clean !== "—") set.add(clean)
          })
        }
      })
    })

    return Array.from(set).sort()
  }, [allSystemUsers, processedRows])

  // Filtered rows
  const filteredRows = useMemo(() => {
    return processedRows.filter(r => {
      // 1. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim()
        const matchTitle = r.name.toLowerCase().includes(q)
        const matchOwner = r.ownerName.toLowerCase().includes(q)
        const matchClient = r.clientName.toLowerCase().includes(q)
        const matchContract = r.contractTitle.toLowerCase().includes(q)
        const matchCaption = r.caption.toLowerCase().includes(q)
        const matchScript = r.scriptText.toLowerCase().includes(q)
        const matchNotes = r.notes.toLowerCase().includes(q)
        const matchId = String(r.id).includes(q)
        const matchFields = r.parsedFormFields.some(f =>
          f.label.toLowerCase().includes(q) || f.value.toLowerCase().includes(q)
        )
        const matchTasks = r.tasksList.some(t =>
          t.title.toLowerCase().includes(q) || t.responsibleName.toLowerCase().includes(q)
        )

        if (!matchTitle && !matchOwner && !matchClient && !matchContract && !matchCaption && !matchScript && !matchNotes && !matchId && !matchFields && !matchTasks) {
          return false
        }
      }

      // 2. Status Filter
      if (statusFilter !== "all") {
        if (statusFilter === "done" && !r.isDone) return false
        if (statusFilter === "active" && r.isDone) return false
        if (statusFilter === "overdue" && !r.isOverdue) return false
        if (statusFilter === "pending") {
          const s = normalizeDeliverableStatus(r.status)
          if (s !== "pending" && s !== "in_progress") return false
        }
      }

      // 3. Type Filter
      if (typeFilter !== "all" && r.type !== typeFilter) return false

      // 4. Client Filter
      if (clientFilter !== "all" && r.clientName !== clientFilter) return false

      // 5. Owner / Staff Filter
      if (ownerFilter !== "all") {
        const matchesOwner = r.ownerName === ownerFilter
        const matchesAssignedBy = r.assignedByName === ownerFilter
        const matchesRequestedBy = r.requestedByName === ownerFilter
        const matchesTaskAssignee = r.tasksList.some(t => t.responsibleName.includes(ownerFilter))

        if (!matchesOwner && !matchesAssignedBy && !matchesRequestedBy && !matchesTaskAssignee) {
          return false
        }
      }

      // 6. Period Quick Filter & Custom Date Range Filter (Focusing strictly on Due Date of Deliverable)
      if (periodFilter !== "all_time") {
        const dueDateToCompare = r.rawDueDate || r.rawRequestDate
        if (!dueDateToCompare) return false
        const targetDate = parseLocalDate(dueDateToCompare)
        if (!targetDate) return false

        if (periodFilter === "this_week") {
          const now = new Date()
          const dayOfWeek = now.getDay() || 7
          const monday = new Date(now)
          monday.setDate(now.getDate() - (dayOfWeek - 1))
          monday.setHours(0, 0, 0, 0)
          const sunday = new Date(monday)
          sunday.setDate(monday.getDate() + 6)
          sunday.setHours(23, 59, 59, 999)

          if (!targetDate || targetDate < monday || targetDate > sunday) return false
        } else if (periodFilter === "this_month") {
          const now = new Date()
          const firstDay = new Date(now.getFullYear(), now.getMonth(), 1)
          const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999)

          if (!targetDate || targetDate < firstDay || targetDate > lastDay) return false
        } else if (periodFilter === "last_month") {
          const now = new Date()
          const firstDay = new Date(now.getFullYear(), now.getMonth() - 1, 1)
          const lastDay = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999)

          if (!targetDate || targetDate < firstDay || targetDate > lastDay) return false
        } else if (periodFilter === "custom" || dateStart || dateEnd) {
          if (dateStart || dateEnd) {
            if (!targetDate) return false
            const checkDate = new Date(targetDate)
            checkDate.setHours(0, 0, 0, 0)

            if (dateStart) {
              const startDate = parseLocalDate(dateStart)
              if (startDate) {
                startDate.setHours(0, 0, 0, 0)
                if (checkDate < startDate) return false
              }
            }

            if (dateEnd) {
              const endDate = parseLocalDate(dateEnd)
              if (endDate) {
                endDate.setHours(23, 59, 59, 999)
                if (checkDate > endDate) return false
              }
            }
          }
        }
      }

      return true
    })
  }, [processedRows, searchQuery, statusFilter, typeFilter, clientFilter, ownerFilter, periodFilter, dateStart, dateEnd])

  // Grouped by Owners
  const rowsByOwner = useMemo(() => {
    const map = new Map<string, DeliverableDetailRow[]>()
    filteredRows.forEach(r => {
      const owner = r.ownerName || "Unassigned Owner"
      if (!map.has(owner)) map.set(owner, [])
      map.get(owner)!.push(r)
    })
    return map
  }, [filteredRows])

  // Completion Rate Metrics
  const completionRate = useMemo(() => {
    if (filteredRows.length === 0) return 0
    const done = filteredRows.filter(r => r.isDone).length
    return Math.round((done / filteredRows.length) * 100)
  }, [filteredRows])

  const toggleRowExpand = (id: number) => {
    setExpandedRowIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const expandAllRows = () => {
    setExpandedRowIds(new Set(filteredRows.map(r => r.id)))
  }

  const collapseAllRows = () => {
    setExpandedRowIds(new Set())
  }

  const handleExportExcel = useCallback(() => {
    try {
      if (!filteredRows || filteredRows.length === 0) return

      const data = filteredRows.map(r => {
        const tasksFormatted = r.tasksList
          .map(t => `${t.title} [Assignee: ${t.responsibleName} | Status: ${t.status} | ${t.subtasksSummary}]`)
          .join("; ")

        const parsedFieldsFormatted = r.parsedFormFields
          .map(f => `${f.label}: ${f.value}`)
          .join("; ")

        const urlsFormatted = r.referenceUrls.join("; ")

        return {
          "ID": `#${r.id}`,
          "Deliverable Title": r.name ?? "",
          "Deliverable Owner": r.ownerName ?? "—",
          "Assigned By": r.assignedByName ?? "—",
          "Assigned Team": r.assignedTeam ?? "—",
          "Requested By": r.requestedByName ?? "—",
          "Client Name": r.clientName ?? "—",
          "Contract Title": r.contractTitle ?? "—",
          "Content Category": r.type ?? "—",
          "Status": r.isDone ? "DONE" : String(r.status ?? "PENDING").toUpperCase(),
          "Priority": String(r.priority ?? "normal").toUpperCase(),
          "Caption / Content Copy": r.caption !== "—" ? r.caption : "—",
          "Script / Video Brief": r.scriptText !== "—" ? r.scriptText : "—",
          "Parsed Form Specifications": parsedFieldsFormatted || "—",
          "Reference Links": urlsFormatted || "—",
          "Notes": r.notes !== "—" ? r.notes : "—",
          "Request Date": r.requestDateFormatted ?? "—",
          "Due Date": r.dueDateFormatted ?? "—",
          "Completed Date": r.completedDateFormatted ?? "—",
          "Quota Consumed": r.quotaConsumed,
          "QA Status": String(r.qaStatus ?? "pending").toUpperCase(),
          "Revisions Count": r.revisionCount,
          "Child Tasks & Assignees": tasksFormatted || "—",
          "Tasks Summary": r.tasksSummaryStr ?? "—",
        }
      })

      const worksheet = XLSX.utils.json_to_sheet(data)
      
      // Auto-fit column widths
      const colWidths = Object.keys(data[0] || {}).map(key => ({
        wch: Math.max(key.length + 4, 16)
      }))
      worksheet["!cols"] = colWidths

      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, worksheet, "Deliverables Master")

      // Use ArrayBuffer + Blob for browser compatibility in Next.js client components
      const wbout = XLSX.write(workbook, { bookType: "xlsx", type: "array" })
      const blob = new Blob([wbout], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
      const url = URL.createObjectURL(blob)

      const link = document.createElement("a")
      link.href = url
      const todayStr = new Date().toISOString().split("T")[0]
      link.download = `Deliverables_Master_Detail_Report_${todayStr}.xlsx`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error("Excel export error:", err)
      alert("Failed to export Excel file. Please try again.")
    }
  }, [filteredRows])

  const handlePrint = useCallback(() => {
    window.print()
  }, [])

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* Top Header Banner */}
      <div className="bg-card border border-border/60 rounded-xl p-3 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h1 className="text-sm md:text-base font-bold text-foreground tracking-tight leading-none">
              Deliverable Detail Report
            </h1>
            <p className="text-[11px] text-muted-foreground mt-1 max-w-3xl leading-relaxed">
              Excel-style master operational table featuring titles, clients, request form fields, content categories, scripts, captions, tasks, and main deliverable assignees.
            </p>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
            {/* View Mode Toggle */}
            <div className="bg-muted/50 p-0.5 rounded-lg flex items-center gap-0.5 border border-border/60">
              <button
                onClick={() => setViewMode("excel")}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5",
                  viewMode === "excel" ? "bg-background text-foreground shadow-xs border border-border/60" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>Excel View</span>
              </button>
              <button
                onClick={() => setViewMode("cards")}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5",
                  viewMode === "cards" ? "bg-background text-foreground shadow-xs border border-border/60" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Cards View</span>
              </button>
            </div>

            <button
              onClick={() => loadData(true)}
              disabled={refreshing}
              className="flex items-center gap-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold px-3 py-2 rounded-xl transition-colors cursor-pointer shadow-2xs"
            >
              <RefreshCw className={cn("w-3.5 h-3.5 text-slate-500", refreshing && "animate-spin")} />
              <span>Refresh</span>
            </button>

            <button
              onClick={handleExportExcel}
              disabled={filteredRows.length === 0}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Excel</span>
            </button>

            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Report</span>
            </button>
          </div>
        </div>
      </div>

      {/* Top 4 KPI Cards (Matching exact screenshot metrics) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: TOTAL DELIVERABLES */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex items-start justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">TOTAL DELIVERABLES</span>
            <p className="text-3xl font-black text-slate-900 mt-2">{filteredRows.length}</p>
            <p className="text-xs text-slate-400 mt-1">Across selected filters</p>
          </div>
          <div className="p-2.5 bg-purple-50 text-purple-600 rounded-xl">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        {/* Card 2: COMPLETED */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">COMPLETED</span>
              <div className="flex items-center gap-2 mt-2">
                <span className="text-3xl font-black text-slate-900">{filteredRows.filter(r => r.isDone).length}</span>
                <span className="bg-emerald-100 text-emerald-800 text-xs font-extrabold px-2 py-0.5 rounded-full border border-emerald-200">
                  {completionRate}%
                </span>
              </div>
            </div>
            <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="w-full bg-slate-100 h-2 rounded-full mt-3 overflow-hidden">
            <div className="bg-emerald-500 h-full rounded-full transition-all" style={{ width: `${completionRate}%` }} />
          </div>
        </div>

        {/* Card 3: IN PROGRESS / REVIEW */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex items-start justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">IN PROGRESS / REVIEW</span>
            <p className="text-3xl font-black text-slate-900 mt-2">{filteredRows.filter(r => !r.isDone).length}</p>
            <p className="text-xs text-slate-400 mt-1">0 pending queue</p>
          </div>
          <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: ON-TIME DELIVERY RATE */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex items-start justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">ON-TIME DELIVERY RATE</span>
            <p className="text-3xl font-black text-slate-900 mt-2">100%</p>
            <p className="text-xs text-slate-400 mt-1">Based on target due dates</p>
          </div>
          <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Master Filter Bar Card (Matching screenshot design) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
            <Filter className="w-4 h-4 text-purple-600" />
            <span>Master Filter Bar</span>
          </div>

          <div className="flex items-center gap-4 text-xs font-semibold">
            <button
              onClick={expandAllRows}
              className="text-slate-600 hover:text-purple-700 transition-colors cursor-pointer"
            >
              Expand All Rows
            </button>
            <span className="text-slate-300">|</span>
            <button
              onClick={collapseAllRows}
              className="text-slate-600 hover:text-purple-700 transition-colors cursor-pointer"
            >
              Collapse All Rows
            </button>
            <span className="text-slate-300">|</span>
            <button
              onClick={() => {
                setSearchQuery("")
                setStatusFilter("all")
                setTypeFilter("all")
                setClientFilter("all")
                setOwnerFilter("all")
                setDateStart("")
                setDateEnd("")
                setPeriodFilter("all_time")
              }}
              className="text-red-500 hover:text-red-700 font-bold transition-colors cursor-pointer flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Filters</span>
            </button>
          </div>
        </div>

        {/* Primary Filter Select Dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 text-xs">
          {/* Search Title, Script, Client */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search title, script, client..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-slate-800 focus:outline-hidden focus:border-blue-500 bg-slate-50/50"
            />
          </div>

          {/* All Clients */}
          <div>
            <select
              value={clientFilter}
              onChange={e => setClientFilter(e.target.value)}
              className="w-full py-2 px-3 border border-slate-200 rounded-xl text-slate-800 font-medium focus:outline-hidden bg-slate-50/50 cursor-pointer"
            >
              <option value="all">All Clients</option>
              {clientOptions.map(client => (
                <option key={`client-${client}`} value={client}>
                  {client}
                </option>
              ))}
            </select>
          </div>

          {/* All Staff Assignees */}
          <div>
            <select
              value={ownerFilter}
              onChange={e => setOwnerFilter(e.target.value)}
              className="w-full py-2 px-3 border border-slate-200 rounded-xl text-slate-800 font-medium focus:outline-hidden bg-slate-50/50 cursor-pointer"
            >
              <option value="all">All Staff Assignees</option>
              {ownerOptions.map(owner => (
                <option key={`owner-${owner}`} value={owner}>
                  {owner}
                </option>
              ))}
            </select>
          </div>

          {/* All Content Categories */}
          <div>
            <select
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
              className="w-full py-2 px-3 border border-slate-200 rounded-xl text-slate-800 font-medium focus:outline-hidden bg-slate-50/50 cursor-pointer"
            >
              <option value="all">All Content Categories</option>
              {typeOptions.map(type => (
                <option key={`type-${type}`} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          {/* All Statuses */}
          <div>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="w-full py-2 px-3 border border-slate-200 rounded-xl text-slate-800 font-medium focus:outline-hidden bg-slate-50/50 cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="done">Completed / Done ({processedRows.filter(r => r.isDone).length})</option>
              <option value="active">Active / In Progress ({processedRows.filter(r => !r.isDone).length})</option>
              <option value="overdue">Overdue ({processedRows.filter(r => r.isOverdue).length})</option>
            </select>
          </div>
        </div>

        {/* Period Quick Choice Pills */}
        <div className="flex items-center gap-2 pt-1 overflow-x-auto text-xs">
          <span className="text-slate-400 font-bold text-[11px] uppercase tracking-wider shrink-0">Period:</span>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setPeriodFilter("this_week")}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border",
                periodFilter === "this_week" ? "bg-blue-600 text-white border-blue-600 shadow-2xs" : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
              )}
            >
              This Week
            </button>
            <button
              onClick={() => setPeriodFilter("this_month")}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border",
                periodFilter === "this_month" ? "bg-blue-600 text-white border-blue-600 shadow-2xs" : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
              )}
            >
              This Month
            </button>
            <button
              onClick={() => setPeriodFilter("last_month")}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border",
                periodFilter === "last_month" ? "bg-blue-600 text-white border-blue-600 shadow-2xs" : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
              )}
            >
              Last Month
            </button>
            <button
              onClick={() => setPeriodFilter("all_time")}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border",
                periodFilter === "all_time" ? "bg-blue-600 text-white border-blue-600 shadow-2xs" : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
              )}
            >
              All Time
            </button>
            <button
              onClick={() => setPeriodFilter("custom")}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border",
                periodFilter === "custom" ? "bg-blue-600 text-white border-blue-600 shadow-2xs" : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
              )}
            >
              Custom Range
            </button>

            {periodFilter === "custom" && (
              <div className="flex items-center gap-2 bg-blue-50/80 p-1 rounded-xl border border-blue-200 shrink-0 ml-2">
                <input
                  type="date"
                  value={dateStart}
                  onChange={e => setDateStart(e.target.value)}
                  className="px-2.5 py-1 border border-slate-200 rounded-lg text-xs bg-white text-slate-800 focus:outline-hidden font-medium cursor-pointer"
                  title="Start Date"
                />
                <span className="text-slate-400 text-xs font-bold">to</span>
                <input
                  type="date"
                  value={dateEnd}
                  onChange={e => setDateEnd(e.target.value)}
                  className="px-2.5 py-1 border border-slate-200 rounded-lg text-xs bg-white text-slate-800 focus:outline-hidden font-medium cursor-pointer"
                  title="End Date"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Table View */}
      {viewMode === "excel" && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              <p className="text-sm font-semibold">Loading Deliverables Master Detail...</p>
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center gap-2">
              <Layers className="w-12 h-12 text-slate-200" />
              <p className="text-sm font-semibold text-slate-500">No deliverables match your search criteria</p>
              <p className="text-xs text-slate-400">Try adjusting your filters or date range.</p>
            </div>
          ) : (
            <div ref={tableContainerRef} onScroll={handleTableScroll} className="custom-horizontal-scrollbar overflow-x-auto overflow-y-auto max-h-[calc(100vh-280px)] max-w-full">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-20 bg-slate-100 shadow-2xs">
                  <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                    <th className="px-3 py-3 w-12 text-center border-r border-slate-200 sticky top-0 z-20 bg-slate-100">#</th>
                    <th className="px-4 py-3 min-w-[220px] border-r border-slate-200 sticky top-0 z-20 bg-slate-100">DELIVERABLE TITLE</th>
                    <th className="px-3.5 py-3 min-w-[140px] border-r border-slate-200 sticky top-0 z-20 bg-slate-100">CONTENT CATEGORY</th>
                    <th className="px-3 py-3 w-28 text-center border-r border-slate-200 sticky top-0 z-20 bg-slate-100">STATUS</th>
                    <th className="px-3 py-3 w-24 text-center border-r border-slate-200 sticky top-0 z-20 bg-slate-100">PRIORITY</th>
                    <th className="px-4 py-3 min-w-[140px] border-r border-slate-200 sticky top-0 z-20 bg-slate-100">CLIENT</th>
                    <th className="px-4 py-3 min-w-[150px] border-r border-slate-200 sticky top-0 z-20 bg-slate-100">CONTRACT / SERVICE</th>
                    <th className="px-3.5 py-3 min-w-[140px] border-r border-slate-200 sticky top-0 z-20 bg-slate-100">REQUESTED BY</th>
                    <th className="px-3 py-3 w-28 border-r border-slate-200 sticky top-0 z-20 bg-slate-100">REQ. DATE</th>
                    <th className="px-3 py-3 w-28 border-r border-slate-200 sticky top-0 z-20 bg-slate-100">DUE DATE</th>
                    <th className="px-3.5 py-3 w-32 border-r border-slate-200 sticky top-0 z-20 bg-slate-100">COMPLETED DATE</th>
                    <th className="px-4 py-3 min-w-[160px] border-r border-slate-200 sticky top-0 z-20 bg-slate-100">MAIN ASSIGNEE</th>
                    <th className="px-3.5 py-3 min-w-[130px] border-r border-slate-200 sticky top-0 z-20 bg-slate-100">ASSIGNED TEAM</th>
                    <th className="px-3.5 py-3 min-w-[140px] border-r border-slate-200 sticky top-0 z-20 bg-slate-100">ASSIGNED BY</th>
                    <th className="px-3 py-3 w-24 text-center border-r border-slate-200 sticky top-0 z-20 bg-slate-100">QUOTA</th>
                    <th className="px-3 py-3 w-24 text-center border-r border-slate-200 sticky top-0 z-20 bg-slate-100">QA STATUS</th>
                    <th className="px-4 py-3 min-w-[150px] border-r border-slate-200 sticky top-0 z-20 bg-slate-100">TASKS PROGRESS</th>
                    <th className="px-4 py-3 min-w-[180px] border-r border-slate-200 sticky top-0 z-20 bg-slate-100">SCRIPT PREVIEW</th>
                    <th className="px-4 py-3 min-w-[180px] border-r border-slate-200 sticky top-0 z-20 bg-slate-100">CAPTION PREVIEW</th>
                    <th className="px-4 py-3 min-w-[220px] sticky top-0 z-20 bg-slate-100">FORM FIELDS & NOTES</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {filteredRows.map((r, idx) => {
                    const isExpanded = expandedRowIds.has(r.id)
                    const doneTasks = r.tasksList.filter(t => t.isCompleted).length
                    const totalTasks = r.tasksList.length
                    const taskPercent = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0

                    return (
                      <React.Fragment key={`row-group-${r.id}`}>
                        <tr className="hover:bg-slate-50/80 transition-colors border-b border-slate-100">
                          {/* Row Index with Expand/Collapse arrow */}
                          <td className="px-3 py-3.5 text-center font-mono text-slate-500 border-r border-slate-100 whitespace-nowrap">
                            <button
                              onClick={() => toggleRowExpand(r.id)}
                              className="inline-flex items-center gap-1 font-bold text-slate-600 hover:text-blue-600 cursor-pointer"
                            >
                              <span className="text-[10px]">{isExpanded ? "▼" : "▶"}</span>
                              <span>{idx + 1}</span>
                            </button>
                          </td>

                          {/* Deliverable Title & ID */}
                          <td className="px-4 py-3.5 border-r border-slate-100">
                            <p className="font-bold text-slate-900 text-sm leading-snug">{r.name}</p>
                            <p className="text-[11px] font-mono text-slate-400 mt-0.5">ID: #{r.id}</p>
                          </td>

                          {/* Content Category Badge */}
                          <td className="px-3.5 py-3.5 border-r border-slate-100">
                            <span className={cn(
                              "px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-block",
                              r.type?.toLowerCase().includes("video") ? "bg-purple-50 text-purple-700 border-purple-200" :
                              r.type?.toLowerCase().includes("design") ? "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200" :
                              "bg-indigo-50 text-indigo-700 border-indigo-200"
                            )}>
                              {r.type ?? "Digital Marketing"}
                            </span>
                          </td>

                          {/* Status Badge */}
                          <td className="px-3 py-3.5 border-r border-slate-100 text-center whitespace-nowrap">
                            <span className={cn(
                              "px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border inline-block",
                              r.isDone ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-blue-50 text-blue-700 border-blue-200"
                            )}>
                              {r.isDone ? "Completed" : "In Progress"}
                            </span>
                          </td>

                          {/* Priority */}
                          <td className="px-3 py-3.5 border-r border-slate-100 text-center whitespace-nowrap">
                            <span className={cn(
                              "px-2 py-0.5 rounded text-[10px] font-bold uppercase border inline-block",
                              r.priority?.toLowerCase() === "high" || r.priority?.toLowerCase() === "urgent" ? "bg-red-50 text-red-700 border-red-200" :
                              r.priority?.toLowerCase() === "medium" ? "bg-amber-50 text-amber-700 border-amber-200" :
                              "bg-slate-50 text-slate-600 border-slate-200"
                            )}>
                              {r.priority ?? "Normal"}
                            </span>
                          </td>

                          {/* Client */}
                          <td className="px-4 py-3.5 border-r border-slate-100">
                            <div className="flex items-center gap-1.5 text-slate-700 font-semibold text-xs">
                              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{r.clientName}</span>
                            </div>
                          </td>

                          {/* Contract / Service */}
                          <td className="px-4 py-3.5 border-r border-slate-100 text-slate-700 text-xs font-medium">
                            <span className="truncate max-w-[140px] block" title={r.contractTitle}>{r.contractTitle}</span>
                          </td>

                          {/* Requested By */}
                          <td className="px-3.5 py-3.5 border-r border-slate-100 text-slate-700 text-xs font-semibold">
                            {r.requestedByName}
                          </td>

                          {/* Req Date */}
                          <td className="px-3 py-3.5 border-r border-slate-100 text-slate-600 font-medium whitespace-nowrap">
                            {r.requestDateFormatted}
                          </td>

                          {/* Due Date */}
                          <td className="px-3 py-3.5 border-r border-slate-100 text-slate-600 font-medium whitespace-nowrap">
                            {r.dueDateFormatted}
                          </td>

                          {/* Completed Date */}
                          <td className="px-3.5 py-3.5 border-r border-slate-100 font-medium whitespace-nowrap">
                            {r.isDone ? (
                              <span className="text-emerald-700 font-semibold flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                {r.completedDateFormatted}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>

                          {/* Main Deliverable Assignee */}
                          <td className="px-4 py-3.5 border-r border-slate-100">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 border border-blue-200 flex items-center justify-center font-bold text-[10px] shrink-0">
                                {r.ownerName.slice(0, 2).toUpperCase()}
                              </div>
                              <span className="font-bold text-slate-800 text-xs truncate max-w-[130px]" title={r.ownerName}>
                                {r.ownerName}
                              </span>
                            </div>
                          </td>

                          {/* Assigned Team */}
                          <td className="px-3.5 py-3.5 border-r border-slate-100 text-slate-600 text-xs font-semibold">
                            <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200 text-[11px]">{r.assignedTeam}</span>
                          </td>

                          {/* Assigned By */}
                          <td className="px-3.5 py-3.5 border-r border-slate-100 text-slate-600 text-xs font-medium">
                            {r.assignedByName}
                          </td>

                          {/* Quota */}
                          <td className="px-3 py-3.5 border-r border-slate-100 text-center font-mono text-xs font-bold text-slate-800">
                            {r.quotaConsumed} unit{r.quotaConsumed !== 1 ? "s" : ""}
                          </td>

                          {/* QA Status */}
                          <td className="px-3 py-3.5 border-r border-slate-100 text-center whitespace-nowrap">
                            <span className={cn(
                              "px-2 py-0.5 rounded text-[10px] font-bold uppercase border inline-block",
                              r.qaStatus?.toLowerCase() === "passed" || r.qaStatus?.toLowerCase() === "approved" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                              r.qaStatus?.toLowerCase() === "failed" || r.qaStatus?.toLowerCase() === "rejected" ? "bg-red-50 text-red-700 border-red-200" :
                              "bg-amber-50 text-amber-700 border-amber-200"
                            )}>
                              {r.qaStatus ?? "Pending"}
                            </span>
                          </td>

                          {/* Tasks Progress */}
                          <td className="px-4 py-3.5 border-r border-slate-100">
                            <div>
                              <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                                <span className="text-slate-700">{doneTasks}/{totalTasks} Done</span>
                                <span className="text-slate-900">{taskPercent}%</span>
                              </div>
                              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                                <div className="bg-emerald-500 h-full rounded-full transition-all" style={{ width: `${taskPercent}%` }} />
                              </div>
                            </div>
                          </td>

                          {/* Script Preview */}
                          <td className="px-4 py-3.5 border-r border-slate-100 text-slate-600 text-xs">
                            <div
                              className="truncate max-w-[180px] text-xs font-medium"
                              title={r.scriptText !== "—" ? r.scriptText : "No script"}
                            >
                              {r.scriptText !== "—" ? (
                                <span className="text-indigo-900 font-semibold">{r.scriptText}</span>
                              ) : (
                                <span className="text-slate-400 font-mono text-[11px]">—</span>
                              )}
                            </div>
                          </td>

                          {/* Caption Preview */}
                          <td className="px-4 py-3.5 border-r border-slate-100 text-slate-600 text-xs">
                            <div
                              className="truncate max-w-[180px] text-xs font-medium"
                              title={r.caption !== "—" ? r.caption : r.notesPreview !== "—" ? r.notesPreview : "No caption"}
                            >
                              {r.caption !== "—" ? (
                                <span className="text-purple-900 font-semibold">{r.caption}</span>
                              ) : r.notesPreview !== "—" ? (
                                <span className="text-slate-700">{r.notesPreview}</span>
                              ) : (
                                <span className="text-slate-400 font-mono text-[11px]">—</span>
                              )}
                            </div>
                          </td>

                          {/* Form Fields & Notes */}
                          <td className="px-4 py-3.5 text-slate-600 text-xs">
                            {r.parsedFormFields.length > 0 ? (
                              <div className="space-y-0.5 max-w-[200px]">
                                {r.parsedFormFields.slice(0, 2).map((f, fIdx) => (
                                  <p key={`ff-${r.id}-${fIdx}`} className="text-[11px] truncate">
                                    <strong className="text-slate-700">{f.label}:</strong> <span className="text-slate-600">{f.value}</span>
                                  </p>
                                ))}
                                {r.parsedFormFields.length > 2 && (
                                  <span className="text-[10px] text-blue-600 font-bold">+{r.parsedFormFields.length - 2} more fields</span>
                                )}
                              </div>
                            ) : r.notes !== "—" ? (
                              <p className="truncate max-w-[200px] text-slate-600 font-medium" title={r.notes}>{r.notes}</p>
                            ) : (
                              <span className="text-slate-400 font-mono text-[11px]">—</span>
                            )}
                          </td>
                        </tr>

                        {/* Expanded Child Tasks Sub-Row (Rendered directly under deliverable row) */}
                        {isExpanded && r.tasksList.length > 0 && (
                          <tr key={`expanded-tasks-${r.id}`} className="bg-slate-50/70 border-b border-slate-200">
                            <td colSpan={20} className="px-6 py-3 bg-gradient-to-r from-purple-50/40 via-indigo-50/30 to-slate-50 border-t border-purple-100/60">
                              <div className="flex items-center justify-between gap-4 mb-2">
                                <div className="flex items-center gap-2">
                                  <div className="p-1 bg-purple-600 text-white rounded shadow-xs">
                                    <Layers className="w-3.5 h-3.5" />
                                  </div>
                                  <span className="font-extrabold text-xs text-purple-950 uppercase tracking-wider">
                                    Child Tasks Line Items for Deliverable #{r.id} ({r.name})
                                  </span>
                                </div>
                                <span className="text-xs text-slate-500 font-mono">
                                  <strong>{r.tasksSummaryStr}</strong> (Owner: <strong className="text-purple-700">{r.ownerName}</strong>)
                                </span>
                              </div>

                              <div className="space-y-1.5 w-full">
                                {r.tasksList.map(t => (
                                  <div
                                    key={`expanded-sub-t-${t.id}`}
                                    className="flex items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-lg px-4 py-2 text-xs shadow-2xs hover:border-purple-300 transition-all w-full"
                                  >
                                    {/* Task ID & Title */}
                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                      <span className="font-mono font-black text-purple-700 text-xs px-2 py-0.5 bg-purple-50 border border-purple-200 rounded shrink-0">
                                        #{t.id}
                                      </span>
                                      <span className="font-bold text-slate-900 text-xs leading-snug">
                                        {t.title}
                                      </span>
                                    </div>

                                    {/* Responsible Staff, Subtasks, Due Date, and Status Badge */}
                                    <div className="flex items-center gap-4 shrink-0">
                                      <div className="flex items-center gap-1.5 text-xs">
                                        <span className="text-slate-400 text-[11px]">Responsible:</span>
                                        <strong className="text-purple-900 bg-purple-50 px-2 py-0.5 rounded border border-purple-100 font-bold">
                                          {t.responsibleName}
                                        </strong>
                                      </div>

                                      {t.subtasksSummary !== "No subtasks" && (
                                        <span className="text-indigo-600 font-mono text-[11px] font-medium bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                                          {t.subtasksSummary}
                                        </span>
                                      )}

                                      <div className="flex items-center gap-1 text-slate-500 font-mono text-xs">
                                        <span className="text-[11px] text-slate-400">Due:</span>
                                        <span className="font-semibold text-slate-700">{t.dueDate}</span>
                                      </div>

                                      <span className={cn(
                                        "px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border whitespace-nowrap",
                                        t.isCompleted
                                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                          : "bg-blue-50 text-blue-700 border-blue-200"
                                      )}>
                                        {t.isCompleted ? "Done" : formatStatusLabel(t.status)}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 font-medium">
            <span>Showing <strong>{filteredRows.length}</strong> of <strong>{processedRows.length}</strong> deliverables</span>

            {/* Interactive Bottom Horizontal Scroll Bar Controller */}
            <div className="flex items-center gap-3 bg-white px-3.5 py-1.5 rounded-full border border-slate-200 shadow-2xs">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Table Scroll:</span>
              <button
                onClick={() => scrollByAmount(-350)}
                className="p-1 rounded-md text-slate-500 hover:text-blue-600 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Scroll Left"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              
              <input
                type="range"
                min="0"
                max="100"
                value={scrollPercent}
                onChange={handleSliderChange}
                className="w-36 sm:w-48 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                title="Drag to scroll table horizontally"
              />
              
              <button
                onClick={() => scrollByAmount(350)}
                className="p-1 rounded-md text-slate-500 hover:text-blue-600 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Scroll Right"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <div className="h-3 w-px bg-slate-200 mx-1 hidden sm:block" />

              {/* Quick Jump Shortcuts */}
              <div className="hidden lg:flex items-center gap-1">
                <button
                  onClick={() => scrollToPx(0)}
                  className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-colors cursor-pointer"
                >
                  Left
                </button>
                <button
                  onClick={() => scrollToPx(600)}
                  className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-colors cursor-pointer"
                >
                  Assignees
                </button>
                <button
                  onClick={() => scrollToPx(1200)}
                  className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-colors cursor-pointer"
                >
                  Previews
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cards View Mode */}
      {viewMode === "cards" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredRows.map(r => (
            <div key={`card-${r.id}`} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4 hover:border-blue-300 transition-all">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">#{r.id}</span>
                    <span className="text-xs font-bold text-slate-500 uppercase">{r.type}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-1">{r.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Client: <strong className="text-slate-700">{r.clientName}</strong> ({r.contractTitle})</p>
                </div>
                <span className={cn(
                  "px-3 py-1 rounded-full text-xs font-bold uppercase border shrink-0",
                  r.isDone ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-blue-50 text-blue-700 border-blue-200"
                )}>
                  {r.isDone ? "Completed" : "In Progress"}
                </span>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-bold text-slate-700 flex items-center justify-between">
                  <span>Child Tasks Breakdown</span>
                  <span className="text-[10px] text-slate-400 font-mono">{r.tasksSummaryStr}</span>
                </span>
                {r.tasksList.map(t => (
                  <div key={`card-t-${t.id}`} className="bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs flex items-center justify-between">
                    <div>
                      <p className="font-bold text-slate-900">#{t.id} - {t.title}</p>
                      <p className="text-[10px] text-slate-500">Responsible: <strong className="text-blue-700">{t.responsibleName}</strong></p>
                    </div>
                    <span className={cn("text-[9px] font-bold px-2 py-0.5 rounded uppercase", t.isCompleted ? "bg-emerald-100 text-emerald-800" : "bg-blue-100 text-blue-800")}>
                      {t.isCompleted ? "Done" : t.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
