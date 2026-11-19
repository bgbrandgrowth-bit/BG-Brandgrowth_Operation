"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import ExcelJS from "exceljs";
import { useSearchParams } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
  TrendingUp,
  Calendar,
  Send,
  ThumbsUp,
  ThumbsDown,
  ClipboardList,
  BarChart3,
  FileText,
  CheckCheck,
  Target,
  Printer,
  Users,
  XCircle,
  Minus,
  Layers,
  Download,
  ChevronDown,
} from "lucide-react";
import { generateWeeklyReportPptx } from "@/lib/weekly-report-pptx";
import { TaskIdBadge, formatTaskId } from "@/components/work/TaskIdBadge";

// ─── Types ─────────────────────────────────────────────────────────────────────

interface AutoSummary {
  assigned_tasks?: unknown;
  completed_tasks?: unknown;
  completion_rate?: unknown;
  overdue_tasks?: unknown;
  on_time_completed?: unknown;
  on_time_rate?: unknown;
  deliverables_touched?: unknown;
  time_logged_minutes?: unknown;
  attendance_days?: unknown;
}

interface WeeklyStaffReport {
  id?: number;
  user_id: number;
  auto_summary_json?: AutoSummary | null;
  user?: { id: number; name: string };
  department?: { id: number; name: string };
  week_start: string;
  week_end: string;
  status: string;
  what_happened?: string;
  what_went_well?: string;
  what_went_wrong?: string;
  why_it_went_wrong?: string;
  root_cause_category?: string;
  support_needed?: string;
  next_week_plan?: string;
  rejection_reason?: string;
}

// ─── Constants ─────────────────────────────────────────────────────────────────

const ROOT_CAUSE_OPTIONS = [
  { value: "", label: "— None —" },
  { value: "poor_planning", label: "Poor Planning" },
  { value: "wrong_estimation", label: "Wrong Estimation" },
  { value: "over_capacity", label: "Over Capacity" },
  { value: "waiting_for_approval", label: "Waiting for Approval" },
  { value: "waiting_for_client_feedback", label: "Waiting for Client Feedback" },
  { value: "missing_assets", label: "Missing Assets" },
  { value: "missing_information", label: "Missing Information" },
  { value: "dependency_on_other_staff", label: "Dependency on Other Staff" },
  { value: "skill_gap", label: "Skill Gap" },
  { value: "technical_issue", label: "Technical Issue" },
  { value: "priority_conflict", label: "Priority Conflict" },
  { value: "scope_change", label: "Scope Change" },
  { value: "attendance_issue", label: "Attendance Issue" },
  { value: "communication_issue", label: "Communication Issue" },
  { value: "client_side_delay", label: "Client Side Delay" },
  { value: "internal_delay", label: "Internal Delay" },
];

const STATUS_LABEL: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft:     { label: "Draft",     variant: "secondary" },
  submitted: { label: "Submitted", variant: "default" },
  approved:  { label: "Approved",  variant: "default" },
  rejected:  { label: "Rejected",  variant: "destructive" },
};

const PRIORITY_BADGE: Record<string, string> = {
  critical: "bg-red-100 text-red-700",
  high:     "bg-orange-100 text-orange-700",
  medium:   "bg-yellow-100 text-yellow-700",
  low:      "bg-slate-100 text-slate-600",
};

interface StaffTask {
  id: number | string;
  task_code?: string;
  formatted_id?: string;
  raw_id?: number;
  title: string;
  status: string;
  type?: string;
  priority?: string;
  due_date?: string;
  completed_at?: string;
  estimated_minutes?: number;
  is_on_time?: boolean | null;
  deliverable_title?: string;
  contract_title?: string;
  client_company?: string;
}

