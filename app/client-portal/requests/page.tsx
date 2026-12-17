"use client"

import React, { useState, useCallback } from "react"
import {
  Eye, Sparkles, Calendar, ThumbsUp, RotateCcw,
  ChevronRight, ChevronLeft, X, CheckCircle2, FolderKanban, Loader2, Plus, Send,
  Clapperboard, FileText, Film, MapPin, ChevronDown, ChevronUp, Coins, Check, Trash2,
} from "lucide-react"
import { appConfirm } from "@/lib/app-dialog"
import { ScriptEditor } from "@/components/work/ScriptEditor"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog"
import { useClientPortal } from "@/contexts/client-portal-context"
import { portalApi, type PortalTask, type PortalProject, type PortalContractDelivery } from "@/lib/portal-api"
import { normalizeRequestStatus, toPortalDeliverableStatus, toPortalTaskStatus } from "@/lib/work-status"
import { portalProductionApi, PortalProductionSummary, PortalProductionView, PRODUCTION_STATUS_LABELS, VIDEO_TYPE_LABELS, CHECKLIST_PHASE_LABELS, ProductionStatus, VideoType, ChecklistPhase } from "@/lib/production-script-api"

// ─── Local type for submitted requests ───────────────────────────────────────
interface PortalRequestItem {
  id: number
  title: string | null
  type: string | null
  status: string
  notes: string | null
  priority: "high" | "medium" | "low"
  due_date: string | null
  description: string | null
  service_id: number | null
  service_name: string | null
  service_type?: string | null
  service_category?: string | null
  contract_title: string | null
  invoice_number: string | null
  invoice_status: string | null
  invoice_amount: number | null
  created_at: string
  converted_deliverable_id?: number | null
  script_note_id?: number | null
  script_updated_at?: string | null
  script_can_edit?: boolean
  crm_contract_id?: number | null
}

// ─── Credit wallet types ──────────────────────────────────────────────────────
interface ContractWallet {
  contract_id: number
  contract_title: string
  package_name: string | null
  topup_rate: number
  credit_rollover: boolean
  period_month: string
  credits_total: number
  credits_used: number
  credits_remaining: number
  period_exists: boolean
}

interface CatalogueItem {
  id: number
  name: string
  category: string | null
  credit_cost: number
  service_id: number | null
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

// â”€â”€â”€ Palette â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const P = {
  bg:          "#F8FAFC",
  surface:     "#FFFFFF",
  surfaceHov:  "#F1F5F9",
  border:      "rgba(0,0,0,0.07)",
  borderBright:"rgba(0,0,0,0.13)",
  purple:      "#1D4ED8",
  purpleDim:   "rgba(29,78,216,0.7)",
  purpleFaint: "rgba(29,78,216,0.08)",
  purpleSoft:  "rgba(29,78,216,0.12)",
  fg:          "#0F172A",
  fgDim:       "rgba(15,23,42,0.55)",
  fgFaint:     "rgba(15,23,42,0.25)",
}

// â”€â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function getPlatform(taskType: string | null, title: string) {
  const h = `${taskType ?? ""} ${title}`.toLowerCase()
  if (/instagram|ig\b|insta/.test(h))           return { abbr: "IG", label: "Instagram",  grad: "from-pink-500 to-purple-600",   color: "#9d174d"  }
  if (/facebook|\bfb\b/.test(h))                return { abbr: "FB", label: "Facebook",   grad: "from-blue-600 to-blue-700",     color: "#1D4ED8"  }
  if (/reel|tiktok/.test(h))                    return { abbr: "TK", label: "TikTok",     grad: "from-gray-800 to-gray-600",     color: "#374151"  }
  if (/\bvideo\b/.test(h))                      return { abbr: "YT", label: "Video",      grad: "from-red-500 to-red-700",       color: "#b91c1c"  }
  if (/story|stories/.test(h))                  return { abbr: "ST", label: "Story",      grad: "from-purple-500 to-pink-500",   color: "#6d28d9"  }
  if (/blog|article/.test(h))                   return { abbr: "BL", label: "Blog",       grad: "from-green-500 to-teal-600",    color: "#065f46"  }
  if (/email|newsletter/.test(h))               return { abbr: "EM", label: "Email",      grad: "from-amber-500 to-orange-500",  color: "#b45309"  }
  if (/linkedin/.test(h))                       return { abbr: "LI", label: "LinkedIn",   grad: "from-sky-600 to-sky-800",       color: "#0369a1"  }
  if (/twitter|tweet|\bx\b/.test(h))            return { abbr: "X",  label: "X/Twitter",  grad: "from-gray-700 to-gray-900",     color: "#374151"  }
  if (/\bad\b|\bads\b|paid|boost/.test(h))      return { abbr: "AD", label: "Paid Ad",    grad: "from-orange-500 to-amber-600",  color: "#c2410c"  }
  if (/graphic|design|banner|creative/.test(h)) return { abbr: "DS", label: "Design",     grad: "from-violet-500 to-purple-700", color: "#5b21b6"  }
  return { abbr: "âœ¦", label: "Content", grad: "from-slate-600 to-slate-800", color: "#475569" }
}

const TASK_STATUS: Record<string, { dotColor: string; bgColor: string; textColor: string; label: string }> = {
  "pending":     { dotColor: "#94a3b8", bgColor: "rgba(148,163,184,0.12)", textColor: "#475569", label: "Planned"      },
  "in-progress": { dotColor: "#3b82f6", bgColor: "rgba(59,130,246,0.1)",  textColor: "#1D4ED8", label: "In Progress"  },
  "review":      { dotColor: "#f59e0b", bgColor: "rgba(245,158,11,0.1)",  textColor: "#b45309", label: "Needs Review" },
  "completed":   { dotColor: "#10b981", bgColor: "rgba(16,185,129,0.1)",  textColor: "#065f46", label: "Done"         },
  "cancelled":   { dotColor: "#d1d5db", bgColor: "rgba(209,213,219,0.15)", textColor: "#9ca3af", label: "Cancelled"    },
}
const PRIORITY_COLORS: Record<string, string> = { high: "#ef4444", medium: "#f59e0b", low: "#94a3b8" }

function Bar({ pct }: { pct: number }) {
  const color = pct >= 75 ? "#059669" : pct >= 40 ? "#1D4ED8" : "#f59e0b"
  return (
    <div style={{ height: 4, background: "rgba(30,58,138,0.08)", borderRadius: 99, overflow: "hidden", width: "100%" }}>
      <div style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 99 }} />
    </div>
  )
}

function fmtMonthRange(s: string | null, e: string | null): string | null {
  const mo = (d: string, yr = false) => { const [y,m] = d.split("-").map(Number); return new Date(y,m-1,1).toLocaleDateString("en-US", yr ? {month:"short",year:"2-digit"} : {month:"short"}) }
  if (s && e) { const [sy,sm]=s.split("-").map(Number), [ey,em]=e.split("-").map(Number); return sy===ey&&sm===em ? mo(e,true) : `${mo(s)} - ${mo(e,true)}` }
  if (e) return `Until ${mo(e,true)}`
  if (s) return `From ${mo(s,true)}`
  return null
}

type TaskFilter = "all" | "review" | "in-progress" | "pending" | "completed"

// â”€â”€â”€ Respond Modal â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// ─── New Request Dialog ──────────────────────────────────────────────────────

// Maps service category → inferred request type sent to backend
// Backend types: design, video, post, ads, copy, other
const CATEGORY_TYPE: Record<string, string> = {
  "Content Creation":    "post",
  "Design":              "design",
  "Digital Marketing":   "post",
  "Performance Marketing": "ads",
  "Production":          "video",
  "Social Media":        "post",
}

// Maps backend type → user-friendly display label
const TYPE_LABELS: Record<string, string> = {
  "posting": "📢 Posting",
  "production": "🎬 Production",
  "design": "Design",
  "video": "Video",
  "post": "Post/Content",
  "ads": "Ads",
  "copy": "Copy",
  "other": "Other",
}

// Category → colour accent (fallback for unmapped categories)
const DEFAULT_CATEGORY_COLOR = "#6366f1"
// Legacy static map used until dynamic categories load
const CATEGORY_COLOR_STATIC: Record<string, string> = {
  "Content Creation":     "#7c3aed",
  "Design":               "#0891b2",
  "Digital Marketing":    "#0284c7",
  "Performance Marketing":"#dc2626",
  "Production":           "#d97706",
  "Social Media":         "#db2777",
}

function normalizeCategoryKey(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, " ")
}

type FieldDef = {
  key: string
  label: string
  type: "select" | "multiselect" | "text" | "textarea" | "number"
  options?: string[] | null
  placeholder?: string | null
  service_id?: number | null
  service_name?: string | null
}

function buildDeliveryNote(category: string, fields: FieldDef[], delivery: Record<string, string>): string {
  const lines = fields
    .map(f => {
      const v = delivery[f.key]?.trim()
      return v ? `${f.label}: ${v}` : null
    })
    .filter(Boolean)
  return lines.length ? `--- Delivery Details (${category}) ---\n${lines.join("\n")}` : ""
}

// Multi-select pill toggle
function PillToggle({ options, value, onChange }: {
  options: string[]; value: string; onChange: (v: string) => void
}) {
  const selected = value ? value.split(",").map(s => s.trim()).filter(Boolean) : []
  const toggle = (opt: string) => {
    const next = selected.includes(opt) ? selected.filter(s => s !== opt) : [...selected, opt]
    onChange(next.join(", "))
  }
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {options.map(opt => {
        const active = selected.includes(opt)
        return (
          <button key={opt} type="button" onClick={() => toggle(opt)} style={{
            padding: "4px 10px", borderRadius: 99, fontSize: 12, fontWeight: 500,
            border: `1px solid ${active ? P.purple : P.borderBright}`,
            background: active ? P.purpleFaint : "transparent",
            color: active ? P.purple : P.fgDim,
            cursor: "pointer", transition: "all 0.15s",
          }}>
            {active ? "✓ " : ""}{opt}
          </button>
        )
      })}
    </div>
  )
}

// ─── Horizontal form row ────────────────────────────────────────────────────
function FRow({ label, required, children }: {
  label: string; required?: boolean; children: React.ReactNode
}) {
  return (
    <div className="form-frow" style={{
      display: "grid", gridTemplateColumns: "120px 1fr",
      alignItems: "start", gap: "0 20px",
      padding: "10px 0", borderBottom: `1px solid rgba(0,0,0,0.05)`,
    }}>
      <div style={{ paddingTop: 8, textAlign: "right", paddingRight: 4 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: P.fgDim }}>
          {label}{required && <span style={{ color: "#ef4444", marginLeft: 2 }}>*</span>}
        </span>
      </div>
      <div style={{ paddingTop: 2 }}>{children}</div>
    </div>
  )
}

// ── Compact stacked field for the left panel ──────────────────────────────
function LField({ label, required: req, children: ch }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <p style={{ fontSize: 11, fontWeight: 600, color: P.fgDim, marginBottom: 4 }}>
        {label}{req && <span style={{ color: "#ef4444", marginLeft: 2 }}>*</span>}
      </p>
      {ch}
    </div>
  )
}

interface CustomDatePickerProps {
  value: string // YYYY-MM-DD
  onChange: (val: string) => void
  minDate?: string // YYYY-MM-DD
  reservedDates: string[] // array of YYYY-MM-DD
}

