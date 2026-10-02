"use client"

import { useEffect, useRef, useState } from "react"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import {
  Coins, Zap, ClipboardList, AlertTriangle, CheckCircle2,
  Loader2, TrendingUp, Info, Layers, User, ChevronDown, X, Search,
} from "lucide-react"
import {
  creditCatalogueApi, contractCreditApi, creditDeliverableApi,
  type CreditCatalogueItem, type CreditCheckResult,
} from "@/lib/credit-api"
import { DEDUCT_TYPES } from "@/lib/credit-constants"
import { deliverableTemplateApi, type DeliverableTemplate } from "@/lib/deliverable-template-api"
import { productionApi, type ProductionBundle, type ContractPeriod } from "@/lib/production-api"

// ── Props ─────────────────────────────────────────────────────────────────────

export interface NewDeliverableModalProps {
  open: boolean
  onClose: () => void
  onCreated: (deliverable?: any) => void
  contractId?: number | null
  bundles: ProductionBundle[]
  currentPeriod?: ContractPeriod | null
}

// ── Mini progress bar ─────────────────────────────────────────────────────────

function CreditBar({ remaining, total }: { remaining: number; total: number }) {
  const pct   = total > 0 ? Math.min(100, ((total - remaining) / total) * 100) : 0
  const color = pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : "bg-emerald-500"
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-medium text-indigo-600 whitespace-nowrap">{remaining} cr left</span>
    </div>
  )
}

// ── Staff Assignee Picker ─────────────────────────────────────────────────

interface StaffUser { id: number; name: string; email: string }