function getTaskStatusDisplay(task: StaffTask) {
  const done = ["done", "completed"].includes(task.status);
  const cancelled = task.status === "cancelled";
  const inProgress = ["in_progress", "in-progress", "review"].includes(task.status);

  if (cancelled) return { icon: <XCircle className="w-4 h-4 text-slate-400" />, label: "Cancelled", cls: "text-slate-400" };
  if (done && task.is_on_time === true) return { icon: <CheckCheck className="w-4 h-4 text-emerald-600" />, label: "On Time", cls: "text-emerald-700 font-semibold" };
  if (done && task.is_on_time === false) return { icon: <AlertTriangle className="w-4 h-4 text-amber-500" />, label: "Late", cls: "text-amber-700 font-semibold" };
  if (done) return { icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />, label: "Done", cls: "text-emerald-700" };
  if (inProgress) return { icon: <Clock className="w-4 h-4 text-blue-500" />, label: "In Progress", cls: "text-blue-700" };
  return { icon: <Minus className="w-4 h-4 text-slate-400" />, label: "Pending", cls: "text-slate-500" };
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

/** Safe numeric coercion — handles undefined, null, NaN, "undefined", "NaN" strings */
function safeNum(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function fmtMins(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDisplay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function progressColor(val: number): string {
  if (val >= 80) return "bg-emerald-500";
  if (val >= 60) return "bg-blue-500";
  if (val >= 40) return "bg-amber-500";
  return "bg-red-500";
}

// ─── Sub-components ─────────────────────────────────────────────────────────────

function KpiCard({
  label, value, sub, icon, progress, progressColor: pColor,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
  progress?: number;
  progressColor?: string;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-2 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</span>
        <span className="text-slate-400">{icon}</span>
      </div>
      <p className="text-2xl font-bold text-slate-800 leading-none">{value}</p>
      {sub && <p className="text-xs text-slate-400">{sub}</p>}
      {progress !== undefined && (
        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1">
          <div
            className={`h-full rounded-full transition-all ${pColor ?? "bg-indigo-500"}`}
            style={{ width: `${Math.min(progress, 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}

function SectionHeading({ icon, title, subtitle }: { icon: React.ReactNode; title: string; subtitle?: string }) {
  return (
    <div className="flex items-start gap-3 mb-4">
      <div className="w-8 h-8 bg-indigo-50 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
        <span className="text-indigo-600">{icon}</span>
      </div>
      <div>
        <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide">{title}</h2>
        {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

function WeeklyStaffReportContent() {
  const searchParams = useSearchParams();
  const userIdParam = searchParams ? searchParams.get("user_id") : null;

  const [weekStart, setWeekStart] = useState<string>(() => formatDate(getMonday(new Date())));
  const [report, setReport] = useState<WeeklyStaffReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [approving, setApproving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportingPptx, setExportingPptx] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectInput, setShowRejectInput] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "tasks" | "deliverables" | "commentary">("overview");
  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [deliverables, setDeliverables] = useState<any[]>([]);
  const [deliverablesLoading, setDeliverablesLoading] = useState(false);
  const [form, setForm] = useState({
    what_happened: "",
    what_went_well: "",
    what_went_wrong: "",
    why_it_went_wrong: "",
    root_cause_category: "",
    support_needed: "",
    next_week_plan: "",
  });

  const weekEnd = formatDate(new Date(new Date(weekStart).getTime() + 6 * 86400000));

  const normalizePayload = useCallback((payload: any): WeeklyStaffReport | null => {
    if (!payload) return null;
    if (Array.isArray(payload)) return payload[0] ?? null;
    if (payload.data && Array.isArray(payload.data)) return payload.data[0] ?? null;
    if (payload.data?.data && Array.isArray(payload.data.data)) return payload.data.data[0] ?? null;
    if (payload.data && typeof payload.data === "object" && !Array.isArray(payload.data)) {
      if (payload.data.data && typeof payload.data.data === "object" && !Array.isArray(payload.data.data)) {
        return payload.data.data as WeeklyStaffReport;
      }
      return payload.data as WeeklyStaffReport;
    }
    if (payload.id || payload.week_start || payload.auto_summary_json || payload.what_happened !== undefined) {
      return payload as WeeklyStaffReport;
    }
    return null;
  }, []);

  const applyReport = useCallback((found: WeeklyStaffReport) => {
    setReport(found);
    setForm({
      what_happened:      found.what_happened ?? "",
      what_went_well:     found.what_went_well ?? "",
      what_went_wrong:    found.what_went_wrong ?? "",
      why_it_went_wrong:  found.why_it_went_wrong ?? "",
      root_cause_category: found.root_cause_category ?? "",
      support_needed:     found.support_needed ?? "",
      next_week_plan:     found.next_week_plan ?? "",
    });
  }, []);

  const fetchTasks = useCallback(async () => {
    setTasksLoading(true);
    try {
      const targetUserId = report?.user_id || (userIdParam ? Number(userIdParam) : null);
      const userIdParamStr = targetUserId ? `&user_id=${targetUserId}` : "";
      const data = await apiClient.request<any>(
        `/reports/weekly-staff/tasks?week_start=${weekStart}${userIdParamStr}`
      );
      const list = Array.isArray(data?.data) ? data.data : [];
      setTasks(list);
    } catch {
      setTasks([]);
    } finally {
      setTasksLoading(false);
    }
  }, [weekStart, weekEnd, report?.user_id, userIdParam]);

  const fetchDeliverables = useCallback(async () => {
    setDeliverablesLoading(true);
    try {
      const targetUserId = report?.user_id || (userIdParam ? Number(userIdParam) : null);
      const userIdParamStr = targetUserId ? `&user_id=${targetUserId}` : "";
      const data = await apiClient.request<any>(
        `/reports/weekly-staff/deliverables?week_start=${weekStart}${userIdParamStr}`
      );
      const list = Array.isArray(data?.data) ? data.data : [];
      const scopedList = list.filter((d: any) => {
        if (!d.due_date) return false;
        const dDate = d.due_date.slice(0, 10);
        return dDate >= weekStart && dDate <= weekEnd;
      });
      setDeliverables(scopedList);
    } catch {
      setDeliverables([]);
    } finally {
      setDeliverablesLoading(false);
    }
  }, [weekStart, weekEnd, report?.user_id, userIdParam]);

  const handleGenerate = useCallback(async () => {
    setGenerating(true);
    setError(null);
    try {
      const body: any = { week_start: weekStart };
      if (userIdParam) {
        body.user_id = Number(userIdParam);
      }
      const data = await apiClient.request<any>(
        `/reports/weekly-staff/generate`,
        { method: "POST", body: JSON.stringify(body) }
      );
      if (data?.success === false) throw new Error(data?.message || "Failed to generate report.");
      const generated = normalizePayload(data);
      if (!generated) throw new Error("No report returned");
      applyReport(generated);
      await Promise.all([fetchTasks(), fetchDeliverables()]);
    } catch (err: any) {
      setError(err?.message || "Failed to generate report.");
    } finally {
      setGenerating(false);
    }
  }, [weekStart, normalizePayload, applyReport, fetchTasks, fetchDeliverables, userIdParam]);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const uId = userIdParam ? `&user_id=${userIdParam}` : "";
      const data = await apiClient.request<any>(`/reports/weekly-staff?week_start=${weekStart}${uId}`);
      if (data?.success === false) throw new Error(data?.message || "Failed to load report.");
      const found = normalizePayload(data);
      if (found) {
        applyReport(found);
      } else {
        await handleGenerate();
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load report.");
    } finally {
      setLoading(false);
    }
  }, [weekStart, normalizePayload, applyReport, handleGenerate, userIdParam]);

  useEffect(() => {
    fetchReport();
    fetchTasks();
    fetchDeliverables();
  }, [fetchReport, fetchTasks, fetchDeliverables]);

  function shiftWeek(delta: number) {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + delta * 7);
    setWeekStart(formatDate(d));
    setReport(null);
    setTasks([]);
    setDeliverables([]);
    setError(null);
    setActiveTab("overview");
  }

  async function handleSave() {
    if (!report?.id) return;
    setSaving(true);
    try {
      const data = await apiClient.request<any>(
        `/reports/weekly-staff/${report.id}`,
        { method: "PATCH", body: JSON.stringify(form) }
      );
      const updated = normalizePayload(data);
      if (updated) applyReport(updated);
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
      await apiClient.request<any>(
        `/reports/weekly-staff/${report.id}`,
        { method: "PATCH", body: JSON.stringify(form) }
      );
      const data = await apiClient.request<any>(
        `/reports/weekly-staff/${report.id}/submit`,
        { method: "POST", body: JSON.stringify(form) }
      );
      const updated = normalizePayload(data);
      if (updated) applyReport(updated);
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
      const data = await apiClient.request<any>(
        `/reports/weekly-staff/${report.id}/approve`,
        { method: "POST" }
      );
      const updated = normalizePayload(data);
      if (updated) applyReport(updated);
    } catch {
      setError("Failed to approve.");
    } finally {
      setApproving(false);
    }
  }

  async function handleReject() {
    if (!report?.id) return;
    setRejecting(true);
    try {
      const data = await apiClient.request<any>(
        `/reports/weekly-staff/${report.id}/reject`,
        { method: "POST", body: JSON.stringify({ rejection_reason: rejectReason }) }
      );
      const updated = normalizePayload(data);
      if (updated) applyReport(updated);
      setShowRejectInput(false);
      setRejectReason("");
    } catch {
      setError("Failed to reject.");
    } finally {
      setRejecting(false);
    }
  }

  const handleExportPptx = async () => {
    try {
      setExportingPptx(true);
      setExportMenuOpen(false);

      await generateWeeklyReportPptx({
        staffName: report?.user?.name || "Staff Member",
        departmentName: report?.department?.name || "Production",
        weekStart,
        weekEnd,
        status: report?.status || "Draft",
        kpis: {
          assignedTasks: kpiAssigned,
          completedTasks: kpiCompleted,
          completionRate: kpiCompletion,
          overdueTasks: kpiOverdue,
          onTimeRate: kpiOnTime,
          deliverablesTouched: kpiDeliverables,
          timeLoggedMinutes: kpiTimeLogged,
          attendanceDays: kpiAttendance,
        },
        tasks,
        deliverables,
        commentary: {
          whatHappened: form.what_happened,
          whatWentWell: form.what_went_well,
          whatWentWrong: form.what_went_wrong,
          whyItWentWrong: form.why_it_went_wrong,
          rootCauseCategory: form.root_cause_category,
          supportNeeded: form.support_needed,
          nextWeekPlan: form.next_week_plan,
        },
      });
    } catch (err: any) {
      console.error("PPTX Generation Error:", err);
      alert("Unable to generate PowerPoint report. Please try again.");
    } finally {
      setExportingPptx(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      setExporting(true);
      const workbook = new ExcelJS.Workbook();
      workbook.creator = "BG Operation System";
      workbook.created = new Date();

      // Primary Sheet: Weekly Staff Report
      const ws = workbook.addWorksheet("Weekly Staff Report", {
        views: [{ showGridLines: true }]
      });

      // Set explicit column widths matching design
      ws.columns = [
        { key: "colA", width: 28 }, // # / Metric / Field
        { key: "colB", width: 48 }, // Task Name / Value / Content
        { key: "colC", width: 32 }, // Deliverable Name
        { key: "colD", width: 24 }, // Client Company
        { key: "colE", width: 16 }, // Priority
        { key: "colF", width: 16 }, // Due Date
        { key: "colG", width: 16 }, // Completed At
        { key: "colH", width: 16 }, // Result
      ];

      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FFCBD5E1" } },
        left: { style: "thin", color: { argb: "FFCBD5E1" } },
        bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
        right: { style: "thin", color: { argb: "FFCBD5E1" } },
      };

      const headerFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF4338CA" }, // Solid Indigo (#4338CA)
      };

      const subHeaderFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF1F5F9" }, // Slate 100 (#F1F5F9)
      };

      // ── 1. BANNER METADATA (Rows 1–3) ───────────────────────────────────
      ws.mergeCells("A1:H1");
      const r1 = ws.getCell("A1");
      r1.value = "WEEKLY PERFORMANCE REPORT";
      r1.font = { name: "Calibri", size: 16, bold: true, color: { argb: "FF1E3A8A" } };
      r1.alignment = { vertical: "middle", horizontal: "left" };
      ws.getRow(1).height = 30;

      const staffNameVal = report?.user?.name ?? "—";
      const periodVal = `${formatDisplay(weekStart)} — ${formatDisplay(weekEnd)}`;
      const deptVal = report?.department?.name ?? "—";
      const statusVal = String(report?.status ?? "DRAFT").toUpperCase();

      ws.getCell("A2").value = `User: ${staffNameVal}`;
      ws.getCell("A2").font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF334155" } };

      ws.getCell("D2").value = `Period: ${periodVal}`;
      ws.getCell("D2").font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF334155" } };

      ws.getCell("A3").value = `Department: ${deptVal}`;
      ws.getCell("A3").font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF334155" } };

      ws.getCell("D3").value = `Status: ${statusVal}`;
      ws.getCell("D3").font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF334155" } };

      ws.getRow(2).height = 19;
      ws.getRow(3).height = 19;

      // Outer green framing border around A1:H3 box
      for (let r = 1; r <= 3; r++) {
        for (let c = 1; c <= 8; c++) {
          const cell = ws.getCell(r, c);
          cell.border = {
            top: r === 1 ? { style: "medium", color: { argb: "FF16A34A" } } : undefined,
            bottom: r === 3 ? { style: "medium", color: { argb: "FF16A34A" } } : undefined,
            left: c === 1 ? { style: "medium", color: { argb: "FF16A34A" } } : undefined,
            right: c === 8 ? { style: "medium", color: { argb: "FF16A34A" } } : undefined,
          };
        }
      }

      let currRow = 4;

      // ── 2. KEY PERFORMANCE INDICATORS (Section 1) ───────────────────────
      ws.mergeCells(`A${currRow}:B${currRow}`);
      const sec1Header = ws.getCell(`A${currRow}`);
      sec1Header.value = "KEY PERFORMANCE INDICATORS";
      sec1Header.fill = headerFill;
      sec1Header.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      sec1Header.alignment = { vertical: "middle", horizontal: "left" };
      ws.getRow(currRow).height = 24;
      currRow++;

      const kpiH1 = ws.getCell(`A${currRow}`);
      const kpiH2 = ws.getCell(`B${currRow}`);
      kpiH1.value = "Metric";
      kpiH2.value = "Value";
      [kpiH1, kpiH2].forEach(c => {
        c.fill = subHeaderFill;
        c.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF1E293B" } };
        c.border = thinBorder;
      });
      kpiH2.alignment = { horizontal: "center" };
      ws.getRow(currRow).height = 20;
      currRow++;

      const kpiList = [
        { label: "Tasks Assigned", val: kpiAssigned },
        { label: "Tasks Completed", val: kpiCompleted },
        { label: "Completion Rate", val: `${kpiCompletion}%` },
        { label: "On-Time Rate", val: `${kpiOnTime}%` },
        { label: "Overdue Tasks", val: kpiOverdue },
        { label: "Time Logged", val: fmtMins(kpiTimeLogged) },
        { label: "Deliverables Touched", val: kpiDeliverables },
        { label: "Attendance Days", val: kpiAttendance },
      ];

      kpiList.forEach(kpi => {
        const cA = ws.getCell(`A${currRow}`);
        const cB = ws.getCell(`B${currRow}`);
        cA.value = kpi.label;
        cB.value = kpi.val;

        cA.font = { name: "Calibri", size: 10, color: { argb: "FF1E293B" } };
        cB.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };

        cA.border = thinBorder;
        cB.border = thinBorder;

        cB.alignment = { horizontal: "center" };
        ws.getRow(currRow).height = 19;
        currRow++;
      });

      currRow++; // Spacer row

      // ── 3. WEEKLY COMMENTARY (Section 2) ────────────────────────────────
      ws.mergeCells(`A${currRow}:B${currRow}`);
      const sec2Header = ws.getCell(`A${currRow}`);
      sec2Header.value = "WEEKLY COMMENTARY";
      sec2Header.fill = headerFill;
      sec2Header.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      sec2Header.alignment = { vertical: "middle", horizontal: "left" };
      ws.getRow(currRow).height = 24;
      currRow++;

      const comH1 = ws.getCell(`A${currRow}`);
      const comH2 = ws.getCell(`B${currRow}`);
      comH1.value = "Field";
      comH2.value = "Content";
      [comH1, comH2].forEach(c => {
        c.fill = subHeaderFill;
        c.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF1E293B" } };
        c.border = thinBorder;
      });
      ws.getRow(currRow).height = 20;
      currRow++;

      const rootCauseLabel = ROOT_CAUSE_OPTIONS.find(o => o.value === form.root_cause_category)?.label || form.root_cause_category || "—";
      const commentaryList = [
        { field: "What Happened / Accomplished", content: form.what_happened || "—" },
        { field: "What Went Well", content: form.what_went_well || "—" },
        { field: "What Went Wrong", content: form.what_went_wrong || "—" },
        { field: "Why It Went Wrong", content: form.why_it_went_wrong || "—" },
        { field: "Root Cause Category", content: rootCauseLabel },
        { field: "Support Needed", content: form.support_needed || "—" },
        { field: "Next Week's Plan", content: form.next_week_plan || "—" },
      ];

      commentaryList.forEach(item => {
        const cA = ws.getCell(`A${currRow}`);
        const cB = ws.getCell(`B${currRow}`);
        cA.value = item.field;
        cB.value = item.content;

        cA.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF334155" } };
        cB.font = { name: "Calibri", size: 10, color: { argb: "FF1E293B" } };
        cB.alignment = { wrapText: true };

        cA.border = thinBorder;
        cB.border = thinBorder;

        const contentStr = String(item.content);
        ws.getRow(currRow).height = contentStr.length > 60 ? 36 : 20;
        currRow++;
      });

      currRow++; // Spacer row

      // ── 4. TASK ACHIEVEMENT (Section 3) ────────────────────────────────
      ws.mergeCells(`A${currRow}:H${currRow}`);
      const sec3Header = ws.getCell(`A${currRow}`);
      sec3Header.value = "TASK ACHIEVEMENT";
      sec3Header.fill = headerFill;
      sec3Header.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      sec3Header.alignment = { vertical: "middle", horizontal: "left" };
      ws.getRow(currRow).height = 24;
      currRow++;

      const taskCols = [
        { label: "#", key: "A", align: "center" as const },
        { label: "Task Name", key: "B", align: "left" as const },
        { label: "Deliverable Name", key: "C", align: "left" as const },
        { label: "Client Company", key: "D", align: "left" as const },
        { label: "Priority", key: "E", align: "center" as const },
        { label: "Due Date", key: "F", align: "center" as const },
        { label: "Completed At", key: "G", align: "center" as const },
        { label: "Result", key: "H", align: "center" as const },
      ];

      taskCols.forEach(col => {
        const cell = ws.getCell(`${col.key}${currRow}`);
        cell.value = col.label;
        cell.fill = subHeaderFill;
        cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF1E293B" } };
        cell.alignment = { horizontal: col.align, vertical: "middle" };
        cell.border = thinBorder;
      });
      ws.getRow(currRow).height = 22;
      currRow++;

      if (tasks.length === 0) {
        ws.mergeCells(`A${currRow}:H${currRow}`);
        const emptyCell = ws.getCell(`A${currRow}`);
        emptyCell.value = "No tasks recorded for this week";
        emptyCell.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF94A3B8" } };
        emptyCell.alignment = { horizontal: "center" };
        emptyCell.border = thinBorder;
        currRow++;
      } else {
        tasks.forEach((t, i) => {
          const sd = getTaskStatusDisplay(t);

          const cA = ws.getCell(`A${currRow}`);
          const cB = ws.getCell(`B${currRow}`);
          const cC = ws.getCell(`C${currRow}`);
          const cD = ws.getCell(`D${currRow}`);
          const cE = ws.getCell(`E${currRow}`);
          const cF = ws.getCell(`F${currRow}`);
          const cG = ws.getCell(`G${currRow}`);
          const cH = ws.getCell(`H${currRow}`);

          cA.value = i + 1;
          const tid = t.task_code || formatTaskId(t.id);
          cB.value = `[${tid}] ${t.title ?? ""}`;
          cC.value = t.deliverable_title ?? "—";
          cD.value = t.client_company ?? "—";
          cE.value = (t.priority ?? "medium").toLowerCase();
          cF.value = t.due_date ? formatDisplay(t.due_date) : "—";
          cG.value = t.completed_at ? formatDisplay(t.completed_at) : "—";
          cH.value = sd.label;

          cA.alignment = { horizontal: "center" };
          cB.alignment = { horizontal: "left", wrapText: true };
          cC.alignment = { horizontal: "left" };
          cD.alignment = { horizontal: "left" };
          cE.alignment = { horizontal: "center" };
          cF.alignment = { horizontal: "center" };
          cG.alignment = { horizontal: "center" };
          cH.alignment = { horizontal: "center" };

          [cA, cB, cC, cD, cE, cF, cG, cH].forEach(c => {
            c.font = { name: "Calibri", size: 10, color: { argb: "FF1E293B" } };
            c.border = thinBorder;
          });

          // Priority color badges
          const prio = (t.priority ?? "").toLowerCase();
          if (prio === "critical" || prio === "urgent") {
            cE.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF991B1B" } };
            cE.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
          } else if (prio === "high") {
            cE.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFC2410C" } };
            cE.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFEDD5" } };
          } else if (prio === "medium") {
            cE.font = { name: "Calibri", size: 10, color: { argb: "FF854D0E" } };
            cE.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF9C3" } };
          }

          // Result status badges (Green On Time badge matching screenshot)
          if (sd.label === "On Time") {
            cH.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF15803D" } };
            cH.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } };
          } else if (sd.label === "Late") {
            cH.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFB45309" } };
            cH.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
          } else if (sd.label === "Overdue") {
            cH.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFB91C1C" } };
            cH.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
          } else if (sd.label === "Done" || sd.label === "Completed") {
            cH.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF15803D" } };
            cH.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } };
          } else if (sd.label === "In Progress") {
            cH.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF1D4ED8" } };
            cH.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
          } else {
            cH.font = { name: "Calibri", size: 10, color: { argb: "FF64748B" } };
          }

          ws.getRow(currRow).height = (t.title ?? "").length > 40 ? 28 : 20;
          currRow++;
        });
      }

      // 5. DELIVERABLE ACHIEVEMENT SHEET (Tab 2)
      const wsDeliv = workbook.addWorksheet("Deliverable Achievement", {
        views: [{ showGridLines: true }]
      });

      wsDeliv.columns = [
        { key: "colA", width: 8 },  // #
        { key: "colB", width: 18 }, // ID
        { key: "colC", width: 35 }, // Deliverable Name
        { key: "colD", width: 25 }, // Client Company
        { key: "colE", width: 20 }, // Category
        { key: "colF", width: 16 }, // Due Date
        { key: "colG", width: 16 }, // Completed At
        { key: "colH", width: 16 }, // Status
        { key: "colI", width: 16 }, // Completed Late
        { key: "colJ", width: 35 }, // Overdue Reason
      ];

      wsDeliv.mergeCells("A1:J1");
      const dTitle = wsDeliv.getCell("A1");
      dTitle.value = "DELIVERABLE ACHIEVEMENT REPORT";
      dTitle.font = { name: "Calibri", size: 14, bold: true, color: { argb: "FF1E3A8A" } };
      dTitle.alignment = { vertical: "middle", horizontal: "left" };
      wsDeliv.getRow(1).height = 28;

      const delivHeaders = ["#", "Deliverable ID", "Deliverable Name", "Client Company", "Type / Category", "Due Date", "Completed At", "Status", "Completed Late", "Overdue Reason"];
      const dCols = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
      delivHeaders.forEach((h, idx) => {
        const cell = wsDeliv.getCell(`${dCols[idx]}3`);
        cell.value = h;
        cell.fill = headerFill;
        cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
        cell.alignment = { horizontal: idx === 0 || idx >= 5 ? "center" : "left", vertical: "middle" };
        cell.border = thinBorder;
      });
      wsDeliv.getRow(3).height = 22;

      let dRow = 4;
      if (deliverables.length === 0) {
        wsDeliv.mergeCells(`A${dRow}:J${dRow}`);
        const emptyCell = wsDeliv.getCell(`A${dRow}`);
        emptyCell.value = "No deliverables recorded for this week";
        emptyCell.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF94A3B8" } };
        emptyCell.alignment = { horizontal: "center" };
        emptyCell.border = thinBorder;
      } else {
        deliverables.forEach((d, i) => {
          const cA = wsDeliv.getCell(`A${dRow}`);
          const cB = wsDeliv.getCell(`B${dRow}`);
          const cC = wsDeliv.getCell(`C${dRow}`);
          const cD = wsDeliv.getCell(`D${dRow}`);
          const cE = wsDeliv.getCell(`E${dRow}`);
          const cF = wsDeliv.getCell(`F${dRow}`);
          const cG = wsDeliv.getCell(`G${dRow}`);
          const cH = wsDeliv.getCell(`H${dRow}`);
          const cI = wsDeliv.getCell(`I${dRow}`);
          const cJ = wsDeliv.getCell(`J${dRow}`);

          cA.value = i + 1;
          cB.value = `#${d.id}`;
          cC.value = d.name ?? "";
          cD.value = d.client_name ?? "—";
          cE.value = d.type ?? "—";
          cF.value = d.due_date ? formatDisplay(d.due_date) : "—";
          cG.value = d.completed_at ? formatDisplay(d.completed_at) : "—";
          const statusStr = String(d.status ?? "pending").toUpperCase();
          cH.value = statusStr;

          const isLate = Boolean(d.is_completed_late || d.overdue_reason);
          cI.value = isLate ? "YES" : "NO";
          cJ.value = d.overdue_reason ?? "—";

          cA.alignment = { horizontal: "center" };
          cB.alignment = { horizontal: "center" };
          cC.alignment = { horizontal: "left", wrapText: true };
          cD.alignment = { horizontal: "left" };
          cE.alignment = { horizontal: "left" };
          cF.alignment = { horizontal: "center" };
          cG.alignment = { horizontal: "center" };
          cH.alignment = { horizontal: "center" };
          cI.alignment = { horizontal: "center" };
          cJ.alignment = { horizontal: "left", wrapText: true };

          [cA, cB, cC, cD, cE, cF, cG, cH, cI, cJ].forEach(c => {
            c.font = { name: "Calibri", size: 10, color: { argb: "FF1E293B" } };
            c.border = thinBorder;
          });

          if (isLate) {
            cI.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF9A3412" } };
            cI.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFEDD5" } };
          }

          if (statusStr === "COMPLETED" || statusStr === "DONE") {
            cH.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF15803D" } };
            cH.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } };
          } else if (statusStr === "IN_PROGRESS" || statusStr === "IN PROGRESS") {
            cH.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF1D4ED8" } };
            cH.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
          } else if (statusStr === "OVERDUE") {
            cH.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFB91C1C" } };
            cH.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
          }

          wsDeliv.getRow(dRow).height = 20;
          dRow++;
        });
      }

      // Download file
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      const staffName = (report?.user?.name ?? "Staff").replace(/\s+/g, "_");
      anchor.download = `Weekly_Performance_Report_${staffName}_${weekStart}.xlsx`;
      anchor.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export error:", err);
    } finally {
      setExporting(false);
    }
  };

  const summary = report?.auto_summary_json;
  const statusInfo = report ? STATUS_LABEL[report.status] ?? { label: report.status, variant: "secondary" as const } : null;
  const canEdit    = report?.status === "draft";
  const canSubmit  = report?.status === "draft";
  const canApprove = report?.status === "submitted";

  // Safe KPI values — guards against undefined / null / "undefined" / NaN strings
  const kpiAssigned     = safeNum(summary?.assigned_tasks);
  const kpiCompleted    = safeNum(summary?.completed_tasks);
  const kpiCompletion   = safeNum(summary?.completion_rate);
  const kpiOverdue      = safeNum(summary?.overdue_tasks);
  const kpiOnTime       = safeNum(summary?.on_time_rate);
  const kpiTimeLogged   = safeNum(summary?.time_logged_minutes);
  const kpiDeliverables = safeNum(summary?.deliverables_touched);
  const kpiAttendance   = safeNum(summary?.attendance_days);

  const completedTasks = tasks.filter(t => ["done", "completed"].includes(t.status));
  const onTimeTasks = completedTasks.filter(t => t.is_on_time === true);
  const lateTasks = completedTasks.filter(t => t.is_on_time === false);
  const pendingTasks = tasks.filter(t => !["done", "completed", "cancelled"].includes(t.status));

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div>
          <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Weekly Staff Report</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
            Auto-generated weekly performance summary with personal commentary
          </p>
        </div>

        {/* Week Navigator */}
        <div className="flex items-center gap-2 bg-card border border-border/60 rounded-lg px-2.5 py-1 shadow-2xs">
          <Button variant="ghost" size="sm" onClick={() => shiftWeek(-1)} className="h-7 px-2 text-xs">
            <ChevronLeft className="w-3.5 h-3.5 mr-0.5" /> Prev
          </Button>
          <div className="text-center px-2 border-x border-border/40">
            <p className="font-bold text-foreground text-xs leading-none">
              {formatDisplay(weekStart)} — {formatDisplay(weekEnd)}
            </p>
            <p className="text-[9.5px] text-muted-foreground mt-0.5 leading-none">
              Week of {new Date(weekStart).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => shiftWeek(1)} className="h-7 px-2 text-xs">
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
            <div className="flex items-center justify-center py-24 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading report…
            </div>
          ) : !report ? (
            <div className="text-center py-20 bg-white border border-slate-200 rounded-xl">
              <ClipboardList className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-600 font-medium mb-1">No report for this week</p>
              <p className="text-sm text-slate-400 mb-6">Generate the report to pull in KPIs and task data.</p>
              <Button onClick={handleGenerate} disabled={generating} className="bg-indigo-600 hover:bg-indigo-700 text-white">
                {generating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
                Generate Report
              </Button>
            </div>
          ) : (
            <>
              {/* Report Header Banner */}
              <div className="bg-gradient-to-r from-violet-700 via-indigo-600 to-blue-600 rounded-2xl p-6 text-white shadow-lg">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center text-white font-bold text-xl">
                      {report.user?.name?.charAt(0) ?? "?"}
                    </div>
                    <div>
                      <p className="text-xs font-medium text-indigo-200 uppercase tracking-widest mb-0.5">Weekly Performance Report</p>
                      <h1 className="text-xl font-bold leading-tight">{report.user?.name ?? "—"}</h1>
                      <p className="text-sm text-indigo-200 mt-0.5">{report.department?.name ?? "—"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="text-right">
                      <p className="text-xs text-indigo-200">Period</p>
                      <p className="font-bold text-sm">{formatDisplay(weekStart)} — {formatDisplay(weekEnd)}</p>
                    </div>
                    {statusInfo && (
                      <Badge variant={statusInfo.variant} className="bg-white/20 text-white border-white/30 px-3 py-1">
                        {statusInfo.label}
                      </Badge>
                    )}
                    <div className="flex gap-2">
                      <Button
                        variant="outline" size="sm"
                        onClick={handleGenerate} disabled={generating}
                        className="bg-white/10 border-white/30 text-white hover:bg-white/20"
                      >
                        {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                        <span className="ml-1.5 hidden sm:inline">Regenerate</span>
                      </Button>
                      <Button
                        variant="outline" size="sm"
                        onClick={() => window.print()}
                        className="bg-white/10 border-white/30 text-white hover:bg-white/20"
                      >
                        <Printer className="w-4 h-4" />
                        <span className="ml-1.5 hidden sm:inline">Print</span>
                      </Button>
                      <div className="relative">
                        <Button
                          variant="outline" size="sm"
                          onClick={() => setExportMenuOpen(prev => !prev)}
                          disabled={exporting || exportingPptx}
                          className="bg-white/10 border-white/30 text-white hover:bg-white/20 gap-1.5"
                        >
                          {exportingPptx ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span className="hidden sm:inline">Generating PowerPoint...</span>
                            </>
                          ) : exporting ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span className="hidden sm:inline">Exporting...</span>
                            </>
                          ) : (
                            <>
                              <Download className="w-4 h-4" />
                              <span className="hidden sm:inline">Export</span>
                              <ChevronDown className="w-3.5 h-3.5 opacity-80" />
                            </>
                          )}
                        </Button>

                        {exportMenuOpen && (
                          <>
                            <div
                              className="fixed inset-0 z-40"
                              onClick={() => setExportMenuOpen(false)}
                            />
                            <div className="absolute right-0 mt-1.5 w-64 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 text-slate-800 animate-in fade-in zoom-in-95 duration-100">
                              <div className="px-3 py-1.5 border-b border-slate-100">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                  Export Performance Report
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={handleExportPptx}
                                disabled={exportingPptx}
                                className="w-full flex items-start gap-2.5 px-3 py-2 text-left hover:bg-indigo-50 transition-colors group"
                              >
                                <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-orange-200 transition-colors">
                                  <span className="text-xs font-black">P</span>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-bold text-slate-800 group-hover:text-indigo-700 transition-colors">
                                    PowerPoint Presentation (.pptx)
                                  </p>
                                  <p className="text-[10px] text-slate-400">
                                    Executive meeting slides with native editable fields
                                  </p>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => { setExportMenuOpen(false); handleExportExcel(); }}
                                disabled={exporting}
                                className="w-full flex items-start gap-2.5 px-3 py-2 text-left hover:bg-emerald-50 transition-colors group"
                              >
                                <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-emerald-200 transition-colors">
                                  <span className="text-xs font-black">X</span>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-bold text-slate-800 group-hover:text-emerald-700 transition-colors">
                                    Excel Spreadsheet (.xlsx)
                                  </p>
                                  <p className="text-[10px] text-slate-400">
                                    Full tabular raw metrics and task scorecard
                                  </p>
                                </div>
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tab Navigation */}
              <div className="flex gap-1 bg-white border border-slate-200 rounded-xl p-1 shadow-sm">
                {([
                  { id: "overview",   label: "Performance Overview", icon: <BarChart3 className="w-4 h-4" /> },
                  { id: "tasks",      label: `Task Achievement (${tasks.length})`, icon: <CheckCheck className="w-4 h-4" /> },
                  { id: "deliverables", label: `Deliverable Achievement (${deliverables.length})`, icon: <Layers className="w-4 h-4" /> },
                  { id: "commentary", label: "Weekly Commentary",    icon: <FileText className="w-4 h-4" /> },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                      activeTab === tab.id
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {tab.icon}
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                ))}
              </div>

              {/* ── TAB: PERFORMANCE OVERVIEW ── */}
              {activeTab === "overview" && (
                <div className="space-y-6">
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                    <SectionHeading
                      icon={<BarChart3 className="w-4 h-4" />}
                      title="Key Performance Indicators"
                      subtitle={`Week of ${formatDisplay(weekStart)}`}
                    />
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                      <KpiCard label="Tasks Assigned"    value={kpiAssigned}   icon={<Target className="w-4 h-4" />} sub="Due this week" />
                      <KpiCard label="Completed"         value={kpiCompleted}  icon={<CheckCircle2 className="w-4 h-4" />} sub={`of ${kpiAssigned} assigned`} progress={kpiCompletion} progressColor={progressColor(kpiCompletion)} />
                      <KpiCard label="Completion Rate"   value={`${kpiCompletion}%`} icon={<TrendingUp className="w-4 h-4" />} progress={kpiCompletion} progressColor={progressColor(kpiCompletion)} />
                      <KpiCard label="On-Time Rate"      value={`${kpiOnTime}%`} icon={<Clock className="w-4 h-4" />} progress={kpiOnTime} progressColor={progressColor(kpiOnTime)} />
                      <KpiCard label="Overdue Tasks"     value={kpiOverdue}    icon={<AlertTriangle className="w-4 h-4" />} sub="Unresolved past due" />
                      <KpiCard label="Time Logged"       value={fmtMins(kpiTimeLogged)} icon={<Clock className="w-4 h-4" />} sub="Total hours this week" />
                      <KpiCard label="Deliverables"      value={kpiDeliverables} icon={<CheckCheck className="w-4 h-4" />} sub="Deliverables touched" />
                      <KpiCard label="Attendance Days"   value={kpiAttendance}   icon={<Users className="w-4 h-4" />} sub="Days present this week" />
                    </div>
                  </div>

                  {/* Weekly Scorecard Table */}
                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                    <div className="px-6 pt-6 pb-3">
                      <SectionHeading
                        icon={<ClipboardList className="w-4 h-4" />}
                        title="Weekly Scorecard"
                        subtitle="Performance breakdown for this week"
                      />
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-slate-50 border-y border-slate-200">
                            <th className="text-left px-6 py-3 font-semibold text-slate-500 text-xs uppercase tracking-wide w-1/3">Metric</th>
                            <th className="text-left px-4 py-3 font-semibold text-slate-500 text-xs uppercase tracking-wide">Category</th>
                            <th className="text-right px-6 py-3 font-semibold text-slate-500 text-xs uppercase tracking-wide">Value</th>
                            <th className="px-6 py-3 w-48"><span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Progress</span></th>
                            <th className="text-left px-4 py-3 font-semibold text-slate-500 text-xs uppercase tracking-wide">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {[
                            { metric: "Task Completion Rate",  category: "Productivity", value: `${kpiCompletion}%`,  progress: kpiCompletion,  status: kpiCompletion >= 80 ? "Excellent" : kpiCompletion >= 60 ? "Good" : "Needs Work",  statusColor: kpiCompletion >= 80 ? "text-emerald-600 bg-emerald-50" : kpiCompletion >= 60 ? "text-blue-600 bg-blue-50" : "text-amber-600 bg-amber-50" },
                            { metric: "On-Time Delivery Rate", category: "Reliability",  value: `${kpiOnTime}%`,      progress: kpiOnTime,      status: kpiOnTime >= 80 ? "Excellent" : kpiOnTime >= 60 ? "Good" : "Needs Work",            statusColor: kpiOnTime >= 80 ? "text-emerald-600 bg-emerald-50" : kpiOnTime >= 60 ? "text-blue-600 bg-blue-50" : "text-amber-600 bg-amber-50" },
                            { metric: "Tasks Assigned",        category: "Workload",     value: kpiAssigned,          progress: undefined,      status: "—",                                                                                  statusColor: "text-slate-500 bg-slate-50" },
                            { metric: "Tasks Completed",       category: "Workload",     value: kpiCompleted,         progress: undefined,      status: "—",                                                                                  statusColor: "text-slate-500 bg-slate-50" },
                            { metric: "Overdue Tasks",         category: "Risk",         value: kpiOverdue,           progress: undefined,      status: kpiOverdue === 0 ? "Clear" : kpiOverdue <= 2 ? "Low Risk" : "High Risk",            statusColor: kpiOverdue === 0 ? "text-emerald-600 bg-emerald-50" : kpiOverdue <= 2 ? "text-amber-600 bg-amber-50" : "text-red-600 bg-red-50" },
                            { metric: "Time Logged",           category: "Effort",       value: fmtMins(kpiTimeLogged), progress: undefined,    status: "—",                                                                                  statusColor: "text-slate-500 bg-slate-50" },
                            { metric: "Deliverables Touched",  category: "Output",       value: kpiDeliverables,      progress: undefined,      status: "—",                                                                                  statusColor: "text-slate-500 bg-slate-50" },
                            { metric: "Attendance Days",       category: "Attendance",   value: kpiAttendance,        progress: undefined,      status: "—",                                                                                  statusColor: "text-slate-500 bg-slate-50" },
                          ].map((row, i) => (
                            <tr key={i} className="hover:bg-slate-50 transition-colors">
                              <td className="px-6 py-3.5 font-medium text-slate-700">{row.metric}</td>
                              <td className="px-4 py-3.5">
                                <span className="px-2 py-0.5 rounded text-xs bg-indigo-50 text-indigo-600 font-medium">{row.category}</span>
                              </td>
                              <td className="px-6 py-3.5 text-right font-bold text-slate-800">{row.value}</td>
                              <td className="px-6 py-3.5">
                                {row.progress !== undefined ? (
                                  <div className="flex items-center gap-2">
                                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                      <div className={`h-full rounded-full ${progressColor(row.progress)}`} style={{ width: `${Math.min(row.progress, 100)}%` }} />
                                    </div>
                                    <span className="text-xs text-slate-400 w-8 text-right">{row.progress}%</span>
                                  </div>
                                ) : <span className="text-slate-300 text-xs">—</span>}
                              </td>
                              <td className="px-4 py-3.5">
                                <span className={`px-2 py-0.5 rounded text-xs font-medium ${row.statusColor}`}>{row.status}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ── TAB: TASK ACHIEVEMENT ── */}
              {activeTab === "tasks" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-3">
                    <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-2">
                      <CheckCheck className="w-4 h-4 text-emerald-600" />
                      <span className="text-sm font-semibold text-emerald-700">{completedTasks.length} Completed</span>
                    </div>
                    <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-lg px-4 py-2">
                      <CheckCircle2 className="w-4 h-4 text-blue-600" />
                      <span className="text-sm font-semibold text-blue-700">{onTimeTasks.length} On Time</span>
                    </div>
                    <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      <span className="text-sm font-semibold text-amber-700">{lateTasks.length} Late</span>
                    </div>
                    <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-4 py-2">
                      <Clock className="w-4 h-4 text-slate-500" />
                      <span className="text-sm font-semibold text-slate-600">{pendingTasks.length} Pending</span>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                    {tasksLoading ? (
                      <div className="flex items-center justify-center py-16 text-slate-400">
                        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading tasks…
                      </div>
                    ) : tasks.length === 0 ? (
                      <div className="text-center py-16">
                        <CheckCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                        <p className="text-slate-500">No tasks found for this week.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200">
                              <th className="text-left px-5 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide w-10">#</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Task Name</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide hidden md:table-cell">Deliverable</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide hidden md:table-cell">Client Company</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide hidden sm:table-cell">Priority</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Due Date</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide hidden sm:table-cell">Completed</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Result</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {tasks.map((task, idx) => {
                              const sd = getTaskStatusDisplay(task);
                              const isDone = ["done", "completed"].includes(task.status);
                              return (
                                <tr key={task.id} className={`hover:bg-slate-50 transition-colors ${isDone ? "" : "opacity-60"}`}>
                                  <td className="px-5 py-3.5 text-slate-400 font-mono text-xs">{idx + 1}</td>
                                  <td className="px-4 py-3.5">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <TaskIdBadge id={task.id} taskCode={task.task_code} size="xs" />
                                      <span className={`font-medium ${isDone ? "text-slate-800" : "text-slate-500"}`}>{task.title}</span>
                                    </div>
                                  </td>
                                  <td className="px-4 py-3.5 hidden md:table-cell text-slate-500 text-xs">{task.deliverable_title ?? "—"}</td>
                                  <td className="px-4 py-3.5 hidden md:table-cell text-slate-500 text-xs">{task.client_company ?? "—"}</td>
                                  <td className="px-4 py-3.5 hidden sm:table-cell">
                                    {task.priority
                                      ? <span className={`px-2 py-0.5 rounded text-xs font-medium capitalize ${PRIORITY_BADGE[task.priority] ?? "bg-slate-100 text-slate-600"}`}>{task.priority}</span>
                                      : <span className="text-slate-300">—</span>}
                                  </td>
                                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">{task.due_date ? formatDisplay(task.due_date) : "—"}</td>
                                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap hidden sm:table-cell">{task.completed_at ? formatDisplay(task.completed_at) : <span className="text-slate-300">—</span>}</td>
                                  <td className="px-4 py-3.5">
                                    <div className={`flex items-center gap-1.5 ${sd.cls}`}>
                                      {sd.icon}
                                      <span className="text-xs font-medium whitespace-nowrap">{sd.label}</span>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                          <span>Total: {tasks.length} tasks</span>
                          <span>Completed {completedTasks.length} · On-time {onTimeTasks.length} · Late {lateTasks.length}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── TAB: DELIVERABLE ACHIEVEMENT ── */}
              {activeTab === "deliverables" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-3">
                    <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-2">
                      <CheckCheck className="w-4 h-4 text-emerald-600" />
                      <span className="text-sm font-semibold text-emerald-700">
                        {deliverables.filter(d => ["completed", "done"].includes(d.status)).length} Completed
                      </span>
                    </div>
                    <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-4 py-2">
                      <Clock className="w-4 h-4 text-slate-500" />
                      <span className="text-sm font-semibold text-slate-600">
                        {deliverables.filter(d => !["completed", "done", "cancelled"].includes(d.status)).length} Pending / In Progress
                      </span>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                    {deliverablesLoading ? (
                      <div className="flex items-center justify-center py-16 text-slate-400">
                        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading deliverables…
                      </div>
                    ) : deliverables.length === 0 ? (
                      <div className="text-center py-16">
                        <Layers className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                        <p className="text-slate-500">No deliverables found for this week.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200">
                              <th className="text-left px-5 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide w-10">#</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Deliverable Name</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Client Company</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Type</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Due Date</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Completed</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {deliverables.map((d, idx) => {
                              const isDone = ["completed", "done"].includes(d.status);
                              const isOverdue = d.status === "overdue";
                              const isCompletedLate = isDone && Boolean(d.is_completed_late || d.overdue_reason);
                              return (
                                <tr key={d.id} className="hover:bg-slate-50 transition-colors">
                                  <td className="px-5 py-3.5 text-slate-400 font-mono text-xs">{idx + 1}</td>
                                  <td className="px-4 py-3.5">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="font-semibold text-slate-800">#{d.id} - {d.name}</span>
                                      {isCompletedLate && (
                                        <span
                                          className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300"
                                          title={d.overdue_reason ? `Completed Late: ${d.overdue_reason}` : "Completed after original deadline"}
                                        >
                                          Completed Late
                                        </span>
                                      )}
                                    </div>
                                    {d.overdue_reason && (
                                      <p className="text-[11px] text-amber-700 italic font-normal mt-0.5 line-clamp-1" title={d.overdue_reason}>
                                        <span className="font-semibold not-italic">Reason:</span> {d.overdue_reason}
                                      </p>
                                    )}
                                  </td>
                                  <td className="px-4 py-3.5 text-slate-500 text-xs">{d.client_name ?? "—"}</td>
                                  <td className="px-4 py-3.5 text-slate-500 text-xs capitalize">{d.type ?? "—"}</td>
                                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">{d.due_date ? formatDisplay(d.due_date) : "—"}</td>
                                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">{d.completed_at ? formatDisplay(d.completed_at) : <span className="text-slate-300">—</span>}</td>
                                  <td className="px-4 py-3.5">
                                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider ${
                                      isDone
                                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                        : isOverdue
                                        ? "bg-red-50 text-red-700 border border-red-200"
                                        : "bg-blue-50 text-blue-700 border border-blue-200"
                                    }`}>
                                      {d.status === "in_progress" ? "In Progress" : d.status}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                          <span>Total: {deliverables.length} deliverables</span>
                          <span>Completed {deliverables.filter(d => ["completed", "done"].includes(d.status)).length} · Pending {deliverables.filter(d => !["completed", "done", "cancelled"].includes(d.status)).length}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── TAB: WEEKLY COMMENTARY ── */}
              {activeTab === "commentary" && (
                <div className="space-y-4">
                  {report.status === "rejected" && report.rejection_reason && (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex gap-3">
                      <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-red-700 text-sm">Report Returned for Revision</p>
                        <p className="text-sm text-red-600 mt-0.5">{report.rejection_reason}</p>
                      </div>
                    </div>
                  )}

                  <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                    <SectionHeading
                      icon={<FileText className="w-4 h-4" />}
                      title="Weekly Commentary"
                      subtitle="Reflect on your week — what happened, what worked, what didn't"
                    />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {([
                        { key: "what_happened",     label: "What happened this week?",    placeholder: "Summarise what you worked on and accomplished." },
                        { key: "what_went_well",    label: "What went well?",             placeholder: "Highlights and wins from this week." },
                        { key: "what_went_wrong",   label: "What went wrong?",            placeholder: "Challenges, blockers, or missed targets." },
                        { key: "why_it_went_wrong", label: "Why did it go wrong?",        placeholder: "Root cause analysis of the issues." },
                        { key: "support_needed",    label: "Support / Resources Needed",  placeholder: "What help would make next week better?" },
                        { key: "next_week_plan",    label: "Plan for Next Week",          placeholder: "Your top priorities for the coming week." },
                      ] as const).map(({ key, label, placeholder }) => (
                        <div key={key} className="flex flex-col gap-1.5">
                          <label className="text-xs font-bold text-slate-600 uppercase tracking-wide">{label}</label>
                          <textarea
                            className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent disabled:bg-slate-50 disabled:text-slate-400 transition-all"
                            rows={4}
                            placeholder={canEdit ? placeholder : "—"}
                            value={form[key]}
                            disabled={!canEdit}
                            onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                          />
                        </div>
                      ))}
                    </div>

                    <div className="mt-5">
                      <label className="text-xs font-bold text-slate-600 uppercase tracking-wide block mb-1.5">Root Cause Category</label>
                      <select
                        className="w-full md:w-72 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent disabled:bg-slate-50 disabled:text-slate-400 transition-all"
                        value={form.root_cause_category}
                        disabled={!canEdit}
                        onChange={(e) => setForm((f) => ({ ...f, root_cause_category: e.target.value }))}
                      >
                        {ROOT_CAUSE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap gap-3 pt-5 mt-5 border-t border-slate-100">
                      {canEdit && (
                        <Button variant="outline" onClick={handleSave} disabled={saving}>
                          {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                          Save Draft
                        </Button>
                      )}
                      {canSubmit && (
                        <Button onClick={handleSubmit} disabled={submitting} className="bg-indigo-600 hover:bg-indigo-700 text-white">
                          {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                          Submit to Manager
                        </Button>
                      )}
                      {canApprove && (
                        <>
                          <Button onClick={handleApprove} disabled={approving} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                            {approving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ThumbsUp className="w-4 h-4 mr-2" />}
                            Approve Report
                          </Button>
                          {!showRejectInput ? (
                            <Button variant="outline" onClick={() => setShowRejectInput(true)} className="text-red-600 border-red-300 hover:bg-red-50">
                              <ThumbsDown className="w-4 h-4 mr-2" /> Return for Revision
                            </Button>
                          ) : (
                            <div className="flex items-center gap-3 w-full p-4 bg-red-50 border border-red-200 rounded-xl">
                              <input
                                type="text"
                                placeholder="Reason for returning the report…"
                                className="flex-1 border border-red-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-400"
                                value={rejectReason}
                                onChange={(e) => setRejectReason(e.target.value)}
                              />
                              <Button variant="destructive" onClick={handleReject} disabled={rejecting || !rejectReason.trim()}>
                                {rejecting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Confirm"}
                              </Button>
                              <Button variant="ghost" onClick={() => setShowRejectInput(false)}>Cancel</Button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
  );
}

export default function WeeklyStaffReportPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
      </div>
    }>
      <WeeklyStaffReportContent />
    </Suspense>
  );
}
