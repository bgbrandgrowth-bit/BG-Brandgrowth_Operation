"use client"

import { useEffect, useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Plus, Edit2, Trash2, Coins, Zap, ClipboardList,
  Search, ToggleLeft, ToggleRight, RefreshCw, AlertTriangle, Link2, Layers,
} from "lucide-react"
import {
  creditCatalogueApi, CreditCatalogueItem, DeductType,
} from "@/lib/credit-api"
import { crmServicesApi, AdminService } from "@/lib/crm-api"
import { DEDUCT_COLORS, DEDUCT_LABELS, DEDUCT_TYPE_OPTIONS, DEDUCT_TYPES } from "@/lib/credit-constants"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { appConfirm } from "@/lib/app-dialog"

// ─── Helpers ─────────────────────────────────────────────────────────────────

// ─── Form Modal ───────────────────────────────────────────────────────────────

interface FormData {
  service_id: string
  category: string
  credit_cost: string
  deduct_type: DeductType
  description: string
  is_active: boolean
  allow_overdraft: boolean
  order_index: string
}

const EMPTY_FORM: FormData = {
  service_id: "", category: "Content", credit_cost: "5",
  deduct_type: DEDUCT_TYPES.onRequest, description: "",
  is_active: true, allow_overdraft: false, order_index: "0",
}

