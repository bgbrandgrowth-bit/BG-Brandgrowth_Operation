"use client"

import { useState, useEffect, useCallback } from "react"
import {
  CreditCard, Plus, Search, RefreshCw, Loader2, Edit2, Trash2,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { cn, formatCurrency } from "@/lib/utils"
import { appConfirm } from "@/lib/app-dialog"
import { financeApi, type PayableRecord } from "@/lib/finance-api"

const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"

const PAYABLE_TYPES = ["vendor", "salary", "commission", "subscription", "tax", "other"]
const PAYABLE_STATUSES = ["pending", "partial", "paid", "overdue", "cancelled"]
const STATUS_BADGE: Record<string, string> = {
  pending:   "bg-amber-50 text-amber-700 border-amber-200",
  paid:      "bg-emerald-50 text-emerald-700 border-emerald-200",
  partial:   "bg-blue-50 text-blue-700 border-blue-200",
  overdue:   "bg-red-50 text-red-700 border-red-200",
  cancelled: "bg-gray-100 text-gray-500 border-gray-200",
}

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]

function to2(n: number): string {
  return String(n).padStart(2, "0")
}

function monthRange(year: number, month: number) {
  const last = new Date(year, month, 0).getDate()
  return {
    start: `${year}-${to2(month)}-01`,
    end: `${year}-${to2(month)}-${to2(last)}`,
  }
}

