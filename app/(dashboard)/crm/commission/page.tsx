"use client"

import { useEffect, useState, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DollarSign, TrendingUp, Award, Target, Loader2, RefreshCw } from "lucide-react"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts"
import { formatCurrency, cn } from "@/lib/utils"
import { commissionsApi, TeamCommissionStat } from "@/lib/crm-api"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"

export default function CommissionPage() {
  const [teamStats, setTeamStats] = useState<TeamCommissionStat[]>([])
  const [monthly, setMonthly]     = useState<any[]>([])
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState<string | null>(null)
  const [period, setPeriod]       = useState(() => {
    const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
  })

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await commissionsApi.getList({ period })
      setTeamStats(res.team_stats ?? [])
      setMonthly(res.monthly ?? [])
    } catch (e: any) { setError(e?.message ?? "Failed to load") }
    finally { setLoading(false) }
  }, [period])

  useEffect(() => { load() }, [load])
  useAutoRefresh(load, 30_000)

  const totalCommission = teamStats.reduce((s, t) => s + t.commission, 0)
  const totalDeals      = teamStats.reduce((s, t) => s + t.deals, 0)
  const totalRevenue    = teamStats.reduce((s, t) => s + t.revenue, 0)

  const chartData = monthly.map(m => ({
    month: m.period?.slice(5) ?? m.period,
    Revenue: Number(m.revenue),
    Commission: Number(m.commission),
  }))

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <DollarSign className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-[15px] font-bold tracking-tight text-foreground leading-none">
                Sales Commission & Payouts
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
                Period {period}
              </span>
            </div>
            <p className="text-[10.5px] text-muted-foreground mt-0.5 leading-tight">
              Track team performance, closed deals, commission payouts, and revenue realization
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            type="month"
            value={period}
            onChange={e => setPeriod(e.target.value)}
            className="h-7 rounded-md border border-input bg-background px-2 text-xs"
          />
          <Button variant="ghost" size="sm" onClick={load} disabled={loading} className="h-7 px-2.5 text-xs gap-1.5 text-muted-foreground hover:text-foreground">
            <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 flex items-center justify-between text-xs">
          <span className="text-destructive font-medium">{error}</span>
          <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={load}>Retry</Button>
        </div>
      )}

      {/* ── Compact Stats Chips ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { label: "Total Commission", value: formatCurrency(totalCommission), sub: `Period: ${period}`, color: "text-emerald-600" },
          { label: "Total Revenue",    value: formatCurrency(totalRevenue),    sub: "Closed Deals",      color: "text-foreground" },
          { label: "Deals Closed",     value: String(totalDeals),             sub: "In Period",         color: "text-foreground" },
          { label: "Avg Deal Size",    value: totalDeals > 0 ? formatCurrency(totalRevenue / totalDeals) : "$0", sub: "Average / Deal", color: "text-foreground" },
        ].map(k => (
          <div key={k.label} className="flex items-center justify-between px-3 py-2 rounded-lg border bg-card border-border/60 shadow-2xs">
            <div className="flex flex-col leading-none">
              <span className={cn("text-sm font-bold tabular-nums", k.color)}>{k.value}</span>
              <span className="text-[9.5px] text-muted-foreground uppercase font-semibold mt-1">{k.label}</span>
            </div>
            <span className="text-[9.5px] text-muted-foreground/60 border-l pl-2 border-border/30">{k.sub}</span>
          </div>
        ))}
      </div>

      <div className="space-y-3">

          {loading && <div className="flex items-center justify-center h-40"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}

          {!loading && chartData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Revenue vs Commission</CardTitle>
                <CardDescription>Monthly breakdown over last 6 periods</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip formatter={(v: any) => formatCurrency(Number(v))} contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
                    <Legend />
                    <Bar dataKey="Revenue"    fill="#3b82f6" />
                    <Bar dataKey="Commission" fill="#10b981" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {!loading && (
            <Card>
              <CardHeader>
                <CardTitle>Team Commissions</CardTitle>
                <CardDescription>Individual performance for {period}</CardDescription>
              </CardHeader>
              <CardContent>
                {teamStats.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Award className="h-12 w-12 mx-auto mb-4 opacity-30" />
                    <p>No commission data for this period.</p>
                  </div>
                ) : (
                  <div className="rounded-md border">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b bg-muted/50">
                          <th className="text-left p-4 font-medium text-sm">Team Member</th>
                          <th className="text-right p-4 font-medium text-sm">Deals</th>
                          <th className="text-right p-4 font-medium text-sm">Revenue</th>
                          <th className="text-right p-4 font-medium text-sm">Rate</th>
                          <th className="text-right p-4 font-medium text-sm">Commission</th>
                        </tr>
                      </thead>
                      <tbody>
                        {teamStats.map((t) => (
                          <tr key={t.user_id} className="border-b last:border-0 hover:bg-muted/50">
                            <td className="p-4">
                              <div className="flex items-center gap-3">
                                {t.avatar
                                  ? <img src={t.avatar} className="h-8 w-8 rounded-full object-cover" alt="" />
                                  : <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-xs font-bold">{t.name.charAt(0)}</div>
                                }
                                <span className="font-medium text-sm">{t.name}</span>
                              </div>
                            </td>
                            <td className="p-4 text-right text-sm">{t.deals}</td>
                            <td className="p-4 text-right text-sm font-medium">{formatCurrency(t.revenue)}</td>
                            <td className="p-4 text-right"><Badge variant="outline">{t.rate.toFixed(1)}%</Badge></td>
                            <td className="p-4 text-right text-sm font-bold text-green-600">{formatCurrency(t.commission)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
    </div>
  )
}
