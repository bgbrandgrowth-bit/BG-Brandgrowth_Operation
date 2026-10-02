"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Database,
  Link2,
  ShieldCheck,
  Info,
} from "lucide-react";

interface AlertItem {
  type: string;
  severity: "critical" | "warning" | "info";
  message: string;
  detail?: string;
}

interface ReadinessItem {
  key: string;
  label: string;
  ready: boolean;
}

interface MissingDataResponse {
  schema_checks: AlertItem[];
  data_quality: AlertItem[];
  relationship_integrity: AlertItem[];
  readiness: ReadinessItem[];
  summary: {
    total_alerts: number;
    critical_count: number;
    warning_count: number;
    info_count: number;
    readiness_score: number;
  };
}

const SEVERITY_STYLES: Record<string, { icon: React.ReactNode; bg: string; border: string; text: string }> = {
  critical: {
    icon: <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />,
    bg: "bg-red-50",
    border: "border-red-200",
    text: "text-red-800",
  },
  warning: {
    icon: <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />,
    bg: "bg-amber-50",
    border: "border-amber-200",
    text: "text-amber-800",
  },
  info: {
    icon: <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />,
    bg: "bg-blue-50",
    border: "border-blue-200",
    text: "text-blue-800",
  },
};

function AlertGroup({ title, icon, alerts }: { title: string; icon: React.ReactNode; alerts: AlertItem[] }) {
  if (alerts.length === 0) {
    return (
      <Card className="border-slate-200">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">{icon} {title}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 text-emerald-600 text-sm">
            <CheckCircle2 className="w-4 h-4" /> All checks passed
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-slate-200">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          {icon}
          {title}
          <span className="ml-auto text-[11px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
            {alerts.length}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {alerts.map((alert, i) => {
          const style = SEVERITY_STYLES[alert.severity] ?? SEVERITY_STYLES.info;
          return (
            <div key={i} className={`flex items-start gap-2.5 p-3 rounded-lg border ${style.bg} ${style.border}`}>
              {style.icon}
              <div>
                <p className={`text-sm font-medium ${style.text}`}>{alert.message}</p>
                {alert.detail && <p className={`text-xs mt-0.5 ${style.text} opacity-75`}>{alert.detail}</p>}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export default function MissingDataAlertsPage() {
  const [data, setData] = useState<MissingDataResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function normalizeData(payload: any): MissingDataResponse {
    if (payload?.schema_checks || payload?.data_quality || payload?.relationship_integrity) {
      return {
        schema_checks: payload.schema_checks ?? [],
        data_quality: payload.data_quality ?? [],
        relationship_integrity: payload.relationship_integrity ?? [],
        readiness: payload.readiness ?? [],
        summary: payload.summary ?? {
          total_alerts: 0,
          critical_count: 0,
          warning_count: 0,
          info_count: 0,
          readiness_score: 0,
        },
      };
    }

    const alerts = Array.isArray(payload?.alerts) ? payload.alerts : [];
    return {
      schema_checks: alerts.filter((item: any) => item.type === "schema") as AlertItem[],
      data_quality: alerts.filter((item: any) => item.type === "data") as AlertItem[],
      relationship_integrity: alerts.filter((item: any) => item.type === "relationship") as AlertItem[],
      readiness: Object.entries(payload?.readiness ?? {}).map(([key, ready]) => ({ key, label: key.replace(/_/g, " "), ready: Boolean(ready) })),
      summary: {
        total_alerts: payload?.total_alerts ?? alerts.length,
        critical_count: payload?.critical_alerts ?? 0,
        warning_count: payload?.warning_alerts ?? 0,
        info_count: payload?.info_alerts ?? 0,
        readiness_score: payload?.readiness_score ?? 0,
      },
    };
  }

  async function fetchData() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.request<{ data: MissingDataResponse }>(`/reports/missing-data-alerts`);
      setData(normalizeData(res.data));
    } catch {
      setError("Failed to run data checks.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { fetchData(); }, []);

  const summary = data?.summary;

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div>
          <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Missing Data Alerts</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
            Schema completeness, data quality, relationship integrity & report readiness checks
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={fetchData} disabled={loading} className="h-7 px-2.5 text-xs gap-1.5 border-border/60">
          {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
          Re-run Checks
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
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {[
              { label: "Total Alerts", value: summary.total_alerts, sub: "Detected", color: "text-foreground" },
              { label: "Critical", value: summary.critical_count, sub: "Urgent fix", color: summary.critical_count > 0 ? "text-red-600 font-bold" : "text-muted-foreground" },
              { label: "Warnings", value: summary.warning_count, sub: "Review", color: summary.warning_count > 0 ? "text-amber-600 font-bold" : "text-muted-foreground" },
              { label: "Info", value: summary.info_count, sub: "Advisory", color: "text-blue-600 font-bold" },
              { label: "Readiness", value: `${summary.readiness_score}%`, sub: "System Score", color: summary.readiness_score >= 80 ? "text-emerald-600 font-bold" : "text-amber-600 font-bold" },
            ].map((s) => (
              <div key={s.label} className="flex items-center justify-between px-3 py-2 rounded-lg border bg-card border-border/60 shadow-2xs">
                <div className="flex flex-col leading-none">
                  <span className={cn("text-sm font-bold tabular-nums", s.color)}>{s.value}</span>
                  <span className="text-[9.5px] text-muted-foreground uppercase font-semibold mt-1">{s.label}</span>
                </div>
                <span className="text-[9.5px] text-muted-foreground/60 border-l pl-2 border-border/40 text-right">{s.sub}</span>
              </div>
            ))}
          </div>
        )}

          {loading ? (
            <div className="flex items-center justify-center py-20 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mr-2" /> Running checks…
            </div>
          ) : data ? (
            <>
              <AlertGroup
                title="Schema Checks"
                icon={<Database className="w-4 h-4 text-indigo-500" />}
                alerts={data.schema_checks}
              />
              <AlertGroup
                title="Data Quality"
                icon={<AlertTriangle className="w-4 h-4 text-amber-500" />}
                alerts={data.data_quality}
              />
              <AlertGroup
                title="Relationship Integrity"
                icon={<Link2 className="w-4 h-4 text-violet-500" />}
                alerts={data.relationship_integrity}
              />

              {/* Readiness checklist */}
              <Card className="border-slate-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-500" />
                    Report Readiness Checklist
                    <span className="ml-auto text-[11px] font-semibold text-slate-500">
                      {data.readiness.filter((r) => r.ready).length} / {data.readiness.length} ready
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {data.readiness.map((item) => (
                    <div key={item.key} className="flex items-center gap-3 py-1.5 border-b border-slate-50 last:border-0">
                      {item.ready ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                      )}
                      <span className={`text-sm ${item.ready ? "text-slate-700" : "text-slate-500"}`}>{item.label}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </>
          ) : !error ? (
            <div className="text-center py-16 bg-white border border-slate-200 rounded-xl">
              <ShieldCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-400 text-sm">Click Re-run Checks to analyze the system.</p>
              <Button className="mt-4" onClick={fetchData} disabled={loading}>
                Run Checks
              </Button>
            </div>
          ) : null}
      </div>
    </div>
  );
}