function CatalogueFormModal({
  open, item, onClose, onSaved,
}: {
  open: boolean
  item?: CreditCatalogueItem
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm]       = useState<FormData>(EMPTY_FORM)
  const [services, setServices] = useState<AdminService[]>([])
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState("")

  // Load services for the dropdown
  useEffect(() => {
    crmServicesApi.getAll().then((data: AdminService[]) => setServices(data)).catch(() => {})
  }, [])

  useEffect(() => {
    if (item) {
      setForm({
        service_id:    item.service_id ? String(item.service_id) : "",
        category:      item.category ?? "Other",
        credit_cost:   String(item.credit_cost),
        deduct_type:   item.deduct_type,
        description:   item.description ?? "",
        is_active:     item.is_active,
        allow_overdraft: item.allow_overdraft,
        order_index:   String(item.order_index),
      })
    } else {
      setForm(EMPTY_FORM)
    }
    setError("")
  }, [item, open])

  const set = (k: keyof FormData, v: string | boolean) =>
    setForm(p => ({ ...p, [k]: v }))

  const selectedService = services.find(s => String(s.id) === form.service_id)

  const handleSave = async () => {
    if (!form.service_id) { setError("Please select a service"); return }
    setSaving(true)
    setError("")
    try {
      const payload = {
        service_id:     parseInt(form.service_id),
        category:       (selectedService?.category ?? form.category) || null,
        credit_cost:    parseInt(form.credit_cost) || 0,
        deduct_type:    form.deduct_type,
        description:    form.description.trim() || null,
        is_active:      form.is_active,
        allow_overdraft: form.allow_overdraft,
        order_index:    parseInt(form.order_index) || 0,
      }
      if (item) {
        await creditCatalogueApi.update(item.id, payload)
      } else {
        await creditCatalogueApi.create(payload)
      }
      onSaved()
      onClose()
    } catch (e: any) {
      setError(e?.message ?? "Failed to save")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{item ? "Edit Catalogue Item" : "New Catalogue Item"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {error && (
            <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          {/* Service Picker */}
          <div className="space-y-1.5">
            <Label>Service *</Label>
            <Select value={form.service_id} onValueChange={v => set("service_id", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Select a service from catalogue…" />
              </SelectTrigger>
              <SelectContent>
                {services.map(s => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    <div className="flex items-center gap-2">
                      <span>{s.name}</span>
                      {s.category && (
                        <span className="text-xs text-muted-foreground">({s.category})</span>
                      )}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedService && (
              <p className="text-xs text-muted-foreground pl-0.5 flex items-center gap-1">
                <Link2 className="w-3 h-3" />
                Linked to: <span className="font-medium">{selectedService.name}</span>
                {selectedService.category && ` · ${selectedService.category}`}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Input
                value={selectedService?.category ?? form.category ?? "Other"}
                readOnly
                disabled
                placeholder="Auto from linked service"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Credit Cost</Label>
              <Input type="number" min={0} value={form.credit_cost}
                onChange={e => set("credit_cost", e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Deduct Type</Label>
            <Select value={form.deduct_type} onValueChange={v => set("deduct_type", v as DeductType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={DEDUCT_TYPES.autoMonthly}>
                  <div className="flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-blue-500" />
                    {DEDUCT_TYPE_OPTIONS[0].label} — deducted on 1st each month
                  </div>
                </SelectItem>
                <SelectItem value={DEDUCT_TYPES.autoOnCreate}>
                  <div className="flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-violet-500" />
                    {DEDUCT_TYPE_OPTIONS[1].label}
                  </div>
                </SelectItem>
                <SelectItem value={DEDUCT_TYPES.onRequest}>
                  <div className="flex items-center gap-2">
                    <ClipboardList className="w-3.5 h-3.5 text-amber-500" />
                    {DEDUCT_TYPE_OPTIONS[2].label}
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea rows={2} value={form.description}
              onChange={e => set("description", e.target.value)}
              placeholder="Optional description..." />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Order Index</Label>
              <Input type="number" min={0} value={form.order_index}
                onChange={e => set("order_index", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Button type="button" variant="outline" className="w-full justify-start gap-2"
                onClick={() => set("is_active", !form.is_active)}>
                {form.is_active
                  ? <><ToggleRight className="w-4 h-4 text-green-500" /> Active</>
                  : <><ToggleLeft className="w-4 h-4 text-muted-foreground" /> Inactive</>}
              </Button>
            </div>
          </div>

          {/* Allow Overdraft toggle */}
          <div
            className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition-colors
              ${form.allow_overdraft ? "bg-orange-50 border-orange-200" : "bg-muted/30 border-border"}`}
            onClick={() => set("allow_overdraft", !form.allow_overdraft)}
          >
            <div className="mt-0.5">
              <AlertTriangle className={`w-4 h-4 ${form.allow_overdraft ? "text-orange-500" : "text-muted-foreground"}`} />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Allow Overdraft Requests</p>
                {form.allow_overdraft
                  ? <ToggleRight className="w-5 h-5 text-orange-500" />
                  : <ToggleLeft className="w-5 h-5 text-muted-foreground" />}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                If enabled, clients can still request this deliverable even when credits run out.
                A top-up request will be auto-created and sent to admins for review.
              </p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving…" : (item ? "Save Changes" : "Create Item")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Item Row ─────────────────────────────────────────────────────────────────

function ItemRow({
  item, onEdit, onDelete, onToggle,
}: {
  item: CreditCatalogueItem
  onEdit: () => void
  onDelete: () => void
  onToggle: () => void
}) {
  return (
    <div className={`flex items-center gap-3 rounded-lg border bg-card p-2.5 transition-all hover:shadow-sm ${!item.is_active ? "opacity-50" : ""}`}>
      {/* Credit cost badge */}
      <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-800/40 flex flex-col items-center justify-center flex-shrink-0">
        <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 leading-none">{item.credit_cost}</span>
        <span className="text-[8px] font-semibold text-indigo-500/70 uppercase leading-none mt-0.5">CR</span>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Service name (primary label) */}
          <span className="font-medium text-sm truncate">
            {item.service_name ?? item.name}
          </span>
          {item.service_category && (
            <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded-md">
              {item.service_category}
            </span>
          )}
          {!item.service_id && item.category && (
            <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded-md">{item.category}</span>
          )}
          <Badge variant="outline" className={`text-xs px-2 py-0.5 ${DEDUCT_COLORS[item.deduct_type]}`}>
            {item.deduct_type === DEDUCT_TYPES.autoMonthly && <><Zap className="w-3 h-3 mr-1" />{DEDUCT_LABELS[DEDUCT_TYPES.autoMonthly]}</>}
            {item.deduct_type === DEDUCT_TYPES.autoOnCreate && <><Layers className="w-3 h-3 mr-1" />{DEDUCT_LABELS[DEDUCT_TYPES.autoOnCreate]}</>}
            {item.deduct_type === DEDUCT_TYPES.onRequest && <><ClipboardList className="w-3 h-3 mr-1" />{DEDUCT_LABELS[DEDUCT_TYPES.onRequest]}</>}
          </Badge>
          {item.allow_overdraft && (
            <Badge variant="outline" className="text-xs px-2 py-0.5 bg-orange-50 text-orange-700 border-orange-200">
              <AlertTriangle className="w-3 h-3 mr-1" />Overdraft OK
            </Badge>
          )}
          {item.service_id && (
            <span className="text-xs text-muted-foreground flex items-center gap-0.5">
              <Link2 className="w-3 h-3" /> linked
            </span>
          )}
        </div>
        {item.description && (
          <p className="text-xs text-muted-foreground mt-0.5 truncate">{item.description}</p>
        )}
      </div>

      <div className="flex items-center gap-1 flex-shrink-0">
        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={onToggle}
          title={item.is_active ? "Deactivate" : "Activate"}>
          {item.is_active
            ? <ToggleRight className="w-4 h-4 text-green-500" />
            : <ToggleLeft className="w-4 h-4 text-muted-foreground" />}
        </Button>
        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={onEdit}>
          <Edit2 className="w-3.5 h-3.5" />
        </Button>
        <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={onDelete}>
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function CreditCataloguePage() {
  const [items, setItems] = useState<CreditCatalogueItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [filterType, setFilterType] = useState<DeductType | "all">("all")
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<CreditCatalogueItem | undefined>()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await creditCatalogueApi.getAll()
      setItems(res.data ?? [])
    } catch {
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useAutoRefresh(load, 30_000)

  const handleDelete = async (id: number) => {
    if (!(await appConfirm("Delete this catalogue item? This cannot be undone."))) return
    await creditCatalogueApi.delete(id)
    await load()
  }

  const handleToggle = async (item: CreditCatalogueItem) => {
    await creditCatalogueApi.update(item.id, { is_active: !item.is_active })
    await load()
  }

  const filtered = items.filter(i => {
    const matchType = filterType === "all" || i.deduct_type === filterType
    const searchLower = search.toLowerCase()
    const matchSearch = !search
      || (i.service_name ?? i.name).toLowerCase().includes(searchLower)
      || (i.service_category ?? i.category ?? "").toLowerCase().includes(searchLower)
    return matchType && matchSearch
  })

  const autoItems = items.filter(i => i.deduct_type === DEDUCT_TYPES.autoMonthly)
  const autoCreateItems = items.filter(i => i.deduct_type === DEDUCT_TYPES.autoOnCreate)
  const reqItems  = items.filter(i => i.deduct_type === DEDUCT_TYPES.onRequest)
  const totalActive = items.filter(i => i.is_active).length

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border/40">
        <div>
          <h1 className="text-sm md:text-base font-bold text-foreground leading-tight">Credit Catalogue &amp; Unit Rates</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Configure services and standard credit deduction rates used in client contracts and deliverable requests.
          </p>
        </div>
        <Button onClick={() => { setEditing(undefined); setModalOpen(true) }} size="sm" className="gap-1.5 h-7 px-2.5 text-xs shrink-0">
          <Plus className="w-3.5 h-3.5" /> Add Item
        </Button>
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <div className="rounded-lg border bg-card/80 px-3 py-2 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-blue-500/10 flex items-center justify-center flex-shrink-0">
            <Zap className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div>
            <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Auto Monthly</p>
            <p className="text-sm font-bold text-blue-700 dark:text-blue-400 leading-none mt-1">{autoItems.length}</p>
          </div>
        </div>
        <div className="rounded-lg border bg-card/80 px-3 py-2 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-violet-500/10 flex items-center justify-center flex-shrink-0">
            <Layers className="w-3.5 h-3.5 text-violet-600" />
          </div>
          <div>
            <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Auto On Create</p>
            <p className="text-sm font-bold text-violet-700 dark:text-violet-400 leading-none mt-1">{autoCreateItems.length}</p>
          </div>
        </div>
        <div className="rounded-lg border bg-card/80 px-3 py-2 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-amber-500/10 flex items-center justify-center flex-shrink-0">
            <ClipboardList className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <div>
            <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">On Request</p>
            <p className="text-sm font-bold text-amber-700 dark:text-amber-400 leading-none mt-1">{reqItems.length}</p>
          </div>
        </div>
        <div className="rounded-lg border bg-card/80 px-3 py-2 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-green-500/10 flex items-center justify-center flex-shrink-0">
            <Coins className="w-3.5 h-3.5 text-green-600" />
          </div>
          <div>
            <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Active Items</p>
            <p className="text-sm font-bold text-green-700 dark:text-green-400 leading-none mt-1">{totalActive}</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input className="pl-8 h-8 text-xs" placeholder="Search name or category…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={filterType} onValueChange={v => setFilterType(v as any)}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value={DEDUCT_TYPES.autoMonthly}>Auto Monthly</SelectItem>
            <SelectItem value={DEDUCT_TYPES.autoOnCreate}>Auto On Create</SelectItem>
            <SelectItem value={DEDUCT_TYPES.onRequest}>On Request</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="ghost" size="icon" onClick={load}>
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground text-sm">
          Loading catalogue…
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
          <Coins className="w-10 h-10 text-muted-foreground/30" />
          <p className="text-muted-foreground">
            {search || filterType !== "all" ? "No items match your filter." : "No catalogue items yet."}
          </p>
          {!search && filterType === "all" && (
            <Button variant="outline" onClick={() => { setEditing(undefined); setModalOpen(true) }}>
              <Plus className="w-4 h-4 mr-2" /> Add first item
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(item => (
            <ItemRow
              key={item.id}
              item={item}
              onEdit={() => { setEditing(item); setModalOpen(true) }}
              onDelete={() => handleDelete(item.id)}
              onToggle={() => handleToggle(item)}
            />
          ))}
        </div>
      )}

      <CatalogueFormModal
        open={modalOpen}
        item={editing}
        onClose={() => setModalOpen(false)}
        onSaved={load}
      />
    </div>
  )
}
