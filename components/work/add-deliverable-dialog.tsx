"use client"

/**
 * AddDeliverableDialog — single global component replacing all inline
 * "Add Deliverable" dialogs throughout the contracts pages.
 *
 * Features merged from both previous inline dialogs:
 *  • Dynamic type/category from service-categories API (with colour dot)
 *  • Quota + Status + Due Date + Assigned To
 *  • Optional credit check (catalogue picker, balance display, force-override)
 *  • Dynamic service-request fields per category
 *  • Task template picker with full tree preview (groups → tasks → subtasks)
 *  • Notes textarea
 */

import { useEffect, useState } from "react"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Layers, Loader2, Coins, Zap, AlertTriangle, CheckCircle2, Clock,
} from "lucide-react"
import {
  productionApi,
  type ProdDeliverable, type DeliverableType, type DeliverableStatus,
} from "@/lib/production-api"
import { serviceCategoriesApi, serviceRequestFieldsApi, servicesApi, type ServiceCategory } from "@/lib/admin-api"
import { deliverableTemplateApi, type DeliverableTemplate } from "@/lib/deliverable-template-api"
import {
  creditCatalogueApi, contractCreditApi,
  type CreditCatalogueItem, type CreditCheckResult,
} from "@/lib/credit-api"
import { DEDUCT_TYPES } from "@/lib/credit-constants"

// ─── Types ────────────────────────────────────────────────────────────────────

type DynField = {
  key: string
  label: string
  type: string
  options: string[] | null
  placeholder: string | null
  service_id: number | null
}

export interface AddDeliverableDialogProps {
  open: boolean
  contractId: number
  onClose: () => void
  onCreated: (deliverable?: ProdDeliverable) => void
  /** Pass a list of users to enable the dropdown staff-picker instead of plain text. */
  users?: { id: number; name: string }[]
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const AVATAR_COLORS = [
  "bg-slate-700", "bg-teal-600", "bg-violet-600", "bg-blue-700",
  "bg-rose-600",  "bg-amber-600", "bg-emerald-600", "bg-indigo-600",
]
const colorFor = (s: string) => {
  let h = 0
  for (const c of s) h += c.charCodeAt(0)
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}
const initials = (s: string) =>
  s.split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase()

// ─── Component ────────────────────────────────────────────────────────────────

export function AddDeliverableDialog({
  open,
  contractId,
  onClose,
  onCreated,
  users = [],
}: AddDeliverableDialogProps) {
  // ── Form state ──────────────────────────────────────────────────────────────
  const [form, setForm] = useState({
    name: "",
    type: "" as string,
    status: "pending" as DeliverableStatus,
    due_date: "",
    assigned_team: "",
    notes: "",
    quota_consumed: "1",
  })
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  // ── Loading / saving ────────────────────────────────────────────────────────
  const [saving,       setSaving]       = useState(false)
  const [error,        setError]        = useState("")
  const [fieldsLoading,setFieldsLoading]= useState(false)

  // ── Categories + dynamic fields ─────────────────────────────────────────────
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [services,   setServices]   = useState<{id: number; name: string; category: string}[]>([])
  const [allFields,  setAllFields]  = useState<Record<string, DynField[]>>({})
  const [dynamicVals,setDynamicVals]= useState<Record<string, string>>({})
  const setDyn = (k: string, v: string) => setDynamicVals(p => ({ ...p, [k]: v }))
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null)

  // ── Templates ────────────────────────────────────────────────────────────────
  const [templates,     setTemplates]     = useState<DeliverableTemplate[]>([])
  const [selectedTplId, setSelectedTplId] = useState<number | null>(null)

  // ── Credit ───────────────────────────────────────────────────────────────────
  const [catalogueItems,    setCatalogueItems]    = useState<CreditCatalogueItem[]>([])
  const [selectedCatalogueId,setSelectedCatalogueId]= useState<number | null>(null)
  const [creditCheck,       setCreditCheck]       = useState<CreditCheckResult | null>(null)
  const [creditChecking,    setCreditChecking]    = useState(false)
  const [walletMonth,       setWalletMonth]       = useState<string | null>(null)
  const [walletRemaining,   setWalletRemaining]   = useState<number | null>(null)
  const [forceOverride,     setForceOverride]     = useState(false)
  const [overrideReason,    setOverrideReason]    = useState("")

