"use client"

/**
 * AddDeliverableDialog — single canonical dialog for creating OR converting a deliverable.
 *
 * mode="add"     → used on /work/contracts (Add Deliverable button).
 *                  Calls productionApi.createDeliverable.
 *
 * mode="convert" → used on /work/contracts/inbox (Convert button on an approved item).
 *                  Pre-fills name/type/due_date/notes from `inboxItem`.
 *                  Calls productionApi.convertInbox on submit.
 *                  Shows a blue context banner so staff know what they're converting.
 */

import React, { useEffect, useState } from "react"
import { Button }  from "@/components/ui/button"
import { Input }   from "@/components/ui/input"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Layers, Loader2, Coins, Zap, CheckCircle2, AlertTriangle, Inbox, ArrowRight,
  Search, User, ChevronRight, X,
} from "lucide-react"

import {
  productionApi,
  type ProdDeliverable, type DeliverableStatus, type InboxItem,
} from "@/lib/production-api"
import { serviceCategoriesApi, serviceRequestFieldsApi, type ServiceCategory } from "@/lib/admin-api"
import { deliverableTemplateApi, type DeliverableTemplate } from "@/lib/deliverable-template-api"
import {
  creditCatalogueApi, contractCreditApi,
  type CreditCatalogueItem, type CreditCheckResult,
} from "@/lib/credit-api"
import { DEDUCT_TYPES } from "@/lib/credit-constants"

// ─── Helpers ──────────────────────────────────────────────────────────────────

const AVATAR_COLORS = [
  "bg-slate-700","bg-teal-600","bg-violet-600","bg-blue-700",
  "bg-rose-600","bg-amber-600","bg-emerald-600","bg-indigo-600",
]
export const colorFor = (s: string) => {
  let h = 0; for (const c of s) h += c.charCodeAt(0)
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}
export const initials = (s: string) =>
  s.split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase()

const TYPE_OPTS_FALLBACK = ["design","video","post","ads","copy","other"]

const normalizeText = (v?: string | null) =>
  (v ?? "").trim().toLowerCase().replace(/[-_]+/g, " ").replace(/\s+/g, " ")

const normalizeFieldToken = (v?: string | null) =>
  normalizeText(v).replace(/[^a-z0-9 ]/g, "").trim()

function parseClientDeliveryDetails(description?: string | null): Record<string, string> {
  if (!description) return {}
  const out: Record<string, string> = {}
  const lines = description
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  for (const line of lines) {
    if (line.startsWith("---")) continue
    const idx = line.indexOf(":")
    if (idx <= 0) continue
    const rawKey = line.slice(0, idx).trim()
    const rawVal = line.slice(idx + 1).trim()
    if (!rawKey || !rawVal) continue
    out[normalizeFieldToken(rawKey)] = rawVal
  }

  return out
}