export default function PayablesPage() {
  const now = new Date()
  const [data, setData] = useState<{ data: PayableRecord[]; total?: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [filterMonth, setFilterMonth] = useState<string>(String(now.getMonth() + 1))
  const [filterYear, setFilterYear] = useState<number>(now.getFullYear())
  const [page, setPage] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [editRecord, setEditRecord] = useState<Partial<PayableRecord> | null>(null)
  const [form, setForm] = useState<any>({ payee_name: "", payable_type: "vendor", amount: "", paid_amount: 0, status: "pending" })
  const [saving, setSaving] = useState(false)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const hasMonthFilter = filterMonth !== "all"
      const range = hasMonthFilter ? monthRange(filterYear, Number(filterMonth)) : null
      const res = await financeApi.getPayables({
        search,
        status: statusFilter || undefined,
        date_from: range?.start,
        date_to: range?.end,
        page,
      })
      if (res?.success) setData(res.data)
      else setError(res?.message ?? "Failed to load")
    } catch { setError("Failed to load") }
    finally { setLoading(false) }
  }, [search, statusFilter, filterMonth, filterYear, page])

  useEffect(() => { load() }, [load])

  function openCreate() {
    setEditRecord(null)
    setForm({ payee_name: "", payable_type: "vendor", amount: "", paid_amount: 0, status: "pending" })
    setFormErrors({})
    setModalOpen(true)
  }

  function openEdit(record: PayableRecord) {
    setEditRecord(record)
    setForm({ ...record })
    setFormErrors({})
    setModalOpen(true)
  }

  function setField(k: string, v: any) { setForm((f: any) => ({ ...f, [k]: v })) }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); setSaving(true)
    try {
      const res = editRecord?.id
        ? await financeApi.updatePayable(editRecord.id, form)
        : await financeApi.createPayable(form)
      if (res?.success) { setModalOpen(false); load() }
      else setFormErrors(res?.errors ?? { general: res?.message ?? "Failed to save" })
    } finally { setSaving(false) }
  }

  async function handleDelete(id: number) {
    if (!await appConfirm("Delete this payable?")) return
    await financeApi.deletePayable(id); load()
  }

  const records: PayableRecord[] = data?.data ?? []
  const isEdit = !!editRecord?.id

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div>
          <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Payables</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">Manage amounts owed to vendors, creditors and payees</p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button variant="outline" size="sm" onClick={load} disabled={loading} className="h-7 px-2.5 text-xs gap-1.5">
            <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />Refresh
          </Button>
          <Button size="sm" onClick={openCreate} className="h-7 px-2.5 text-xs gap-1.5"><Plus className="h-3 w-3" />Add Payable</Button>
        </div>
      </div>

      <div className="space-y-3">

          {/* Error */}
          {error && (
            <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 flex items-center justify-between">
              <span className="text-sm text-destructive">{error}</span>
              <Button variant="ghost" size="sm" onClick={load}>Retry</Button>
            </div>
          )}

          {/* Filters */}
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search payee…" value={search}
                onChange={e => { setSearch(e.target.value); setPage(1) }} />
            </div>
            <Select value={filterMonth} onValueChange={v => { setFilterMonth(v); setPage(1) }}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Months</SelectItem>
                {MONTHS.map((m, i) => <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input
              type="number"
              min={2020}
              max={2100}
              className="w-28"
              value={filterYear}
              onChange={e => { setFilterYear(Number(e.target.value || now.getFullYear())); setPage(1) }}
            />
            <Select value={statusFilter || "all"} onValueChange={v => { setStatusFilter(v === "all" ? "" : v); setPage(1) }}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {PAYABLE_STATUSES.map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Loading */}
          {loading && (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          )}

          {/* Table */}
          {!loading && (
            <Card>
              <CardHeader><CardTitle>Payables</CardTitle></CardHeader>
              <CardContent>
                <div className="rounded-md border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="text-left p-4 font-medium text-sm">Record #</th>
                        <th className="text-left p-4 font-medium text-sm">Payee</th>
                        <th className="text-left p-4 font-medium text-sm">Type</th>
                        <th className="text-left p-4 font-medium text-sm">Due Date</th>
                        <th className="text-right p-4 font-medium text-sm">Amount</th>
                        <th className="text-right p-4 font-medium text-sm">Remaining</th>
                        <th className="text-left p-4 font-medium text-sm">Status</th>
                        <th className="text-right p-4 font-medium text-sm">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {records.length === 0 ? (
                        <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">
                          <CreditCard className="h-8 w-8 mx-auto mb-2 opacity-40" />
                          <p className="font-medium">No payables found</p>
                        </td></tr>
                      ) : records.map(r => (
                        <tr key={r.id} className="border-b last:border-0 hover:bg-muted/50">
                          <td className="p-4 font-mono text-xs text-muted-foreground">{r.record_no}</td>
                          <td className="p-4 font-medium">{r.payee_name}</td>
                          <td className="p-4 text-xs capitalize">{r.payable_type}</td>
                          <td className="p-4 text-xs">{fmtDate(r.due_date)}</td>
                          <td className="p-4 text-right">{formatCurrency(Number(r.amount))}</td>
                          <td className="p-4 text-right font-semibold text-orange-600">{formatCurrency(Number(r.remaining_amount))}</td>
                          <td className="p-4">
                            <Badge variant="outline" className={cn("text-[10px] capitalize", STATUS_BADGE[r.status])}>
                              {r.status}
                            </Badge>
                          </td>
                          <td className="p-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button variant="ghost" size="icon" onClick={() => openEdit(r)}>
                                <Edit2 className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDelete(r.id)}>
                                <Trash2 className="h-4 w-4 text-red-400" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {data && data.total !== undefined && data.total > 20 && (
                  <div className="flex items-center justify-between pt-4">
                    <p className="text-xs text-muted-foreground">Page {page}</p>
                    <div className="flex gap-1">
                      <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
                      <Button variant="outline" size="sm" disabled={page * 20 >= (data.total ?? 0)} onClick={() => setPage(p => p + 1)}>Next</Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

      {/* Add / Edit Dialog */}
      <Dialog open={modalOpen} onOpenChange={open => !open && setModalOpen(false)}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isEdit ? "Edit Payable" : "Add Payable"}</DialogTitle>
            <DialogDescription>
              {isEdit ? "Update the payable details." : "Fill in the details for the new payable."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-2">
              {formErrors.general && <p className="text-sm text-destructive">{formErrors.general}</p>}

              <div className="grid gap-2">
                <Label>Payee Name *</Label>
                <Input value={form.payee_name} onChange={e => setField("payee_name", e.target.value)} required />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label>Type *</Label>
                  <Select value={form.payable_type} onValueChange={v => setField("payable_type", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {PAYABLE_TYPES.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label>Amount (USD) *</Label>
                  <Input type="number" min="0" step="0.01" value={form.amount} onChange={e => setField("amount", e.target.value)} required />
                  {formErrors.amount && <p className="text-xs text-destructive">{formErrors.amount}</p>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label>Paid Amount</Label>
                  <Input type="number" min="0" step="0.01" value={form.paid_amount ?? 0} onChange={e => setField("paid_amount", e.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label>Due Date</Label>
                  <Input type="date" value={form.due_date ?? ""} onChange={e => setField("due_date", e.target.value)} />
                </div>
              </div>

              <div className="grid gap-2">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={v => setField("status", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PAYABLE_STATUSES.map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-2">
                <Label>Notes</Label>
                <Textarea value={form.notes ?? ""} onChange={e => setField("notes", e.target.value)} rows={3} />
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                {isEdit ? "Save Changes" : "Create Payable"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

