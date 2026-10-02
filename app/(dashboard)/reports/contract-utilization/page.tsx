"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  AlertCircle,
  RefreshCw,
  PieChart,
  AlertTriangle,
  CheckCircle2,
  Clock,
} from "lucide-react";

interface ContractUtilization {
  contract_id: number;
  contract_name: string;
  client_name: string;
  period_label: string;
  allocated_credits: number;
  used_credits: number;
  remaining_credits: number;
  usage_rate: number;
  risk_level: "good" | "warning" | "critical";
  renewal_due_date?: string;
}

interface UtilizationSummary {
  total_allocated: number;
  total_used: number;
  total_remaining: number;
  renewals_due_in_30_days: number;
  topup_requests_pending: number;
}

const RISK_STYLES: Record<string, { bar: string; badge: string; text: string }> = {
  good:     { bar: "bg-emerald-500", badge: "bg-emerald-100 text-emerald-700 border-emerald-200", text: "Good" },
  warning:  { bar: "bg-amber-500",   badge: "bg-amber-100 text-amber-700 border-amber-200",       text: "Warning" },
  critical: { bar: "bg-red-500",     badge: "bg-red-100 text-red-700 border-red-200",             text: "Critical" },
};

export default function ContractUtilizationPage() {
  const [contracts, setContracts] = useState<ContractUtilization[]>([]);
  const [summary, setSummary] = useState<UtilizationSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "good" | "warning" | "critical">("all");

  function normalizeContracts(payload: any[]): ContractUtilization[] {
    return (payload ?? []).map((row: any) => ({
      contract_id: row.contract_id ?? row.id,
      contract_name: row.contract_name ?? row.contract ?? row.title ?? "Untitled contract",
      client_name: row.client_name ?? row.client ?? "—",
      period_label: row.period_label ?? (row.active_period ? `${row.active_period.start_date} → ${row.active_period.end_date}` : "No active period"),
      allocated_credits: row.allocated_credits ?? row.total_credits ?? 0,
      used_credits: row.used_credits ?? row.total_used ?? 0,
      remaining_credits: row.remaining_credits ?? row.total_remaining ?? 0,
      usage_rate: row.usage_rate ?? 0,
      risk_level: row.risk_level ?? row.risk ?? "good",
      renewal_due_date: row.renewal_due_date ?? row.active_period?.end_date ?? null,
    }));
  }

  function normalizeSummary(payload: any): UtilizationSummary | null {
    if (!payload) return null;
    return {
      total_allocated: payload.total_allocated ?? payload.credits_allocated ?? payload.total_credits ?? 0,
      total_used: payload.total_used ?? payload.credits_used ?? 0,
      total_remaining: payload.total_remaining ?? payload.credits_remaining ?? 0,
      renewals_due_in_30_days: payload.renewals_due_in_30_days ?? payload.renewals_due_30d ?? 0,
      topup_requests_pending: payload.topup_requests_pending ?? payload.topup_requests ?? 0,
    };
  }

  async function fetchData(refresh = false) {
    setLoading(true);
    setError(null);
    try {
      const queryParam = refresh ? "?refresh=1" : "";
      const [listRes, summaryRes] = await Promise.all([
        apiClient.request<{ data: ContractUtilization[] }>(`/reports/contract-utilization${queryParam}`),
        apiClient.request<{ data: UtilizationSummary }>(`/reports/contract-utilization/summary${queryParam}`),
      ]);
      setContracts(normalizeContracts((listRes.data ?? []) as any[]));
      setSummary(normalizeSummary(summaryRes.data));
    } catch {
      setError("Failed to load utilization data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { fetchData(); }, []);

  const filtered = filter === "all" ? contracts : contracts.filter((c) => c.risk_level === filter);

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div>
          <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Contract Credit Utilization</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
            Monitor allocated vs. used credits per contract with risk level indicators
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={() => fetchData(true)} disabled={loading} className="h-7 px-2.5 text-xs gap-1.5 border-border/60">
          <RefreshCw className={cn("w-3 h-3", loading && "animate-spin")} />
          Refresh
        </Button>
      </div>

      <div className="space-y-3">
        {error && (
          <div className="flex items-center gap-2 text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        {/* Compact Summary Chips */}
        {summary && (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2">
            {[
              { label: "Allocated Credits", value: summary.total_allocated, icon: <PieChart className="w-3.5 h-3.5 text-indigo-500" /> },
              { label: "Used Credits", value: summary.total_used, icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> },
              { label: "Remaining", value: summary.total_remaining, icon: <CheckCircle2 className="w-3.5 h-3.5 text-teal-500" /> },
              { label: "Renewals Due (30d)", value: summary.renewals_due_in_30_days, icon: <Clock className="w-3.5 h-3.5 text-amber-500" /> },
              { label: "Topup Pending", value: summary.topup_requests_pending, icon: <AlertTriangle className="w-3.5 h-3.5 text-orange-500" /> },
            ].map((k) => (
              <div key={k.label} className="flex items-center justify-between px-3 py-2 rounded-lg border bg-card border-border/60 shadow-2xs">
                <div className="flex flex-col leading-none">
                  <span className="text-sm font-bold text-foreground tabular-nums">{k.value.toLocaleString()}</span>
                  <span className="text-[9.5px] text-muted-foreground uppercase font-semibold mt-1">{k.label}</span>
                </div>
                {k.icon}
              </div>
            ))}
          </div>
        )}

          {/* Filter + Refresh */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              {(["all","good","warning","critical"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize border transition-colors ${
                    filter === f
                      ? f === "all" ? "bg-indigo-500 text-white border-indigo-500" : `${RISK_STYLES[f]?.badge} border-current`
                      : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {f === "all" ? "All" : RISK_STYLES[f]?.text}
                  {f !== "all" && (
                    <span className="ml-1.5 opacity-70">
                      ({contracts.filter((c) => c.risk_level === f).length})
                    </span>
                  )}
                </button>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={() => fetchData(true)} disabled={loading}>
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              <span className="ml-1.5">Refresh</span>
            </Button>
          </div>

          {/* Table */}
          {loading ? (
            <div className="flex items-center justify-center py-20 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading…
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 bg-white border border-slate-200 rounded-xl">
              <PieChart className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-400 text-sm">No contracts match this filter.</p>
            </div>
          ) : (
            <Card className="border-slate-200">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-slate-100">
                      <tr className="text-[11px] uppercase tracking-wide text-slate-400">
                        <th className="px-4 py-3 text-left font-medium">Contract</th>
                        <th className="px-4 py-3 text-left font-medium">Client</th>
                        <th className="px-4 py-3 text-left font-medium">Period</th>
                        <th className="px-4 py-3 text-right font-medium">Allocated</th>
                        <th className="px-4 py-3 text-right font-medium">Used</th>
                        <th className="px-4 py-3 text-right font-medium">Remaining</th>
                        <th className="px-4 py-3 text-left font-medium w-40">Usage</th>
                        <th className="px-4 py-3 text-center font-medium">Risk</th>
                        <th className="px-4 py-3 text-left font-medium">Renewal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {filtered.map((row) => {
                        const rs = RISK_STYLES[row.risk_level] ?? RISK_STYLES.good;
                        return (
                          <tr key={row.contract_id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium text-slate-800">{row.contract_name}</td>
                            <td className="px-4 py-3 text-slate-500">{row.client_name}</td>
                            <td className="px-4 py-3 text-slate-500 text-xs">{row.period_label}</td>
                            <td className="px-4 py-3 text-right text-slate-700">{row.allocated_credits.toLocaleString()}</td>
                            <td className="px-4 py-3 text-right text-slate-700">{row.used_credits.toLocaleString()}</td>
                            <td className="px-4 py-3 text-right font-medium text-slate-800">{row.remaining_credits.toLocaleString()}</td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all ${rs.bar}`}
                                    style={{ width: `${Math.min(row.usage_rate, 100)}%` }}
                                  />
                                </div>
                                <span className="text-xs font-semibold text-slate-600 w-10 text-right">{row.usage_rate}%</span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${rs.badge}`}>
                                {rs.text}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-400">
                              {row.renewal_due_date
                                ? new Date(row.renewal_due_date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
                                : "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
  );
}