function resolveCategoryTypeFromInbox(
  cats: ServiceCategory[],
  preType: string,
  inboxItem?: InboxItem | null
): string {
  if (!cats.length) return preType || ""

  const bySlug = new Map(cats.map(c => [normalizeText(c.slug), c.slug]))
  const byName = new Map(cats.map(c => [normalizeText(c.name), c.slug]))

  const descCategoryMatch = inboxItem?.description?.match(/Delivery\s+Details\s*\(([^)]+)\)/i)
  const descFirstPart = descCategoryMatch?.[1]?.split("—")?.[0]?.trim() ?? ""

  const candidates = [
    preType,
    inboxItem?.service_category ?? "",
    descFirstPart,
    inboxItem?.service_name ?? "",
    inboxItem?.title ?? "",
    inboxItem?.type ?? "",
  ].filter(Boolean)

  for (const raw of candidates) {
    const n = normalizeText(raw)
    if (!n) continue
    if (bySlug.has(n)) return bySlug.get(n) as string
    if (byName.has(n)) return byName.get(n) as string

    const partial = cats.find(c => {
      const slugN = normalizeText(c.slug)
      const nameN = normalizeText(c.name)
      return (n.length >= 3 && (slugN.includes(n) || nameN.includes(n))) ||
             (slugN.length >= 3 && n.includes(slugN)) ||
             (nameN.length >= 3 && n.includes(nameN))
    })
    if (partial) return partial.slug
  }

  // Keyword matching against title and service_name
  const combinedText = normalizeText(`${inboxItem?.title ?? ""} ${inboxItem?.service_name ?? ""} ${preType ?? ""}`)
  if (/video|film|clip|reel|tiktok|shoot|production|promo|promotion/.test(combinedText)) {
    const prodCat = cats.find(c => ["production", "video"].includes(c.slug.toLowerCase()))
    if (prodCat) return prodCat.slug
  }
  if (/design|logo|banner|poster|artwork|graphic|visual/.test(combinedText)) {
    const designCat = cats.find(c => ["design"].includes(c.slug.toLowerCase()))
    if (designCat) return designCat.slug
  }
  if (/post|content|copy|caption|article|social/.test(combinedText)) {
    const contentCat = cats.find(c => ["content-creation", "post", "social-media"].includes(c.slug.toLowerCase()))
    if (contentCat) return contentCat.slug
  }
  if (/\bad\b|ads|marketing|campaign/.test(combinedText)) {
    const adsCat = cats.find(c => ["digital-marketing", "performance-marketing", "ads"].includes(c.slug.toLowerCase()))
    if (adsCat) return adsCat.slug
  }
  if (/\bit\b|support|hardware|software|network|access|bug/.test(combinedText)) {
    const itCat = cats.find(c => ["it-support", "it_support"].includes(c.slug.toLowerCase()))
    if (itCat) return itCat.slug
  }

  // If preType is a valid non-empty string other than "it-support", prefer it
  if (preType && !["it-support", "it_support"].includes(preType.toLowerCase())) {
    const matchingCat = cats.find(c => c.slug.toLowerCase() === preType.toLowerCase())
    if (matchingCat) return matchingCat.slug
    return preType
  }

  // Pick first non-IT category if available, otherwise cats[0].slug
  const nonItCat = cats.find(c => !["it-support", "it_support"].includes(c.slug.toLowerCase()))
  return nonItCat?.slug || cats[0].slug || "other"
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AddDeliverableDialogProps {
  open       : boolean
  mode       : "add" | "convert"
  /** The bundle/contract ID to create the deliverable under */
  contractId : number
  /** Only required when mode="convert" */
  inboxItem ?: InboxItem | null
  onClose    : () => void
  /** Called after success. In "add" mode receives the new ProdDeliverable (if returned by API). */
  onCreated  : (deliverable?: ProdDeliverable) => void
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AddDeliverableDialog({
  open, mode, contractId, inboxItem, onClose, onCreated,
}: AddDeliverableDialogProps) {
  const prefilledDynamicRef = React.useRef(false)

  // ── Form state ──────────────────────────────────────────────────────────────
  const [form, setForm] = useState({
    name: "", type: "" as string,
    status: "pending" as DeliverableStatus,
    due_date: "", assigned_team: "", notes: "",
    quota_consumed: "1",
  })
  const [saving,  setSaving]  = useState(false)
  const [error,   setError]   = useState("")

  // ── Lookup data ─────────────────────────────────────────────────────────────
  const [categories,    setCategories]    = useState<ServiceCategory[]>([])
  const [allFields,     setAllFields]     = useState<Record<string, DynField[]>>({})
  const [dynamicVals,   setDynamicVals]   = useState<Record<string, string>>({})
  const [fieldsLoading, setFieldsLoading] = useState(false)
  const [templates,     setTemplates]     = useState<DeliverableTemplate[]>([])
  const [selectedTplId, setSelectedTplId] = useState<number | null>(null)
  const [tplPanelOpen,  setTplPanelOpen]  = useState(false)
  const [tplSearch,     setTplSearch]     = useState("")
  const [tplDefaultAssign, setTplDefaultAssign] = useState("")
  const [tplDefaultDue,    setTplDefaultDue]    = useState("")
  const [tplGroupOverrides, setTplGroupOverrides] = useState<Record<number, { assignee_id: string; due_date: string }>>({})
  const [users,         setUsers]         = useState<{ id: number; name: string }[]>([])

  // ── Credit ──────────────────────────────────────────────────────────────────
  const [catalogueItems,      setCatalogueItems]      = useState<CreditCatalogueItem[]>([])
  const [selectedCatalogueId, setSelectedCatalogueId] = useState<number | null>(null)
  const [creditCheck,         setCreditCheck]          = useState<CreditCheckResult | null>(null)
  const [creditChecking,      setCreditChecking]       = useState(false)
  const [walletMonth,         setWalletMonth]          = useState<string | null>(null)
  const [walletRemaining,     setWalletRemaining]      = useState<number | null>(null)
  const [forceOverride,       setForceOverride]        = useState(false)
  const [overrideReason,      setOverrideReason]       = useState("")
  const [creditManuallySet,   setCreditManuallySet]    = useState(false)

  // ── Derived ─────────────────────────────────────────────────────────────────
  const set    = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))
  const setDyn = (k: string, v: string) => setDynamicVals(p => ({ ...p, [k]: v }))

  const selectedCat       = categories.find(c => c.slug === form.type || c.name.toLowerCase() === form.type.toLowerCase())
  const dynamicFields     = selectedCat ? (allFields[selectedCat.name] ?? []) : []
  const selectedCatalogue = catalogueItems.find(c => c.id === selectedCatalogueId) ?? null
  const selectedTpl       = templates.find(t => t.id === selectedTplId) ?? null
  const selectedAssigneeName = users.find(u => String(u.id) === tplDefaultAssign)?.name ?? ""

  // Auto-calculate per-group due dates using the selected delivery due date.
  // Mirrors backend scheduling logic so overrides are visible before submit.
  const autoGroupDueDates = React.useMemo<Record<number, string>>(() => {
    if (!selectedTpl || !selectedTpl.groups?.length) return {}

    const scheduleEnd = tplDefaultDue || form.due_date
    if (!scheduleEnd) return {}

    const end = new Date(scheduleEnd)
    if (Number.isNaN(end.getTime())) return {}

    let start = new Date(end)
    const deliveryDays = Number(selectedTpl.delivery_days ?? 0)
    if (deliveryDays > 0) {
      start.setDate(start.getDate() - deliveryDays)
    } else {
      start = new Date()
    }
    start.setHours(0, 0, 0, 0)
    end.setHours(0, 0, 0, 0)

    const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000))

    const weights = selectedTpl.groups.map((g) => {
      const hours = (g.tasks ?? []).reduce((sum, t) => sum + Number(t.estimated_hours ?? 0), 0)
      return hours > 0 ? hours : Math.max(1, (g.tasks ?? []).length)
    })
    const totalWeight = Math.max(1, weights.reduce((sum, w) => sum + w, 0))

    let cumulative = 0
    const result: Record<number, string> = {}

    selectedTpl.groups.forEach((_, gi) => {
      cumulative += weights[gi] ?? 1
      const fraction = Math.min(1, cumulative / totalWeight)
      const due = new Date(start)
      due.setDate(due.getDate() + Math.round(totalDays * fraction))
      if (due.getTime() > end.getTime()) {
        due.setTime(end.getTime())
      }
      result[gi] = due.toISOString().slice(0, 10)
    })

    return result
  }, [selectedTpl, tplDefaultDue, form.due_date])

  const resolvedGroupOverrides = React.useMemo(() => {
    if (!selectedTpl?.groups?.length) return [] as Array<{ group_index: number; assignee_id: number | null; due_date: string | null }>

    return selectedTpl.groups
      .map((_, idx) => {
        const ov = tplGroupOverrides[idx] ?? { assignee_id: "", due_date: "" }
        const due = ov.due_date || autoGroupDueDates[idx] || null
        const assignee = ov.assignee_id ? Number(ov.assignee_id) : null
        if (!due && assignee == null) return null
        return {
          group_index: idx,
          assignee_id: assignee,
          due_date: due,
        }
      })
      .filter(Boolean) as Array<{ group_index: number; assignee_id: number | null; due_date: string | null }>
  }, [selectedTpl, tplGroupOverrides, autoGroupDueDates])

  // ── Load data on open ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!open) return

    setFieldsLoading(true)
    setDynamicVals({})
    prefilledDynamicRef.current = false
    setTemplates([])
    setSelectedTplId(null)
    setTplPanelOpen(false)
    setTplSearch("")
    setTplDefaultAssign("")
    setTplDefaultDue(mode === "convert" ? (inboxItem?.due_date ?? "") : "")
    setTplGroupOverrides({})
    setCreditCheck(null)
    setSelectedCatalogueId(null)
    setCreditManuallySet(false)
    setForceOverride(false)
    setOverrideReason("")
    setError("")

    // Pre-fill from inbox item when in convert mode
    const preType  = (inboxItem?.type && inboxItem.type !== "notification") ? inboxItem.type : ""
    setForm({
      name           : mode === "convert" ? (inboxItem?.title ?? "")    : "",
      type           : preType,
      status         : "pending",
      due_date       : mode === "convert" ? (inboxItem?.due_date ?? "") : "",
      assigned_team  : "",
      notes          : "",  // PM writes their own notes; client description shown as read-only context
      quota_consumed : "1",
    })

    Promise.all([
      serviceCategoriesApi.getList(true),
      serviceRequestFieldsApi.getAll(),
      deliverableTemplateApi.getAll(),
      creditCatalogueApi.getAll({ active_only: true }),
      contractCreditApi.getWallet(contractId).catch(() => null),
      productionApi.getUsers({ internal: true }).catch(() => ({ data: [] })),
    ]).then(([catsRes, fieldsRes, tplRes, catRes, walletRes, usersRes]) => {
      // Categories
      const cats = (catsRes as any)?.data ?? (catsRes as any) ?? []
      setCategories(Array.isArray(cats) ? cats : [])

      // Dynamic fields
      const raw: Record<string, any[]> = (fieldsRes as any)?.data ?? fieldsRes ?? {}
      const mapped: Record<string, DynField[]> = {}
      for (const [cat, flds] of Object.entries(raw)) {
        mapped[cat] = (flds as any[]).map(f => ({
          key:         f.field_key,
          label:       f.label,
          type:        f.field_type,
          options:     f.options ?? null,
          placeholder: f.placeholder ?? null,
        }))
      }
      setAllFields(mapped)

      // Templates
      if (tplRes?.success) setTemplates((tplRes.data ?? []).filter((t: DeliverableTemplate) => t.is_active))

      // Credit catalogue
      if ((catRes as any)?.success) setCatalogueItems((catRes as any).data ?? [])

      // Wallet
      if ((walletRes as any)?.success) {
        setWalletMonth((walletRes as any).data?.period_month ?? null)
        setWalletRemaining((walletRes as any).data?.wallet?.remaining ?? null)
      }

      // Staff users
      setUsers(((usersRes as any)?.data ?? []).map((u: any) => ({ id: u.id, name: u.name })))

      // Auto-select type/category from request + service category context.
      setForm(f => {
        if (!Array.isArray(cats) || cats.length === 0) return f
        const resolved = resolveCategoryTypeFromInbox(cats as ServiceCategory[], f.type, inboxItem)
        return { ...f, type: resolved }
      })
    }).catch(() => {}).finally(() => setFieldsLoading(false))

  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, contractId, mode, inboxItem?.id])

  // ── Credit auto-match ────────────────────────────────────────────────────────
  // Runs whenever the dialog opens OR catalogue loads OR type changes OR inbox item changes.
  // Matching priority:
  //   1. service_id exact link
  //   2. catalogue name === service name (seeder default — no service_id set)
  //   3. catalogue service_name field
  //   4. partial name contains
  //   5. form type → catalogue category map (add mode & fallback)
  useEffect(() => {
    if (!open || !catalogueItems.length || creditManuallySet) return

    let match: CreditCatalogueItem | undefined
    const svcName = inboxItem?.service_name?.toLowerCase().trim()

    // 1. service_id exact link
    if (!match && inboxItem?.service_id) {
      match = catalogueItems.find(c => c.service_id === inboxItem.service_id)
    }
    // 2. Exact catalogue name === service name
    if (!match && svcName) {
      match = catalogueItems.find(c => c.name.toLowerCase().trim() === svcName)
    }
    // 3. catalogue.service_name === service name
    if (!match && svcName) {
      match = catalogueItems.find(c => c.service_name?.toLowerCase().trim() === svcName)
    }
    // 4. Partial contains (by service name)
    if (!match && svcName) {
      match = catalogueItems.find(c =>
        c.name.toLowerCase().includes(svcName) || svcName.includes(c.name.toLowerCase())
      )
    }
    // 4.5. Match by inbox request title (covers old items where service_id is null)
    if (!match && inboxItem?.title) {
      const titleLower = inboxItem.title.toLowerCase().trim()
      match = catalogueItems.find(c =>
        c.name.toLowerCase().includes(titleLower) || titleLower.includes(c.name.toLowerCase())
      )
    }
    // 5. Type → catalogue category mapping (for add mode or when service name has no match)
    // Catalogue categories in DB: "Monthly Management", "Creative Deliverable", "Production", "Support Add-On"
    // Possible inbox types: digital_marketing, design, production, other + service-category slugs
    if (!match && form.type) {
      const TYPE_TO_CATEGORIES: Record<string, string[]> = {
        // inbox types
        digital_marketing:       ["monthly management"],
        ads:                     ["monthly management"],
        design:                  ["creative deliverable"],
        production:              ["production"],
        video:                   ["production"],
        post:                    ["creative deliverable"],
        copy:                    ["creative deliverable"],
        other:                   ["creative deliverable", "production"],
        // service category slugs (from service_categories table)
        "social-media":          ["monthly management"],
        "digital-marketing":     ["monthly management"],
        "performance-marketing": ["monthly management"],
        "content-creation":      ["creative deliverable"],
        "design-production":     ["creative deliverable"],
        "video-production":      ["production"],
      }
      const cats = TYPE_TO_CATEGORIES[form.type] ?? []
      if (cats.length) {
        match = catalogueItems.find(c =>
          cats.some(cat => c.category?.toLowerCase().includes(cat))
        )
      }
    }

    setSelectedCatalogueId(match?.id ?? null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, catalogueItems, form.type, inboxItem?.id, inboxItem?.service_id, inboxItem?.service_name, creditManuallySet])

  // ── Convert mode: prefill dynamic fields from client request delivery details ─
  useEffect(() => {
    if (!open || mode !== "convert") return
    if (!inboxItem?.description || dynamicFields.length === 0) return
    if (prefilledDynamicRef.current) return

    const parsed = parseClientDeliveryDetails(inboxItem.description)
    if (!Object.keys(parsed).length) {
      prefilledDynamicRef.current = true
      return
    }

    const nextVals: Record<string, string> = {}
    for (const field of dynamicFields) {
      const byLabel = parsed[normalizeFieldToken(field.label)]
      const byKey = parsed[normalizeFieldToken(field.key)]
      const incoming = byLabel ?? byKey
      if (!incoming) continue

      if (field.type === "multiselect") {
        const normalizedIncoming = incoming
          .split(",")
          .map(v => v.trim())
          .filter(Boolean)
          .join(",")
        if (normalizedIncoming) nextVals[field.key] = normalizedIncoming
      } else {
        nextVals[field.key] = incoming
      }
    }

    if (Object.keys(nextVals).length > 0) {
      setDynamicVals(prev => ({ ...prev, ...nextVals }))
    }
    prefilledDynamicRef.current = true
  }, [open, mode, inboxItem?.description, dynamicFields])

  // Effective credit cost: service price takes priority over catalogue stored value
  const effectiveCreditCost = mode === "convert" && inboxItem?.service_price
    ? Math.round(inboxItem.service_price)
    : (selectedCatalogue?.credit_cost ?? 0)

  // ── Credit check ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!walletMonth || effectiveCreditCost <= 0) {
      setCreditCheck(null); return
    }
    setCreditChecking(true)
    contractCreditApi.creditCheck(contractId, walletMonth, effectiveCreditCost)
      .then(r => setCreditCheck((r as any).data))
      .catch(() => setCreditCheck(null))
      .finally(() => setCreditChecking(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCatalogueId, inboxItem?.service_price, walletMonth, contractId])

  // ── Submit ──────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!form.name.trim()) { setError("Name is required."); return }
    if (mode === "convert" && !tplDefaultAssign) {
      setError("Assigned To is required for conversion.")
      return
    }
    if (creditCheck && !creditCheck.can_afford && forceOverride && !overrideReason.trim()) {
      setError("Override reason is required when proceeding with insufficient credits.")
      return
    }
    if (creditCheck && !creditCheck.can_afford && !forceOverride) {
      setError("Insufficient credits. Enable force override to proceed anyway."); return
    }
    setSaving(true); setError("")

    try {
      const suggestedTemplateId = (!selectedTplId && form.type)
        ? (templates.find(t =>
            t.category &&
            (t.category.toLowerCase() === form.type.toLowerCase() ||
             t.category.toLowerCase().includes(form.type.toLowerCase()) ||
             form.type.toLowerCase().includes(t.category.toLowerCase()))
          )?.id ?? null)
        : null
      const templateIdToUse = selectedTplId ?? suggestedTemplateId

      if (mode === "convert" && inboxItem) {
        // ── Convert mode: call convertInbox ──────────────────────────────────
        await productionApi.convertInbox(inboxItem.id, {
          name                    : form.name           || undefined,
          type                    : form.type           || undefined,
          due_date                : form.due_date       || undefined,
          assigned_team           : selectedAssigneeName || form.assigned_team || undefined,
          notes                   : form.notes,
          quota_consumed          : Number(form.quota_consumed) || 1,
          catalogue_id            : selectedCatalogueId ?? undefined,
          deliverable_template_id : templateIdToUse ?? undefined,
          default_assignee_id     : tplDefaultAssign ? Number(tplDefaultAssign) : undefined,
          default_due_date        : templateIdToUse ? (tplDefaultDue || undefined) : undefined,
          force_override          : forceOverride || undefined,
          override_reason         : forceOverride ? overrideReason.trim() : undefined,
          group_overrides         : resolvedGroupOverrides,
        })
        onCreated()
      } else {
        // ── Add mode: create deliverable directly ─────────────────────────────
        const dynNote = dynamicFields
          .filter(f => dynamicVals[f.key])
          .map(f => `${f.label}: ${dynamicVals[f.key]}`)
          .join("\n")

        const res = await productionApi.createDeliverable(contractId, {
          name                    : form.name,
          type                    : (form.type || "other") as any,
          status                  : form.status,
          due_date                : form.due_date    || undefined,
          assigned_team           : form.assigned_team || undefined,
          notes                   : [form.notes, dynNote].filter(Boolean).join("\n") || undefined,
          quota_consumed          : Number(form.quota_consumed) || 1,
          deliverable_template_id : templateIdToUse ?? undefined,
          default_assignee_id     : tplDefaultAssign ? Number(tplDefaultAssign) : undefined,
          default_due_date        : templateIdToUse ? (tplDefaultDue || undefined) : undefined,
          force_override          : forceOverride || undefined,
          override_reason         : forceOverride ? overrideReason.trim() : undefined,
          group_overrides         : resolvedGroupOverrides,
        })
        const created = (res as any)?.data ?? (res as any)
        onCreated(created?.id ? (created as ProdDeliverable) : undefined)
      }

      // Reset
      setForm({ name:"", type: categories[0]?.slug ?? "", status:"pending", due_date:"", assigned_team:"", notes:"", quota_consumed:"1" })
      setDynamicVals({})
      setSelectedTplId(null)
      setTplDefaultAssign("")
      setTplDefaultDue("")
      setTplGroupOverrides({})
      setSelectedCatalogueId(null)
      onClose()
    } catch (e: any) {
      setError(e?.message ?? e?.error ?? "Failed. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent className={`${mode === "convert" ? "max-w-6xl" : "max-w-2xl"} max-h-[90vh] overflow-y-auto`}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {mode === "convert"
              ? <><ArrowRight className="w-4 h-4 text-blue-600" /> Convert to Deliverable</>
              : <><Layers className="w-4 h-4 text-primary" /> Add Deliverable</>
            }
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1">

          {/* Error (add mode only — convert mode shows error inside its left pane) */}
          {mode !== "convert" && error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          {/* Row 1 — Name · Type · Quota (Add mode only) */}
          {mode !== "convert" && (
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-1">
              <label className="text-xs font-medium text-gray-600 mb-1 block">Name *</label>
              <Input
                className="h-8 text-sm"
                value={form.name}
                onChange={e => set("name", e.target.value)}
                placeholder="e.g. Monthly Instagram Posts"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Type / Category</label>
              {fieldsLoading ? (
                <div className="flex items-center gap-2 h-8 text-xs text-gray-400">
                  <Loader2 className="w-3 h-3 animate-spin" /> Loading…
                </div>
              ) : (
                <Select
                  value={form.type}
                  onValueChange={v => { set("type", v); setDynamicVals({}); setSelectedTplId(null) }}
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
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
                      : TYPE_OPTS_FALLBACK.map(t => (
                          <SelectItem key={t} value={t}>
                            {t.charAt(0).toUpperCase() + t.slice(1)}
                          </SelectItem>
                        ))
                    }
                  </SelectContent>
                </Select>
              )}
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Quota</label>
              <Input
                className="h-8 text-sm"
                type="number"
                min={1}
                value={form.quota_consumed}
                onChange={e => set("quota_consumed", e.target.value)}
              />
            </div>
          </div>
          )}

          {/* Row 2 — Status · Due Date · Assigned To (Add mode only) */}
          {mode !== "convert" && (
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Status</label>
              <Select value={form.status} onValueChange={v => set("status", v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(["pending","in_progress","review","done","cancelled"] as DeliverableStatus[]).map(s => (
                    <SelectItem key={s} value={s}>
                      {s.replace("_"," ").replace(/\b\w/g, c => c.toUpperCase())}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Due Date</label>
              <Input
                className="h-8 text-sm"
                type="date"
                value={form.due_date}
                onChange={e => set("due_date", e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Assigned To</label>
              <Select
                value={form.assigned_team || "__none__"}
                onValueChange={v => set("assigned_team", v === "__none__" ? "" : v)}
              >
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue placeholder={fieldsLoading ? "Loading…" : "Select staff…"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— Unassigned —</SelectItem>
                  {users.map(u => (
                    <SelectItem key={u.id} value={u.name}>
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
            </div>
          </div>
          )}

          {/* Convert mode: full two-pane layout */}
          {mode === "convert" && (
            <div className="flex gap-4 items-start">

              {/* ── Left pane: request context + conversion setup ── */}
              <div className="flex-1 min-w-0 space-y-3">

                {/* Client request context (read-only) */}
                {inboxItem && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/60 overflow-hidden">
                    <div className="flex items-center gap-2 px-3 py-2 bg-blue-100/70 border-b border-blue-200">
                      <Inbox className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                      <span className="text-xs font-semibold text-blue-700 uppercase tracking-wide">Client Request</span>
                      <span className="ml-auto text-[10px] text-blue-500 font-medium">{inboxItem.source?.replace(/_/g, " ")}</span>
                    </div>
                    <div className="px-3 py-2.5 space-y-2 text-xs">
                      <div>
                        <span className="text-[10px] text-blue-500 font-medium uppercase tracking-wide block">Request Title</span>
                        <span className="text-blue-900 font-semibold">{inboxItem.title ?? "—"}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                        <div>
                          <span className="text-[10px] text-blue-500 font-medium uppercase tracking-wide block">Client</span>
                          <span className="text-blue-900 font-semibold">{inboxItem.client_name ?? "—"}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-blue-500 font-medium uppercase tracking-wide block">Contract</span>
                          <span className="text-blue-900 font-semibold truncate block">{inboxItem.contract_title ?? "—"}</span>
                        </div>
                        {inboxItem.service_name && (
                          <div>
                            <span className="text-[10px] text-blue-500 font-medium uppercase tracking-wide block">Service</span>
                            <span className="text-blue-900 font-semibold">{inboxItem.service_name}</span>
                          </div>
                        )}
                        {inboxItem.due_date && (
                          <div>
                            <span className="text-[10px] text-blue-500 font-medium uppercase tracking-wide block">Requested Due Date</span>
                            <span className="text-blue-900">{inboxItem.due_date}</span>
                          </div>
                        )}
                        {inboxItem.requested_by && (
                          <div>
                            <span className="text-[10px] text-blue-500 font-medium uppercase tracking-wide block">Requested by</span>
                            <span className="text-blue-900">{inboxItem.requested_by}</span>
                          </div>
                        )}
                        {inboxItem.priority && (
                          <div>
                            <span className="text-[10px] text-blue-500 font-medium uppercase tracking-wide block">Priority</span>
                            <span className="text-blue-900 capitalize">{inboxItem.priority}</span>
                          </div>
                        )}
                      </div>
                      {inboxItem.description && (
                        <div className="mt-1 pt-2 border-t border-blue-200">
                          <span className="text-[10px] text-blue-500 font-medium uppercase tracking-wide block mb-1">Delivery Details (Client Input)</span>
                          <p className="text-blue-800 leading-relaxed whitespace-pre-wrap bg-blue-100/50 rounded-lg px-2.5 py-2">{inboxItem.description}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Error */}
                {error && (
                  <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>
                )}

                {/* Conversion Setup */}
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 space-y-3">
                  <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">Conversion Setup</p>

                  <div>
                    <label className="text-xs font-medium text-gray-600 mb-1 block">Assigned To *</label>
                    <Select value={tplDefaultAssign || "__none__"} onValueChange={v => setTplDefaultAssign(v === "__none__" ? "" : v)}>
                      <SelectTrigger className="h-8 text-sm border-emerald-200 bg-white">
                        <SelectValue placeholder="Select staff…" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">Select staff…</SelectItem>
                        {users.map(u => (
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
                  </div>

                  <div>
                    <label className="text-xs font-medium text-gray-600 mb-1 block">Delivery Due Date</label>
                    <input
                      type="date"
                      value={tplDefaultDue}
                      onChange={e => setTplDefaultDue(e.target.value)}
                      className="w-full h-8 text-sm border border-emerald-200 rounded-lg px-3 bg-white focus:border-emerald-400 focus:ring-1 focus:ring-emerald-100 outline-none"
                    />
                    {(() => {
                      if (!tplDefaultDue) return null
                      const today = new Date()
                      today.setHours(0, 0, 0, 0)
                      const due = new Date(tplDefaultDue)
                      const diffDays = Math.round((due.getTime() - today.getTime()) / 86400000)
                      if (isNaN(diffDays)) return null
                      const label = diffDays < 0
                        ? `${Math.abs(diffDays)} day${Math.abs(diffDays) !== 1 ? "s" : ""} overdue`
                        : diffDays === 0
                        ? "Due today"
                        : `${diffDays} day${diffDays !== 1 ? "s" : ""} from today`
                      const colour = diffDays < 0 ? "text-red-600" : diffDays <= 3 ? "text-amber-600" : "text-emerald-700"
                      return (
                        <p className={`text-[11px] mt-1 ${colour}`}>
                          {label}
                          {inboxItem?.due_date && tplDefaultDue !== inboxItem.due_date && (
                            <button
                              type="button"
                              onClick={() => setTplDefaultDue(inboxItem.due_date!)}
                              className="ml-2 underline text-blue-500 hover:text-blue-700"
                            >
                              Reset to client date ({inboxItem.due_date})
                            </button>
                          )}
                        </p>
                      )
                    })()}
                  </div>

                  <p className="text-[11px] text-emerald-700/80">
                    Client details are locked. Delivery due date is pre-filled from the client’s request.
                  </p>
                </div>

              </div>{/* /left pane */}

              {/* ── Right pane: Task Template Configuration ── */}
              <div className={`w-[420px] shrink-0 rounded-lg border p-3 space-y-3 self-stretch transition-colors ${
                tplDefaultAssign
                  ? "border-indigo-200 bg-indigo-50/30"
                  : "border-gray-200 bg-gray-50/60 opacity-60 pointer-events-none select-none"
              }`}>
                <div className="flex items-center gap-2">
                  <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wide">Task Template Configuration</p>
                  <span className="text-[10px] text-gray-400 font-normal">(optional)</span>
                </div>
                {!tplDefaultAssign && (
                  <p className="text-[11px] text-gray-400 italic">Assign staff first to configure a template.</p>
                )}

                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Template</label>
                  <Select
                    value={selectedTplId ? String(selectedTplId) : "__none__"}
                    onValueChange={v => {
                      const id = v === "__none__" ? null : Number(v)
                      setSelectedTplId(id)
                      setTplGroupOverrides({})
                    }}
                  >
                    <SelectTrigger className="h-8 text-sm bg-white border-indigo-200">
                      <SelectValue placeholder="Select template…" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Select template…</SelectItem>
                      {(() => {
                        const suggested = templates.filter(t =>
                          form.type && t.category &&
                          (t.category.toLowerCase() === form.type.toLowerCase() ||
                           t.category.toLowerCase().includes(form.type.toLowerCase()) ||
                           form.type.toLowerCase().includes(t.category.toLowerCase()))
                        )
                        const others = templates.filter(t => !suggested.includes(t))
                        return (
                          <>
                            {suggested.length > 0 && (
                              <>
                                <div className="px-2 py-1 text-[10px] text-indigo-500 font-semibold uppercase tracking-wider bg-indigo-50/60">
                                  Suggested for "{suggested[0]?.category}"
                                </div>
                                {suggested.map(t => (
                                  <SelectItem key={t.id} value={String(t.id)}>
                                    <span className="flex items-center gap-1.5">
                                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                                      {t.name}
                                    </span>
                                  </SelectItem>
                                ))}
                              </>
                            )}
                            {others.length > 0 && (
                              <>
                                {suggested.length > 0 && (
                                  <div className="px-2 py-1 text-[10px] text-gray-400 font-semibold uppercase tracking-wider">
                                    Other Templates
                                  </div>
                                )}
                                {others.map(t => (
                                  <SelectItem key={t.id} value={String(t.id)}>
                                    {t.name}
                                  </SelectItem>
                                ))}
                              </>
                            )}
                          </>
                        )
                      })()}
                    </SelectContent>
                  </Select>
                </div>

                {selectedTpl ? (
                  <>
                    <div className="rounded-md border border-indigo-100 bg-white px-3 py-2 text-xs text-gray-600 flex items-center justify-between">
                      <span>{selectedTpl.groups.length} group{selectedTpl.groups.length !== 1 ? "s" : ""}</span>
                      <span>{selectedTpl.groups.reduce((s, g) => s + g.tasks.length, 0)} task{selectedTpl.groups.reduce((s, g) => s + g.tasks.length, 0) !== 1 ? "s" : ""}</span>
                    </div>

                    <div className="space-y-2 overflow-y-auto pr-0.5" style={{ maxHeight: "calc(90vh - 320px)" }}>
                      {selectedTpl.groups.map((g, gi) => {
                        const ov  = tplGroupOverrides[gi] ?? { assignee_id: "", due_date: "" }
                        const effectiveDue = ov.due_date || autoGroupDueDates[gi] || ""
                        const setOv = (k: "assignee_id" | "due_date", v: string) =>
                          setTplGroupOverrides(prev => ({ ...prev, [gi]: { ...ov, [k]: v } }))
                        return (
                          <div key={g.id} className="rounded-md border border-gray-200 bg-white p-2">
                            <div className="flex items-center justify-between mb-1.5">
                              <p className="text-xs font-semibold text-gray-700 truncate">{g.name}</p>
                              <span className="text-[10px] text-gray-400">{g.tasks.length} task{g.tasks.length !== 1 ? "s" : ""}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[9px] text-gray-400 mb-1 block uppercase tracking-wide">Override Assignee</label>
                                <Select value={ov.assignee_id || "__default__"} onValueChange={v => setOv("assignee_id", v === "__default__" ? "" : v)}>
                                  <SelectTrigger className="h-7 text-xs">
                                    <SelectValue placeholder="Default" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="__default__">
                                      {tplDefaultAssign
                                        ? `Default (${users.find(u => String(u.id) === tplDefaultAssign)?.name ?? "assigned"})`
                                        : "Default (unassigned)"}
                                    </SelectItem>
                                    {users.map(u => (
                                      <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                              <div>
                                <label className="text-[9px] text-gray-400 mb-1 block uppercase tracking-wide">Override Due Date</label>
                                <input
                                  type="date"
                                  value={effectiveDue}
                                  onChange={e => setOv("due_date", e.target.value)}
                                  className="w-full h-7 text-xs border border-gray-200 rounded-lg px-2 focus:border-blue-400 focus:ring-1 focus:ring-blue-100 outline-none"
                                />
                                {!ov.due_date && effectiveDue && (
                                  <p className="text-[9px] text-blue-500 mt-1">Auto-calculated</p>
                                )}
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-center py-8 text-gray-300">
                    <div className="text-center">
                      <Layers className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="text-xs">Select a template above</p>
                    </div>
                  </div>
                )}
              </div>{/* /right pane */}

            </div>
          )}

          {/* Credit — compact bar (Add mode only) */}
          {mode !== "convert" && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-indigo-100 bg-indigo-50/30 text-xs">
            <Coins className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <span className="text-indigo-600 font-medium shrink-0">Credits</span>
            <Select
              value={selectedCatalogueId ? String(selectedCatalogueId) : "__none__"}
              onValueChange={v => {
                setSelectedCatalogueId(v === "__none__" ? null : Number(v))
                setCreditManuallySet(true)
                setCreditCheck(null)
              }}
            >
              <SelectTrigger className="h-6 text-xs border border-indigo-200 bg-white rounded-md px-2 py-0 min-w-[140px] max-w-[220px]">
                <SelectValue placeholder="Auto-matched…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">— None —</SelectItem>
                {catalogueItems.map(i => (
                  <SelectItem key={i.id} value={String(i.id)}>
                    <span className="flex items-center gap-1.5">
                      {i.deduct_type === DEDUCT_TYPES.autoMonthly
                        ? <Zap className="w-3 h-3 text-blue-500 shrink-0" />
                        : <Layers className="w-3 h-3 text-amber-500 shrink-0" />
                      }
                      {i.name}
                      <span className="text-[10px] text-gray-400">
                        {i.credit_cost > 0 ? `${i.credit_cost} cr` : "custom"}
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedCatalogue && (
              <span className="font-semibold text-indigo-700 shrink-0">
                {effectiveCreditCost} cr
                {selectedCatalogue.credit_cost !== effectiveCreditCost && (
                  <span className="ml-1 text-[10px] font-normal text-indigo-400 line-through">{selectedCatalogue.credit_cost}</span>
                )}
              </span>
            )}
            {creditChecking && <Loader2 className="w-3 h-3 animate-spin text-gray-400 shrink-0" />}
            {creditCheck && !creditChecking && (
              <span className={`flex items-center gap-1 font-medium shrink-0 ${creditCheck.can_afford ? "text-emerald-600" : "text-red-600"}`}>
                {creditCheck.can_afford
                  ? <><CheckCircle2 className="w-3 h-3" /> OK</>
                  : <><AlertTriangle className="w-3 h-3" /> -{Math.abs(creditCheck.shortfall)} cr</>
                }
              </span>
            )}
            {walletRemaining !== null && (
              <span className="ml-auto text-indigo-500 bg-white border border-indigo-100 px-2 py-0.5 rounded-full shrink-0">
                Bal: {walletRemaining} cr
              </span>
            )}
          </div>
          )}
          {/* Override row — shown when insufficient credits */}
          {creditCheck && !creditCheck.can_afford && (
            <div className="space-y-1.5 px-1">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="del-dlg-override"
                  checked={forceOverride}
                  onChange={e => setForceOverride(e.target.checked)}
                  className="rounded"
                />
                <label htmlFor="del-dlg-override" className="text-xs text-muted-foreground cursor-pointer">
                  Staff override — proceed anyway
                </label>
              </div>
              <p className="text-[11px] text-amber-700">
                This request exceeds remaining credits by {Math.abs(creditCheck.shortfall)} credit{Math.abs(creditCheck.shortfall) !== 1 ? "s" : ""}.
              </p>
              {forceOverride && (
                <Input
                  placeholder="Override reason (required)…"
                  value={overrideReason}
                  onChange={e => setOverrideReason(e.target.value)}
                  className="text-xs h-7"
                />
              )}
            </div>
          )}

          {/* Task Template picker — button opens full split-panel dialog */}
          {mode !== "convert" && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-gray-600 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-primary" /> Task Template
                <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              {selectedTpl && (
                <button
                  type="button"
                  onClick={() => { setSelectedTplId(null); setTplDefaultAssign(""); setTplDefaultDue(""); setTplGroupOverrides({}) }}
                  className="flex items-center gap-1 text-[10px] text-gray-400 hover:text-red-500 transition-colors"
                >
                  <X className="w-3 h-3" /> Remove
                </button>
              )}
            </div>

            {selectedTpl ? (
              /* ── Selected template summary ── */
              <button
                type="button"
                onClick={() => setTplPanelOpen(true)}
                className="w-full text-left border border-indigo-200 bg-indigo-50/50 rounded-lg px-3 py-2.5 hover:bg-indigo-50 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                    <span className="text-sm font-semibold text-indigo-800">{selectedTpl.name}</span>
                    <span className="text-[10px] bg-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded font-medium">{selectedTpl.category}</span>
                  </div>
                  <span className="text-[10px] text-indigo-400">
                    {selectedTpl.groups.length}g · {selectedTpl.groups.reduce((s, g) => s + g.tasks.length, 0)}t
                  </span>
                </div>
                {(tplDefaultAssign || tplDefaultDue) && (
                  <div className="flex items-center gap-3 mt-1.5 text-[10px] text-indigo-500">
                    {tplDefaultAssign && (
                      <span className="flex items-center gap-1">
                        <User className="w-3 h-3" />
                        {users.find(u => String(u.id) === tplDefaultAssign)?.name ?? "Assigned"}
                      </span>
                    )}
                    {tplDefaultDue && <span>Due: {tplDefaultDue}</span>}
                  </div>
                )}
                <p className="text-[10px] text-indigo-400 mt-0.5">Click to change configuration</p>
              </button>
            ) : (
              /* ── No template selected ── */
              <button
                type="button"
                onClick={() => setTplPanelOpen(true)}
                disabled={templates.length === 0}
                className="w-full h-9 flex items-center gap-2 border border-dashed border-gray-300 rounded-lg px-3 text-sm text-gray-400 hover:border-indigo-400 hover:text-indigo-500 hover:bg-indigo-50/30 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Layers className="w-3.5 h-3.5" />
                {templates.length === 0 ? "No templates available" : "Select a template…"}
              </button>
            )}
          </div>
          )}

          {/* ── Template Picker Dialog (nested) ─────────────────────────────── */}
          {mode !== "convert" && (
          <Dialog open={tplPanelOpen} onOpenChange={v => { if (!v) setTplPanelOpen(false) }}>
            <DialogContent className="max-w-3xl p-0 gap-0 overflow-hidden">
              {/* Header */}
              <div className="flex items-start justify-between px-5 py-4 border-b border-gray-100">
                <div>
                  <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-indigo-500" /> Apply Deliverable Template
                  </h2>
                  <p className="text-xs text-gray-400 mt-0.5">Template tasks will be created when the deliverable is saved</p>
                </div>
              </div>

              <div className="flex min-h-[480px] max-h-[600px]">
                {/* ── Left: Template List ── */}
                <div className="w-[260px] flex-shrink-0 border-r border-gray-100 flex flex-col">
                  <div className="px-3 py-2.5 border-b border-gray-50">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400" />
                      <input
                        type="text" value={tplSearch} onChange={e => setTplSearch(e.target.value)}
                        placeholder="Search templates…"
                        className="w-full pl-7 pr-3 h-7 text-xs border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white"
                      />
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto py-1">
                    {(() => {
                      const filtered = templates.filter(t =>
                        !tplSearch ||
                        t.name.toLowerCase().includes(tplSearch.toLowerCase()) ||
                        (t.description ?? "").toLowerCase().includes(tplSearch.toLowerCase()) ||
                        t.category.toLowerCase().includes(tplSearch.toLowerCase())
                      )
                      const same  = filtered.filter(t => t.category === form.type)
                      const other = filtered.filter(t => t.category !== form.type)
                      const CAT_COLOR: Record<string, string> = {
                        design:"bg-violet-100 text-violet-700", video:"bg-red-100 text-red-700",
                        post:"bg-blue-100 text-blue-700",       ads:"bg-amber-100 text-amber-700",
                        copy:"bg-green-100 text-green-700",     other:"bg-gray-100 text-gray-600",
                      }
                      const renderRow = (t: DeliverableTemplate) => {
                        const sel = selectedTplId === t.id
                        const groupCount = t.groups.length
                        const taskCount  = t.groups.reduce((s, g) => s + g.tasks.length, 0)
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              setSelectedTplId(t.id)
                              setTplGroupOverrides({})
                            }}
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
                          <span className="bg-gray-100 px-2 py-0.5 rounded font-medium">{selectedTpl.groups.reduce((s, g) => s + g.tasks.length, 0)} tasks</span>
                        </div>
                      </div>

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
                            <Select value={tplDefaultAssign || "__none__"} onValueChange={v => setTplDefaultAssign(v === "__none__" ? "" : v)}>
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

                      {/* Task groups preview with per-group overrides */}
                      {selectedTpl.groups.length > 0 && (
                        <div className="px-5 pb-4">
                          <div className="flex items-center gap-1.5 mb-2">
                            <Layers className="w-3 h-3 text-gray-400" />
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Task Groups</span>
                            <span className="text-[10px] text-gray-400">— optionally override assignment per group</span>
                          </div>
                          <div className="space-y-2">
                            {selectedTpl.groups.map((g, gi) => {
                              const ov  = tplGroupOverrides[gi] ?? { assignee_id: "", due_date: "" }
                              const effectiveDue = ov.due_date || autoGroupDueDates[gi] || ""
                              const setOv = (k: "assignee_id" | "due_date", v: string) =>
                                setTplGroupOverrides(prev => ({ ...prev, [gi]: { ...ov, [k]: v } }))
                              return (
                                <div key={g.id} className="border border-gray-200 rounded-xl overflow-hidden">
                                  <div className="w-full flex items-center justify-between px-3 py-2 bg-gray-50">
                                    <div className="flex items-center gap-2">
                                      <ChevronRight className="w-3 h-3 text-gray-400" />
                                      <span className="text-xs font-semibold text-gray-700">{g.name}</span>
                                    </div>
                                    <span className="text-[10px] text-gray-400">{g.tasks.length} task{g.tasks.length !== 1 ? "s" : ""}</span>
                                  </div>
                                  <div className="px-3 py-2.5 bg-white border-t border-gray-100">
                                    <div className="grid grid-cols-2 gap-2">
                                      <div>
                                        <label className="text-[9px] text-gray-400 mb-1 block uppercase tracking-wide">Override: Assignee</label>
                                        <Select value={ov.assignee_id || "__default__"} onValueChange={v => setOv("assignee_id", v === "__default__" ? "" : v)}>
                                          <SelectTrigger className="h-7 text-xs">
                                            <SelectValue placeholder="Default" />
                                          </SelectTrigger>
                                          <SelectContent>
                                            <SelectItem value="__default__">
                                              {tplDefaultAssign
                                                ? `Default (${users.find(u => String(u.id) === tplDefaultAssign)?.name ?? "assigned"})`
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
                                          type="date" value={effectiveDue} onChange={e => setOv("due_date", e.target.value)}
                                          className="w-full h-7 text-xs border border-gray-200 rounded-lg px-2 focus:border-blue-400 focus:ring-1 focus:ring-blue-100 outline-none"
                                        />
                                        {!ov.due_date && effectiveDue && (
                                          <p className="text-[9px] text-blue-500 mt-1">Auto-calculated</p>
                                        )}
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
                  {selectedTpl
                    ? <>Will create <span className="font-semibold text-gray-700">{selectedTpl.groups.length} groups</span> and <span className="font-semibold text-gray-700">{selectedTpl.groups.reduce((s, g) => s + g.tasks.length, 0)} tasks</span></>
                    : "Select a template to continue"}
                </p>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setTplPanelOpen(false)}>Cancel</Button>
                  <Button
                    size="sm"
                    disabled={!selectedTplId}
                    onClick={() => setTplPanelOpen(false)}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5"
                  >
                    <Layers className="w-3.5 h-3.5" /> Confirm Template
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
          )}

          {/* Dynamic service-request fields (Add mode only) */}
          {mode !== "convert" && dynamicFields.length > 0 && (
            <div className="rounded-lg border border-dashed border-indigo-200 bg-indigo-50/40 p-3 space-y-3">
              <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wide">
                {selectedCat?.name} Details
              </p>
              <div className="grid grid-cols-2 gap-3">
                {dynamicFields.map(field => (
                  <div
                    key={field.key}
                    className={
                      field.type === "textarea" || (field.type === "multiselect" && (field.options?.length ?? 0) > 4)
                        ? "col-span-2"
                        : ""
                    }
                  >
                    <label className="text-xs font-medium text-gray-600 mb-1 block">{field.label}</label>
                    {field.type === "textarea" ? (
                      <textarea
                        className="w-full border border-gray-200 rounded-lg text-sm px-3 py-2 min-h-[60px] resize-none focus:outline-none focus:ring-2 focus:ring-indigo-400"
                        placeholder={field.placeholder ?? ""}
                        value={dynamicVals[field.key] ?? ""}
                        onChange={e => setDyn(field.key, e.target.value)}
                      />
                    ) : field.type === "select" && field.options ? (
                      <Select
                        value={dynamicVals[field.key] ?? ""}
                        onValueChange={v => setDyn(field.key, v)}
                      >
                        <SelectTrigger className="h-8 text-sm">
                          <SelectValue placeholder={field.placeholder ?? "Select…"} />
                        </SelectTrigger>
                        <SelectContent>
                          {field.options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    ) : field.type === "multiselect" && field.options ? (
                      <div className="flex flex-wrap gap-1.5">
                        {field.options.map(o => {
                          const sel = (dynamicVals[field.key] ?? "").split(",").map(v => v.trim()).filter(Boolean).includes(o)
                          return (
                            <button
                              key={o}
                              type="button"
                              onClick={() => {
                                const cur  = (dynamicVals[field.key] ?? "").split(",").map(v => v.trim()).filter(Boolean)
                                const next = sel ? cur.filter(x => x !== o) : [...cur, o]
                                setDyn(field.key, next.join(","))
                              }}
                              className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                                sel
                                  ? "bg-indigo-600 text-white border-indigo-600"
                                  : "bg-white text-gray-600 border-gray-300 hover:border-indigo-400"
                              }`}
                            >
                              {o}
                            </button>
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

          {/* Notes */}
          {mode !== "convert" && (
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">
              Notes
            </label>
            <textarea
              className="w-full border border-gray-200 rounded-lg text-sm px-3 py-2 min-h-[56px] resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={form.notes}
              onChange={e => set("notes", e.target.value)}
              placeholder="Optional notes…"
            />
          </div>
          )}

        </div>{/* /space-y-4 */}

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSubmit} disabled={saving}>
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
            {mode === "convert" ? "Convert to Deliverable" : "Add Deliverable"}
          </Button>
        </DialogFooter>

      </DialogContent>
    </Dialog>
  )
}

// ─── Internal type ────────────────────────────────────────────────────────────

interface DynField {
  key: string
  label: string
  type: string
  options: string[] | null
  placeholder: string | null
}
