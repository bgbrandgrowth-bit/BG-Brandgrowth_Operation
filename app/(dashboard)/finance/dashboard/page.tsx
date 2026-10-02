"use client"

import { useState, useEffect, useCallback } from "react"
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  LineChart, Line,
} from "recharts"
import {
  TrendingUp, TrendingDown, DollarSign, Loader2, RefreshCw,
  Clock, CheckCircle2, BarChart3, AlertTriangle, Wallet,
  ArrowUpRight, ArrowDownRight,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn, formatCurrency } from "@/lib/utils"
import { financeApi } from "@/lib/finance-api"

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmtShort = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—"

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]



// ── Main Page ─────────────────────────────────────────────────────────────────
export default function FinanceDashboardPage() {
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear]   = useState(now.getFullYear())
  const [data, setData]   = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await financeApi.getDashboard(month, year)
      if (res?.success) setData(res.data)
      else setError(res?.message ?? "Failed to load dashboard")
    } catch {
      setError("Failed to load dashboard")
    } finally {
      setLoading(false)
    }
  }, [month, year])

  useEffect(() => { load() }, [load])

  const kpis = data?.kpis ?? {}
  const trendData = (data?.trend ?? []).map((t: any) => ({
    name: `${MONTHS[t.month - 1]} ${t.year}`,
    Income: Number(t.total_income),
    Expenses: Number(t.total_expense),
  }))
  const categoryData = (data?.expense_by_category ?? []).map((c: any) => ({
    name: c.name,
    Amount: Number(c.total),
  }))
  const yearOptions = Array.from({ length: 7 }, (_, i) => now.getFullYear() - 3 + i)

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  )

  if (error) return (
    <div className="w-full p-3 md:p-4 space-y-3">
      <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 flex items-center justify-between">
        <span className="text-sm text-destructive">{error}</span>
        <Button variant="ghost" size="sm" onClick={load}>Retry</Button>
      </div>
    </div>
  )

  const netCashPos = Number(kpis.netCash ?? 0) >= 0

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div>
          <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Finance Dashboard</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">Executive cashflow, revenue & expense overview for {MONTHS[month - 1]} {year}</p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <Select value={String(month)} onValueChange={v => setMonth(Number(v))}>
            <SelectTrigger className="h-7 w-24 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {MONTHS.map((m, i) => <SelectItem key={i} value={String(i + 1)} className="text-xs">{m}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={String(year)} onValueChange={v => setYear(Number(v))}>
            <SelectTrigger className="h-7 w-20 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {yearOptions.map(y => <SelectItem key={y} value={String(y)} className="text-xs">{y}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={load} disabled={loading} className="h-7 px-2.5 text-xs gap-1.5">
            <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />Refresh
          </Button>
        </div>
      </div>

    <div className="space-y-3">

      {/* ─── KPI Strip ─────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {[
          {
            label: "Total Invoiced", value: formatCurrency(kpis.totalInvoiced ?? 0),
            sub: "Billed this period", icon: DollarSign,
            chip: "bg-blue-500/10", iconColor: "text-blue-600", valueColor: "text-blue-700 dark:text-blue-400",
          },
          {
            label: "Total Received", value: formatCurrency(kpis.totalReceived ?? 0),
            sub: "Cash collected", icon: CheckCircle2,
            chip: "bg-emerald-500/10", iconColor: "text-emerald-600", valueColor: "text-emerald-700 dark:text-emerald-400",
          },
          {
            label: "Total Expenses", value: formatCurrency(kpis.totalExpense ?? 0),
            sub: "Costs this period", icon: TrendingDown,
            chip: "bg-red-500/10", iconColor: "text-red-500", valueColor: "text-red-700 dark:text-red-400",
          },
          {
            label: "Net Cash", value: formatCurrency(kpis.netCash ?? 0),
            sub: netCashPos ? "Positive cashflow" : "Negative cashflow",
            icon: netCashPos ? ArrowUpRight : ArrowDownRight,
            chip: netCashPos ? "bg-emerald-500/10" : "bg-red-500/10",
            iconColor: netCashPos ? "text-emerald-600" : "text-red-500",
            valueColor: netCashPos ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400",
          },
          {
            label: "Unpaid Receivables", value: formatCurrency(kpis.unpaidReceivables ?? 0),
            sub: "Outstanding invoices", icon: Clock,
            chip: "bg-amber-500/10", iconColor: "text-amber-600", valueColor: "text-amber-700 dark:text-amber-400",
          },
          {
            label: "Pending Payables", value: formatCurrency(kpis.pendingPayables ?? 0),
            sub: "To be paid", icon: Wallet,
            chip: "bg-orange-500/10", iconColor: "text-orange-600", valueColor: "text-orange-700 dark:text-orange-400",
          },
          ...(kpis.largestCategory ? [{
            label: "Largest Expense", value: kpis.largestCategory.name as string,
            sub: formatCurrency(kpis.largestCategory.total), icon: AlertTriangle,
            chip: "bg-violet-500/10", iconColor: "text-violet-600", valueColor: "text-violet-700 dark:text-violet-400",
          }] : []),
        ].map(s => (
          <div key={s.label} className="flex items-center gap-3.5 rounded-xl border bg-card p-4 shadow-sm">
            <div className={cn("flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl", s.chip)}>
              <s.icon className={cn("h-4.5 w-4.5", s.iconColor)} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">{s.label}</p>
              <p className={cn("truncate text-lg font-bold tabular-nums leading-tight", s.valueColor)}>{s.value}</p>
              <p className="text-[10px] text-muted-foreground">{s.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ─── Charts Row ────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* 6-Month Trend */}
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="flex items-center gap-2.5 border-b bg-muted/10 px-5 py-3.5">
            <TrendingUp className="h-4 w-4 text-emerald-600" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">6-Month Income vs Expenses</span>
          </div>
          <div className="p-4">
            {trendData.length === 0 ? (
              <div className="flex h-48 items-center justify-center text-xs text-muted-foreground">No trend data available</div>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={trendData} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                  <Line type="monotone" dataKey="Income" stroke="#22c55e" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="Expenses" stroke="#ef4444" strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex items-center gap-4 border-t bg-muted/5 px-5 py-2.5">
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />Income
            </span>
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" />Expenses
            </span>
          </div>
        </div>

        {/* Expense by Category */}
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="flex items-center gap-2.5 border-b bg-muted/10 px-5 py-3.5">
            <BarChart3 className="h-4 w-4 text-indigo-600" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">Expenses by Category</span>
          </div>
          <div className="p-4">
            {categoryData.length === 0 ? (
              <div className="flex h-48 items-center justify-center text-xs text-muted-foreground">No category data available</div>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={categoryData} layout="vertical" margin={{ top: 4, right: 16, left: 60, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} opacity={0.25} />
                  <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={60} />
                  <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                  <Bar dataKey="Amount" fill="#6366f1" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* ─── Bottom Tables ──────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">

        {/* Recent Income */}
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="flex items-center gap-2.5 border-b bg-muted/10 px-5 py-3.5">
            <ArrowUpRight className="h-4 w-4 text-emerald-600" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">Recent Income</span>
            {data?.recent_income?.length > 0 && (
              <span className="ml-auto rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                {data.recent_income.length}
              </span>
            )}
          </div>
          {!data?.recent_income?.length ? (
            <div className="flex flex-col items-center justify-center gap-1.5 py-10 text-muted-foreground">
              <CheckCircle2 className="h-7 w-7 opacity-30" />
              <p className="text-xs">No recent income</p>
            </div>
          ) : (
            <div className="divide-y">
              {data.recent_income.map((r: any, idx: number) => (
                <div key={r.id} className={cn(
                  "flex items-center justify-between px-5 py-3 transition-colors hover:bg-muted/10",
                  idx % 2 === 1 && "bg-muted/5"
                )}>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{r.service_name ?? r.income_type}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {r.record_no} · {fmtShort(r.invoice_date)}
                    </p>
                  </div>
                  <div className="ml-4 flex-shrink-0 text-right">
                    <p className="text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatCurrency(Number(r.amount))}
                    </p>
                    <Badge variant="outline" className="mt-0.5 text-[10px] capitalize">{r.payment_status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Overdue Receivables */}
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="flex items-center gap-2.5 border-b bg-muted/10 px-5 py-3.5">
            <AlertTriangle className="h-4 w-4 text-red-500" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">Overdue Receivables</span>
            {data?.overdue_receivables?.length > 0 && (
              <span className="ml-auto rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-400">
                {data.overdue_receivables.length}
              </span>
            )}
          </div>
          {!data?.overdue_receivables?.length ? (
            <div className="flex flex-col items-center justify-center gap-1.5 py-10 text-muted-foreground">
              <CheckCircle2 className="h-7 w-7 opacity-30" />
              <p className="text-xs">No overdue items</p>
            </div>
          ) : (
            <div className="divide-y">
              {data.overdue_receivables.map((r: any, idx: number) => (
                <div key={r.id} className={cn(
                  "flex items-center justify-between px-5 py-3 transition-colors hover:bg-muted/10",
                  idx % 2 === 1 && "bg-muted/5"
                )}>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{r.service_name ?? r.income_type}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {r.record_no} · due {fmtShort(r.due_date)}
                    </p>
                  </div>
                  <div className="ml-4 flex-shrink-0 text-right">
                    <p className="text-sm font-bold tabular-nums text-red-700 dark:text-red-400">
                      {formatCurrency(Number(r.remaining_amount))}
                    </p>
                    <p className="text-[10px] text-red-500">{r.overdue_days}d overdue</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
    </div>
  )
}