function AssigneePicker({
  staff, value, onChange,
}: { staff: StaffUser[]; value: number | null; onChange: (id: number | null) => void }) {
  const [open, setOpen] = useState(false)
  const [q, setQ]       = useState("")
  const ref             = useRef<HTMLDivElement>(null)

  const selected = staff.find(s => s.id === value) ?? null
  const filtered = q.trim()
    ? staff.filter(s => s.name.toLowerCase().includes(q.toLowerCase()) || s.email.toLowerCase().includes(q.toLowerCase()))
    : staff

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    if (open) document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center gap-2 rounded-md border border-input bg-background px-3 h-9 text-sm text-left hover:bg-accent transition-colors"
      >
        {selected ? (
          <>
            <span className="flex-1 truncate">{selected.name}</span>
            <X className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground shrink-0"
              onClick={e => { e.stopPropagation(); onChange(null); setOpen(false) }} />
          </>
        ) : (
          <>
            <User className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <span className="flex-1 text-muted-foreground">Assign staff member...</span>
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          </>
        )}
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-md border bg-popover shadow-md">
          <div className="flex items-center gap-2 px-2 py-1.5 border-b">
            <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <input
              autoFocus
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder="Search staff..."
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div className="max-h-48 overflow-y-auto py-1">
            <button
              type="button"
              onClick={() => { onChange(null); setOpen(false); setQ("") }}
              className="w-full px-3 py-1.5 text-sm text-left text-muted-foreground hover:bg-accent"
            >
              — Unassigned
            </button>
            {filtered.map(s => (
              <button
                key={s.id}
                type="button"
                onClick={() => { onChange(s.id); setOpen(false); setQ("") }}
                className={`w-full px-3 py-1.5 text-sm text-left hover:bg-accent flex items-center gap-2 ${s.id === value ? "bg-indigo-50 text-indigo-700 font-medium" : ""}`}
              >
                <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 text-xs flex items-center justify-center font-semibold shrink-0">
                  {s.name[0]?.toUpperCase()}
                </span>
                <div className="min-w-0">
                  <div className="truncate">{s.name}</div>
                  <div className="text-xs text-muted-foreground truncate">{s.email}</div>
                </div>
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="px-3 py-2 text-sm text-muted-foreground">No staff found.</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Modal ─────────────────────────────────────────────────────────────────────

export function NewDeliverableModal({
  open, onClose, onCreated, contractId, bundles, currentPeriod,
}: NewDeliverableModalProps) {
  const [selectedContract,  setSelectedContract]  = useState<string>("")
  const [selectedPeriodId,  setSelectedPeriodId]  = useState<string>("")
  const [selectedCatalogue, setSelectedCatalogue] = useState<CreditCatalogueItem | null>(null)
  const [customName,        setCustomName]        = useState("")
  const [customCost,        setCustomCost]        = useState("")
  const [notes,             setNotes]             = useState("")
  const [dueDate,           setDueDate]           = useState("")
  const [assignedTo,        setAssignedTo]        = useState<number | null>(null)
  const [staff,             setStaff]             = useState<StaffUser[]>([])
  const [catalogue,         setCatalogue]         = useState<CreditCatalogueItem[]>([])
  const [creditCheck,       setCreditCheck]       = useState<CreditCheckResult | null>(null)
  const [checking,          setChecking]          = useState(false)
  const [forceOverride,     setForceOverride]     = useState(false)
  const [overrideReason,    setOverrideReason]    = useState("")
  const [saving,            setSaving]            = useState(false)
  const [error,             setError]             = useState("")
  const [topupRequested,    setTopupRequested]    = useState(false)
  const [period,            setPeriod]            = useState<ContractPeriod | null>(currentPeriod ?? null)
  const [templates,         setTemplates]         = useState<DeliverableTemplate[]>([])
  const [selectedTemplateId,setSelectedTemplateId]= useState<number | null>(null)

  useEffect(() => {
    creditCatalogueApi.getAll({ active_only: true }).then(r => setCatalogue(r.data ?? []))
    deliverableTemplateApi.getAll().then(r => setTemplates((r.data ?? []).filter((t: DeliverableTemplate) => t.is_active)))
    productionApi.getUsers({ internal: true }).then(r => setStaff((r as any)?.data ?? []))
  }, [])

  useEffect(() => {
    if (contractId) setSelectedContract(String(contractId))
  }, [contractId, open])

  useEffect(() => {
    if (currentPeriod) {
      setPeriod(currentPeriod)
      setSelectedPeriodId(String(currentPeriod.id))
    }
  }, [currentPeriod])

  // Auto-load current period when a contract is selected and no period was provided by prop
  useEffect(() => {
    if (!selectedContract || currentPeriod) return
    productionApi.getContractPeriods(Number(selectedContract))
      .then(r => {
        const periods: ContractPeriod[] = (r as any)?.data ?? []
        // Prefer the open period; fall back to the most recent one
        const current = periods.find(p => p.status === 'open') ?? periods[periods.length - 1]
        if (current) {
          setPeriod(current)
          setSelectedPeriodId(String(current.id))
        }
      })
      .catch(() => {})
  }, [selectedContract, currentPeriod])

  useEffect(() => {
    if (open) {
      setSelectedCatalogue(null); setCustomName(""); setCustomCost("")
      setNotes(""); setDueDate(""); setAssignedTo(null)
      setCreditCheck(null); setForceOverride(false); setOverrideReason("")
      setError(""); setTopupRequested(false); setSelectedTemplateId(null)
    }
  }, [open])

  useEffect(() => {
    if (!selectedCatalogue || !period || !selectedContract) { setCreditCheck(null); return }
    const cost = selectedCatalogue.credit_cost > 0 ? selectedCatalogue.credit_cost : (parseInt(customCost) || 0)
    if (cost <= 0) { setCreditCheck(null); return }
    setChecking(true)
    contractCreditApi.creditCheck(parseInt(selectedContract), period.period_month, cost)
      .then(r => setCreditCheck(r.data))
      .catch(() => setCreditCheck(null))
      .finally(() => setChecking(false))
  }, [selectedCatalogue, period, selectedContract, customCost])

  const resolvedName = customName.trim() || selectedCatalogue?.name || ""
  const resolvedCost = selectedCatalogue
    ? (selectedCatalogue.credit_cost > 0 ? selectedCatalogue.credit_cost : (parseInt(customCost) || 0))
    : 0

  // ── Delivery period from selected template ──────────────────────────────
  const selectedTpl    = templates.find(t => t.id === selectedTemplateId) ?? null
  const deliveryDays   = selectedTpl?.delivery_days ?? null
  const minDueDate     = deliveryDays
    ? (() => { const d = new Date(); d.setDate(d.getDate() + deliveryDays); return d.toISOString().split("T")[0] })()
    : undefined
  const minDueDateLabel = minDueDate
    ? new Date(minDueDate).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })
    : undefined

  const canSubmit =
    !!resolvedName &&
    !!selectedContract &&
    !!selectedPeriodId &&
    (!creditCheck || creditCheck.can_afford || forceOverride) &&
    (!forceOverride || !!overrideReason.trim())

  const handleTopupRequest = async () => {
    if (!period || !selectedContract || !creditCheck) return
    try {
      await contractCreditApi.requestTopup(parseInt(selectedContract), {
        month: period.period_month,
        credits: creditCheck.shortfall,
        reason: `Creating deliverable: ${resolvedName}`,
      })
      setTopupRequested(true)
    } catch (e: any) { setError("Top-up request failed: " + (e?.message ?? "")) }
  }

  const handleSubmit = async () => {
    if (!canSubmit) return
    if (minDueDate && dueDate && dueDate < minDueDate) {
      setError(`Due date must be on or after ${minDueDateLabel} — this template requires a minimum ${deliveryDays}-day delivery period.`)
      return
    }
    setSaving(true); setError("")
    try {
      const res = await creditDeliverableApi.create({
        crm_contract_id:         parseInt(selectedContract),
        contract_period_id:      parseInt(selectedPeriodId),
        catalogue_id:            selectedCatalogue?.id ?? undefined,
        name:                    resolvedName,
        credit_cost:             resolvedCost,
        notes:                   notes.trim() || undefined,
        due_date:                dueDate || undefined,
        assigned_to:             assignedTo ?? undefined,
        deliverable_template_id: selectedTemplateId ?? undefined,
        force_override:          forceOverride || undefined,
        override_reason:         forceOverride ? overrideReason.trim() : undefined,
      })
      const created = (res as any)?.data ?? res
      onCreated(created); onClose()
    } catch (e: any) {
      setError(e?.message ?? "Failed to create deliverable")
    } finally { setSaving(false) }
  }

  const autoItems = catalogue.filter(i => i.deduct_type === DEDUCT_TYPES.autoMonthly)
  const autoOnCreateItems = catalogue.filter(i => i.deduct_type === DEDUCT_TYPES.autoOnCreate)
  const reqItems  = catalogue.filter(i => i.deduct_type === DEDUCT_TYPES.onRequest)

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Coins className="w-5 h-5 text-indigo-500" />
            New Deliverable Request
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {error && (
            <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          {/* Contract selector (only when no contractId prop) */}
          {!contractId && (
            <div className="space-y-1.5">
              <Label>Contract *</Label>
              <Select value={selectedContract} onValueChange={setSelectedContract}>
                <SelectTrigger><SelectValue placeholder="Select contract..." /></SelectTrigger>
                <SelectContent>
                  {bundles.map(b => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.title} &ndash; {b.client_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Two-column main layout */}
          <div className="grid grid-cols-2 gap-4">

            {/* LEFT: service type + name + cost */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Service Type *</Label>
                <Select
                  value={selectedCatalogue ? String(selectedCatalogue.id) : ""}
                  onValueChange={id => {
                    const item = catalogue.find(c => String(c.id) === id)
                    setSelectedCatalogue(item ?? null)
                    if (item) setCustomName("")
                  }}
                >
                  <SelectTrigger><SelectValue placeholder="Select service type..." /></SelectTrigger>
                  <SelectContent>
                    {autoItems.length > 0 && (
                      <>
                        <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground flex items-center gap-1">
                          <Zap className="w-3 h-3 text-blue-500" /> Auto Monthly
                        </div>
                        {autoItems.map(i => (
                          <SelectItem key={i.id} value={String(i.id)}>
                            <span className="flex items-center justify-between w-full gap-4">
                              <span>{i.name}</span>
                              <Badge variant="outline" className="text-xs text-blue-600 border-blue-200 ml-2">{i.credit_cost} cr</Badge>
                            </span>
                          </SelectItem>
                        ))}
                      </>
                    )}
                    {reqItems.length > 0 && (
                      <>
                        <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground flex items-center gap-1 mt-1">
                          <ClipboardList className="w-3 h-3 text-amber-500" /> On Request
                        </div>
                        {reqItems.map(i => (
                          <SelectItem key={i.id} value={String(i.id)}>
                            <span className="flex items-center justify-between w-full gap-4">
                              <span>{i.name}</span>
                              <Badge variant="outline" className="text-xs text-amber-600 border-amber-200 ml-2">
                                {i.credit_cost > 0 ? `${i.credit_cost} cr` : "Custom"}
                              </Badge>
                            </span>
                          </SelectItem>
                        ))}
                      </>
                    )}
                    {autoOnCreateItems.length > 0 && (
                      <>
                        <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground flex items-center gap-1 mt-1">
                          <Layers className="w-3 h-3 text-violet-500" /> Auto On Create
                        </div>
                        {autoOnCreateItems.map(i => (
                          <SelectItem key={i.id} value={String(i.id)}>
                            <span className="flex items-center justify-between w-full gap-4">
                              <span>{i.name}</span>
                              <Badge variant="outline" className="text-xs text-violet-600 border-violet-200 ml-2">
                                {i.credit_cost > 0 ? `${i.credit_cost} cr` : "Custom"}
                              </Badge>
                            </span>
                          </SelectItem>
                        ))}
                      </>
                    )}
                  </SelectContent>
                </Select>
              </div>

              {selectedCatalogue && selectedCatalogue.credit_cost === 0 && (
                <div className="space-y-1.5">
                  <Label>Credit Cost (Custom)</Label>
                  <Input type="number" min={0} value={customCost}
                    onChange={e => setCustomCost(e.target.value)} placeholder="Enter credit cost..." />
                </div>
              )}

              {selectedCatalogue && (
                <div className="space-y-1.5">
                  <Label>Deliverable Name *</Label>
                  <Input value={customName || selectedCatalogue.name}
                    onChange={e => setCustomName(e.target.value)}
                    placeholder={selectedCatalogue.name} />
                </div>
              )}
            </div>

            {/* RIGHT: credit check + dates + assigned */}
            <div className="space-y-3">
              {checking && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Checking credits...
                </div>
              )}

              {creditCheck && !checking && (
                <div className={`rounded-xl border p-3 space-y-2 ${creditCheck.can_afford ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50"}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      {creditCheck.can_afford
                        ? <><CheckCircle2 className="w-4 h-4 text-emerald-600" /><span className="text-emerald-700">Sufficient Credits</span></>
                        : <><AlertTriangle className="w-4 h-4 text-red-600" /><span className="text-red-700">Insufficient Credits</span></>}
                    </div>
                    <div className="flex items-center gap-1 text-sm">
                      <Coins className="w-3.5 h-3.5 text-indigo-500" />
                      <span className="font-bold text-indigo-600">{creditCheck.cost} cr</span>
                    </div>
                  </div>

                  <CreditBar remaining={creditCheck.remaining} total={creditCheck.remaining + creditCheck.cost} />

                  {!creditCheck.can_afford && (
                    <div className="space-y-2 pt-1">
                      <p className="text-xs text-red-700">
                        Short by <strong>{creditCheck.shortfall} credits</strong> (RM {creditCheck.shortfall_rm.toFixed(2)} at RM {creditCheck.topup_rate}/cr)
                      </p>

                      {!topupRequested ? (
                        <Button variant="outline" size="sm" className="w-full gap-2 text-indigo-600 border-indigo-200"
                          onClick={handleTopupRequest}>
                          <TrendingUp className="w-3.5 h-3.5" />
                          Request Top-Up ({creditCheck.shortfall} cr &middot; RM {creditCheck.shortfall_rm.toFixed(2)})
                        </Button>
                      ) : (
                        <div className="flex items-center gap-2 text-xs text-indigo-700">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Top-up request sent for approval
                        </div>
                      )}

                      <div className="border-t pt-2 space-y-2">
                        <div className="flex items-center gap-2">
                          <input type="checkbox" id="override" checked={forceOverride}
                            onChange={e => setForceOverride(e.target.checked)} className="rounded" />
                          <label htmlFor="override" className="text-xs text-muted-foreground cursor-pointer">
                            Staff override &ndash; proceed anyway
                          </label>
                        </div>
                        {forceOverride && (
                          <Input placeholder="Override reason (required)..." value={overrideReason}
                            onChange={e => setOverrideReason(e.target.value)} className="text-xs h-8" />
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label>Due Date</Label>
                  <Input type="date" value={dueDate} min={minDueDate} onChange={e => setDueDate(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Assign Staff</Label>
                  <AssigneePicker staff={staff} value={assignedTo} onChange={setAssignedTo} />
                </div>
              </div>
            </div>
          </div>

          {/* Service Template — full width */}
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-500" /> Service Template
            </Label>
            <Select
              value={selectedTemplateId ? String(selectedTemplateId) : "__none__"}
              onValueChange={v => {
                const newId = v === "__none__" ? null : Number(v)
                setSelectedTemplateId(newId)
                // Auto-suggest min due date when template has delivery_days and no date yet chosen
                const tpl = templates.find(t => t.id === newId)
                if (tpl?.delivery_days && !dueDate) {
                  const d = new Date()
                  d.setDate(d.getDate() + tpl.delivery_days)
                  setDueDate(d.toISOString().split("T")[0])
                }
              }}
            >
              <SelectTrigger><SelectValue placeholder="No template..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">No template</SelectItem>
                {(() => {
                  const catType = selectedCatalogue?.category ?? ""
                  const matched = templates.filter(t => !catType || t.category === catType)
                  const list    = matched.length > 0 ? matched : templates
                  return list.map(t => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      <span className="flex items-center gap-2">
                        <Layers className="w-3 h-3 text-indigo-500 shrink-0" />
                        {t.name}
                      </span>
                    </SelectItem>
                  ))
                })()}
              </SelectContent>
            </Select>
            {selectedTemplateId && (
              <p className="text-xs text-indigo-600 flex items-center gap-1">
                <Layers className="w-3 h-3" />
                Task groups from this template will be created automatically.
              </p>
            )}
            {deliveryDays != null && (
              <div className="flex items-start gap-2 rounded-md bg-orange-50 border border-orange-200 px-3 py-2 text-xs">
                <span className="text-orange-500 shrink-0">⏱</span>
                <div>
                  <span className="font-semibold text-orange-700">Minimum delivery period: {deliveryDays} day{deliveryDays !== 1 ? "s" : ""}</span>
                  {minDueDateLabel && (
                    <span className="text-orange-600"> — earliest due date: <strong>{minDueDateLabel}</strong></span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Notes — full width */}
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)}
              placeholder="Additional instructions or context..." />
          </div>

          {selectedCatalogue && (
            <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted/50 rounded-lg p-2.5">
              <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
              <span>
                <strong>{selectedCatalogue.name}</strong> &ndash;{" "}
                {selectedCatalogue.deduct_type === DEDUCT_TYPES.autoMonthly
                  ? "This is an auto-monthly service; credits are typically deducted on the 1st."
                  : "Credits will be deducted when the deliverable is created."}
              </span>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving || !canSubmit || checking} className="gap-2">
            {saving
              ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Creating...</>
              : <><Coins className="w-3.5 h-3.5" /> Create Deliverable</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Default export for backward compatibility
export default NewDeliverableModal