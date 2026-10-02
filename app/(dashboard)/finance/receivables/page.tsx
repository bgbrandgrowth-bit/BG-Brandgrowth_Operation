"use client"

import { useState, useEffect, useCallback } from "react"
import { Receipt, RefreshCw, Loader2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn, formatCurrency } from "@/lib/utils"
import { financeApi, type IncomeRecord } from "@/lib/finance-api"

const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"

const AGING_BUCKETS = [
  { key: "current",  label: "Current",    color: "text-emerald-600" },
  { key: "1_7",     label: "1–7 days",   color: "text-blue-600" },
  { key: "8_30",    label: "8–30 days",  color: "text-amber-600" },
  { key: "31_60",   label: "31–60 days", color: "text-orange-600" },
  { key: "60_plus", label: "60+ days",   color: "text-red-600" },
]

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

export default function ReceivablesPage() {
  const now = new Date()
  const [data, setData] = useState<{ data: (IncomeRecord & { overdue_days?: number })[]; aging_summary?: any; total?: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [agingFilter, setAgingFilter] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [filterMonth, setFilterMonth] = useState<string>(String(now.getMonth() + 1))
  const [filterYear, setFilterYear] = useState<number>(now.getFullYear())
  const [page, setPage] = useState(1)

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const hasMonthFilter = filterMonth !== "all"
      const range = hasMonthFilter ? monthRange(filterYear, Number(filterMonth)) : null
      const res = await financeApi.getReceivables({
        status: statusFilter || undefined,
        aging: agingFilter || undefined,
        date_from: range?.start,
        date_to: range?.end,
        page,
      })
      if (res?.success) setData(res.data)
      else setError(res?.message ?? "Failed to load")
    } catch { setError("Failed to load") }
    finally { setLoading(false) }
  }, [statusFilter, agingFilter, filterMonth, filterYear, page])

  useEffect(() => { load() }, [load])

  const records = data?.data ?? []
  const aging = data?.aging_summary ?? {}

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div>
          <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Receivables</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">Track unpaid and overdue invoices with aging buckets</p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading} className="h-7 px-2.5 text-xs gap-1.5">
          <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />Refresh
        </Button>
      </div>

      <div className="space-y-3">

      {/* Error */}
      {error && (
        <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 flex items-center justify-between">
          <span className="text-sm text-destructive">{error}</span>
          <Button variant="ghost" size="sm" onClick={load}>Retry</Button>
        </div>
      )}

      {/* Aging Summary Cards */}
      <div className="grid gap-3 md:grid-cols-5">
        {AGING_BUCKETS.map(b => (
          <Card key={b.key}
            className={cn("cursor-pointer transition-all", agingFilter === b.key ? "ring-2 ring-primary" : "")}
            onClick={() => { setAgingFilter(agingFilter === b.key ? "" : b.key); setPage(1) }}>
            <CardContent className="pt-4 pb-3 text-center">
              <p className="text-xs text-muted-foreground mb-1">{b.label}</p>
              <p className={cn("text-lg font-bold", b.color)}>
                {formatCurrency(aging[b.key]?.total ?? 0)}
              </p>
              <p className="text-[10px] text-muted-foreground">{aging[b.key]?.count ?? 0} invoices</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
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
          onChange={(e: any) => { setFilterYear(Number(e.target.value || now.getFullYear())); setPage(1) }}
        />
        <Select value={statusFilter || "all"} onValueChange={v => { setStatusFilter(v === "all" ? "" : v); setPage(1) }}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {["unpaid","partial","overdue"].map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
          </SelectContent>
        </Select>
        {agingFilter && (
          <Button variant="outline" size="sm" onClick={() => setAgingFilter("")}>Clear Aging Filter</Button>
        )}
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
        <CardHeader><CardTitle>Outstanding Receivables</CardTitle></CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-4 font-medium text-sm">Record #</th>
                  <th className="text-left p-4 font-medium text-sm">Service</th>
                  <th className="text-left p-4 font-medium text-sm">Client</th>
                  <th className="text-left p-4 font-medium text-sm">Due Date</th>
                  <th className="text-right p-4 font-medium text-sm">Amount</th>
                  <th className="text-right p-4 font-medium text-sm">Remaining</th>
                  <th className="text-left p-4 font-medium text-sm">Status</th>
                  <th className="text-right p-4 font-medium text-sm">Overdue</th>
                </tr>
              </thead>
              <tbody>
                {records.length === 0 ? (
                  <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">
                    <Receipt className="h-8 w-8 mx-auto mb-2 opacity-40" />
                    <p className="font-medium">No receivables found</p>
                  </td></tr>
                ) : records.map(r => (
                  <tr key={r.id} className="border-b last:border-0 hover:bg-muted/50">
                    <td className="p-4 font-mono text-xs text-muted-foreground">{r.record_no}</td>
                    <td className="p-4">
                      <p className="font-medium">{r.service_name ?? r.income_type}</p>
                      {r.invoice_number && <p className="text-xs text-muted-foreground">Inv# {r.invoice_number}</p>}
                    </td>
                    <td className="p-4 text-xs">{(r as any).client?.company_name ?? "—"}</td>
                    <td className="p-4 text-xs">{fmtDate(r.due_date)}</td>
                    <td className="p-4 text-right">{formatCurrency(Number(r.amount))}</td>
                    <td className="p-4 text-right font-semibold text-amber-600">{formatCurrency(Number(r.remaining_amount))}</td>
                    <td className="p-4">
                      <Badge variant="outline" className={cn("text-[10px] capitalize",
                        r.payment_status === "overdue" ? "text-red-600 border-red-200 bg-red-50" : "text-amber-600 border-amber-200 bg-amber-50")}>
                        {r.payment_status}
                      </Badge>
                    </td>
                    <td className="p-4 text-right">
                      {(r as any).overdue_days > 0 ? (
                        <span className="text-xs text-red-500 font-medium">{(r as any).overdue_days}d</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
    </div>
  )
}