  // ── Derived ──────────────────────────────────────────────────────────────────
  const selectedCat = categories.find(
    c => c.slug === form.type || c.name.toLowerCase() === form.type.toLowerCase()
  )
  // Services for the selected category
  const catServices = selectedCat ? services.filter(s => s.category === selectedCat.name) : []
  // All dynamic fields for the selected category
  const allCatFields = selectedCat ? (allFields[selectedCat.name] ?? []) : []
  // Common fields (always shown); service-specific fields (shown when a service tab is selected)
  const commonFields  = allCatFields.filter(f => f.service_id == null)
  const serviceFields = selectedServiceId != null
    ? allCatFields.filter(f => f.service_id === selectedServiceId)
    : []
  // Combined for submit note building
  const dynamicFields = [...commonFields, ...serviceFields]
  const selectedCatalogue = catalogueItems.find(c => c.id === selectedCatalogueId) ?? null
  const catTemplates    = templates.filter(t => t.category === form.type)
  const selectedTpl     = catTemplates.find(t => t.id === selectedTplId) ?? null

  // ── Delivery period (from selected template) ──────────────────────────────
  const deliveryDays = selectedTpl?.delivery_days ?? null
  const minDueDate   = deliveryDays
    ? (() => {
        const d = new Date()
        d.setDate(d.getDate() + deliveryDays)
        return d.toISOString().split("T")[0]
      })()
    : undefined
  const minDueDateLabel = minDueDate
    ? new Date(minDueDate).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })
    : undefined

  // ── Load data when dialog opens ─────────────────────────────────────────────
  useEffect(() => {
    if (!open) return

    // Reset all state
    setFieldsLoading(true)
    setDynamicVals({})
    setSelectedServiceId(null)
    setTemplates([])
    setSelectedTplId(null)
    setCreditCheck(null)
    setSelectedCatalogueId(null)
    setForceOverride(false)
    setOverrideReason("")
    setError("")
    setForm({
      name: "", type: "", status: "pending",
      due_date: "", assigned_team: "", notes: "", quota_consumed: "1",
    })

    Promise.all([
      serviceCategoriesApi.getList(true),
      serviceRequestFieldsApi.getAll(),
      deliverableTemplateApi.getAll(),
      creditCatalogueApi.getAll({ active_only: true }),
      contractCreditApi.getWallet(contractId).catch(() => null),
      servicesApi.getAll({ status: 'active' }).catch(() => null),
    ]).then(([catsRes, fieldsRes, tplRes, catRes, walletRes, svcRes]) => {
      // Categories
      const cats: ServiceCategory[] = (catsRes as any)?.data ?? (catsRes as any) ?? []
      setCategories(Array.isArray(cats) ? cats : [])

      // Services
      setServices((svcRes as any)?.data ?? [])

      // Dynamic fields
      const raw: Record<string, any[]> = (fieldsRes as any)?.data ?? fieldsRes ?? {}
      const mapped: Record<string, DynField[]> = {}
      for (const [cat, flds] of Object.entries(raw)) {
        mapped[cat] = (flds as any[]).map(f => ({
          key: f.field_key,
          label: f.label,
          type: f.field_type,
          options: f.options ?? null,
          placeholder: f.placeholder ?? null,
          service_id: f.service_id ?? null,
        }))
      }
      setAllFields(mapped)

      // Templates
      if (tplRes?.success) {
        setTemplates((tplRes.data ?? []).filter((t: DeliverableTemplate) => t.is_active))
      }

      // Credit catalogue
      if ((catRes as any)?.success) setCatalogueItems((catRes as any).data ?? [])

      // Wallet
      if ((walletRes as any)?.success) {
        setWalletMonth((walletRes as any).data?.period_month ?? null)
        setWalletRemaining((walletRes as any).data?.wallet?.remaining ?? null)
      }

      // Default to first non-IT category
      if (Array.isArray(cats) && cats.length > 0) {
        const nonItCat = cats.find((c: any) => !["it-support", "it_support"].includes((c.slug || c.name || "").toLowerCase()))
        const defaultSlug = nonItCat?.slug || cats[0].slug || cats[0].name.toLowerCase()
        setForm(f => ({ ...f, type: f.type || defaultSlug }))
      }
    }).catch(() => {
      // silently ignore — form still works without the extras
    }).finally(() => setFieldsLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // ── Credit check whenever catalogue item changes ─────────────────────────────
  useEffect(() => {
    if (!selectedCatalogue || !walletMonth || selectedCatalogue.credit_cost <= 0) {
      setCreditCheck(null); return
    }
    setCreditChecking(true)
    contractCreditApi.creditCheck(contractId, walletMonth, selectedCatalogue.credit_cost)
      .then(r => setCreditCheck((r as any).data))
      .catch(() => setCreditCheck(null))
      .finally(() => setCreditChecking(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCatalogueId, walletMonth, contractId])

  // ── Submit ───────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!form.name.trim()) { setError("Name is required."); return }
    // Service type required when category has services
    if (catServices.length > 0 && selectedServiceId == null) {
      setError("Please select a Service Type before submitting."); return
    }
    // Enforce minimum delivery period
    if (minDueDate && form.due_date && form.due_date < minDueDate) {
      setError(`Due date must be on or after ${minDueDateLabel} (${deliveryDays}-day minimum period for this template).`); return
    }
    if (creditCheck && !creditCheck.can_afford && !forceOverride && !selectedCatalogue?.allow_overdraft) {
      setError("Insufficient credits. Enable force override to proceed anyway."); return
    }
    setSaving(true); setError("")
    try {
      const dynNote = dynamicFields
        .filter(f => dynamicVals[f.key])
        .map(f => `${f.label}: ${dynamicVals[f.key]}`)
        .join("\n")
      const res = await productionApi.createDeliverable(contractId, {
        name:                    form.name,
        type:                    (form.type || "other") as DeliverableType,
        status:                  form.status,
        due_date:                form.due_date || undefined,
        assigned_team:           form.assigned_team || undefined,
        notes:                   [form.notes, dynNote].filter(Boolean).join("\n") || undefined,
        quota_consumed:          Number(form.quota_consumed) || 1,
        deliverable_template_id: selectedTplId ?? undefined,
        service_id:              selectedServiceId ?? undefined,
      })
      const created = (res as any)?.data ?? (res as any)
      onCreated(created?.id ? (created as ProdDeliverable) : undefined)
      // Reset after success
      setForm({
        name: "", type: categories[0]?.slug ?? "", status: "pending",
        due_date: "", assigned_team: "", notes: "", quota_consumed: "1",
      })
      setDynamicVals({})
      setSelectedTplId(null)
      setSelectedCatalogueId(null)
    } catch (e: any) {
      setError(e?.message ?? e?.error ?? "Failed to create deliverable.")
    } finally {
      setSaving(false)
    }
  }

  // ── Field grid renderer (reused for common + service-specific sections) ──────
  const renderFieldGrid = (fields: DynField[]) => (
    <div className="grid grid-cols-2 gap-3">
      {fields.map(field => (
        <div
          key={field.key}
          className={
            field.type === "textarea" ||
            (field.type === "multiselect" && (field.options?.length ?? 0) > 4)
              ? "col-span-2"
              : ""
          }
        >
          <label className="text-xs font-medium text-gray-600 mb-1 block">
            {field.label}
          </label>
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
                <SelectValue placeholder={field.placeholder ?? "Select\u2026"} />
              </SelectTrigger>
              <SelectContent>
                {field.options.map(o => (
                  <SelectItem key={o} value={o}>{o}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : field.type === "multiselect" && field.options ? (
            <div className="flex flex-wrap gap-1.5">
              {field.options.map(o => {
                const sel = (dynamicVals[field.key] ?? "").split(",").filter(Boolean).includes(o)
                return (
                  <button
                    key={o}
                    type="button"
                    onClick={() => {
                      const cur  = (dynamicVals[field.key] ?? "").split(",").filter(Boolean)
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
  )

  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary" /> Add Deliverable
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {/* Error banner */}
          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          {/* Row 1: Name · Type / Category · Quota */}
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
              <label className="text-xs font-medium text-gray-600 mb-1 block">Category</label>
              {fieldsLoading ? (
                <div className="flex items-center gap-2 h-8 text-xs text-gray-400">
                  <Loader2 className="w-3 h-3 animate-spin" /> Loading…
                </div>
              ) : (
                <Select
                  value={form.type}
                  onValueChange={v => { set("type", v); setDynamicVals({}); setSelectedTplId(null); setSelectedServiceId(null) }}
                >
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select type" /></SelectTrigger>
                  <SelectContent>
                    {categories.length > 0
                      ? categories.map(c => (
                          <SelectItem key={c.id} value={c.slug}>
                            <span className="flex items-center gap-2">
                              <span
                                className="inline-block w-2 h-2 rounded-full shrink-0"
                                style={{ background: c.colour }}
                              />
                              {c.name}
                            </span>
                          </SelectItem>
                        ))
                      : ["design","video","post","ads","copy","other"].map(t => (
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

          {/* Service Type — required when category has services */}
          {catServices.length > 0 && (
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1.5 block">
                Service Type <span className="text-red-500">*</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {catServices.map(s => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedServiceId(s.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-all ${
                      selectedServiceId === s.id
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                        : "bg-background text-muted-foreground border-border hover:border-indigo-400 hover:text-foreground"
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
              {selectedServiceId == null && (
                <p className="text-xs text-amber-600 mt-1.5">⚠ Select a service type to load its fields.
                </p>
              )}
            </div>
          )}

          {/* Row 2: Status · Due Date · Assigned To */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Status</label>
              <Select value={form.status} onValueChange={v => set("status", v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(["pending","in_progress","review","done","cancelled"] as DeliverableStatus[]).map(s => (
                    <SelectItem key={s} value={s}>
                      {s.replace("_", " ").replace(/\b\w/g, c => c.toUpperCase())}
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
                min={minDueDate}
                onChange={e => set("due_date", e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Assigned To</label>
              {users.length > 0 ? (
                <Select
                  value={form.assigned_team || "__none__"}
                  onValueChange={v => set("assigned_team", v === "__none__" ? "" : v)}
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder="Select staff…" />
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
              ) : (
                <Input
                  className="h-8 text-sm"
                  value={form.assigned_team}
                  onChange={e => set("assigned_team", e.target.value)}
                  placeholder="e.g. Design Team"
                />
              )}
            </div>
          </div>

          {/* Task template picker with tree preview */}
          {catTemplates.length > 0 && (
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 flex items-center gap-1.5 block">
                <Layers className="w-3.5 h-3.5 text-primary" /> Task Template{" "}
                <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <Select
                value={selectedTplId ? String(selectedTplId) : "__none__"}
                onValueChange={v => {
                  const newId = v === "__none__" ? null : Number(v)
                  setSelectedTplId(newId)
                  // Auto-suggest min due date when a template with delivery_days is chosen
                  const tpl = catTemplates.find(t => t.id === newId)
                  if (tpl?.delivery_days && !form.due_date) {
                    const d = new Date()
                    d.setDate(d.getDate() + tpl.delivery_days)
                    set("due_date", d.toISOString().split("T")[0])
                  }
                }}
              >
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— No template (start blank) —</SelectItem>
                  {catTemplates.map(t => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      <span className="flex items-center gap-2">
                        <Layers className="w-3 h-3 text-primary/60" />
                        {t.name}
                        <span className="text-[10px] text-gray-400">
                          {t.groups?.length ?? 0}g
                          {" · "}{t.groups?.reduce((a, g) => a + (g.tasks?.length ?? 0), 0) ?? 0}t
                          {" · "}{t.groups?.reduce((a, g) => a + g.tasks?.reduce((b, tk) => b + (tk.subtasks?.length ?? 0), 0), 0) ?? 0}s
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Delivery period banner */}
              {deliveryDays != null && (
                <div className="flex items-start gap-2 rounded-md bg-orange-50 border border-orange-200 px-3 py-2 text-xs">
                  <Clock className="w-3.5 h-3.5 text-orange-500 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-semibold text-orange-700">Minimum delivery period: {deliveryDays} day{deliveryDays !== 1 ? "s" : ""}</span>
                    {minDueDateLabel && (
                      <span className="text-orange-600"> — earliest due date: <strong>{minDueDateLabel}</strong></span>
                    )}
                    <p className="text-orange-500 mt-0.5">Due date cannot be set earlier than this period.</p>
                  </div>
                </div>
              )}

              {/* Tree preview */}
              {selectedTpl && (
                <div className="mt-1.5 rounded-md bg-primary/5 border border-primary/20 px-2.5 py-2 text-xs text-primary/80 space-y-0.5">
                  {(selectedTpl.groups ?? []).map((g, i) => (
                    <div key={i} className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary/40 shrink-0" />
                        <span className="font-medium">{g.name}</span>
                        <span className="text-gray-400">· {g.tasks?.length ?? 0} tasks</span>
                      </div>
                      {(g.tasks ?? []).map((tk, ti) => (
                        <div key={ti} className="flex items-center gap-1.5 pl-3">
                          <span className="w-1 h-1 rounded-full bg-primary/20 shrink-0" />
                          <span className="text-primary/60">{tk.title}</span>
                          {(tk.subtasks?.length ?? 0) > 0 && (
                            <span className="text-gray-400">
                              · {tk.subtasks!.length} subtask{tk.subtasks!.length !== 1 ? "s" : ""}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Credit section (optional — only shows when wallet data available) */}
          {(walletMonth !== null || catalogueItems.length > 0) && (
            <div className="rounded-lg border border-indigo-100 bg-indigo-50/30 px-3 py-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-indigo-700 flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5" /> Credits{" "}
                  <span className="text-indigo-400 font-normal">(optional)</span>
                </p>
                {walletRemaining !== null && (
                  <span className="text-[11px] text-indigo-600 bg-indigo-100 px-2 py-0.5 rounded-full font-medium">
                    Balance: {walletRemaining} cr
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 items-end">
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Catalogue Item</label>
                  <Select
                    value={selectedCatalogueId ? String(selectedCatalogueId) : "__none__"}
                    onValueChange={v => {
                      setSelectedCatalogueId(v === "__none__" ? null : Number(v))
                      setCreditCheck(null)
                    }}
                  >
                    <SelectTrigger className="h-8 text-sm">
                      <SelectValue placeholder="Link to credit item…" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">— None —</SelectItem>
                      {catalogueItems.map(i => (
                        <SelectItem key={i.id} value={String(i.id)}>
                          <span className="flex items-center gap-2">
                            {i.deduct_type === DEDUCT_TYPES.autoMonthly
                              ? <Zap className="w-3 h-3 text-blue-500 shrink-0" />
                              : <Layers className="w-3 h-3 text-amber-500 shrink-0" />}
                            {i.name}
                            <span className="text-[10px] text-gray-400 ml-1">
                              {i.credit_cost > 0 ? `${i.credit_cost} cr` : "custom"}
                            </span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="pb-1">
                  {creditChecking && (
                    <div className="flex items-center gap-1.5 text-xs text-gray-400">
                      <Loader2 className="w-3 h-3 animate-spin" /> Checking…
                    </div>
                  )}
                  {creditCheck && !creditChecking && (
                    <div className={`flex items-center gap-1.5 text-xs font-medium ${creditCheck.can_afford ? "text-emerald-600" : "text-red-600"}`}>
                      {creditCheck.can_afford
                        ? <><CheckCircle2 className="w-3.5 h-3.5" /> {creditCheck.cost} cr — OK</>
                        : <><AlertTriangle className="w-3.5 h-3.5" /> Short by {Math.abs(creditCheck.shortfall)} cr</>
                      }
                    </div>
                  )}
                </div>
              </div>

              {/* Force override when insufficient credits */}
              {creditCheck && !creditCheck.can_afford && (
                <div className="space-y-1.5 pt-1 border-t border-indigo-100">
                  {selectedCatalogue?.allow_overdraft ? (
                    <div className="flex items-start gap-2 rounded-lg bg-orange-50 border border-orange-200 px-2.5 py-2">
                      <AlertTriangle className="w-3.5 h-3.5 text-orange-500 mt-0.5 shrink-0" />
                      <p className="text-xs text-orange-700">
                        <span className="font-medium">Overdraft allowed</span> — this request will proceed even though credits are exhausted.
                        A top-up request will be automatically raised for admin review.
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="del-credit-override"
                        checked={forceOverride}
                        onChange={e => setForceOverride(e.target.checked)}
                        className="rounded"
                      />
                      <label htmlFor="del-credit-override" className="text-xs text-muted-foreground cursor-pointer">
                        Staff override — proceed anyway
                      </label>
                    </div>
                  )}
                  {forceOverride && !selectedCatalogue?.allow_overdraft && (
                    <Input
                      placeholder="Override reason (required)…"
                      value={overrideReason}
                      onChange={e => setOverrideReason(e.target.value)}
                      className="text-xs h-7"
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {/* Dynamic fields — merged common + service-specific, shown only after service type is selected */}
          {catServices.length > 0 && selectedServiceId != null && dynamicFields.length > 0 && (
            <div className="rounded-lg border border-dashed border-indigo-200 bg-indigo-50/40 p-3 space-y-3">
              <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wide">
                {catServices.find(s => s.id === selectedServiceId)?.name} Details
              </p>
              {renderFieldGrid(dynamicFields)}
            </div>
          )}

          {/* Common-only fields for categories with no services */}
          {catServices.length === 0 && commonFields.length > 0 && (
            <div className="rounded-lg border border-dashed border-indigo-200 bg-indigo-50/40 p-3 space-y-3">
              <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wide">
                {selectedCat?.name} Details
              </p>
              {renderFieldGrid(commonFields)}
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Notes</label>
            <textarea
              className="w-full border border-gray-200 rounded-lg text-sm px-3 py-2 min-h-[56px] resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={form.notes}
              onChange={e => set("notes", e.target.value)}
              placeholder="Optional notes…"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSubmit} disabled={saving}>
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
            Add Deliverable
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default AddDeliverableDialog