function CustomDatePicker({ value, onChange, minDate, reservedDates }: CustomDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = React.useRef<HTMLDivElement>(null)

  // Parse the current value, default to today
  const parsedValue = value ? new Date(`${value}T00:00:00`) : null

  // Calendar view state (month/year)
  const today = new Date()
  const [viewMonth, setViewMonth] = useState(parsedValue ? parsedValue.getMonth() : today.getMonth())
  const [viewYear, setViewYear] = useState(parsedValue ? parsedValue.getFullYear() : today.getFullYear())

  // Close when clicking outside
  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  // Update view month/year if value changes externally
  React.useEffect(() => {
    if (parsedValue) {
      setViewMonth(parsedValue.getMonth())
      setViewYear(parsedValue.getFullYear())
    }
  }, [value])

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ]

  const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay()
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()

  const handlePrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear(viewYear - 1)
    } else {
      setViewMonth(viewMonth - 1)
    }
  }

  const handleNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear(viewYear + 1)
    } else {
      setViewMonth(viewMonth + 1)
    }
  }

  const handleSelectDay = (day: number) => {
    const formattedMonth = String(viewMonth + 1).padStart(2, "0")
    const formattedDay = String(day).padStart(2, "0")
    const dateStr = `${viewYear}-${formattedMonth}-${formattedDay}`
    onChange(dateStr)
    setIsOpen(false)
  }

  // Generate calendar cells
  const cells = []
  // Padding cells
  for (let i = 0; i < firstDayIndex; i++) {
    cells.push({ type: "empty", key: `empty-${i}` })
  }
  // Day cells
  for (let d = 1; d <= daysInMonth; d++) {
    const formattedMonth = String(viewMonth + 1).padStart(2, "0")
    const formattedDay = String(d).padStart(2, "0")
    const dateStr = `${viewYear}-${formattedMonth}-${formattedDay}`

    const isBeforeMin = minDate ? dateStr < minDate : false
    const isBooked = reservedDates.includes(dateStr)
    const isSelected = value === dateStr
    const isSunday = new Date(viewYear, viewMonth, d).getDay() === 0

    cells.push({
      type: "day",
      day: d,
      dateStr,
      isBeforeMin,
      isBooked,
      isSelected,
      isSunday,
      key: `day-${d}`
    })
  }

  // Format the display label for the button
  const displayLabel = parsedValue 
    ? parsedValue.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
    : "Select due date…"

  return (
    <div ref={containerRef} style={{ position: "relative", width: "100%" }}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        style={{
          width: "100%",
          padding: "8px 12px",
          borderRadius: 8,
          border: "1px solid rgba(0,0,0,0.1)",
          fontSize: 13,
          background: "#fff",
          textAlign: "left",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          cursor: "pointer",
          outline: "none",
        }}
      >
        <span style={{ flex: 1, color: value ? "#0f172a" : "#94a3b8" }}>{displayLabel}</span>
        <Calendar className="w-4 h-4 text-slate-400" />
      </button>

      {isOpen && (
        <div
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            zIndex: 50,
            marginTop: 4,
            width: 280,
            background: "#fff",
            border: "1px solid rgba(0,0,0,0.1)",
            borderRadius: 12,
            boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
            padding: 12,
          }}
        >
          {/* Calendar Header */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
            <button
              type="button"
              onClick={handlePrevMonth}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: 4,
                display: "flex",
                alignItems: "center",
                borderRadius: 6,
              }}
              className="hover:bg-slate-100"
            >
              <span style={{ fontSize: 14, fontWeight: "bold", color: "#64748b" }}>&lt;</span>
            </button>
            <span style={{ fontSize: 13, fontWeight: 600, color: "#0f172a" }}>
              {monthNames[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: 4,
                display: "flex",
                alignItems: "center",
                borderRadius: 6,
              }}
              className="hover:bg-slate-100"
            >
              <span style={{ fontSize: 14, fontWeight: "bold", color: "#64748b" }}>&gt;</span>
            </button>
          </div>

          {/* Days of Week Header */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, textAlign: "center", marginBottom: 6 }}>
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map(d => (
              <span key={d} style={{ fontSize: 10, fontWeight: 600, color: "#94a3b8" }}>
                {d}
              </span>
            ))}
          </div>

          {/* Grid Cells */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
            {cells.map(cell => {
              if (cell.type === "empty") {
                return <div key={cell.key} />
              }

              const { day, isBeforeMin, isBooked, isSelected, isSunday } = cell

              let cellStyle: React.CSSProperties = {
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: 32,
                fontSize: 11,
                borderRadius: 6,
                fontWeight: 500,
                transition: "all 0.15s ease",
                border: "none",
                background: "none",
              }

              if (isBeforeMin || isSunday) {
                cellStyle = {
                  ...cellStyle,
                  color: "#cbd5e1",
                  backgroundColor: "#f8fafc",
                  cursor: "not-allowed",
                }
              } else if (isBooked) {
                cellStyle = {
                  ...cellStyle,
                  color: "#ef4444",
                  backgroundColor: "#fee2e2",
                  border: "1px solid #fecaca",
                  cursor: "not-allowed",
                }
              } else if (isSelected) {
                cellStyle = {
                  ...cellStyle,
                  color: "#fff",
                  backgroundColor: "#1d4ed8",
                  cursor: "pointer",
                }
              } else {
                cellStyle = {
                  ...cellStyle,
                  color: "#0f172a",
                  cursor: "pointer",
                }
              }

              return (
                <button
                  key={cell.key}
                  type="button"
                  disabled={isBeforeMin || isBooked || isSunday}
                  onClick={() => handleSelectDay(day!)}
                  title={isBooked ? "Already Reserved" : isSunday ? "Sunday Unavailable" : undefined}
                  style={cellStyle}
                  className={(!isBeforeMin && !isBooked && !isSelected && !isSunday) ? "hover:bg-slate-100" : undefined}
                >
                  {day}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function NewRequestDialog({
  open, onClose, onDone, allServices, allowedServiceIds, preferredContractId, preferredDueDate, creditCosts, editingRequest, onDeleteRequest,
}: {
  open: boolean; onClose: () => void; onDone: () => void
  allServices: { id: number; name: string; category: string }[]
  allowedServiceIds?: number[]
  preferredContractId?: number | null
  preferredDueDate?: string | null
  creditCosts: Record<number, number>
  editingRequest?: PortalRequestItem | null
  onDeleteRequest?: (req: PortalRequestItem) => void
}) {
  const { pushNotification, contracts } = useClientPortal()
  const SINGLE_ROUTE = "__single__"

  const [title, setTitle]             = useState("")
  const [requestType, setRequestType] = useState<"posting" | "production" | "">("")
  const [priority, setPriority]       = useState("medium")
  const [dueDate, setDueDate]         = useState("")
  const [delivery, setDelivery]       = useState<Record<string, string>>({})
  const [clientNotepad, setClientNotepad] = useState("")
  const [showRequestNotepadEditor, setShowRequestNotepadEditor] = useState(false)
  const [saving, setSaving]           = useState(false)
  const [done, setDone]               = useState(false)
  const [error, setError]             = useState<string | null>(null)
  const [submittedContractTitle, setSubmittedContractTitle] = useState<string | null>(null)
  const [submittedInvoiceNumber, setSubmittedInvoiceNumber] = useState<string | null>(null)
  const [submittedAsSingle, setSubmittedAsSingle] = useState(false)
  const [requestContractId, setRequestContractId] = useState<string>("")
  const [reservedDates, setReservedDates] = useState<string[]>([])

  // Dynamic fields fetched from the API
  const [allFields, setAllFields]             = useState<Record<string, FieldDef[]>>({})
  const [fieldsLoading, setFieldsLoading]     = useState(false)
  // Dynamic category meta (colour, icon, delivery_days) fetched from the API
  const [categoryMeta, setCategoryMeta]       = useState<Record<string, { colour: string; icon: string; delivery_days: number | null }>>({})
  // Manual category selection for multi-service contracts
  const [selectedCategory, setSelectedCategory] = useState<string>("")
  // Service type selection within a category (for service-specific fields)
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null)

  const includedServiceIdSet = React.useMemo(
    () => new Set((allowedServiceIds ?? []).map((id) => Number(id))),
    [allowedServiceIds]
  )

  // All services are requestable. Services outside the client's contract/package
  // are marked as optional and may consume extra credits.
  const requestableServices = allServices

  const categoryLabelByKey = React.useMemo(() => {
    const map = new Map<string, string>()
    requestableServices.forEach((s) => {
      const key = normalizeCategoryKey(s.category)
      if (key && !map.has(key)) map.set(key, s.category)
    })
    return map
  }, [requestableServices])

  const availableCategories = Array.from(categoryLabelByKey.values())
  // Auto-select the single category; otherwise use the user's explicit choice
  const detectedCategory    = availableCategories.length === 1
    ? availableCategories[0]
    : (selectedCategory || null)
  const detectedCategoryKey = normalizeCategoryKey(detectedCategory)
  const categoryColor    = detectedCategory
    ? (categoryMeta[detectedCategoryKey]?.colour ?? CATEGORY_COLOR_STATIC[detectedCategory] ?? DEFAULT_CATEGORY_COLOR)
    : DEFAULT_CATEGORY_COLOR
  // All fields for the category
  const allCatFields = detectedCategory ? (allFields[detectedCategoryKey] ?? []) : []
  // Services in this category available to this client
  const catServicesForCategory = detectedCategory
    ? requestableServices.filter(s => normalizeCategoryKey(s.category) === detectedCategoryKey)
    : []
  // Show the service type picker whenever there are services in this category
  const showServicePicker = catServicesForCategory.length > 0
  // Fields to display — mirrors the admin template preview exactly:
  //   • common fields (service_id=null) always visible
  //   • service-specific fields only when that service is selected
  const categoryFields = showServicePicker
    ? allCatFields.filter(f => f.service_id == null || f.service_id === selectedServiceId)
    : allCatFields.filter(f => f.service_id == null)

  const preferredContract = React.useMemo(
    () => (preferredContractId ? contracts.find((c) => c.id === preferredContractId) ?? null : null),
    [contracts, preferredContractId]
  )

  const activeReservedDates = React.useMemo(() => {
    if (editingRequest?.due_date) {
      return reservedDates.filter(d => d !== editingRequest.due_date)
    }
    return reservedDates
  }, [reservedDates, editingRequest])

  const eligibleContracts = React.useMemo(() => {
    const statusRank = (status: string) => (status === "active" ? 0 : status === "pending" ? 1 : 2)
    const includesSelectedService = (contract: { services: Array<{ id: number }> }) => (
      selectedServiceId != null && contract.services.some((s) => s.id === selectedServiceId)
    )

    return contracts
      .filter((c) => (c.status === "active" || c.status === "pending"))
      .sort((a, b) => {
        const byInclude = Number(includesSelectedService(b)) - Number(includesSelectedService(a))
        if (byInclude !== 0) return byInclude
        const byStatus = statusRank(a.status) - statusRank(b.status)
        if (byStatus !== 0) return byStatus
        return b.id - a.id
      })
  }, [contracts, selectedServiceId])

  const targetContract = React.useMemo(() => {
    if (preferredContractId) {
      const preferred = eligibleContracts.find((c) => c.id === preferredContractId)
      if (preferred) return preferred
    }
    return eligibleContracts[0] ?? null
  }, [eligibleContracts, preferredContractId])

  const submitContract = React.useMemo(() => {
    if (requestContractId === SINGLE_ROUTE) return null
    const parsed = Number(requestContractId)
    if (!Number.isFinite(parsed) || parsed <= 0) return null
    return eligibleContracts.find((c) => c.id === parsed) ?? null
  }, [eligibleContracts, requestContractId])

  const submitMode: "contract" | "single" | "unknown" = selectedServiceId == null
    ? "unknown"
    : (submitContract ? "contract" : "single")

  const submitContractIncludesService = React.useMemo(
    () => !!(submitContract && selectedServiceId != null && submitContract.services.some((s) => s.id === selectedServiceId)),
    [submitContract, selectedServiceId]
  )

  React.useEffect(() => {
    if (selectedServiceId == null) {
      setRequestContractId("")
      return
    }

    if (eligibleContracts.length === 0) {
      setRequestContractId(SINGLE_ROUTE)
      return
    }

    if (requestContractId === SINGLE_ROUTE) return

    if (requestContractId && eligibleContracts.some((c) => String(c.id) === requestContractId)) {
      return
    }

    // Default to the editing request's contract if possible
    if (editingRequest) {
      if (editingRequest.invoice_number) {
        setRequestContractId(SINGLE_ROUTE)
        return
      }
      if (editingRequest.crm_contract_id) {
        const match = eligibleContracts.find(c => c.id === editingRequest.crm_contract_id)
        if (match) {
          setRequestContractId(String(editingRequest.crm_contract_id))
          return
        }
      }
    }

    const preferred = preferredContractId
      ? eligibleContracts.find((c) => c.id === preferredContractId) ?? null
      : null
    setRequestContractId(String((preferred ?? eligibleContracts[0]).id))
  }, [selectedServiceId, eligibleContracts, requestContractId, preferredContractId, editingRequest])

  // Minimum due date derived from the selected category's delivery period
  const categoryDeliveryDays = detectedCategory ? (categoryMeta[detectedCategoryKey]?.delivery_days ?? null) : null
  const minDueDate = categoryDeliveryDays
    ? (() => {
        const d = new Date()
        d.setDate(d.getDate() + categoryDeliveryDays)
        return d.toISOString().split("T")[0]
      })()
    : undefined
  const minDueDateLabel = minDueDate
    ? new Date(minDueDate).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })
    : undefined
  const isWideField = (f: FieldDef) => f.type === "textarea" || f.type === "multiselect"

  const setField = (key: string, val: string) => setDelivery(prev => ({ ...prev, [key]: val }))

  React.useEffect(() => {
    if (open) {
      if (editingRequest) {
        setTitle(editingRequest.title ?? "")
        const normType = (editingRequest.type ?? "").toLowerCase()
        setRequestType(normType === "posting" || normType === "production" ? normType : "")
        setPriority(editingRequest.priority ?? "medium")
        setDueDate(editingRequest.due_date ?? "")
        setClientNotepad(editingRequest.notes ?? "")
        const matchedService = allServices.find(s => s.id === editingRequest.service_id)
        if (matchedService) {
          setSelectedCategory(matchedService.category)
          setSelectedServiceId(matchedService.id)
        }
        setDelivery({})
      } else {
        setTitle(""); setRequestType(""); setPriority("medium")
        setDueDate(preferredDueDate ?? ""); setDelivery({}); setClientNotepad(""); setShowRequestNotepadEditor(false)
        setSelectedCategory("")
        setSelectedServiceId(null)
      }
      setDone(false); setError(null)
      setSubmittedContractTitle(null)
      setSubmittedInvoiceNumber(null)
      setSubmittedAsSingle(false)
      setRequestContractId("")
      setFieldsLoading(true)
      Promise.all([
        portalApi.getRequestFields(),
        portalApi.getCategories(),
        portalApi.reservedDates(),
      ])
        .then(([fieldsRes, catsRes, reservedRes]: [any, any, any]) => {
          let resolvedFields: Record<string, FieldDef[]> = {}
          if (fieldsRes?.data) {
            const mapped: Record<string, FieldDef[]> = {}
            for (const [cat, flds] of Object.entries(fieldsRes.data as Record<string, any>)) {
              const key = normalizeCategoryKey(cat)
              mapped[key] = (flds as any[]).map((f: any) => ({
                key: f.field_key,
                label: f.label,
                type: f.field_type as FieldDef["type"],
                options: f.options,
                placeholder: f.placeholder,
                service_id: f.service_id ?? null,
                service_name: f.service_name ?? null,
              }))
            }
            resolvedFields = mapped
            setAllFields(mapped)
          }
          if (catsRes?.data) {
            const meta: Record<string, { colour: string; icon: string; delivery_days: number | null }> = {}
            for (const c of catsRes.data) {
              meta[normalizeCategoryKey(c.name)] = { colour: c.colour, icon: c.icon, delivery_days: c.delivery_days ?? null }
            }
            setCategoryMeta(meta)
          }
          if (reservedRes?.dates && Array.isArray(reservedRes.dates)) {
            setReservedDates(reservedRes.dates)
          } else if (Array.isArray(reservedRes)) {
            setReservedDates(reservedRes)
          }

          if (editingRequest) {
            const matchedService = allServices.find(s => s.id === editingRequest.service_id)
            if (matchedService) {
              const catKey = normalizeCategoryKey(matchedService.category)
              const catFields = resolvedFields[catKey] ?? []
              const description = editingRequest.description ?? ""
              const deliveryData: Record<string, string> = {}
              const lines = description.split("\n")
              catFields.forEach(f => {
                const prefix = `${f.label}: `
                const line = lines.find(l => l.startsWith(prefix))
                if (line) {
                  deliveryData[f.key] = line.substring(prefix.length).trim()
                }
              })
              setDelivery(deliveryData)
            }
          }
        })
        .catch(() => {})
        .finally(() => setFieldsLoading(false))
    }
  }, [open, preferredDueDate, preferredContractId, editingRequest, allServices])

  async function handleSubmit() {
    if (saving) return
    if (!detectedCategory) { setError("No request form is configured for your available services. Please contact support."); return }
    if (!requestType) { setError("Please select Request Type (Posting or Production)."); return }
    if (!title.trim()) { setError("Please enter a request title."); return }
    if (!dueDate) { setError("Please enter a due date."); return }
    if (!showServicePicker) { setError("No service is available in this category for your account."); return }
    if (showServicePicker && selectedServiceId == null) { setError("Please select a Service Type before submitting."); return }
    if (categoryFields.length === 0) {
      setError("This service has no configured request form. Please set it in Admin > Services > Request Fields.")
      return
    }
    if (minDueDate && dueDate && dueDate < minDueDate) {
      setError(`Due date must be on or after ${minDueDateLabel} — this service requires a minimum ${categoryDeliveryDays}-day delivery period.`); return
    }
    if (activeReservedDates.includes(dueDate)) {
      setError("⚠ This due date has already been reserved and reached the limit of 5 requests. Please choose another available date."); return
    }
    if (dueDate) {
      const selectedDay = new Date(`${dueDate}T00:00:00`).getDay()
      if (selectedDay === 0) {
        setError("Sunday cannot be selected as a due date. Please choose a weekday."); return
      }
    }
    setSaving(true); setError(null)
    try {
      const selectedServiceName = catServicesForCategory.find(s => s.id === selectedServiceId)?.name
      const noteCategory = selectedServiceName ? `${detectedCategory} — ${selectedServiceName}` : (detectedCategory ?? "")
      const deliveryNote  = buildDeliveryNote(noteCategory, categoryFields, delivery)
      
      const combinedCategoryText = `${detectedCategory ?? ""} ${selectedServiceName ?? ""} ${title ?? ""}`.toLowerCase()
      let inferredType = detectedCategory ? (CATEGORY_TYPE[detectedCategory] ?? "") : ""
      if (!inferredType) {
        if (/video|film|clip|reel|tiktok|shoot|production|promo|promotion/.test(combinedCategoryText)) inferredType = "video"
        else if (/design|logo|banner|poster|artwork|graphic|visual/.test(combinedCategoryText)) inferredType = "design"
        else if (/post|content|copy|caption|article|social/.test(combinedCategoryText)) inferredType = "post"
        else if (/\bad\b|ads|marketing|campaign/.test(combinedCategoryText)) inferredType = "ads"
        else if (/\bit\b|support|hardware|software|network|access|bug/.test(combinedCategoryText)) inferredType = "it-support"
        else inferredType = "other"
      }
      const isSingleMode = submitMode === "single" || requestContractId === SINGLE_ROUTE

      const requestPayload = {
        crm_contract_id:  submitMode === "contract" ? (submitContract?.id ?? undefined) : undefined,
        billing_route:    isSingleMode ? "single" : "contract",
        service_id:      selectedServiceId ?? undefined,
        title:           title.trim(),
        description:     deliveryNote || undefined,
        notes:           clientNotepad.trim() || undefined,
        type:            requestType || inferredType,
        priority,
        due_date:        dueDate || undefined,
      }

      const res = editingRequest
        ? await portalApi.updateRequest(editingRequest.id, requestPayload)
        : await portalApi.submitRequest(requestPayload)

      if (res?.success) {
        const nextContractTitle = res?.contract?.title ?? null
        const nextInvoiceNumber = res?.invoice?.invoice_number ?? null
        setSubmittedContractTitle(nextContractTitle)
        setSubmittedInvoiceNumber(nextInvoiceNumber)
        setSubmittedAsSingle(isSingleMode)
        pushNotification({
          type: "request",
          title: editingRequest ? "Request updated" : "Request submitted",
          body: editingRequest
            ? `"${title.trim()}" has been updated`
            : nextContractTitle
              ? `"${title.trim()}" was added to ${nextContractTitle}`
              : `"${title.trim()}" has been received and is pending review`,
        })
        setDone(true)
        setTimeout(() => { onDone() }, 1400)
      } else {
        const errMsg = res?.message || (res?.errors ? Object.values(res.errors as Record<string, string[]>).flat().join(", ") : "Submission failed. Please try again.")
        setError(errMsg)
      }
    } catch (err: any) {
      setError(err?.message || "Network error. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  const sel: React.CSSProperties = {
    width: "100%", padding: "8px 12px", borderRadius: 8,
    border: `1px solid ${P.borderBright}`, background: P.surface,
    fontSize: 13, color: P.fg, outline: "none", cursor: "pointer",
  }

  const requestDialogOpen = open && !showRequestNotepadEditor

  return (
    <>
    <Dialog open={requestDialogOpen} onOpenChange={v => { if (!v && !showRequestNotepadEditor) onClose() }}>
      <DialogContent
        style={{ maxWidth: 1160, width: "98vw", borderRadius: 16, border: `1px solid ${P.border}`, padding: 0, maxHeight: "88vh", display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: "0 8px 40px rgba(15,23,42,0.14)" }}
        className="gap-0 [&>button.absolute]:hidden"
      >

        {/* ── Header ── */}
        <div style={{ display: "flex", alignItems: "center", padding: "13px 20px", borderBottom: `1px solid ${P.border}`, background: P.surface, flexShrink: 0, gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontSize: 10, fontWeight: 700, color: P.purpleDim, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 2 }}>Client Portal</p>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <h2 style={{ fontSize: 15, fontWeight: 700, color: P.fg, margin: 0 }}>{editingRequest ? "Edit Request" : "Request Service"}</h2>
              {detectedCategory && (
                <span style={{ fontSize: 11, fontWeight: 600, padding: "2px 9px", borderRadius: 99, background: `${categoryColor}15`, color: categoryColor, border: `1px solid ${categoryColor}30` }}>
                  {detectedCategory}
                </span>
              )}
            </div>
          </div>
          <button onClick={onClose} style={{ flexShrink: 0, width: 30, height: 30, borderRadius: 8, background: "rgba(15,23,42,0.06)", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <X style={{ width: 13, height: 13, color: P.fgDim }} />
          </button>
        </div>

        {done ? (
          <div style={{ padding: "60px 24px", textAlign: "center", flex: 1 }}>
            <div style={{ width: 56, height: 56, borderRadius: "50%", background: "rgba(5,150,105,0.1)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
              <CheckCircle2 style={{ width: 28, height: 28, color: "#059669" }} />
            </div>
            <p style={{ fontSize: 15, fontWeight: 700, color: P.fg }}>Request Submitted!</p>
            <p style={{ fontSize: 13, color: P.fgDim, marginTop: 6 }}>
              {submittedAsSingle
                ? "Your request has been submitted as a single service. A monthly invoice will be created for billing."
                : "Your request has been added to your contract and will be billed accordingly."}
            </p>
            {!submittedAsSingle && submittedContractTitle && (
              <p style={{ fontSize: 12, color: P.purple, marginTop: 8, fontWeight: 600 }}>
                Contract: {submittedContractTitle}
              </p>
            )}
            {submittedInvoiceNumber && (
              <p style={{ fontSize: 12, color: P.fgDim, marginTop: 4 }}>
                Invoice: {submittedInvoiceNumber}
              </p>
            )}
          </div>
        ) : (

          /* ── Two-column form ── */
          <>
            {/* Error banner */}
            {error && (
              <div style={{ margin: "0", padding: "9px 20px", background: "rgba(239,68,68,0.07)", borderBottom: "1px solid rgba(239,68,68,0.18)", fontSize: 13, color: "#b91c1c", flexShrink: 0 }}>
                {error}
              </div>
            )}

            <div style={{ display: "flex", flex: 1, overflow: "hidden", minHeight: 0 }}>

              {/* ── Left panel: request info ── */}
              <div style={{ width: 310, flexShrink: 0, borderRight: `1px solid ${P.border}`, padding: "14px 14px", overflowY: "auto", background: `${P.surface}` }}>
                <p style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.09em", color: P.fgFaint, marginBottom: 12 }}>Request Info</p>
                <div style={{ marginBottom: 12, fontSize: 11, color: P.fgDim, lineHeight: 1.5, background: P.purpleFaint, border: `1px solid ${P.purpleSoft}`, borderRadius: 8, padding: "8px 10px" }}>
                  Pick a Billing Route after selecting Service Type: use an active contract, or submit as Single Service.
                </div>

                {preferredContract && (
                  <div style={{ marginBottom: 12, fontSize: 11, color: "#065f46", lineHeight: 1.5, background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.22)", borderRadius: 8, padding: "8px 10px" }}>
                    Contract Request Mode: <strong>{preferredContract.title}</strong>
                    {dueDate && (
                      <>
                        <br />
                        Request month: <strong>{new Date(`${dueDate}T00:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</strong>
                      </>
                    )}
                  </div>
                )}

                {availableCategories.length > 1 && (
                  <LField label="Service" required>
                    <select value={selectedCategory} onChange={e => { setSelectedCategory(e.target.value); setDelivery({}); setSelectedServiceId(null) }} style={sel}>
                      <option value="">Select service category…</option>
                      {availableCategories.map(cat => (
                        <option key={cat} value={cat}>
                          {cat}{(allFields[cat] ?? []).length > 0 ? " ✦" : ""}
                        </option>
                      ))}
                    </select>
                  </LField>
                )}

                {/* Service type picker was moved to the delivery section on the right */}

                <LField label="Request Type" required>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                    {[
                      { val: "posting" as const, label: "📢 Posting" },
                      { val: "production" as const, label: "🎬 Production" },
                    ].map(opt => {
                      const active = requestType === opt.val
                      return (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => setRequestType(opt.val)}
                          style={{
                            padding: "7px 10px",
                            borderRadius: 7,
                            fontSize: 12,
                            fontWeight: active ? 700 : 500,
                            cursor: "pointer",
                            border: active ? `1.5px solid ${P.purple}` : `1px solid ${P.borderBright}`,
                            background: active ? P.purpleFaint : "#fff",
                            color: active ? P.purple : P.fg,
                            transition: "all 0.15s",
                          }}
                        >
                          {opt.label}
                        </button>
                      )
                    })}
                  </div>
                </LField>

                <LField label="Title" required>
                  <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. 3 Instagram Reels for June" style={{ fontSize: 13 }} />
                </LField>

                <LField label="Priority">
                  <select value={priority} onChange={e => setPriority(e.target.value)} style={sel}>
                    <option value="high">🔴 High</option>
                    <option value="medium">🟡 Medium</option>
                    <option value="low">🟢 Low</option>
                  </select>
                </LField>

                <LField label="Due Date" required>
                  <CustomDatePicker
                    value={dueDate}
                    onChange={setDueDate}
                    minDate={minDueDate}
                    reservedDates={activeReservedDates}
                  />
                  {categoryDeliveryDays != null ? (
                    <p style={{ fontSize: 10, color: "#d97706", marginTop: 3, display: "flex", alignItems: "center", gap: 4 }}>
                      ⏱ Min {categoryDeliveryDays}-day period — earliest: <strong>{minDueDateLabel}</strong>
                    </p>
                  ) : (
                    <p style={{ fontSize: 10, color: P.fgFaint, marginTop: 3 }}>Required</p>
                  )}
                  {activeReservedDates.includes(dueDate) && (
                    <p style={{ fontSize: 11, color: "#ef4444", marginTop: 4, fontWeight: "500", display: "flex", alignItems: "center", gap: 4 }}>
                      ⚠ This due date has already been reserved and reached the limit of 5 requests. Please choose another available date.
                    </p>
                  )}
                  {dueDate && new Date(`${dueDate}T00:00:00`).getDay() === 0 && (
                    <p style={{ fontSize: 11, color: "#ef4444", marginTop: 4, fontWeight: "500", display: "flex", alignItems: "center", gap: 4 }}>
                      ⚠ Sundays are not available as due dates. Please choose a weekday.
                    </p>
                  )}
                  {dueDate && !activeReservedDates.includes(dueDate) && new Date(`${dueDate}T00:00:00`).getDay() !== 0 && (
                    <p style={{ fontSize: 10, color: P.purple, marginTop: 4 }}>
                      Will be grouped into contract month: {new Date(`${dueDate}T00:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" })}
                    </p>
                  )}
                </LField>
              </div>

              {/* ── Right panel: delivery ── */}
              <div style={{ flex: 1, minWidth: 0, padding: "12px 16px", overflowY: "auto", display: "flex", flexDirection: "column", gap: 0 }}>

                {/* ── Delivery details ── */}
                {fieldsLoading && detectedCategory && (
                  <div style={{ padding: "12px 0", textAlign: "center", fontSize: 12, color: P.fgDim }}>Loading delivery fields…</div>
                )}

                {!fieldsLoading && detectedCategory && (
                  <>
                    {/* Section divider */}
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                      <div style={{ flex: 1, height: 1, background: P.border }} />
                      <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: categoryColor, display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}>
                        <span style={{ width: 5, height: 5, borderRadius: "50%", background: categoryColor, display: "inline-block" }} />
                        {detectedCategory} · Delivery Details
                      </span>
                      <div style={{ flex: 1, height: 1, background: P.border }} />
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(220px, 1fr))", gap: "10px 12px", alignItems: "start" }}>

                      {/* Service Type — shown whenever this category has service definitions */}
                      {showServicePicker && (
                        <div style={{ gridColumn: "1 / -1" }}>
                          <label className="block text-sm font-medium mb-1.5">
                            Service Type <span className="text-red-500">*</span>
                          </label>
                          <select
                            value={selectedServiceId != null ? String(selectedServiceId) : ""}
                            onChange={e => { setSelectedServiceId(e.target.value ? Number(e.target.value) : null); setDelivery({}) }}
                            className={`w-full border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring ${
                              selectedServiceId == null ? "border-amber-400 text-muted-foreground" : ""
                            }`}
                          >
                            <option value="">— Select service type —</option>
                            {catServicesForCategory.map(s => {
                              const cost = creditCosts[s.id]
                              const isIncluded = includedServiceIdSet.has(s.id)
                              return (
                                <option key={s.id} value={String(s.id)}>
                                  {s.name}{cost ? ` (${cost} credit${cost !== 1 ? "s" : ""})` : ""}{isIncluded ? " • Included" : " • Optional"}
                                </option>
                              )
                            })}
                          </select>
                          {selectedServiceId == null && (
                            <p className="text-xs text-amber-600 mt-1">⚠ Select a service type to load its fields</p>
                          )}
                          {selectedServiceId != null && submitMode === "contract" && submitContract && (
                            <p className="text-xs text-emerald-700 mt-1">
                              This request will use your contract: <strong>{submitContract.title}</strong>
                            </p>
                          )}
                          {selectedServiceId != null && submitMode === "single" && eligibleContracts.length === 0 && (
                            <p className="text-xs text-amber-700 mt-1">
                              No active contract found. This will be submitted as a single request.
                            </p>
                          )}
                          {selectedServiceId != null && submitMode === "single" && eligibleContracts.length > 0 && (
                            <p className="text-xs text-amber-700 mt-1">
                              Single Service mode selected. This will be grouped by due month into a monthly contract + invoice.
                            </p>
                          )}
                          {selectedServiceId != null && !includedServiceIdSet.has(selectedServiceId) && (
                            <p className="text-xs text-sky-700 mt-1">
                              Optional service request: this service is outside your current package scope. You can still proceed and credits will be counted.
                            </p>
                          )}
                          {selectedServiceId != null && submitMode === "contract" && submitContract && !submitContractIncludesService && (
                            <p className="text-xs text-sky-700 mt-1">
                              Selected contract does not include this service by package scope, but request will proceed and credits will be deducted.
                            </p>
                          )}

                          {selectedServiceId != null && (
                            <div style={{ marginTop: 10 }}>
                              <label className="block text-sm font-medium mb-1.5">Billing Route</label>
                              <select
                                value={requestContractId}
                                onChange={e => setRequestContractId(e.target.value)}
                                className="w-full border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                              >
                                {eligibleContracts.map((c) => (
                                  <option key={c.id} value={String(c.id)}>
                                    Use Contract: {c.title}{selectedServiceId != null && c.services.some((s) => s.id === selectedServiceId) ? " • Included" : " • Optional"}
                                  </option>
                                ))}
                                <option value={SINGLE_ROUTE}>
                                  Submit as Single Service
                                </option>
                              </select>
                              <p className="text-xs text-muted-foreground mt-1">
                                Single Service creates/uses monthly grouped contract + invoice by due month.
                              </p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* All delivery fields — single column, matches admin template exactly */}
                      {categoryFields.map(f => (
                        <div key={f.key} style={{ gridColumn: isWideField(f) ? "1 / -1" : undefined }}>
                          <label className="block text-sm font-medium mb-1.5">{f.label}</label>

                          {f.type === "text" && (
                            <input
                              type="text"
                              value={delivery[f.key] ?? ""}
                              onChange={e => setField(f.key, e.target.value)}
                              placeholder={f.placeholder ?? `Enter ${f.label.toLowerCase()}…`}
                              className="w-full border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                            />
                          )}

                          {f.type === "number" && (
                            <input
                              type="number"
                              value={delivery[f.key] ?? ""}
                              onChange={e => setField(f.key, e.target.value)}
                              placeholder={f.placeholder ?? "0"}
                              className="w-full border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                            />
                          )}

                          {f.type === "textarea" && (
                            <textarea
                              rows={3}
                              value={delivery[f.key] ?? ""}
                              onChange={e => setField(f.key, e.target.value)}
                              placeholder={f.placeholder ?? `Enter ${f.label.toLowerCase()}…`}
                              className="w-full border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                            />
                          )}

                          {f.type === "select" && (
                            <select
                              value={delivery[f.key] ?? ""}
                              onChange={e => setField(f.key, e.target.value)}
                              className="w-full border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                            >
                              <option value="">{f.placeholder ?? `Select ${f.label.toLowerCase()}…`}</option>
                              {(f.options ?? []).map(o => (
                                <option key={o} value={o}>{o}</option>
                              ))}
                            </select>
                          )}

                          {f.type === "multiselect" && (
                            <div className="border rounded-md p-2 bg-background flex flex-wrap gap-1.5 min-h-[44px]">
                              {(f.options ?? []).length === 0 ? (
                                <span className="text-xs text-muted-foreground self-center px-1">No options defined</span>
                              ) : (
                                (f.options ?? []).map(o => {
                                  const isSelected = (delivery[f.key] ?? "").split(",").map(s => s.trim()).filter(Boolean).includes(o)
                                  return (
                                    <button
                                      key={o}
                                      type="button"
                                      onClick={() => {
                                        const current = (delivery[f.key] ?? "").split(",").map(s => s.trim()).filter(Boolean)
                                        const next = isSelected ? current.filter(x => x !== o) : [...current, o]
                                        setField(f.key, next.join(", "))
                                      }}
                                      className={`text-xs rounded-full px-2.5 py-1 border transition-all ${
                                        isSelected
                                          ? "text-white border-transparent"
                                          : "bg-background text-muted-foreground border-border hover:border-foreground/40"
                                      }`}
                                      style={isSelected ? { background: categoryColor, borderColor: categoryColor } : {}}
                                    >
                                      {o}
                                    </button>
                                  )
                                })
                              )}
                            </div>
                          )}
                        </div>
                      ))}

                      {/* Strict mode: all requests must use Admin > Services > Request Fields */}
                      {categoryFields.length === 0 && (
                        <div className="space-y-2 rounded-md border border-amber-200 bg-amber-50 p-3" style={{ gridColumn: "1 / -1" }}>
                          <p className="text-sm text-muted-foreground py-1">
                            No request fields are configured for this service.
                          </p>
                          <p className="text-xs text-amber-700">
                            Please configure this service form in Admin &gt; Services &gt; Request Fields before submitting.
                          </p>
                        </div>
                      )}

                      <div style={{ gridColumn: "1 / -1" }}>
                        <div className="flex items-center justify-between gap-3 mb-1.5">
                          <label className="block text-sm font-medium">Notepad / Script (optional)</label>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 text-[11px] px-3 border-sky-300 text-sky-700 hover:bg-sky-50"
                            onClick={() => setShowRequestNotepadEditor(true)}
                          >
                            <FileText className="w-3.5 h-3.5 mr-1" />
                            Add Script
                          </Button>
                        </div>
                        {clientNotepad.trim() ? (
                          <div className="rounded-md border border-sky-200 bg-sky-50 p-2.5">
                            <p className="text-[11px] font-medium text-sky-700 mb-1">Script saved for this request</p>
                            <p className="text-xs text-slate-600 line-clamp-2 whitespace-pre-wrap">{clientNotepad}</p>
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground">No script added yet. Click Add Script to open notepad.</p>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">
                          This note is linked to the request and synced into deliverable notepad after conversion.
                        </p>
                      </div>

                    </div>
                  </>
                )}
              </div>

            </div>

            {/* ── Footer ── */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "12px 20px", borderTop: `1px solid ${P.border}`, background: P.surface, flexShrink: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {editingRequest && onDeleteRequest && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving}
                    onClick={async () => {
                      onClose()
                      await onDeleteRequest(editingRequest)
                    }}
                    style={{
                      fontSize: 12,
                      borderRadius: 8,
                      color: "#dc2626",
                      borderColor: "rgba(239,68,68,0.25)",
                      background: "rgba(239,68,68,0.06)",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      height: 32,
                      paddingLeft: 12,
                      paddingRight: 12,
                    }}
                  >
                    <Trash2 style={{ width: 13, height: 13 }} />
                    Delete Request
                  </Button>
                )}
                {submitMode === "contract" && (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: "rgba(16,185,129,0.1)", color: "#047857", border: "1px solid rgba(16,185,129,0.25)" }}>
                    Contract Mode
                  </span>
                )}
                {submitMode === "single" && (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: "rgba(245,158,11,0.12)", color: "#b45309", border: "1px solid rgba(245,158,11,0.25)" }}>
                    Single Service Mode
                  </span>
                )}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Button variant="outline" onClick={onClose} disabled={saving} style={{ fontSize: 13, borderRadius: 9, paddingLeft: 16, paddingRight: 16 }}>
                Cancel
              </Button>
              <Button onClick={handleSubmit} disabled={saving}
                style={{ fontSize: 13, borderRadius: 9, background: P.purple, color: "white", display: "flex", alignItems: "center", gap: 6, paddingLeft: 18, paddingRight: 18 }}>
                {saving ? <Loader2 style={{ width: 13, height: 13 }} className="animate-spin" /> : editingRequest ? <Check style={{ width: 13, height: 13 }} /> : <Send style={{ width: 13, height: 13 }} />}
                {saving ? (editingRequest ? "Saving changes…" : "Submitting…") : editingRequest ? "Save Changes" : submitMode === "contract" ? "Submit via Contract" : "Submit Single Request"}
              </Button>
              </div>
            </div>
          </>
        )}

      </DialogContent>
    </Dialog>

    <ScriptEditor
      open={showRequestNotepadEditor}
      onClose={() => setShowRequestNotepadEditor(false)}
      deliverableName={title.trim() || "Untitled Request"}
      initialContent={clientNotepad}
      saveLabel="Done"
      onSave={(html) => {
        setClientNotepad(html)
        setShowRequestNotepadEditor(false)
      }}
    />
    </>
  )
}

function RespondModal({ task, open, onClose, onDone }: {
  task: PortalTask | null; open: boolean; onClose: () => void; onDone: () => void
}) {
  const [step,    setStep]    = useState<"pick" | "confirm">("pick")
  const [action,  setAction]  = useState<"approve" | "revision" | null>(null)
  const [comment, setComment] = useState("")
  const [saving,  setSaving]  = useState(false)
  const [done,    setDone]    = useState(false)
  const [error,   setError]   = useState<string | null>(null)

  React.useEffect(() => {
    if (open) { setStep("pick"); setAction(null); setComment(""); setDone(false); setError(null) }
  }, [open, task])

  const submit = async () => {
    if (action === "revision" && !comment.trim()) { setError("Please describe the changes needed."); return }
    setSaving(true); setError(null)
    try {
      const res = await portalApi.respondToTask(task!.id, action!, comment || undefined)
      if (res?.success) { setDone(true); onDone() }
      else setError(res?.message ?? "Something went wrong.")
    } catch { setError("Connection failed.") }
    finally { setSaving(false) }
  }

  if (!task) return null
  const p = getPlatform(task.task_type, task.title)

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg rounded-2xl shadow-2xl p-0 gap-0" style={{ background: P.surface, border: `1px solid ${P.border}` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 24px", borderBottom: `1px solid ${P.border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${p.grad} flex items-center justify-center text-white text-xs font-bold shrink-0`}>
              {p.abbr === "âœ¦" ? <Sparkles className="h-4 w-4" /> : p.abbr}
            </div>
            <div>
              <p style={{ fontSize: 10, fontWeight: 700, color: P.fgFaint, letterSpacing: "0.08em", textTransform: "uppercase" }}>Review Content</p>
              <p style={{ fontSize: 14, fontWeight: 600, color: P.fg }}>{task.title}</p>
            </div>
          </div>
          <button onClick={onClose} style={{ width: 32, height: 32, borderRadius: 8, background: P.purpleFaint, border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <X style={{ width: 14, height: 14, color: P.fgDim }} />
          </button>
        </div>

        <div style={{ padding: "24px" }}>
          {done ? (
            <div style={{ padding: "24px 0", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
              <div style={{ width: 64, height: 64, borderRadius: "50%", background: action === "approve" ? "rgba(16,185,129,0.1)" : "rgba(245,158,11,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {action === "approve"
                  ? <CheckCircle2 style={{ width: 32, height: 32, color: "#10b981" }} />
                  : <RotateCcw style={{ width: 32, height: 32, color: "#f59e0b" }} />}
              </div>
              <div>
                <p style={{ fontWeight: 700, color: P.fg, fontSize: 20 }}>{action === "approve" ? "Content Approved!" : "Revision Requested"}</p>
                <p style={{ fontSize: 13, color: P.fgDim, marginTop: 6, maxWidth: 280, margin: "6px auto 0" }}>
                  {action === "approve" ? "Your team has been notified and will proceed with publishing." : "Your feedback has been sent. We'll update and send it back shortly."}
                </p>
              </div>
              <Button onClick={onClose} style={{ borderRadius: 12, background: P.purple, color: "white", border: "none", padding: "10px 32px" }}>Close</Button>
            </div>
          ) : step === "pick" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <p style={{ fontSize: 13, color: P.fgDim, marginBottom: 8 }}>How do you feel about this content piece?</p>
              <button onClick={() => { setAction("approve"); setStep("confirm") }}
                style={{ display: "flex", alignItems: "center", gap: 16, padding: "16px 20px", borderRadius: 12, border: "2px solid rgba(16,185,129,0.3)", background: "rgba(16,185,129,0.05)", cursor: "pointer", textAlign: "left", width: "100%" }}>
                <div style={{ width: 44, height: 44, borderRadius: 12, background: "#10b981", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <ThumbsUp style={{ width: 20, height: 20, color: "white" }} />
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontWeight: 600, color: "#065f46", fontSize: 15 }}>Approve &amp; Publish</p>
                  <p style={{ fontSize: 13, color: "rgba(6,95,70,0.6)", marginTop: 2 }}>Looks great â€” ready to go live</p>
                </div>
                <ChevronRight style={{ width: 18, height: 18, color: "rgba(16,185,129,0.5)" }} />
              </button>
              <button onClick={() => { setAction("revision"); setStep("confirm") }}
                style={{ display: "flex", alignItems: "center", gap: 16, padding: "16px 20px", borderRadius: 12, border: "2px solid rgba(245,158,11,0.3)", background: "rgba(245,158,11,0.05)", cursor: "pointer", textAlign: "left", width: "100%" }}>
                <div style={{ width: 44, height: 44, borderRadius: 12, background: "#f59e0b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <RotateCcw style={{ width: 20, height: 20, color: "white" }} />
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontWeight: 600, color: "#b45309", fontSize: 15 }}>Request Revision</p>
                  <p style={{ fontSize: 13, color: "rgba(146,64,14,0.6)", marginTop: 2 }}>I need some changes before publishing</p>
                </div>
                <ChevronRight style={{ width: 18, height: 18, color: "rgba(245,158,11,0.5)" }} />
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <button onClick={() => setStep("pick")} style={{ fontSize: 12, color: P.fgDim, background: "none", border: "none", cursor: "pointer", textAlign: "left", padding: 0 }}>â† Back</button>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "8px 14px", borderRadius: 10, fontSize: 13, fontWeight: 500, background: action === "approve" ? "rgba(16,185,129,0.1)" : "rgba(245,158,11,0.1)", color: action === "approve" ? "#065f46" : "#b45309", border: `1px solid ${action === "approve" ? "rgba(16,185,129,0.25)" : "rgba(245,158,11,0.25)"}` }}>
                {action === "approve" ? <ThumbsUp style={{ width: 14, height: 14 }} /> : <RotateCcw style={{ width: 14, height: 14 }} />}
                {action === "approve" ? "Approving this content" : "Requesting changes"}
              </div>
              {error && <p style={{ fontSize: 13, color: "#dc2626" }}>{error}</p>}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <Label style={{ fontSize: 13, fontWeight: 500, color: P.fg }}>
                  {action === "revision" ? "What changes are needed? *" : "Add notes for your team (optional)"}
                </Label>
                <Textarea value={comment} onChange={e => setComment(e.target.value)} rows={4}
                  style={{ borderRadius: 12, border: `1px solid ${P.border}`, fontSize: 13, resize: "none", color: P.fg }}
                  placeholder={action === "revision" ? "e.g., Please change the caption to focus on the summer promotion." : "e.g., Looks perfect!"} />
              </div>
              <DialogFooter style={{ gap: 8, paddingTop: 4 }}>
                <Button variant="outline" onClick={onClose} style={{ borderRadius: 12 }}>Cancel</Button>
                <Button onClick={submit} disabled={saving || (action === "revision" && !comment.trim())}
                  style={{ borderRadius: 12, background: action === "approve" ? "#059669" : "#d97706", color: "white", border: "none" }}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {action === "approve" ? "Confirm Approval" : "Send Feedback"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// â”€â”€â”€ Task Row â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function TaskRow({ task, onReview }: { task: PortalTask; onReview: (t: PortalTask) => void }) {
  const p = getPlatform(task.task_type, task.title)
  const taskStatus = toPortalTaskStatus(task.status)
  const s = TASK_STATUS[taskStatus] ?? TASK_STATUS["pending"]
  const isReview = taskStatus === "review"
  const [hov, setHov] = useState(false)
  const initials = task.assigned_to_name
    ? task.assigned_to_name.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()
    : null

  return (
    <tr
      style={{ background: isReview ? "rgba(245,158,11,0.04)" : hov ? P.surfaceHov : "transparent", transition: "background .15s", borderLeft: isReview ? "3px solid #f59e0b" : "3px solid transparent" }}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
    >
      <td style={{ padding: "10px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${p.grad} flex items-center justify-center text-white shrink-0`} style={{ fontSize: 10, fontWeight: 700 }}>
            {p.label === "Content" ? <Sparkles style={{ width: 13, height: 13 }} /> : p.abbr}
          </div>
          <div style={{ minWidth: 0 }}>
            <p style={{ fontSize: 13, fontWeight: 500, color: P.fg, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 240 }}>{task.title}</p>
            <p style={{ fontSize: 11, fontWeight: 500, color: p.color, marginTop: 1 }}>{p.label}</p>
          </div>
        </div>
      </td>
      <td style={{ padding: "10px 16px" }} className="hidden sm:table-cell">
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 600, padding: "3px 9px", borderRadius: 6, background: s.bgColor, color: s.textColor }}>
          <span style={{ width: 5, height: 5, borderRadius: "50%", background: s.dotColor, flexShrink: 0 }} />
          {s.label}
        </span>
      </td>
      <td style={{ padding: "10px 16px" }} className="hidden md:table-cell">
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11 }}>
          <span style={{ width: 7, height: 7, borderRadius: "50%", background: PRIORITY_COLORS[task.priority] ?? "#94a3b8", flexShrink: 0 }} />
          <span style={{ color: P.fgDim, textTransform: "capitalize" }}>{task.priority}</span>
        </span>
      </td>
      <td style={{ padding: "10px 16px" }} className="hidden lg:table-cell">
        {taskStatus !== "completed" && taskStatus !== "pending" ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8, width: 112 }}>
            <div style={{ flex: 1, height: 4, background: "rgba(30,58,138,0.08)", borderRadius: 99, overflow: "hidden" }}>
              <div style={{ height: "100%", background: "#1D4ED8", borderRadius: 99, width: `${task.progress}%` }} />
            </div>
            <span style={{ fontSize: 11, color: P.fgDim, width: 28, textAlign: "right" }}>{task.progress}%</span>
          </div>
        ) : taskStatus === "completed" ? (
          <span style={{ fontSize: 11, color: "#059669", fontWeight: 600 }}>Done</span>
        ) : <span style={{ fontSize: 11, color: P.fgFaint }}>{"-"}</span>}
      </td>
      <td style={{ padding: "10px 16px" }} className="hidden md:table-cell">
        {task.due_date ? (
          <span style={{ fontSize: 11, color: P.fgDim, display: "flex", alignItems: "center", gap: 4 }}>
            <Calendar style={{ width: 11, height: 11, color: P.fgFaint }} />
            {new Date(task.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </span>
        ) : <span style={{ fontSize: 11, color: P.fgFaint }}>{"-"}</span>}
      </td>
      <td style={{ padding: "10px 16px" }} className="hidden lg:table-cell">
        {initials ? (
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{ width: 22, height: 22, borderRadius: "50%", background: "rgba(29,78,216,0.12)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 700, color: "#1D4ED8", flexShrink: 0 }}>
              {initials}
            </div>
            <span style={{ fontSize: 11, color: P.fgDim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 80 }}>{task.assigned_to_name}</span>
          </div>
        ) : <span style={{ fontSize: 11, color: P.fgFaint }}>{"-"}</span>}
      </td>
      <td style={{ padding: "10px 16px", textAlign: "right" }}>
        {isReview && (
          <button onClick={() => onReview(task)}
            style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "5px 11px", borderRadius: 6, background: "rgba(245,158,11,0.1)", color: "#b45309", fontSize: 11, fontWeight: 600, border: "1px solid rgba(245,158,11,0.3)", cursor: "pointer" }}>
            <Eye style={{ width: 11, height: 11 }} /> Review
          </button>
        )}
      </td>
    </tr>
  )
}
function ProjectCard({ project, onReview }: { project: PortalProject; onReview: (t: PortalTask) => void }) {
  const [filter, setFilter] = useState<TaskFilter>("all")

  const filtered = project.tasks.filter(t =>
    filter === "all" ? toPortalTaskStatus(t.status) !== "cancelled" : toPortalTaskStatus(t.status) === filter
  )
  const allTabs = [
    { key: "all" as TaskFilter,         label: "All",         count: project.tasks.filter(t => toPortalTaskStatus(t.status) !== "cancelled").length },
    { key: "review" as TaskFilter,      label: "Review",      count: project.task_stats.review      },
    { key: "in-progress" as TaskFilter, label: "In Progress", count: project.task_stats.in_progress },
    { key: "pending" as TaskFilter,     label: "Planned",     count: project.task_stats.pending     },
    { key: "completed" as TaskFilter,   label: "Done",        count: project.task_stats.completed   },
  ].filter(t => t.count > 0 || t.key === "all")

  const STATUS_MAP: Record<string, { accent: string; bg: string; text: string; label: string }> = {
    active:    { accent: "#10b981", bg: "rgba(16,185,129,0.1)",  text: "#065f46", label: "Active"    },
    "on-hold": { accent: "#f59e0b", bg: "rgba(245,158,11,0.1)",  text: "#b45309", label: "On Hold"   },
    completed: { accent: "#3b82f6", bg: "rgba(59,130,246,0.1)",  text: "#1e40af", label: "Completed" },
    cancelled: { accent: "#94a3b8", bg: "rgba(148,163,184,0.1)", text: "#6b7280", label: "Cancelled" },
  }
  const TAB_ACCENT: Record<string, { bg: string; text: string }> = {
    review:        { bg: "rgba(245,158,11,0.12)",  text: "#b45309" },
    "in-progress": { bg: "rgba(59,130,246,0.12)",  text: "#1D4ED8" },
    completed:     { bg: "rgba(16,185,129,0.12)",  text: "#059669" },
    pending:       { bg: "rgba(148,163,184,0.12)", text: "#475569" },
    all:           { bg: "#0F172A",                text: "#ffffff" },
  }
  const sm = STATUS_MAP[project.status] ?? STATUS_MAP.cancelled
  const overallPct = project.task_stats.total > 0
    ? Math.round((project.task_stats.completed / project.task_stats.total) * 100) : 0

  return (
    <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 16, overflow: "hidden", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
      {/* Accent bar */}
      <div style={{ height: 4, background: sm.accent }} />

      {/* Header */}
      <div style={{ padding: "16px 24px 14px", borderBottom: `1px solid ${P.border}` }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: P.fg, margin: "0 0 8px" }}>{project.name}</h3>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 11, fontWeight: 600, padding: "2px 9px", borderRadius: 6, background: project.type === "monthly" ? "rgba(29,78,216,0.1)" : "rgba(139,92,246,0.1)", color: project.type === "monthly" ? "#1D4ED8" : P.purple, border: `1px solid ${project.type === "monthly" ? "rgba(29,78,216,0.2)" : "rgba(139,92,246,0.2)"}` }}>
                {project.type === "monthly" ? "Monthly" : "One-time"}
              </span>
              <span style={{ fontSize: 11, fontWeight: 600, padding: "2px 9px", borderRadius: 6, display: "inline-flex", alignItems: "center", gap: 5, background: sm.bg, color: sm.text }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: sm.accent, flexShrink: 0 }} />
                {sm.label}
              </span>
              {(project.contract_start || project.contract_end) && (
                <span style={{ fontSize: 11, color: P.fgDim }}>
                  {fmtMonthRange(project.contract_start, project.contract_end) ?? "ongoing"}
                </span>
              )}
            </div>
          </div>
          <div style={{ flexShrink: 0, textAlign: "right" }}>
            <p style={{ fontSize: 26, fontWeight: 800, color: overallPct >= 80 ? "#059669" : overallPct >= 40 ? "#1D4ED8" : P.fgDim, margin: 0, lineHeight: 1 }}>{overallPct}%</p>
            <p style={{ fontSize: 10, color: P.fgDim, marginTop: 2 }}>Complete</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", borderBottom: `1px solid ${P.border}` }}>
        {[
          { label: "Total",       value: project.task_stats.total,       color: P.fg      },
          { label: "In Progress", value: project.task_stats.in_progress, color: "#1D4ED8" },
          { label: "Review",      value: project.task_stats.review,      color: "#b45309" },
          { label: "Done",        value: project.task_stats.completed,   color: "#059669" },
        ].map((s, i) => (
          <div key={s.label} style={{ padding: "12px 0", textAlign: "center", borderRight: i < 3 ? `1px solid ${P.border}` : "none" }}>
            <p style={{ fontSize: 20, fontWeight: 800, color: s.color, margin: 0 }}>{s.value}</p>
            <p style={{ fontSize: 10, color: P.fgDim, marginTop: 2 }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Budget */}
      {Number(project.total_budget) > 0 && (
        <div style={{ padding: "10px 24px", borderBottom: `1px solid ${P.border}`, display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 11, color: P.fgDim, flexShrink: 0, width: 80 }}>Budget used</span>
          <div style={{ flex: 1, height: 4, background: "rgba(30,58,138,0.08)", borderRadius: 99, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${Math.min(project.budget_pct, 100)}%`, background: project.budget_pct > 80 ? "#ef4444" : project.budget_pct > 50 ? "#f59e0b" : P.purple, borderRadius: 99 }} />
          </div>
          <span style={{ fontSize: 11, fontWeight: 700, color: project.budget_pct > 80 ? "#ef4444" : P.fgDim, flexShrink: 0, width: 32, textAlign: "right" }}>{project.budget_pct}%</span>
        </div>
      )}

      {/* Filter tabs */}
      <div style={{ display: "flex", gap: 6, padding: "14px 24px 0", overflowX: "auto" }}>
        {allTabs.map(t => {
          const ta = TAB_ACCENT[t.key] ?? TAB_ACCENT.all
          const isActive = filter === t.key
          return (
            <button key={t.key} onClick={() => setFilter(t.key)}
              style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 14px", borderRadius: 8, fontSize: 12, fontWeight: 600, border: isActive ? "none" : `1px solid ${P.border}`, cursor: "pointer", flexShrink: 0, background: isActive ? (t.key === "all" ? P.fg : ta.bg) : "transparent", color: isActive ? (t.key === "all" ? "#fff" : ta.text) : P.fgDim, transition: "all .15s" }}>
              {t.label}
              {t.count > 0 && (
                <span style={{ fontSize: 10, background: isActive ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.06)", color: isActive ? (t.key === "all" ? "#fff" : ta.text) : P.fgDim, borderRadius: 4, padding: "1px 5px", fontWeight: 700 }}>{t.count}</span>
              )}
            </button>
          )
        })}
      </div>

      {/* Task table */}
      {filtered.length === 0 ? (
        <div style={{ padding: "36px", textAlign: "center", fontSize: 13, color: P.fgDim }}>No tasks in this view.</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${P.border}`, background: P.purpleFaint }}>
                <th style={{ padding: "9px 16px", textAlign: "left", fontSize: 10, fontWeight: 700, color: P.fgFaint, letterSpacing: "0.08em", textTransform: "uppercase" }}>Content</th>
                <th style={{ padding: "9px 16px", textAlign: "left", fontSize: 10, fontWeight: 700, color: P.fgFaint, letterSpacing: "0.08em", textTransform: "uppercase" }} className="hidden sm:table-cell">Status</th>
                <th style={{ padding: "9px 16px", textAlign: "left", fontSize: 10, fontWeight: 700, color: P.fgFaint, letterSpacing: "0.08em", textTransform: "uppercase" }} className="hidden md:table-cell">Priority</th>
                <th style={{ padding: "9px 16px", textAlign: "left", fontSize: 10, fontWeight: 700, color: P.fgFaint, letterSpacing: "0.08em", textTransform: "uppercase" }} className="hidden lg:table-cell">Progress</th>
                <th style={{ padding: "9px 16px", textAlign: "left", fontSize: 10, fontWeight: 700, color: P.fgFaint, letterSpacing: "0.08em", textTransform: "uppercase" }} className="hidden md:table-cell">Due</th>
                <th style={{ padding: "9px 16px", textAlign: "left", fontSize: 10, fontWeight: 700, color: P.fgFaint, letterSpacing: "0.08em", textTransform: "uppercase" }} className="hidden lg:table-cell">Assigned</th>
                <th style={{ padding: "9px 16px", textAlign: "right", fontSize: 10, fontWeight: 700, color: P.fgFaint, letterSpacing: "0.08em", textTransform: "uppercase" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((task, i) => (
                <React.Fragment key={task.id}>
                  {i > 0 && <tr><td colSpan={7} style={{ borderTop: `1px solid ${P.border}`, padding: 0, height: 0 }} /></tr>}
                  <TaskRow task={task} onReview={onReview} />
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
export default function ProjectsPage() {
  const { projects, contracts, refreshAll, client, pushNotification } = useClientPortal()
  const [respondTask, setRespondTask] = useState<PortalTask | null>(null)
  const [respondOpen, setRespondOpen] = useState(false)
  const [reqOpen, setReqOpen]         = useState(false)
  const [editingRequest, setEditingRequest] = useState<PortalRequestItem | null>(null)
  const [deletingRequestId, setDeletingRequestId] = useState<number | null>(null)
  const [preferredContractId, setPreferredContractId] = useState<number | null>(null)
  const [preferredDueDate, setPreferredDueDate] = useState<string | null>(null)
  const [workspaceContractId, setWorkspaceContractId] = useState<number | null>(null)
  const [workspaceMonth, setWorkspaceMonth] = useState<string>("all")
  const [workspaceStatus, setWorkspaceStatus] = useState<"all" | "pending" | "in-progress" | "review" | "completed" | "cancelled">("all")
  const [workspaceReqStatus, setWorkspaceReqStatus] = useState<"all" | "submitted" | "working" | "in_review" | "completed" | "rejected">("all")
  const [expandedContractIds, setExpandedContractIds] = useState<number[]>([])
  const [contractDeliveries, setContractDeliveries] = useState<Record<number, PortalContractDelivery[]>>({})
  const [contractDeliveriesLoading, setContractDeliveriesLoading] = useState<Record<number, boolean>>({})
  const [requests,   setRequests]     = useState<PortalRequestItem[]>([])
  const [reqsLoad,   setReqsLoad]     = useState(false)
  const [updatedRequestIds, setUpdatedRequestIds] = useState<Set<number>>(new Set())
  const [requestNoteOpen, setRequestNoteOpen] = useState(false)
  const [requestNoteTitle, setRequestNoteTitle] = useState("")
  const [requestNoteBody, setRequestNoteBody] = useState("")
  const [requestNoteDeliverableId, setRequestNoteDeliverableId] = useState<number | null>(null)
  const [requestNoteId, setRequestNoteId] = useState<number | null>(null)
  const [requestNoteCanEdit, setRequestNoteCanEdit] = useState(false)
  const [requestNoteSaving, setRequestNoteSaving] = useState(false)
  const [requestNoteUpdatedAt, setRequestNoteUpdatedAt] = useState<string | null>(null)
  const [requestNoteContract, setRequestNoteContract] = useState("")
  const [requestNoteCategory, setRequestNoteCategory] = useState("")
  const [reqQuery, setReqQuery] = useState("")
  const [reqFilter, setReqFilter] = useState<"all" | "submitted" | "working" | "in_review" | "completed" | "rejected">("all")
  const [reqSort, setReqSort] = useState<"newest" | "oldest" | "priority" | "due_asc" | "due_desc">("newest")
  const [reqDueFilter, setReqDueFilter] = useState<"all" | "overdue" | "this_week" | "next_week" | "no_due">("all")
  const [reqPriorityFilter, setReqPriorityFilter] = useState<"all" | "high" | "medium" | "low">("all")
  const [reqContractFilter, setReqContractFilter] = useState<"all" | "single" | string>("all")
  const [reqTypeFilter, setReqTypeFilter] = useState<"all" | string>("all")

  const normalizeScriptText = React.useCallback((value: string | null | undefined) => {
    let text = String(value ?? "")
    if (!text) return ""

    // Convert common rich-text blocks to plain lines first.
    text = text
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/div>/gi, "\n")
      .replace(/<\/p>/gi, "\n")
      .replace(/<div[^>]*>/gi, "")
      .replace(/<p[^>]*>/gi, "")
      .replace(/<[^>]+>/g, "")

    // Decode HTML entities when content came from rich HTML.
    if (typeof window !== "undefined") {
      const el = document.createElement("textarea")
      el.innerHTML = text
      text = el.value
    }

    return text.replace(/\r/g, "").trim()
  }, [])

  const stripScriptHeader = (raw: string): string => {
    const sep = "---------------------------------------"
    const first = raw.indexOf(sep)
    if (first === -1) return raw
    const second = raw.indexOf(sep, first + sep.length)
    if (second === -1) return raw
    return raw.slice(second + sep.length).replace(/^\n+/, "")
  }

  const openRequestNote = React.useCallback((req: PortalRequestItem) => {
    if (!req.notes && !req.converted_deliverable_id) return
    setRequestNoteTitle(req.title?.trim() || "Work Note")
    setRequestNoteBody(stripScriptHeader(req.notes ?? ""))
    setRequestNoteDeliverableId(req.converted_deliverable_id ?? null)
    setRequestNoteId(req.script_note_id ?? null)
    setRequestNoteCanEdit(Boolean(req.script_can_edit))
    setRequestNoteUpdatedAt(req.script_updated_at ?? null)
    setRequestNoteContract(req.contract_title ?? "")
    setRequestNoteCategory(req.service_name ?? req.type?.replace(/_/g, " ") ?? "")
    setRequestNoteOpen(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function saveRequestNote(htmlContent: string) {
    if (!requestNoteDeliverableId) return
    const content = htmlContent.trim()
    if (!content) return

    setRequestNoteSaving(true)
    try {
      if (requestNoteId && requestNoteCanEdit) {
        await portalProductionApi.updateClientNote(requestNoteDeliverableId, requestNoteId, content)
      } else {
        const safe = (requestNoteTitle || "script").replace(/[^a-zA-Z0-9\s-]/g, "").trim() || "script"
        const res = await portalProductionApi.saveClientNote(requestNoteDeliverableId, content, `${safe}-Client-Script.txt`)
        const createdId = Number((res as any)?.data?.id ?? 0)
        if (createdId > 0) {
          setRequestNoteId(createdId)
          setRequestNoteCanEdit(true)
        }
      }

      setRequestNoteBody(content)
      setRequestNoteUpdatedAt(new Date().toISOString())
      await loadRequests()
    } finally {
      setRequestNoteSaving(false)
    }
  }

  const SEEN_KEY = "portal_req_seen_statuses"

  const loadRequests = React.useCallback(async () => {
    setReqsLoad(true)
    try {
      const res = await portalApi.myRequests()
      const list: PortalRequestItem[] = res?.requests ?? res?.data ?? (Array.isArray(res) ? res : [])

      // Detect which requests changed status since last visit
      let seen: Record<number, string> = {}
      try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}") } catch { /* ignore */ }

      const changed = new Set<number>()
      list.forEach((r) => {
        const prev = seen[r.id]
        if (prev !== undefined && prev !== r.status) changed.add(r.id)
      })

      // Persist new statuses so next load won't re-flag the same changes
      const next: Record<number, string> = {}
      list.forEach((r) => { next[r.id] = r.status })
      try { localStorage.setItem(SEEN_KEY, JSON.stringify(next)) } catch { /* ignore */ }

      setUpdatedRequestIds(changed)
      setRequests(list)
    } catch { /* silent */ }
    finally { setReqsLoad(false) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => { loadRequests() }, [loadRequests])

  const handleDeleteRequest = useCallback(async (req: PortalRequestItem) => {
    const title = req.title?.trim() || "Untitled request"
    const confirmed = await appConfirm({
      title: "Delete Request",
      message: `Are you sure you want to delete "${title}"? This action will permanently remove the request and release any reserved credits.`,
      confirmText: "Delete",
      cancelText: "Cancel",
    })
    if (!confirmed) return

    setDeletingRequestId(req.id)
    try {
      const res = await portalApi.deleteRequest(req.id)
      if (res && res.success === false) {
        throw new Error(res.message || "Failed to delete request")
      }
      pushNotification({
        type: "request",
        title: "Request deleted",
        body: `"${title}" has been deleted.`,
      })
      await loadRequests()
      refreshAll()
    } catch (err: any) {
      alert(err?.message || "Failed to delete request. It may have already been processed.")
    } finally {
      setDeletingRequestId(null)
    }
  }, [loadRequests, refreshAll, pushNotification])

  // ── Credit wallet state ──────────────────────────────────────────────────
  const [wallet,         setWallet]         = useState<ContractWallet[]>([])
  const [catalogueItems, setCatalogueItems] = useState<CatalogueItem[]>([])
  const [allServices,    setAllServices]    = useState<{ id: number; name: string; category: string }[]>([])

  const serviceCategoryById = React.useMemo(() => {
    const map = new Map<number, string>()
    allServices.forEach((s) => map.set(s.id, s.category ?? ""))
    return map
  }, [allServices])

  const contractServices = React.useMemo(() => {
    const byId = new Map<number, { id: number; name: string; category: string }>()
    contracts
      .filter((c) => c.status === "active" || c.status === "pending")
      .forEach((c) => {
        c.services.forEach((s) => {
          if (!byId.has(s.id)) {
            byId.set(s.id, {
              id: s.id,
              name: s.name,
              category: s.category ?? serviceCategoryById.get(s.id) ?? "",
            })
          }
        })
      })
    return Array.from(byId.values())
  }, [contracts, serviceCategoryById])

  const contractServiceIds = React.useMemo(() => contractServices.map((s) => s.id), [contractServices])

  React.useEffect(() => {
    portalApi.wallet().then((res: any) => {
      if (res?.success) setWallet(res.wallets ?? [])
    }).catch(() => {})
    portalApi.catalog().then((res: any) => {
      if (res?.services) {
        setAllServices(res.services.map((s: any) => ({ id: s.id, name: s.name, category: s.category ?? "" })))
      }
      if (res?.catalogue_items) setCatalogueItems(res.catalogue_items)
    }).catch(() => {})
  }, [])

  // credit_cost keyed by service_id (cheapest catalogue match)
  const creditCosts = React.useMemo<Record<number, number>>(() => {
    const costs: Record<number, number> = {}
    catalogueItems.forEach(c => {
      if (c.service_id != null) {
        if (!costs[c.service_id] || c.credit_cost < costs[c.service_id]) costs[c.service_id] = c.credit_cost
      }
    })
    return costs
  }, [catalogueItems])

  const normalizeReqStatus = (status: string): "submitted" | "working" | "in_review" | "completed" | "rejected" => normalizeRequestStatus(status)

  const REQ_STATUS: Record<string, { bg: string; color: string; label: string }> = {
    submitted:   { bg: "rgba(245,158,11,0.1)",  color: "#b45309", label: "Submitted" },
    working:     { bg: "rgba(29,78,216,0.1)",   color: "#1D4ED8", label: "Working" },
    new:         { bg: "rgba(245,158,11,0.1)",  color: "#b45309", label: "Submitted" },
    pending:     { bg: "rgba(245,158,11,0.1)",  color: "#b45309", label: "Submitted" },
    approved:    { bg: "rgba(29,78,216,0.1)",   color: "#1D4ED8", label: "Working" },
    converted:   { bg: "rgba(29,78,216,0.1)",   color: "#1D4ED8", label: "Working" },
    in_progress: { bg: "rgba(29,78,216,0.1)",   color: "#1D4ED8", label: "Working" },
    in_review:   { bg: "rgba(245,158,11,0.1)",  color: "#b45309", label: "In Review" },
    completed:   { bg: "rgba(16,185,129,0.1)",  color: "#059669", label: "Completed" },
    rejected:    { bg: "rgba(220,38,38,0.1)",   color: "#dc2626", label: "Rejected" },
    cancelled:   { bg: "rgba(100,116,139,0.1)", color: "#64748b", label: "Rejected" },
  }

  const requestCounts = {
    all: requests.length,
    submitted: requests.filter((r) => normalizeReqStatus(r.status) === "submitted").length,
    working: requests.filter((r) => normalizeReqStatus(r.status) === "working").length,
    in_review: requests.filter((r) => normalizeReqStatus(r.status) === "in_review").length,
    completed: requests.filter((r) => normalizeReqStatus(r.status) === "completed").length,
    rejected: requests.filter((r) => normalizeReqStatus(r.status) === "rejected").length,
  }

  const filteredRequests = requests
    .filter((r) => {
      if (reqFilter !== "all" && normalizeReqStatus(r.status) !== reqFilter) return false
      if (reqPriorityFilter !== "all" && r.priority !== reqPriorityFilter) return false
      if (reqTypeFilter !== "all" && (r.type ?? "other") !== reqTypeFilter) return false
      if (reqContractFilter === "single" && !(r.invoice_number || (r.contract_title && r.contract_title.toLowerCase().includes("single")))) return false
      if (reqContractFilter !== "all" && reqContractFilter !== "single" && r.contract_title !== reqContractFilter) return false
      // Due date quick filters
      if (reqDueFilter !== "all") {
        const today = new Date(); today.setHours(0,0,0,0)
        const sunday = new Date(today); sunday.setDate(today.getDate() - today.getDay())
        const nextSunday = new Date(sunday); nextSunday.setDate(sunday.getDate() + 7)
        const nextNextSunday = new Date(nextSunday); nextNextSunday.setDate(nextSunday.getDate() + 7)
        if (reqDueFilter === "no_due" && r.due_date != null) return false
        if (reqDueFilter !== "no_due" && r.due_date == null) return false
        if (r.due_date) {
          const due = parseLocalDate(r.due_date)
          if (!due) return false
          if (reqDueFilter === "overdue"   && due.getTime() >= today.getTime())        return false
          if (reqDueFilter === "this_week" && (due.getTime() < today.getTime() || due.getTime() >= nextSunday.getTime())) return false
          if (reqDueFilter === "next_week" && (due.getTime() < nextSunday.getTime() || due.getTime() >= nextNextSunday.getTime())) return false
        }
      }
      if (!reqQuery.trim()) return true
      const q = reqQuery.toLowerCase()
      return (
        (r.title ?? "").toLowerCase().includes(q) ||
        (r.service_name ?? "").toLowerCase().includes(q) ||
        (r.description ?? "").toLowerCase().includes(q) ||
        (r.contract_title ?? "").toLowerCase().includes(q) ||
        (r.invoice_number ?? "").toLowerCase().includes(q)
      )
    })
    .sort((a, b) => {
      if (reqSort === "newest")   return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      if (reqSort === "oldest")   return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      if (reqSort === "due_asc")  { const da = a.due_date ? new Date(a.due_date).getTime() : 9e15; const db = b.due_date ? new Date(b.due_date).getTime() : 9e15; return da - db }
      if (reqSort === "due_desc") { const da = a.due_date ? new Date(a.due_date).getTime() : -1; const db = b.due_date ? new Date(b.due_date).getTime() : -1; return db - da }
      const rank: Record<string, number> = { high: 3, medium: 2, low: 1 }
      return (rank[b.priority] ?? 0) - (rank[a.priority] ?? 0)
    })

  const openRequestsCount = requestCounts.submitted + requestCounts.working + requestCounts.in_review
  const reviewTasks = projects.reduce((s, p) => s + p.task_stats.review, 0)
  const totalTasks = projects.reduce((s, p) => s + p.task_stats.total, 0)
  const activeContracts = contracts.filter((c) => c.status === "active" || c.status === "pending")
  const totalCredits = wallet.reduce((sum, w) => sum + (w.credits_total ?? 0), 0)
  const remainingCredits = wallet.reduce((sum, w) => sum + (w.credits_remaining ?? 0), 0)
  const nearestContractEnd = React.useMemo(() => {
    const resolvedEndDates = activeContracts
      .map((c) => {
        if (c.end_date) return c.end_date
        if (c.contract_type === "monthly" && c.start_date) {
          const start = new Date(c.start_date)
          if (!Number.isNaN(start.getTime())) {
            const end = new Date(start)
            end.setMonth(end.getMonth() + 1)
            end.setDate(end.getDate() - 1)
            return end.toISOString().slice(0, 10)
          }
        }
        return null
      })
      .filter((d): d is string => !!d)
      .sort((a, b) => a.localeCompare(b))

    return resolvedEndDates[0] ?? null
  }, [activeContracts])
  const contractLifeLabel = React.useMemo(() => {
    if (!nearestContractEnd) return "No expiry date"
    const end = new Date(nearestContractEnd)
    const now = new Date()
    end.setHours(0, 0, 0, 0)
    now.setHours(0, 0, 0, 0)
    const days = Math.ceil((end.getTime() - now.getTime()) / 86400000)
    if (days < 0) return `Expired ${Math.abs(days)}d ago`
    if (days === 0) return "Expires today"
    return `${days}d left`
  }, [nearestContractEnd])
  const uniqueReqContractTitles = React.useMemo(() => {
    const titles = new Set<string>()
    requests.forEach((r) => { if (r.contract_title) titles.add(r.contract_title) })
    return Array.from(titles).sort()
  }, [requests])

  const uniqueReqTypes = React.useMemo(() => {
    const types = new Set<string>()
    requests.forEach((r) => { if (r.type) types.add(r.type) })
    return Array.from(types).sort()
  }, [requests])

  const hasActiveFilters = reqFilter !== "all" || reqDueFilter !== "all" || reqPriorityFilter !== "all" || reqContractFilter !== "all" || reqTypeFilter !== "all" || reqQuery.trim() !== ""

  React.useEffect(() => {
    if (workspaceContractId != null) return
    if (activeContracts.length === 0) return
    setWorkspaceContractId(activeContracts[0].id)
  }, [activeContracts, workspaceContractId])

  const toggleContractDeliveries = React.useCallback(async (contractId: number) => {
    setExpandedContractIds((prev) => prev.includes(contractId) ? prev.filter((id) => id !== contractId) : [...prev, contractId])
    if (contractDeliveries[contractId] || contractDeliveriesLoading[contractId]) return
    setContractDeliveriesLoading((prev) => ({ ...prev, [contractId]: true }))
    try {
      const res = await portalApi.contractDeliveries(contractId)
      setContractDeliveries((prev) => ({ ...prev, [contractId]: res?.deliveries ?? [] }))
    } catch {
      setContractDeliveries((prev) => ({ ...prev, [contractId]: [] }))
    } finally {
      setContractDeliveriesLoading((prev) => ({ ...prev, [contractId]: false }))
    }
  }, [contractDeliveries, contractDeliveriesLoading])

  const deliveryStatusStyles: Record<string, { bg: string; color: string; label: string }> = {
    pending: { bg: "rgba(148,163,184,0.12)", color: "#475569", label: "Planned" },
    "in-progress": { bg: "rgba(59,130,246,0.12)", color: "#1D4ED8", label: "In Progress" },
    review: { bg: "rgba(245,158,11,0.12)", color: "#b45309", label: "In Review" },
    completed: { bg: "rgba(16,185,129,0.12)", color: "#059669", label: "Completed" },
    cancelled: { bg: "rgba(100,116,139,0.12)", color: "#64748b", label: "Cancelled" },
  };

  const workspaceContract = activeContracts.find((c) => c.id === workspaceContractId) ?? null
  const workspaceLoading = workspaceContractId != null ? !!contractDeliveriesLoading[workspaceContractId] : false
  const workspaceDeliveries = workspaceContractId != null ? (contractDeliveries[workspaceContractId] ?? []) : []
  const monthKeyFromDate = React.useCallback((value: string | null | undefined) => {
    if (!value) return null
    return value.slice(0, 7)
  }, [])

  const workspaceMonths = React.useMemo(() => {
    const set = new Set<string>()
    workspaceDeliveries.forEach((d) => {
      const key = monthKeyFromDate(d.due_date)
      if (key) set.add(key)
    })
    requests
      .filter((r) => workspaceContract && r.contract_title === workspaceContract.title)
      .forEach((r) => {
        const key = monthKeyFromDate(r.due_date)
        if (key) set.add(key)
      })
    const now = new Date()
    const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
    set.add(current)
    return Array.from(set).sort((a, b) => b.localeCompare(a))
  }, [workspaceDeliveries, requests, workspaceContract, monthKeyFromDate])

  React.useEffect(() => {
    if (workspaceMonth === "all") return
    if (workspaceMonths.includes(workspaceMonth)) return
    setWorkspaceMonth(workspaceMonths[0] ?? "all")
  }, [workspaceMonths, workspaceMonth])

  const workspaceVisibleDeliveries = workspaceDeliveries.filter((d) => {
    const passStatus = workspaceStatus === "all" || toPortalDeliverableStatus(d.status) === workspaceStatus
    const passMonth = workspaceMonth === "all" || monthKeyFromDate(d.due_date) === workspaceMonth
    return passStatus && passMonth
  })

  const workspaceCounts = {
    all: workspaceDeliveries.length,
    pending: workspaceDeliveries.filter((d) => toPortalDeliverableStatus(d.status) === "pending").length,
    "in-progress": workspaceDeliveries.filter((d) => toPortalDeliverableStatus(d.status) === "in-progress").length,
    review: workspaceDeliveries.filter((d) => toPortalDeliverableStatus(d.status) === "review").length,
    completed: workspaceDeliveries.filter((d) => toPortalDeliverableStatus(d.status) === "completed").length,
    cancelled: workspaceDeliveries.filter((d) => toPortalDeliverableStatus(d.status) === "cancelled").length,
  }

  const workspaceContractRequests = requests.filter((r) => workspaceContract && r.contract_title === workspaceContract.title)
  const workspaceVisibleContractRequests = workspaceContractRequests
    .filter((r) => workspaceMonth === "all" || monthKeyFromDate(r.due_date) === workspaceMonth)
    .filter((r) => workspaceReqStatus === "all" || normalizeReqStatus(r.status) === workspaceReqStatus)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

  const scriptPreviewLabel = React.useCallback((req: PortalRequestItem) => {
    const text = normalizeScriptText(req.notes)
    if (!text) return "-"

    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .filter((l) => l !== "---------------------------------------")
      .filter((l) => !/^script\s*\/\s*note$/i.test(l))
      .filter((l) => !/^(deliverable|client|contract|category|type|date|author)\s*:/i.test(l))

    const core = (lines[0] ?? text).replace(/^---\s*Delivery Details.*?---\s*/i, "").trim()
    if (!core) return "Script"

    const short = core.length > 72 ? `${core.slice(0, 72)}...` : core
    return `Script: ${short}`
  }, [normalizeScriptText])

  const renderRequestTable = (items: PortalRequestItem[], emptyMessage: string) => {
    if (reqsLoad) {
      return (
        <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 14, padding: "24px", textAlign: "center" }}>
          <Loader2 style={{ width: 20, height: 20, color: P.purple, margin: "0 auto" }} className="animate-spin" />
        </div>
      )
    }

    if (items.length === 0) {
      return (
        <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 14, padding: "24px", textAlign: "center" }}>
          <p style={{ fontSize: 13, color: P.fgDim, margin: 0 }}>{emptyMessage}</p>
        </div>
      )
    }

    return (
      <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 14, overflow: "hidden", boxShadow: "0 1px 6px rgba(109,40,217,0.06)" }}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: P.purpleFaint, borderBottom: `1px solid ${P.border}` }}>
                {["Request", "Type", "Priority", "Due Date", "Contract", "Invoice", "Status", "Actions", "Submitted"].map((h, i) => (
                  <th key={h}
                    style={{ padding: "10px 16px", textAlign: "left", fontSize: 10, fontWeight: 700, color: P.fgFaint, letterSpacing: "0.08em", textTransform: "uppercase" }}
                    className={i >= 3 ? "hidden lg:table-cell" : i === 1 || i === 2 ? "hidden sm:table-cell" : ""}
                  >{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((req, i) => {
                const normalizedReq = normalizeReqStatus(req.status)
                const st = REQ_STATUS[normalizedReq] ?? { bg: "rgba(100,116,139,0.1)", color: "#64748b", label: req.status }
                const created = req.created_at
                  ? new Date(req.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                  : "—"
                const isUpdated = updatedRequestIds.has(req.id)
                return (
                  <tr key={req.id} style={{ borderTop: i > 0 ? `1px solid ${P.border}` : "none", background: isUpdated ? "rgba(29,78,216,0.03)" : undefined }}>
                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        {isUpdated && (
                          <span style={{ flexShrink: 0, width: 8, height: 8, borderRadius: "50%", background: "#1D4ED8", boxShadow: "0 0 0 3px rgba(29,78,216,0.2)", display: "inline-block", animation: "pulse 2s infinite" }} />
                        )}
                        <p style={{ fontSize: 13, fontWeight: isUpdated ? 700 : 500, color: P.fg, margin: 0 }}>{req.title ?? "Untitled request"}</p>
                      </div>
                      <div style={{ marginTop: 4, display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 99, background: st.bg, color: st.color }}>
                          {st.label}
                        </span>
                        {isUpdated && (
                          <span style={{ fontSize: 9, fontWeight: 700, padding: "1px 6px", borderRadius: 99, background: "rgba(29,78,216,0.12)", color: "#1D4ED8", letterSpacing: "0.06em", textTransform: "uppercase" }}>Updated</span>
                        )}
                      </div>
                      {req.service_name && (
                        <p style={{ fontSize: 11, color: P.purple, marginTop: 2, fontWeight: 500, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <span>{req.service_name}</span>
                          {req.service_type && (
                            <span style={{ fontSize: 10, color: P.fgDim, background: "rgba(15,23,42,0.06)", padding: "1px 6px", borderRadius: 4 }}>
                              {req.service_type}
                            </span>
                          )}
                        </p>
                      )}
                      {req.description && (
                        <p style={{ fontSize: 11, color: P.fgDim, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 220 }}>
                          {req.description}
                        </p>
                      )}
                      <div className="lg:hidden mt-2.5 flex items-center gap-2 flex-wrap">
                        {(req.notes || req.converted_deliverable_id) && (
                          <button
                            type="button"
                            onClick={() => openRequestNote(req)}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              background: req.notes ? "rgba(29,78,216,0.06)" : "rgba(16,185,129,0.07)",
                              border: `1px solid ${req.notes ? "rgba(29,78,216,0.18)" : "rgba(16,185,129,0.22)"}`,
                              borderRadius: 6,
                              padding: "3px 8px",
                              cursor: "pointer",
                              fontSize: 10,
                              fontWeight: 600,
                              color: req.notes ? P.purple : "#059669",
                            }}
                          >
                            {req.notes ? (req.converted_deliverable_id ? "Edit Script" : "View Script") : "Add Script"}
                          </button>
                        )}
                        {normalizedReq === "submitted" && (
                          <>
                            <button
                              type="button"
                              onClick={() => { setEditingRequest(req); setReqOpen(true) }}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                background: "rgba(29,78,216,0.06)",
                                border: "1px solid rgba(29,78,216,0.18)",
                                borderRadius: 6,
                                padding: "3px 8px",
                                cursor: "pointer",
                                fontSize: 10,
                                fontWeight: 600,
                                color: P.purple,
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={deletingRequestId === req.id}
                              onClick={() => handleDeleteRequest(req)}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                background: "rgba(239,68,68,0.06)",
                                border: "1px solid rgba(239,68,68,0.2)",
                                borderRadius: 6,
                                padding: "3px 8px",
                                cursor: deletingRequestId === req.id ? "not-allowed" : "pointer",
                                fontSize: 10,
                                fontWeight: 600,
                                color: "#dc2626",
                                opacity: deletingRequestId === req.id ? 0.6 : 1,
                              }}
                            >
                              {deletingRequestId === req.id ? <Loader2 style={{ width: 10, height: 10 }} className="animate-spin" /> : <Trash2 style={{ width: 10, height: 10 }} />}
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: "12px 16px" }} className="hidden sm:table-cell">
                      <span style={{ fontSize: 11, color: P.fgDim, textTransform: "capitalize" }}>
                        {TYPE_LABELS[req.type ?? "other"] ?? (req.type ?? "—").replace(/_/g, " ")}
                      </span>
                    </td>
                    <td style={{ padding: "12px 16px" }} className="hidden sm:table-cell">
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11 }}>
                        <span style={{ width: 7, height: 7, borderRadius: "50%", background: PRIORITY_COLORS[req.priority] ?? "#94a3b8", flexShrink: 0 }} />
                        <span style={{ color: P.fgDim, textTransform: "capitalize" }}>{req.priority}</span>
                      </span>
                    </td>
                    <td style={{ padding: "12px 16px" }} className="hidden lg:table-cell">
                      <span style={{ fontSize: 11, color: P.fgDim }}>{req.due_date ?? "—"}</span>
                    </td>
                    <td style={{ padding: "12px 16px" }} className="hidden lg:table-cell">
                      <span style={{ fontSize: 11, color: P.fgDim }}>{req.contract_title ?? "Single"}</span>
                    </td>
                    <td style={{ padding: "12px 16px" }} className="hidden lg:table-cell">
                      {req.invoice_number ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                          <span style={{ fontSize: 11, fontWeight: 600, color: P.purple }}>{req.invoice_number}</span>
                          {req.invoice_amount != null && (
                            <span style={{ fontSize: 10, color: P.fgDim }}>${req.invoice_amount.toFixed(2)}</span>
                          )}
                          {req.invoice_status && (
                            <span style={{
                              fontSize: 9,
                              fontWeight: 600,
                              textTransform: "uppercase",
                              letterSpacing: "0.06em",
                              color: req.invoice_status === "paid" ? "#059669" : req.invoice_status === "overdue" ? "#dc2626" : "#b45309",
                            }}>
                              {req.invoice_status}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span style={{ fontSize: 11, color: P.fgFaint }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: "12px 16px" }} className="hidden lg:table-cell">
                      <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 99, background: st.bg, color: st.color }}>
                        {st.label}
                      </span>
                    </td>
                    <td style={{ padding: "12px 16px" }} className="hidden lg:table-cell">
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                        {(req.notes || req.converted_deliverable_id) ? (() => {
                          const hasScript = Boolean(req.notes)
                          const hasDeliverable = Boolean(req.converted_deliverable_id)
                          const color = hasScript ? P.purple : "#059669"
                          const bg = hasScript ? "rgba(29,78,216,0.06)" : "rgba(16,185,129,0.07)"
                          const border = hasScript ? "rgba(29,78,216,0.18)" : "rgba(16,185,129,0.22)"
                          const label = hasScript ? (hasDeliverable ? "Edit Script" : "View Script") : "Add Script"
                          return (
                            <button
                              type="button"
                              onClick={() => openRequestNote(req)}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                background: bg,
                                border: `1px solid ${border}`,
                                borderRadius: 8,
                                padding: "5px 10px",
                                cursor: "pointer",
                                whiteSpace: "nowrap",
                                transition: "opacity 0.15s",
                              }}
                              title={label}
                              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.opacity = "0.72" }}
                              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.opacity = "1" }}
                            >
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
                              </svg>
                              <span style={{ fontSize: 11, fontWeight: 600, color }}>{label}</span>
                            </button>
                          )
                        })() : null}

                        {normalizedReq === "submitted" && (
                          <>
                            <button
                              type="button"
                              onClick={() => { setEditingRequest(req); setReqOpen(true) }}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                background: "rgba(29,78,216,0.06)",
                                border: "1px solid rgba(29,78,216,0.18)",
                                borderRadius: 8,
                                padding: "5px 10px",
                                cursor: "pointer",
                                whiteSpace: "nowrap",
                                transition: "opacity 0.15s",
                              }}
                              title="Edit Request"
                              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.opacity = "0.72" }}
                              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.opacity = "1" }}
                            >
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={P.purple} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4Z"/>
                              </svg>
                              <span style={{ fontSize: 11, fontWeight: 600, color: P.purple }}>Edit Request</span>
                            </button>

                            <button
                              type="button"
                              disabled={deletingRequestId === req.id}
                              onClick={() => handleDeleteRequest(req)}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                background: "rgba(239,68,68,0.06)",
                                border: "1px solid rgba(239,68,68,0.2)",
                                borderRadius: 8,
                                padding: "5px 10px",
                                cursor: deletingRequestId === req.id ? "not-allowed" : "pointer",
                                whiteSpace: "nowrap",
                                transition: "opacity 0.15s",
                                opacity: deletingRequestId === req.id ? 0.6 : 1,
                              }}
                              title="Delete Request"
                              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.opacity = "0.72" }}
                              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.opacity = "1" }}
                            >
                              {deletingRequestId === req.id ? (
                                <Loader2 style={{ width: 11, height: 11, color: "#dc2626" }} className="animate-spin" />
                              ) : (
                                <Trash2 style={{ width: 11, height: 11, color: "#dc2626" }} />
                              )}
                              <span style={{ fontSize: 11, fontWeight: 600, color: "#dc2626" }}>Delete</span>
                            </button>
                          </>
                        )}

                        {!(req.notes || req.converted_deliverable_id) && normalizedReq !== "submitted" && (
                          <span style={{ fontSize: 11, color: P.fgFaint }}>—</span>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: "12px 16px" }} className="hidden lg:table-cell">
                      <span style={{ fontSize: 11, color: P.fgDim }}>{created}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  return (
    <div style={{ background: "linear-gradient(180deg, #EFF6FF 0%, #F8FAFC 180px)", minHeight: "100%", fontFamily: "inherit" }}>
      <div style={{ padding: "20px 24px 28px", display: "flex", flexDirection: "column", gap: 16 }}>

      {/* Header */}
      <div style={{ padding: "20px 22px", border: `1px solid ${P.border}`, borderRadius: 18, background: "linear-gradient(135deg, #ffffff 0%, #f8fbff 100%)", display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, boxShadow: "0 6px 20px rgba(15,23,42,0.06)" }}>
        <div>
          <p style={{ fontSize: 11, fontWeight: 600, color: P.purpleDim, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 6 }}>
            Client Portal
          </p>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: P.fg, margin: 0, letterSpacing: "-0.01em", display: "flex", alignItems: "center", gap: 10 }}>
            <Send style={{ width: 20, height: 20, color: P.purple }} />
            Request Management
          </h1>
          <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 12, fontWeight: 700, padding: "4px 11px", borderRadius: 999, background: "rgba(29,78,216,0.1)", color: P.purple }}>
              {openRequestsCount} open request{openRequestsCount !== 1 ? "s" : ""}
            </span>
            <span style={{ fontSize: 12, fontWeight: 700, padding: "4px 11px", borderRadius: 999, background: "rgba(16,185,129,0.1)", color: "#059669" }}>
              {requestCounts.completed} completed
            </span>
            <span style={{ fontSize: 12, fontWeight: 700, padding: "4px 11px", borderRadius: 999, background: "rgba(245,158,11,0.1)", color: "#b45309" }}>
              {requestCounts.in_review} in review
            </span>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end", alignItems: "flex-start" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: remainingCredits <= 5 ? "rgba(239,68,68,0.1)" : "rgba(29,78,216,0.08)", color: remainingCredits <= 5 ? "#dc2626" : P.purple, border: `1px solid ${remainingCredits <= 5 ? "rgba(239,68,68,0.2)" : "rgba(29,78,216,0.18)"}` }}>
              <Coins style={{ width: 12, height: 12 }} />
              {remainingCredits}/{totalCredits} credits
            </div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: "rgba(15,23,42,0.05)", color: P.fgDim, border: `1px solid ${P.border}` }}>
              <Calendar style={{ width: 12, height: 12 }} />
              Contract life: {contractLifeLabel}
            </div>
          </div>
          <button
            onClick={() => { if (typeof window !== "undefined") window.location.href = "/client-portal/contracts" }}
            style={{
              display: "flex", alignItems: "center", gap: 7, padding: "10px 14px",
              borderRadius: 12, background: "white", color: P.purple,
              fontSize: 12, fontWeight: 700, border: `1px solid ${P.borderBright}`, cursor: "pointer",
              whiteSpace: "nowrap", flexShrink: 0,
            }}
          >
            <FileText style={{ width: 14, height: 14 }} />
            Manage Contracts
          </button>
          <button
            onClick={() => { setPreferredContractId(null); setReqOpen(true) }}
            style={{
              display: "flex", alignItems: "center", gap: 7, padding: "10px 18px",
              borderRadius: 12, background: P.purple, color: "white",
              fontSize: 13, fontWeight: 600, border: "none", cursor: "pointer",
              boxShadow: "0 6px 16px rgba(29,78,216,0.28)", whiteSpace: "nowrap", flexShrink: 0,
            }}
          >
            <Plus style={{ width: 15, height: 15 }} />
            Request Service
          </button>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ padding: "10px 14px", border: `1px solid ${P.border}`, borderRadius: 12, background: P.surface }}>
          <p style={{ margin: 0, fontSize: 12, color: P.fgDim }}>
            Contracts and wallet were moved to a dedicated page.
            <button
              onClick={() => { if (typeof window !== "undefined") window.location.href = "/client-portal/contracts" }}
              style={{ marginLeft: 8, fontSize: 12, color: P.purple, fontWeight: 700, border: "none", background: "none", cursor: "pointer", padding: 0 }}
            >
              Open Contract Management
            </button>
          </p>
        </div>

        <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 14, overflow: "hidden", boxShadow: "0 1px 8px rgba(15,23,42,0.04)" }}>
          {/* ── Inbox header ── */}
          <div style={{ padding: "10px 14px", borderBottom: `1px solid ${P.border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <p style={{ margin: 0, fontSize: 10, fontWeight: 700, color: P.fgDim, letterSpacing: "0.1em", textTransform: "uppercase" }}>Request Inbox</p>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {hasActiveFilters && (
                <button
                  onClick={() => { setReqFilter("all"); setReqDueFilter("all"); setReqPriorityFilter("all"); setReqContractFilter("all"); setReqTypeFilter("all"); setReqQuery("") }}
                  style={{ fontSize: 11, color: "#dc2626", background: "none", border: "none", cursor: "pointer", fontWeight: 700, padding: 0 }}
                >Clear filters</button>
              )}
              <button onClick={loadRequests} style={{ fontSize: 11, color: P.purple, background: "none", border: "none", cursor: "pointer", fontWeight: 700, padding: 0 }}>Refresh</button>
            </div>
          </div>

          {/* ── Smart filter toolbar ── */}
          <div style={{ padding: "10px 14px", borderBottom: `1px solid ${P.border}`, display: "flex", flexDirection: "column", gap: 8 }}>
            {/* Row 1: search + sort */}
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ flex: 1, minWidth: 160, position: "relative" }}>
                <input
                  value={reqQuery}
                  onChange={(e) => setReqQuery(e.target.value)}
                  placeholder="Search requests…"
                  style={{ width: "100%", padding: "6px 10px 6px 28px", borderRadius: 8, border: `1px solid ${P.border}`, fontSize: 12, color: P.fg, background: P.bg, outline: "none", boxSizing: "border-box" }}
                />
                <svg style={{ position: "absolute", left: 8, top: "50%", transform: "translateY(-50%)", width: 12, height: 12, color: P.fgDim }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
              </div>
              <select
                value={reqSort}
                onChange={(e) => setReqSort(e.target.value as typeof reqSort)}
                style={{ padding: "6px 10px", borderRadius: 8, border: `1px solid ${P.border}`, fontSize: 12, color: P.fg, background: P.bg, cursor: "pointer", outline: "none" }}
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="priority">Priority (High → Low)</option>
                <option value="due_asc">Due date (soonest)</option>
                <option value="due_desc">Due date (latest)</option>
              </select>
            </div>

            {/* Row 2: status pills */}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {([
                ["all",       "All",       requestCounts.all],
                ["submitted", "Submitted", requestCounts.submitted],
                ["working",   "Working",   requestCounts.working],
                ["in_review", "In Review", requestCounts.in_review],
                ["completed", "Completed", requestCounts.completed],
                ["rejected",  "Rejected",  requestCounts.rejected],
               ] as const).map(([key, label, count]) => {
                 const tabUpdCount = key === "all"
                   ? updatedRequestIds.size
                   : requests.filter(r => updatedRequestIds.has(r.id) && normalizeReqStatus(r.status) === key).length
                 return (
                   <button key={key} onClick={() => setReqFilter(key)}
                     style={{ position: "relative", padding: "4px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700, cursor: "pointer", border: "1px solid",
                       background: reqFilter === key ? P.purple : "transparent",
                       borderColor: reqFilter === key ? P.purple : P.borderBright,
                       color: reqFilter === key ? "white" : P.fgDim,
                     }}
                   >
                     {label}{count > 0 ? ` · ${count}` : ""}
                     {tabUpdCount > 0 && (
                       <span style={{ position: "absolute", top: -4, right: -4, minWidth: 14, height: 14, borderRadius: 99, background: "#1D4ED8", color: "white", fontSize: 8, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 3px", border: "1.5px solid white" }}>{tabUpdCount}</span>
                     )}
                   </button>
                 )
               })}
            </div>

            {/* Row 3: due date + priority + contract + type */}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
              {/* Due date */}
              <select
                value={reqDueFilter}
                onChange={(e) => setReqDueFilter(e.target.value as typeof reqDueFilter)}
                style={{ padding: "5px 9px", borderRadius: 8, border: `1px solid ${reqDueFilter !== "all" ? P.purple : P.border}`, fontSize: 11, color: reqDueFilter !== "all" ? P.purple : P.fgDim, background: reqDueFilter !== "all" ? P.purpleFaint : P.bg, cursor: "pointer", outline: "none", fontWeight: reqDueFilter !== "all" ? 700 : 400 }}
              >
                <option value="all">Due date: All</option>
                <option value="overdue">Overdue</option>
                <option value="this_week">Due this week</option>
                <option value="next_week">Due next week</option>
                <option value="no_due">No due date</option>
              </select>

              {/* Priority */}
              <select
                value={reqPriorityFilter}
                onChange={(e) => setReqPriorityFilter(e.target.value as typeof reqPriorityFilter)}
                style={{ padding: "5px 9px", borderRadius: 8, border: `1px solid ${reqPriorityFilter !== "all" ? P.purple : P.border}`, fontSize: 11, color: reqPriorityFilter !== "all" ? P.purple : P.fgDim, background: reqPriorityFilter !== "all" ? P.purpleFaint : P.bg, cursor: "pointer", outline: "none", fontWeight: reqPriorityFilter !== "all" ? 700 : 400 }}
              >
                <option value="all">Priority: All</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              {/* Contract */}
              {(uniqueReqContractTitles.length > 0 || requests.some((r) => !r.contract_title)) && (
                <select
                  value={reqContractFilter}
                  onChange={(e) => setReqContractFilter(e.target.value)}
                  style={{ padding: "5px 9px", borderRadius: 8, border: `1px solid ${reqContractFilter !== "all" ? P.purple : P.border}`, fontSize: 11, color: reqContractFilter !== "all" ? P.purple : P.fgDim, background: reqContractFilter !== "all" ? P.purpleFaint : P.bg, cursor: "pointer", outline: "none", fontWeight: reqContractFilter !== "all" ? 700 : 400, maxWidth: 160 }}
                >
                  <option value="all">Contract: All</option>
                  <option value="single">Single (no contract)</option>
                  {uniqueReqContractTitles.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              )}

              {/* Type */}
              {uniqueReqTypes.length > 0 && (
                <select
                  value={reqTypeFilter}
                  onChange={(e) => setReqTypeFilter(e.target.value)}
                  style={{ padding: "5px 9px", borderRadius: 8, border: `1px solid ${reqTypeFilter !== "all" ? P.purple : P.border}`, fontSize: 11, color: reqTypeFilter !== "all" ? P.purple : P.fgDim, background: reqTypeFilter !== "all" ? P.purpleFaint : P.bg, cursor: "pointer", outline: "none", fontWeight: reqTypeFilter !== "all" ? 700 : 400 }}
                >
                  <option value="all">Type: All</option>
                  {uniqueReqTypes.map((t) => (
                    <option key={t} value={t}>{TYPE_LABELS[t] ?? t}</option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* ── Results ── */}
          <div style={{ padding: "12px" }}>
            {requests.length === 0 && !reqsLoad ? (
              <div style={{ padding: "18px", textAlign: "center", border: `1px dashed ${P.borderBright}`, borderRadius: 10 }}>
                <p style={{ margin: 0, fontSize: 13, color: P.fgDim }}>No requests yet. Click Request Service to create your first one.</p>
              </div>
            ) : (
              <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                  <p style={{ margin: 0, fontSize: 11, color: P.fgDim }}>{filteredRequests.length} result{filteredRequests.length !== 1 ? "s" : ""}{hasActiveFilters ? " (filtered)" : ""}</p>
                </div>
                {renderRequestTable(filteredRequests, "No requests match your filters.")}
              </div>
            )}
          </div>
        </div>
      </div>

      <NewRequestDialog
        open={reqOpen}
        onClose={() => { setReqOpen(false); setPreferredContractId(null); setPreferredDueDate(null); setEditingRequest(null) }}
        onDone={() => { setReqOpen(false); setPreferredContractId(null); setPreferredDueDate(null); setEditingRequest(null); loadRequests(); refreshAll() }}
        allServices={allServices}
        allowedServiceIds={contractServiceIds}
        preferredContractId={preferredContractId}
        preferredDueDate={preferredDueDate}
        creditCosts={creditCosts}
        editingRequest={editingRequest}
        onDeleteRequest={handleDeleteRequest}
      />

      {/* ── Script Editor Overlay (Notepad++ style, same as my-work) ── */}
      <ScriptEditor
        open={requestNoteOpen}
        onClose={() => setRequestNoteOpen(false)}
        deliverableName={requestNoteTitle}
        clientName={client?.company_name}
        contractTitle={requestNoteContract || undefined}
        category={requestNoteCategory || undefined}
        updatedAt={requestNoteUpdatedAt}
        initialContent={requestNoteBody}
        readonly={requestNoteDeliverableId === null}
        saving={requestNoteSaving}
        saveLabel={requestNoteId ? "Save Changes" : "Save Script"}
        onSave={(html) => void saveRequestNote(html)}
      />
      </div>
    </div>
  )
}

// ─── Video Productions Section ────────────────────────────────────────────────

const PROD_STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  pre_production:  { bg: "rgba(148,163,184,0.12)", text: "#475569" },
  production:      { bg: "rgba(59,130,246,0.1)",  text: "#1D4ED8" },
  post_production: { bg: "rgba(139,92,246,0.1)",  text: "#6d28d9" },
  review:          { bg: "rgba(245,158,11,0.1)",  text: "#b45309" },
  delivered:       { bg: "rgba(16,185,129,0.1)",  text: "#065f46" },
  cancelled:       { bg: "rgba(209,213,219,0.15)","text": "#9ca3af" },
}

function ProductionDetailDrawer({ production, open, onClose }: { production: PortalProductionSummary | null; open: boolean; onClose: () => void }) {
  const [detail, setDetail] = useState<PortalProductionView | null>(null)
  const [loading, setLoading] = useState(false)
  const [expandedScenes, setExpandedScenes] = useState<Set<number>>(new Set())
  const [showClientNoteEditor, setShowClientNoteEditor] = useState(false)
  const [clientNoteText, setClientNoteText] = useState("")
  const [editingClientNoteId, setEditingClientNoteId] = useState<number | null>(null)
  const [clientNoteSaving, setClientNoteSaving] = useState(false)

  const reloadDetail = React.useCallback(() => {
    if (production?.prod_deliverable_id) {
      portalProductionApi.getProduction(production.prod_deliverable_id)
        .then((r) => { if (r.success) setDetail(r.data) })
    }
  }, [production])

  React.useEffect(() => {
    if (open && production?.prod_deliverable_id) {
      setDetail(null)
      setLoading(true)
      portalProductionApi.getProduction(production.prod_deliverable_id)
        .then((r) => { if (r.success) setDetail(r.data) })
        .finally(() => setLoading(false))
    }
  }, [open, production])

  const handleSaveClientNote = async () => {
    const text = clientNoteText.trim()
    if (!text || !production?.prod_deliverable_id) return
    setClientNoteSaving(true)
    try {
      if (editingClientNoteId != null) {
        await portalProductionApi.updateClientNote(production.prod_deliverable_id, editingClientNoteId, text)
      } else {
        const date = new Date().toISOString().slice(0, 10)
        const safeName = (production.title ?? "production").replace(/[^a-zA-Z0-9\s-]/g, "").trim() || "production"
        const filename = `${safeName}-Script.txt`
        const header = [
          "Script / Note",
          "---------------------------------------",
          `Deliverable : ${production.title ?? ""}`,
          `Date        : ${date}`,
          `Author      : Client`,
          "---------------------------------------",
          "",
        ].join("\n")
        await portalProductionApi.saveClientNote(production.prod_deliverable_id, header + text, filename)
      }
      setClientNoteText("")
      setEditingClientNoteId(null)
      setShowClientNoteEditor(false)
      reloadDetail()
    } catch {
      // silent – user can retry
    } finally {
      setClientNoteSaving(false)
    }
  }

  if (!production) return null

  const s = PROD_STATUS_STYLES[production.status] ?? PROD_STATUS_STYLES.pre_production

  const phases: ChecklistPhase[] = ["pre_production", "production", "post_production"]

  const toggleScene = (id: number) => {
    setExpandedScenes(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s })
  }

  return (
    <>
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Clapperboard className="h-5 w-5 text-primary shrink-0" />
            <span className="font-semibold text-base truncate">{production.title}</span>
            <span className="shrink-0 text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: s.bg, color: s.text }}>
              {PRODUCTION_STATUS_LABELS[production.status as ProductionStatus]}
            </span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-muted transition-colors" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progress stepper */}
        <div className="flex items-center gap-1 overflow-x-auto px-6 py-3 border-b bg-muted/30 text-xs shrink-0">
          {(["pre_production", "production", "post_production", "review", "delivered"] as ProductionStatus[]).map((st, i, arr) => {
            const currentIdx = arr.indexOf(production.status as ProductionStatus)
            const thisIdx = arr.indexOf(st)
            return (
              <React.Fragment key={st}>
                <div className={`px-2.5 py-1 rounded-full whitespace-nowrap font-medium ${
                  thisIdx < currentIdx ? "bg-green-100 text-green-700" :
                  thisIdx === currentIdx ? "bg-primary text-primary-foreground" :
                  "bg-muted text-muted-foreground"
                }`}>{PRODUCTION_STATUS_LABELS[st]}</div>
                {i < arr.length - 1 && <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />}
              </React.Fragment>
            )
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Info */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
            {production.video_type && (
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Type</p>
                <p className="font-medium">{VIDEO_TYPE_LABELS[production.video_type as VideoType]}</p>
              </div>
            )}
            {production.director && (
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Director</p>
                <p className="font-medium">{production.director}</p>
              </div>
            )}
            {production.format && (
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Format</p>
                <p className="font-medium">{production.format}</p>
              </div>
            )}
            {production.shoot_date && (
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Shoot Date</p>
                <p className="font-medium">{new Date(production.shoot_date).toLocaleDateString()}</p>
              </div>
            )}
            {production.wrap_date && (
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Wrap Date</p>
                <p className="font-medium">{new Date(production.wrap_date).toLocaleDateString()}</p>
              </div>
            )}
            {production.duration_min && (
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Duration</p>
                <p className="font-medium">{production.duration_min} min</p>
              </div>
            )}
          </div>

          {/* Brief */}
          {production.brief && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Creative Brief</p>
              <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{production.brief}</p>
            </div>
          )}

          {/* Loading detail */}
          {loading && (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          )}

          {/* Scenes */}
          {detail && detail.scenes.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                <Film className="h-3.5 w-3.5" /> Scenes ({detail.scenes.length})
              </p>
              <div className="space-y-2">
                {detail.scenes.map((scene) => (
                  <div key={scene.id} className="border rounded-lg overflow-hidden">
                    <div
                      className="flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/30 transition-colors"
                      onClick={() => toggleScene(scene.id)}
                    >
                      <div className="w-7 h-7 rounded bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                        {scene.scene_number}
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-medium">{scene.name || `Scene ${scene.scene_number}`}</span>
                        {scene.location_name && <span className="text-xs text-muted-foreground ml-2">{scene.interior_exterior && `${scene.interior_exterior}. `}{scene.location_name}</span>}
                      </div>
                      {expandedScenes.has(scene.id) ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                    </div>
                    {expandedScenes.has(scene.id) && (
                      <div className="px-4 pb-4 pt-2 border-t bg-muted/20 space-y-2">
                        {scene.description && <p className="text-sm text-muted-foreground">{scene.description}</p>}
                        {scene.script_text && (
                          <pre className="text-xs font-mono whitespace-pre-wrap bg-background p-3 rounded border leading-relaxed">
                            {scene.script_text}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Locations */}
          {detail && detail.locations.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5" /> Locations
              </p>
              <div className="space-y-2">
                {detail.locations.map((loc) => (
                  <div key={loc.id} className="border rounded-lg p-3 flex gap-4 justify-between">
                    <div className="min-w-0">
                      <p className="font-medium text-sm">{loc.name}</p>
                      {loc.address && <p className="text-xs text-muted-foreground mt-0.5">{loc.address}</p>}
                    </div>
                    <div className="text-right shrink-0 text-sm">
                      {loc.shoot_date && <p className="font-medium">{new Date(loc.shoot_date).toLocaleDateString()}</p>}
                      {loc.call_time && <p className="font-mono text-base font-bold">{loc.call_time}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Checklist (read-only progress) */}
          {detail && detail.checklist.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Production Milestones</p>
              <div className="space-y-4">
                {phases.map((phase) => {
                  const items = detail.checklist.filter((c) => c.phase === phase)
                  if (items.length === 0) return null
                  const done = items.filter((c) => c.is_done).length
                  const pct = Math.round((done / items.length) * 100)
                  return (
                    <div key={phase}>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-medium">{CHECKLIST_PHASE_LABELS[phase]}</span>
                        <span className="text-muted-foreground">{done}/{items.length}</span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, background: pct === 100 ? "#059669" : "#1D4ED8" }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Notes & Scripts — staff and client can contribute */}
          {detail && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                  <FileText className="h-3.5 w-3.5" /> Notes &amp; Scripts
                  {detail.text_notes.length > 0 && (
                    <span className="ml-1 text-[10px] normal-case text-muted-foreground">({detail.text_notes.length})</span>
                  )}
                </p>
                <button
                  onClick={() => { setEditingClientNoteId(null); setClientNoteText(""); setShowClientNoteEditor(true) }}
                  className="text-[11px] font-medium px-2.5 py-1 rounded border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 transition-colors flex items-center gap-1"
                >
                  <FileText className="h-3 w-3" /> Write a Note
                </button>
              </div>

              {detail.text_notes.length === 0 && (
                <p className="text-xs text-muted-foreground">No notes yet. Use "Write a Note" to add your feedback or questions.</p>
              )}

              <div className="space-y-3">
                {detail.text_notes.map((note) => {
                  const isClient = note.is_client_note
                  return (
                    <div
                      key={note.id}
                      className={`border rounded-lg p-3 ${isClient ? "bg-amber-50 border-amber-200" : "bg-blue-50 border-blue-200"}`}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded ${isClient ? "bg-amber-200 text-amber-900" : "bg-blue-200 text-blue-900"}`}>
                          {isClient ? "Client" : "Staff"}
                        </span>
                        <span className={`text-xs font-medium ${isClient ? "text-amber-800" : "text-blue-800"}`}>
                          {note.uploader_name ?? (isClient ? "Client" : "Production Team")}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {note.created_at ? new Date(note.created_at).toLocaleDateString() : ""}
                        </span>
                        {isClient && note.can_edit && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingClientNoteId(note.id)
                              setClientNoteText(note.content ?? "")
                              setShowClientNoteEditor(true)
                            }}
                            className="ml-auto text-[10px] font-semibold px-2 py-0.5 rounded border border-amber-300 bg-white text-amber-700 hover:bg-amber-100 transition-colors"
                          >
                            Edit
                          </button>
                        )}
                      </div>
                      <pre className="text-xs whitespace-pre-wrap leading-relaxed text-foreground font-sans">{note.content}</pre>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>

    {/* ── Client Notepad Editor Modal ── */}
    {showClientNoteEditor && production && (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm">
        <div className="flex flex-col w-[92vw] max-w-3xl h-[80vh] rounded-xl overflow-hidden shadow-2xl border border-amber-700/50">
          {/* Title bar */}
          <div className="flex items-center justify-between px-4 py-2.5 bg-[#1e2431] select-none shrink-0">
            <div className="flex items-center gap-2.5">
              <FileText className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-sm font-semibold text-white">{editingClientNoteId != null ? "Edit Note" : "Write a Note"}</span>
              <span className="text-xs text-slate-400 truncate max-w-[260px]">→ {production.title}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-amber-400 flex items-center gap-1">📩 Shared with production team</span>
              <button
                onClick={() => { setShowClientNoteEditor(false); setClientNoteText(""); setEditingClientNoteId(null) }}
                className="ml-2 h-7 w-7 inline-flex items-center justify-center rounded bg-slate-700 hover:bg-red-600 text-white transition-colors"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Tab bar */}
          <div className="flex items-center gap-0 bg-[#252b3b] border-b border-slate-700 px-3 pt-2 shrink-0">
            <div className="px-4 py-1.5 bg-[#1e2431] border border-b-0 border-amber-800/50 rounded-t text-xs text-white font-medium flex items-center gap-1.5">
              <FileText className="w-3 h-3 text-amber-400" />
              {`${(production.title ?? "production").replace(/[^a-zA-Z0-9\s-]/g, "").trim()}-Client-Note.txt`}
              <span className="ml-1 text-slate-500 text-[10px]">{clientNoteText.length} chars</span>
            </div>
          </div>

          {/* Line numbers + editor */}
          <div className="flex-1 flex bg-[#1e2431] min-h-0">
            <div
              className="w-12 shrink-0 bg-[#1a2030] border-r border-slate-700 overflow-hidden text-right pr-2 pt-3 select-none"
              aria-hidden="true"
            >
              {Array.from({ length: Math.max(20, clientNoteText.split("\n").length + 5) }, (_, i) => (
                <div key={i} className="text-[11px] text-slate-600 leading-[1.6rem] font-mono">{i + 1}</div>
              ))}
            </div>
            <textarea
              value={clientNoteText}
              onChange={e => setClientNoteText(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Tab") {
                  e.preventDefault()
                  const { selectionStart, selectionEnd } = e.currentTarget
                  const next = clientNoteText.slice(0, selectionStart) + "    " + clientNoteText.slice(selectionEnd)
                  setClientNoteText(next)
                  requestAnimationFrame(() => {
                    e.currentTarget.selectionStart = selectionStart + 4
                    e.currentTarget.selectionEnd = selectionStart + 4
                  })
                }
              }}
              placeholder="// Write your feedback, questions, or notes here..."
              autoFocus
              spellCheck={false}
              className="flex-1 bg-[#1e2431] text-[13px] text-slate-100 font-mono leading-[1.6rem] resize-none focus:outline-none px-3 pt-3 pb-4 placeholder:text-slate-600"
            />
          </div>

          {/* Status bar + actions */}
          <div className="flex items-center justify-between px-4 py-2 bg-[#1a2030] border-t border-slate-700 shrink-0">
            <div className="flex items-center gap-4 text-[11px] text-slate-500 font-mono">
              <span>Lines: {clientNoteText.split("\n").length}</span>
              <span>Characters: {clientNoteText.length}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => { setShowClientNoteEditor(false); setClientNoteText(""); setEditingClientNoteId(null) }}
                className="h-8 px-4 rounded border border-slate-600 text-xs text-slate-300 hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveClientNote}
                disabled={clientNoteSaving || !clientNoteText.trim()}
                className="h-8 px-5 rounded bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 disabled:text-slate-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
              >
                {clientNoteSaving && <span className="inline-block w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                {editingClientNoteId != null ? "Save Changes" : "Send Note to Team"}
              </button>
            </div>
          </div>
        </div>
      </div>
    )}
    </>
  )
}

