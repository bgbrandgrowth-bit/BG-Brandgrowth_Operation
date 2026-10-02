"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import {
  TrendingUp, Plus, Search, RefreshCw, Loader2,
  CheckCircle2, Edit2, Trash2, DollarSign,
  ArrowUpRight, Clock, AlertTriangle, Calendar,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { cn, formatCurrency } from "@/lib/utils"
import { appConfirm } from "@/lib/app-dialog"
import { financeApi, type IncomeRecord } from "@/lib/finance-api"
import { crmClientsApi, type CrmClientDropdown } from "@/lib/crm-api"

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"

const STATUS_BADGE: Record<string, string> = {
  paid:      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400",
  partial:   "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400",
  unpaid:    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400",
  overdue:   "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-400",
  cancelled: "bg-gray-100 text-gray-500 border-gray-200 dark:bg-gray-800 dark:text-gray-400",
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

const INCOME_TYPES = [
  "client_invoice",
  "package_payment",
  "one_time_service",
  "deposit",
  "installment",
  "recurring_subscription",
  "adjustment",
  "other",
]
const PAYMENT_METHODS = ["bank_transfer", "credit_card", "cash", "cheque", "online", "other"]
const PAYMENT_STATUSES = ["unpaid", "partial", "paid", "overdue", "cancelled"]

const SOURCE_BADGE: Record<string, { label: string; style: string }> = {
  package_payment:        { label: "Package",      style: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/30 dark:text-purple-400" },
  one_time_service:       { label: "Single",       style: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400" },
  deposit:                { label: "Deposit",      style: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400" },
  installment:            { label: "Installment",  style: "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/30 dark:text-orange-400" },
  recurring_subscription: { label: "Subscription", style: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-400" },
  adjustment:             { label: "Adjustment",   style: "bg-gray-100 text-gray-500 border-gray-200 dark:bg-gray-800 dark:text-gray-400" },
  other:                  { label: "Other",        style: "bg-gray-100 text-gray-500 border-gray-200 dark:bg-gray-800 dark:text-gray-400" },
  // legacy values
  retainer:     { label: "Retainer",     style: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/30 dark:text-violet-400" },
  project:      { label: "Project",      style: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400" },
  consultation: { label: "Consultation", style: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/30 dark:text-sky-400" },
  training:     { label: "Training",     style: "bg-green-50 text-green-700 border-green-200 dark:bg-green-950/30 dark:text-green-400" },
  support:      { label: "Support",      style: "bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-950/30 dark:text-yellow-400" },
}

const INCOME_TYPE_LABEL: Record<string, string> = {
  client_invoice: "Client Invoice",
  package_payment: "Package Payment",
  one_time_service: "One-Time Service",
  deposit: "Deposit",
  installment: "Installment",
  recurring_subscription: "Subscription",
  adjustment: "Adjustment",
  other: "Other",
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function IncomePage() {
  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()
  const lastMonthDate = new Date(currentYear, now.getMonth() - 1, 1)
  const lastMonth = lastMonthDate.getMonth() + 1
  const lastYear = lastMonthDate.getFullYear()
  const nextMonthDate = new Date(currentYear, now.getMonth() + 1, 1)
  const nextMonth = nextMonthDate.getMonth() + 1
  const nextYear = nextMonthDate.getFullYear()

  const [data, setData] = useState<{ data: IncomeRecord[]; stats?: any; total?: number } | null>(null)
  const [periodBoard, setPeriodBoard] = useState<{
    last:    { records: IncomeRecord[]; total: number; stats: any }
    current: { records: IncomeRecord[]; total: number; stats: any }
    next:    { records: IncomeRecord[]; total: number; stats: any }
  }>({
    last:    { records: [], total: 0, stats: null },
    current: { records: [], total: 0, stats: null },
    next:    { records: [], total: 0, stats: null },
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch]           = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [filterMonth, setFilterMonth]   = useState<string>(String(currentMonth))
  const [filterYear, setFilterYear]     = useState<number>(currentYear)
  const [filterClient, setFilterClient] = useState<string>("")
  const [filterType, setFilterType]     = useState<string>("")
  const [clients, setClients]           = useState<CrmClientDropdown[]>([])
  const [page, setPage] = useState(1)

  useEffect(() => {
    crmClientsApi.getDropdown().then(setClients).catch(() => {})
  }, [])
  const [modalOpen, setModalOpen] = useState(false)
  const [editRecord, setEditRecord] = useState<Partial<IncomeRecord> | null>(null)
  const [form, setForm] = useState<any>({
    income_type: "project", payment_status: "unpaid", amount: "",
    received_amount: 0, invoice_date: new Date().toISOString().slice(0, 10),
  })
  const [saving, setSaving] = useState(false)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

  // Period board tracks the selected filter month (falls back to today when "All Months")
  const viewMonth     = filterMonth !== "all" ? Number(filterMonth) : currentMonth
  const viewYear      = filterMonth !== "all" ? filterYear : currentYear
  const viewLastDate  = new Date(viewYear, viewMonth - 2, 1)
  const viewNextDate  = new Date(viewYear, viewMonth, 1)
  const viewLastMonth = viewLastDate.getMonth() + 1
  const viewLastYear  = viewLastDate.getFullYear()
  const viewNextMonth = viewNextDate.getMonth() + 1
  const viewNextYear  = viewNextDate.getFullYear()

  const lastRange    = monthRange(viewLastYear,  viewLastMonth)
  const currentRange = monthRange(viewYear,      viewMonth)
  const nextRange    = monthRange(viewNextYear,  viewNextMonth)

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const hasMonthFilter = filterMonth !== "all"
      const range = hasMonthFilter ? monthRange(filterYear, Number(filterMonth)) : null
      const sharedFilters = {
        search,
        status:      statusFilter || undefined,
        client_id:   filterClient ? Number(filterClient) : undefined,
        income_type: filterType   || undefined,
      }
      const [res, lastRes, currentRes, nextRes] = await Promise.all([
        financeApi.getIncome({ ...sharedFilters, date_from: range?.start, date_to: range?.end, page }),
        financeApi.getIncome({ ...sharedFilters, date_from: lastRange.start,    date_to: lastRange.end,    page: 1 }),
        financeApi.getIncome({ ...sharedFilters, date_from: currentRange.start, date_to: currentRange.end, page: 1 }),
        financeApi.getIncome({ ...sharedFilters, date_from: nextRange.start,    date_to: nextRange.end,    page: 1 }),
      ])

      if (res?.success) setData(res.data)
      else setError(res?.message ?? "Failed to load")

      setPeriodBoard({
        last:    { records: lastRes?.data?.data    ?? [], total: lastRes?.data?.total    ?? 0, stats: lastRes?.data?.stats    ?? null },
        current: { records: currentRes?.data?.data ?? [], total: currentRes?.data?.total ?? 0, stats: currentRes?.data?.stats ?? null },
        next:    { records: nextRes?.data?.data    ?? [], total: nextRes?.data?.total    ?? 0, stats: nextRes?.data?.stats    ?? null },
      })
    } catch { setError("Failed to load") }
    finally { setLoading(false) }
  }, [search, statusFilter, filterClient, filterType, filterMonth, filterYear, page, lastRange.start, lastRange.end, currentRange.start, currentRange.end, nextRange.start, nextRange.end])

  useEffect(() => { load() }, [load])

  function openCreate() {
    setEditRecord(null)
    setForm({ income_type: "project", payment_status: "unpaid", amount: "", received_amount: 0, invoice_date: new Date().toISOString().slice(0, 10) })
    setFormErrors({})
    setModalOpen(true)
  }

  function openEdit(record: IncomeRecord) {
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
        ? await financeApi.updateIncome(editRecord.id, form)
        : await financeApi.createIncome(form)
      if (res?.success) { setModalOpen(false); load() }
      else setFormErrors(res?.errors ?? { general: res?.message ?? "Failed to save" })
    } finally { setSaving(false) }
  }

  async function handleMarkPaid(id: number) {
    const res = await financeApi.markIncomePaid(id)
    if (res?.success) load()
  }

  async function handleDelete(id: number) {
    if (!await appConfirm("Delete this income record?")) return
    const res = await financeApi.deleteIncome(id)
    if (res?.success) load()
  }

  const records: IncomeRecord[] = data?.data ?? []
  const upcomingCount = useMemo(() => {
    const today = new Date()
    return records.filter((r) => {
      if (!r.invoice_date) return false
      const d = new Date(r.invoice_date)
      return !Number.isNaN(d.getTime()) && d > today
    }).length
  }, [records])

  const isEdit = !!editRecord?.id

  const boardTotal = (items: IncomeRecord[]) => items.reduce((sum, i) => sum + Number(i.amount ?? 0), 0)
  const boardTopServices = (items: IncomeRecord[]) => {
    return [...items]
      .sort((a, b) => Number(b.amount ?? 0) - Number(a.amount ?? 0))
      .map((i) => i.service_name || i.invoice_number || i.income_type || "Unnamed")
      .filter((v, idx, arr) => arr.indexOf(v) === idx)
      .slice(0, 3)
  }

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div>
          <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Income Records</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">Manage invoices, receivables &amp; upcoming project revenue</p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button variant="outline" size="sm" onClick={load} disabled={loading} className="h-7 px-2.5 text-xs gap-1.5">
            <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />Refresh
          </Button>
          <Button size="sm" onClick={openCreate} className="h-7 px-2.5 text-xs gap-1.5">
            <Plus className="h-3 w-3" />Add Income
          </Button>
        </div>
      </div>

      <div className="space-y-3">

          {/* Error */}
          {error && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 flex items-center justify-between">
              <span className="text-sm text-destructive">{error}</span>
              <Button variant="ghost" size="sm" onClick={load}>Retry</Button>
            </div>
          )}

          {/* ─── KPI Strip ────────────────────────────────────────────── */}
          {data?.stats && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  label: "Total Invoiced",
                  value: formatCurrency(data.stats.total_invoiced ?? 0),
                  icon: DollarSign,
                  chip: "bg-blue-500/10",
                  iconColor: "text-blue-600",
                  valueColor: "text-blue-700 dark:text-blue-400",
                  sub: "Total billed to clients",
                },
                {
                  label: "Total Received",
                  value: formatCurrency(data.stats.total_received ?? 0),
                  icon: CheckCircle2,
                  chip: "bg-emerald-500/10",
                  iconColor: "text-emerald-600",
                  valueColor: "text-emerald-700 dark:text-emerald-400",
                  sub: "Cash collected",
                },
                {
                  label: "Outstanding",
                  value: formatCurrency(data.stats.total_remaining ?? 0),
                  icon: Clock,
                  chip: "bg-amber-500/10",
                  iconColor: "text-amber-600",
                  valueColor: "text-amber-700 dark:text-amber-400",
                  sub: "Awaiting payment",
                },
                {
                  label: "Overdue",
                  value: String(data.stats.overdue_count ?? 0) + " records",
                  icon: AlertTriangle,
                  chip: "bg-red-500/10",
                  iconColor: "text-red-600",
                  valueColor: "text-red-700 dark:text-red-400",
                  sub: "Requires attention",
                },
              ].map(s => (
                <div key={s.label} className="flex items-center gap-4 rounded-xl border bg-card p-4 shadow-sm">
                  <div className={cn("flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl", s.chip)}>
                    <s.icon className={cn("h-5 w-5", s.iconColor)} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{s.label}</p>
                    <p className={cn("text-xl font-bold tabular-nums leading-tight", s.valueColor)}>{s.value}</p>
                    <p className="text-[10px] text-muted-foreground">{s.sub}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ─── Period Board ─────────────────────────────────────────── */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {[
              {
                label: "Last Month",
                period: `${MONTHS[viewLastMonth - 1]} ${viewLastYear}`,
                month: viewLastMonth,
                year: viewLastYear,
                board: periodBoard.last,
                accent: "border-slate-200 bg-slate-50/60 dark:border-slate-700 dark:bg-slate-900/20",
                activeAccent: "border-slate-500 ring-2 ring-slate-300 dark:ring-slate-600",
                dot: "bg-slate-400",
              },
              {
                label: "Current Month",
                period: `${MONTHS[viewMonth - 1]} ${viewYear}`,
                month: viewMonth,
                year: viewYear,
                board: periodBoard.current,
                accent: "border-emerald-200 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/20",
                activeAccent: "border-emerald-500 ring-2 ring-emerald-300 dark:ring-emerald-700",
                dot: "bg-emerald-500",
              },
              {
                label: "Next Month",
                period: `${MONTHS[viewNextMonth - 1]} ${viewNextYear}`,
                month: viewNextMonth,
                year: viewNextYear,
                board: periodBoard.next,
                accent: "border-blue-200 bg-blue-50/60 dark:border-blue-800 dark:bg-blue-950/20",
                activeAccent: "border-blue-500 ring-2 ring-blue-300 dark:ring-blue-700",
                dot: "bg-blue-400",
                extra: upcomingCount > 0 ? `${upcomingCount} upcoming` : null,
              },
            ].map((col) => {
              const isActive = filterMonth === String(col.month) && filterYear === col.year
              const totalAmount = col.board.stats?.total_invoiced ?? 0
              const totalCount  = col.board.total
              const topServices = boardTopServices(col.board.records)
              return (
              <button
                key={col.label}
                type="button"
                onClick={() => { setFilterMonth(String(col.month)); setFilterYear(col.year); setPage(1) }}
                className={cn(
                  "w-full rounded-xl border p-4 text-left transition-all hover:shadow-md focus:outline-none",
                  isActive ? col.activeAccent : col.accent + " hover:brightness-95"
                )}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={cn("h-2 w-2 flex-shrink-0 rounded-full", col.dot)} />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{col.label}</span>
                    {isActive && <span className="rounded-full bg-foreground/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-foreground/60">Filtered</span>}
                  </div>
                  <span className="text-[10px] text-muted-foreground">{col.period}</span>
                </div>
                <p className="text-2xl font-bold tabular-nums leading-none">{formatCurrency(totalAmount)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {totalCount} record{totalCount !== 1 ? "s" : ""}
                  {col.extra && <Badge variant="outline" className="ml-2 text-[10px] border-blue-300 text-blue-700 dark:text-blue-300">{col.extra}</Badge>}
                </p>
                <div className="mt-3 space-y-1.5">
                  {topServices.length === 0 ? (
                    <p className="text-[11px] italic text-muted-foreground">No records this period</p>
                  ) : topServices.map((name) => (
                    <div key={name} className="flex items-center gap-1.5">
                      <ArrowUpRight className="h-3 w-3 flex-shrink-0 text-muted-foreground" />
                      <p className="truncate text-[11px] text-muted-foreground">{name}</p>
                    </div>
                  ))}
                </div>
              </button>
            )})}
          </div>

          {/* ─── Filters ──────────────────────────────────────────────── */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="h-9 pl-9" placeholder="Search…" value={search}
                onChange={e => { setSearch(e.target.value); setPage(1) }} />
            </div>
            <Select value={filterMonth} onValueChange={v => { setFilterMonth(v); setPage(1) }}>
              <SelectTrigger className="h-9 w-38"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Months</SelectItem>
                {MONTHS.map((m, i) => <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input
              type="number" min={2020} max={2100}
              className="h-9 w-24"
              value={filterYear}
              onChange={e => { setFilterYear(Number(e.target.value || now.getFullYear())); setPage(1) }}
            />
            <Select value={statusFilter || "all"} onValueChange={v => { setStatusFilter(v === "all" ? "" : v); setPage(1) }}>
              <SelectTrigger className="h-9 w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {PAYMENT_STATUSES.map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterClient || "all"} onValueChange={v => { setFilterClient(v === "all" ? "" : v); setPage(1) }}>
              <SelectTrigger className="h-9 w-48"><SelectValue placeholder="All Clients" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Clients</SelectItem>
                {clients.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterType || "all"} onValueChange={v => { setFilterType(v === "all" ? "" : v); setPage(1) }}>
              <SelectTrigger className="h-9 w-40"><SelectValue placeholder="All Types" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {INCOME_TYPES.map(t => <SelectItem key={t} value={t}>{INCOME_TYPE_LABEL[t] ?? t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Loading */}
          {loading && (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          )}

          {/* ─── Smart Table ──────────────────────────────────────────── */}
          {!loading && (
            <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
              {/* Table header bar */}
              <div className="flex items-center justify-between gap-3 border-b bg-muted/10 px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    <TrendingUp className="h-3.5 w-3.5" />Income Ledger
                  </span>
                </div>
                <p className="text-[11px] tabular-nums text-muted-foreground">
                  {records.length} record{records.length !== 1 ? "s" : ""}
                  {data?.stats?.total_invoiced ? ` · ${formatCurrency(data.stats.total_invoiced)}` : ""}
                </p>
              </div>
              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/15">
                      <th className="whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Record #</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Service / Type</th>
                      <th className="hidden whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground md:table-cell">Client</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Invoice Date</th>
                      <th className="hidden whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground lg:table-cell">Due Date</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Amount</th>
                      <th className="hidden whitespace-nowrap px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground xl:table-cell">Received</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Status</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="px-5 py-16 text-center">
                          <DollarSign className="mx-auto mb-3 h-8 w-8 text-muted-foreground/40" />
                          <p className="font-medium">No income records found</p>
                          <p className="mt-1 text-xs text-muted-foreground">Adjust filters or add a new income record.</p>
                        </td>
                      </tr>
                    ) : records.map((r, idx) => {
                      const isUpcoming = r.invoice_date && new Date(r.invoice_date) > new Date()
                      const isOverdue = r.payment_status === "overdue"
                      return (
                        <tr
                          key={r.id}
                          className={cn(
                            "border-b last:border-0 transition-colors hover:bg-muted/10",
                            idx % 2 === 1 ? "bg-muted/5" : "bg-background"
                          )}
                        >
                          <td className="px-4 py-3">
                            <span className="font-mono text-[10px] text-muted-foreground">{r.record_no}</span>
                          </td>
                          <td className="min-w-[160px] max-w-[240px] px-4 py-3">
                            <p className="truncate font-medium">{r.service_name ?? "—"}</p>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0", (SOURCE_BADGE[r.income_type] ?? SOURCE_BADGE.other).style)}>
                                {(SOURCE_BADGE[r.income_type] ?? { label: r.income_type }).label}
                              </Badge>
                            </div>
                          </td>
                          <td className="hidden px-4 py-3 text-xs md:table-cell">
                            {r.client?.company_name
                              ? <span className="font-medium text-foreground">{r.client.company_name}</span>
                              : <span className="text-muted-foreground">—</span>}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Calendar className="h-3 w-3 flex-shrink-0" />{fmtDate(r.invoice_date)}
                            </span>
                          </td>
                          <td className="hidden whitespace-nowrap px-4 py-3 text-xs text-muted-foreground lg:table-cell">
                            {r.due_date ? (
                              <span className={cn("flex items-center gap-1", isOverdue && "text-red-600")}>
                                <Clock className="h-3 w-3 flex-shrink-0" />{fmtDate(r.due_date)}
                              </span>
                            ) : "—"}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                            {formatCurrency(Number(r.amount))}
                          </td>
                          <td className="hidden whitespace-nowrap px-4 py-3 text-right tabular-nums text-muted-foreground xl:table-cell">
                            {formatCurrency(Number(r.received_amount))}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex flex-wrap items-center justify-center gap-1">
                              <Badge variant="outline" className={cn("text-[10px] capitalize", STATUS_BADGE[r.payment_status] ?? "")}>
                                {r.payment_status}
                              </Badge>
                              {isUpcoming && (
                                <Badge variant="outline" className="text-[10px] border-blue-200 bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300">
                                  Upcoming
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-0.5">
                              {r.payment_status !== "paid" && (
                                <Button variant="ghost" size="icon" className="h-7 w-7" title="Mark Paid" onClick={() => handleMarkPaid(r.id)}>
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                                </Button>
                              )}
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)}>
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDelete(r.id)}>
                                <Trash2 className="h-3.5 w-3.5 text-red-400" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  {records.length > 0 && (
                    <tfoot>
                      <tr className="border-t bg-muted/10">
                        <td colSpan={5} className="px-4 py-2.5 text-xs text-muted-foreground">
                          {data?.total ?? records.length} record{(data?.total ?? records.length) !== 1 ? "s" : ""} total
                          {data?.total && data.total > records.length
                            ? ` · showing ${records.length}`
                            : ""}
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {formatCurrency(data?.stats?.total_invoiced ?? records.reduce((s, r) => s + Number(r.amount ?? 0), 0))}
                        </td>
                        <td className="hidden px-4 py-2.5 text-right tabular-nums text-muted-foreground xl:table-cell">
                          {formatCurrency(data?.stats?.total_received ?? records.reduce((s, r) => s + Number(r.received_amount ?? 0), 0))}
                        </td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
              {/* Pagination */}
              {data && data.total !== undefined && data.total > 20 && (
                <div className="flex items-center justify-between border-t bg-muted/5 px-5 py-3">
                  <p className="text-xs text-muted-foreground">
                    Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, data.total)} of {data.total}
                  </p>
                  <div className="flex gap-1">
                    <Button variant="outline" size="sm" className="h-8" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
                    <Button variant="outline" size="sm" className="h-8" disabled={page * 20 >= data.total} onClick={() => setPage(p => p + 1)}>Next</Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

      {/* Add / Edit Dialog */}
      <Dialog open={modalOpen} onOpenChange={open => !open && setModalOpen(false)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isEdit ? "Edit Income Record" : "Add Income Record"}</DialogTitle>
            <DialogDescription>
              {isEdit ? "Update the income record details." : "Fill in the details for the new income record."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-2">
              {formErrors.general && <p className="text-sm text-destructive">{formErrors.general}</p>}

              <div className="grid gap-2">
                <Label>Income Type *</Label>
                <Select value={form.income_type} onValueChange={v => setField("income_type", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {INCOME_TYPES.map(t => (
                      <SelectItem key={t} value={t}>
                        {INCOME_TYPE_LABEL[t] ?? t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-2">
                <Label>Service Name</Label>
                <Input value={form.service_name ?? ""} onChange={e => setField("service_name", e.target.value)} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label>Invoice #</Label>
                  <Input value={form.invoice_number ?? ""} onChange={e => setField("invoice_number", e.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label>Reference #</Label>
                  <Input value={form.reference_number ?? ""} onChange={e => setField("reference_number", e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label>Amount (USD) *</Label>
                  <Input type="number" min="0" step="0.01" value={form.amount} onChange={e => setField("amount", e.target.value)} />
                  {formErrors.amount && <p className="text-xs text-destructive">{formErrors.amount}</p>}
                </div>
                <div className="grid gap-2">
                  <Label>Received Amount</Label>
                  <Input type="number" min="0" step="0.01" value={form.received_amount ?? 0} onChange={e => setField("received_amount", e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label>Invoice Date *</Label>
                  <Input type="date" value={form.invoice_date ?? ""} onChange={e => setField("invoice_date", e.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label>Due Date</Label>
                  <Input type="date" value={form.due_date ?? ""} onChange={e => setField("due_date", e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label>Payment Status</Label>
                  <Select value={form.payment_status} onValueChange={v => setField("payment_status", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {PAYMENT_STATUSES.map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label>Payment Method</Label>
                  <Select value={form.payment_method ?? "none"} onValueChange={v => setField("payment_method", v === "none" ? "" : v)}>
                    <SelectTrigger><SelectValue placeholder="— none —" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— none —</SelectItem>
                      {PAYMENT_METHODS.map(m => <SelectItem key={m} value={m} className="capitalize">{m.replace(/_/g, " ")}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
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
                {isEdit ? "Save Changes" : "Create Income"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

