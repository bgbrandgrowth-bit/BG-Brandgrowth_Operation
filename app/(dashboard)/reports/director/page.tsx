"use client";

import { useEffect, useState, useCallback, useTransition } from "react";
import { apiClient } from "@/lib/api-client";
import { getPageCache, setPageCache, isPageCacheFresh, PAGE_KEYS, REPORT_CACHE_TTL_MS } from "@/lib/page-cache";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Send,
  ThumbsUp,
  TrendingUp,
  DollarSign,
  Users,
  Briefcase,
  CheckCircle2,
} from "lucide-react";

interface KpiSnapshot {
  active_clients: number;
  active_contracts: number;
  new_contracts: number;
  deliverables_done: number;
  tasks_completed: number;
  revenue: number;
  expenses: number;
  payroll: number;
  outstanding_invoices: number;
  gross_margin_estimate: number;
}

interface DirectorReport {
  id?: number;
  month: number;
  year: number;
  status: string;
  kpi_snapshot_json: KpiSnapshot | null;
  executive_summary?: string;
  operations_summary?: string;
  financial_highlight?: string;
  people_highlight?: string;
  strategic_notes?: string;
  risks_and_opportunities?: string;
  approved_at?: string;
}

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
];

function fmtCurrency(n: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

const STATUS_BADGE: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft:    { label: "Draft",    variant: "secondary" },
  submitted:{ label: "Submitted",variant: "default" },
  approved: { label: "Approved", variant: "default" },
};