function VideoProductionsSection() {
  const { pushNotification } = useClientPortal()
  const [productions, setProductions] = useState<PortalProductionSummary[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState<PortalProductionSummary | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const prevStatusRef = React.useRef<Record<number, string>>({})
  const firstLoadRef = React.useRef(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await portalProductionApi.listProductions()
      if (res.success) {
        const list = res.data ?? []

        const changed = list.filter((p) => {
          const prev = prevStatusRef.current[p.id]
          return prev !== undefined && prev !== p.status
        })

        const nextMap: Record<number, string> = {}
        list.forEach((p) => { nextMap[p.id] = p.status })
        prevStatusRef.current = nextMap

        if (!firstLoadRef.current && changed.length > 0) {
          changed.forEach((p) => {
            pushNotification({
              type: "request",
              title: "Delivery status updated",
              body: `"${p.title}" is now ${PRODUCTION_STATUS_LABELS[p.status as ProductionStatus] ?? p.status}`,
            })
          })
        }

        if (firstLoadRef.current) firstLoadRef.current = false
        setProductions(list)
      }
    } catch { /* silent */ }
    finally { setLoading(false) }
  }, [pushNotification])

  React.useEffect(() => {
    load()
    const timer = setInterval(load, 30_000)
    return () => clearInterval(timer)
  }, [load])

  if (loading) return null
  if (!productions || productions.length === 0) return null

  return (
    <div style={{ marginTop: 8 }}>
      <p style={{ fontSize: 10, fontWeight: 700, color: P.fgDim, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 12 }}>
        Video Productions
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 12 }}>
        {productions.map((prod) => {
          const s = PROD_STATUS_STYLES[prod.status] ?? PROD_STATUS_STYLES.pre_production
          return (
            <div
              key={prod.id}
              onClick={() => { setSelected(prod); setDrawerOpen(true) }}
              style={{
                background: "#fff", border: `1px solid ${P.border}`, borderRadius: 12, padding: "14px 16px",
                cursor: "pointer", transition: "box-shadow .15s",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.boxShadow = "0 4px 16px rgba(29,78,216,0.12)")}
              onMouseLeave={(e) => (e.currentTarget.style.boxShadow = "none")}
            >
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <Clapperboard style={{ width: 14, height: 14, color: P.purple, flexShrink: 0 }} />
                    <span style={{ fontSize: 13, fontWeight: 600, color: P.fg, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{prod.title}</span>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                    <span style={{ fontSize: 10, fontWeight: 600, padding: "2px 8px", borderRadius: 99, background: s.bg, color: s.text }}>
                      {PRODUCTION_STATUS_LABELS[prod.status as ProductionStatus]}
                    </span>
                    {prod.video_type && (
                      <span style={{ fontSize: 10, fontWeight: 500, padding: "2px 8px", borderRadius: 99, background: "rgba(30,58,138,0.06)", color: P.fgDim }}>
                        {VIDEO_TYPE_LABELS[prod.video_type as VideoType]}
                      </span>
                    )}
                  </div>
                </div>
                <ChevronRight style={{ width: 14, height: 14, color: P.fgFaint, flexShrink: 0 }} />
              </div>
              {prod.shoot_date && (
                <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 10, fontSize: 11, color: P.fgDim }}>
                  <Calendar style={{ width: 11, height: 11 }} />
                  Shoot: {new Date(prod.shoot_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <ProductionDetailDrawer
        production={selected}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  )
}