export default function DirectorReportPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  // Cache key is period-specific so switching months never shows stale data
  const cacheKey = `${PAGE_KEYS.REPORT_DIRECTOR}_${year}_${month}`
  const _cache = getPageCache<DirectorReport>(cacheKey)

  const [report, setReport] = useState<DirectorReport | null>(_cache);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, startRefresh] = useTransition();
  const [form, setForm] = useState({
    executive_summary: _cache?.executive_summary ?? "",
    operations_summary: _cache?.operations_summary ?? "",
    financial_highlight: _cache?.financial_highlight ?? "",
    people_highlight: _cache?.people_highlight ?? "",
    strategic_notes: _cache?.strategic_notes ?? "",
    risks_and_opportunities: _cache?.risks_and_opportunities ?? "",
  });

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const key = `${PAGE_KEYS.REPORT_DIRECTOR}_${year}_${month}`
      const data = await apiClient.request<{ data: DirectorReport[] }>(
        `/reports/director?month=${month}&year=${year}`
      );
      const found = data.data?.[0] ?? null;
      setReport(found);
      if (found) {
        setPageCache(key, found); // warm cache for this period
        setForm({
          executive_summary: found.executive_summary ?? "",
          operations_summary: found.operations_summary ?? "",
          financial_highlight: found.financial_highlight ?? "",
          people_highlight: found.people_highlight ?? "",
          strategic_notes: found.strategic_notes ?? "",
          risks_and_opportunities: found.risks_and_opportunities ?? "",
        });
      }
    } catch {
      setError("Failed to load report.");
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    const key = `${PAGE_KEYS.REPORT_DIRECTOR}_${year}_${month}`
    if (isPageCacheFresh(key, REPORT_CACHE_TTL_MS)) {
      return; // cache hit — skip fetch
    }
    fetchReport();
  }, [fetchReport, month, year]);

  const handleRefresh = () => startRefresh(() => { fetchReport(); });

  function shiftMonth(delta: number) {
    let m = month + delta;
    let y = year;
    if (m > 12) { m = 1; y++; }
    if (m < 1) { m = 12; y--; }
    setMonth(m);
    setYear(y);
    setReport(null);
    setError(null);
  }

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    try {
      const data = await apiClient.request<{ data: DirectorReport }>(
        `/reports/director/generate`,
        { method: "POST", body: JSON.stringify({ month, year }) }
      );
      setReport(data.data);
    } catch {
      setError("Failed to generate.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleSave() {
    if (!report?.id) return;
    setSaving(true);
    try {
      const data = await apiClient.request<{ data: DirectorReport }>(
        `/reports/director/${report.id}`,
        { method: "PUT", body: JSON.stringify(form) }
      );
      setReport((r) => r ? { ...r, ...data.data } : null);
    } catch {
      setError("Failed to save.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit() {
    if (!report?.id) return;
    setSubmitting(true);
    try {
      const data = await apiClient.request<{ data: DirectorReport }>(
        `/reports/director/${report.id}/submit`,
        { method: "POST" }
      );
      setReport((r) => r ? { ...r, ...data.data } : null);
    } catch {
      setError("Failed to submit.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApprove() {
    if (!report?.id) return;
    setApproving(true);
    try {
      const data = await apiClient.request<{ data: DirectorReport }>(
        `/reports/director/${report.id}/approve`,
        { method: "POST" }
      );
      setReport((r) => r ? { ...r, ...data.data } : null);
    } catch {
      setError("Failed to approve.");
    } finally {
      setApproving(false);
    }
  }

  const statusInfo = report ? STATUS_BADGE[report.status] ?? { label: report.status, variant: "secondary" as const } : null;
  const kpi = report?.kpi_snapshot_json;

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div>
          <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Director Monthly Report</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
            Top-level KPI snapshot and executive narrative for leadership review
          </p>
        </div>

        {/* Month navigator */}
        <div className="flex items-center gap-2 bg-card border border-border/60 rounded-lg px-2.5 py-1 shadow-2xs">
          <Button variant="ghost" size="sm" onClick={() => shiftMonth(-1)} className="h-7 px-2 text-xs">
            <ChevronLeft className="w-3.5 h-3.5 mr-0.5" /> Prev
          </Button>
          <div className="text-center px-2 border-x border-border/40">
            <p className="font-bold text-foreground text-xs leading-none">{MONTHS[month - 1]} {year}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => shiftMonth(1)} className="h-7 px-2 text-xs">
            Next <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
          </Button>
        </div>
      </div>

      <div className="space-y-3">

          {error && (
            <div className="flex items-center gap-2 text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-20 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading…
            </div>
          ) : !report ? (
            <div className="text-center py-16 bg-white border border-slate-200 rounded-xl">
              <TrendingUp className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500 mb-4">No director report for {MONTHS[month - 1]} {year}.</p>
              <Button onClick={handleGenerate} disabled={generating}>
                {generating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
                Generate Report
              </Button>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-3">
                  {statusInfo && <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>}
                  {report.approved_at && (
                    <span className="text-xs text-slate-400">Approved {new Date(report.approved_at).toLocaleDateString("en-GB")}</span>
                  )}
                </div>
                <Button variant="outline" size="sm" onClick={handleGenerate} disabled={generating}>
                  {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  <span className="ml-1.5">Regenerate KPIs</span>
                </Button>
              </div>

              {/* KPI snapshot */}
              {kpi && (
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
                  {[
                    { label: "Active Clients", value: kpi.active_clients, icon: <Users className="w-4 h-4 text-indigo-500" />, isCurrency: false },
                    { label: "Active Contracts", value: kpi.active_contracts, icon: <Briefcase className="w-4 h-4 text-violet-500" />, isCurrency: false },
                    { label: "New Contracts", value: kpi.new_contracts, icon: <Briefcase className="w-4 h-4 text-blue-500" />, isCurrency: false },
                    { label: "Tasks Completed", value: kpi.tasks_completed, icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />, isCurrency: false },
                    { label: "Deliverables Done", value: kpi.deliverables_done, icon: <CheckCircle2 className="w-4 h-4 text-teal-500" />, isCurrency: false },
                    { label: "Revenue", value: kpi.revenue, icon: <DollarSign className="w-4 h-4 text-emerald-600" />, isCurrency: true },
                    { label: "Expenses", value: kpi.expenses, icon: <DollarSign className="w-4 h-4 text-red-500" />, isCurrency: true },
                    { label: "Payroll", value: kpi.payroll, icon: <DollarSign className="w-4 h-4 text-amber-500" />, isCurrency: true },
                    { label: "Outstanding", value: kpi.outstanding_invoices, icon: <DollarSign className="w-4 h-4 text-orange-500" />, isCurrency: true },
                    { label: "Gross Margin %", value: kpi.gross_margin_estimate, icon: <TrendingUp className="w-4 h-4 text-sky-500" />, isCurrency: false, suffix: "%" },
                  ].map((k) => (
                    <Card key={k.label} className="border-slate-200">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-1.5 mb-1">{k.icon}<span className="text-[10px] text-slate-400 font-medium">{k.label}</span></div>
                        <p className="text-lg font-bold text-slate-800">
                          {k.isCurrency ? fmtCurrency(k.value) : `${k.value}${k.suffix ?? ""}`}
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              {/* Narrative sections */}
              <Card className="border-slate-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Executive Narrative</CardTitle>
                  <CardDescription>Provide strategic commentary for each section of the director report.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {([
                    { key: "executive_summary",       label: "Executive Summary" },
                    { key: "operations_summary",      label: "Operations Summary" },
                    { key: "financial_highlight",     label: "Financial Highlights" },
                    { key: "people_highlight",        label: "People & Team Highlights" },
                    { key: "strategic_notes",         label: "Strategic Notes" },
                    { key: "risks_and_opportunities", label: "Risks & Opportunities" },
                  ] as const).map(({ key, label }) => (
                    <div key={key}>
                      <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
                      <textarea
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-400 disabled:bg-slate-50 disabled:text-slate-400"
                        rows={3}
                        value={form[key]}
                        disabled={report.status === "approved"}
                        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                      />
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Actions */}
              <div className="flex flex-wrap gap-3 pt-2">
                {report.status === "draft" && (
                  <>
                    <Button onClick={handleSave} disabled={saving} variant="outline">
                      {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                      Save Draft
                    </Button>
                    <Button onClick={handleSubmit} disabled={submitting}>
                      {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                      Submit for Review
                    </Button>
                  </>
                )}
                {report.status === "submitted" && (
                  <Button onClick={handleApprove} disabled={approving} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                    {approving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ThumbsUp className="w-4 h-4 mr-2" />}
                    Approve Report
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
  );
}
