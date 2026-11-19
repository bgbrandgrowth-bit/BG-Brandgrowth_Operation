"use client";

import { useEffect, useState, useCallback } from "react";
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
  UserCheck,
  Star,
  Award,
  Target,
  BarChart3,
  FileText,
  CheckCheck,
  XCircle,
  Minus,
  Printer,
} from "lucide-react";
import { TaskIdBadge } from "@/components/work/TaskIdBadge";

// ─── Types ─────────────────────────────────────────────────────────────────────

interface KpiSummary {
  assigned_tasks: number;
  completed_tasks: number;
  completion_rate: number;
  on_time_rate: number;
  overdue_tasks: number;
  time_logged_minutes: number;
  attendance_rate: number;
  attendance_days?: number;
  leave_days: number;
  deliverables_touched: number;
}

interface MonthlyStaffReport {
  id?: number;
  user?: { id: number; name: string; avatar?: string };
  department?: { id: number; name: string };
  month: number;
  year: number;
  status: string;
  kpi_summary_json: KpiSummary | null;
  self_evaluation?: string;
  key_achievements?: string;
  challenges_faced?: string;
  learning_notes?: string;
  support_request?: string;
  next_month_goals?: string;
  score?: number;
  grade?: string;
  manager_feedback?: string;
  manager_evaluation?: string;
  rejection_reason?: string;
}

interface StaffDeliverable {
  id: number;
  name: string;
  status: string;
  type?: string;
  due_date?: string;
  completed_at?: string;
  contract_title?: string;
  total_tasks: number;
  completed_tasks: number;
}

interface StaffTask {
  id: number;
  title: string;
  status: string;
  type?: string;
  priority?: string;
  due_date?: string;
  completed_at?: string;
  estimated_minutes?: number;
  logged_minutes?: number;
  is_on_time?: boolean | null;
  deliverable_id?: number;
  deliverable_title?: string;
  contract_title?: string;
  subtasks_done?: number;
  subtasks_total?: number;
}

interface StaffMember {
  id: number;
  name: string;
  avatar?: string;
  department?: string;
}

// ─── Constants ─────────────────────────────────────────────────────────────────

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const GRADE_CONFIG: Record<string, { color: string; bg: string; border: string; label: string }> = {
  Excellent:         { color: "text-emerald-700", bg: "bg-emerald-50",  border: "border-emerald-200", label: "Excellent" },
  Strong:            { color: "text-blue-700",    bg: "bg-blue-50",     border: "border-blue-200",    label: "Strong" },
  Good:              { color: "text-indigo-700",  bg: "bg-indigo-50",   border: "border-indigo-200",  label: "Good" },
  "Needs Improvement": { color: "text-amber-700", bg: "bg-amber-50",   border: "border-amber-200",   label: "Needs Improvement" },
  "At Risk":         { color: "text-red-700",     bg: "bg-red-50",      border: "border-red-200",     label: "At Risk" },
};

const PRIORITY_BADGE: Record<string, string> = {
  critical: "bg-red-100 text-red-700 border-red-200",
  high:     "bg-orange-100 text-orange-700 border-orange-200",
  medium:   "bg-amber-100 text-amber-700 border-amber-200",
  low:      "bg-slate-100 text-slate-600 border-slate-200",
};

const STATUS_LABEL: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft:     { label: "Draft",     variant: "secondary" },
  submitted: { label: "Submitted", variant: "default" },
  approved:  { label: "Approved",  variant: "default" },
  rejected:  { label: "Rejected",  variant: "destructive" },
  locked:    { label: "Locked",    variant: "outline" },
};

// ─── Helpers ───────────────────────────────────────────────────────────────────

function fmtMins(mins: number): string {
  if (!mins || mins <= 0) return "0m";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function fmtDate(d?: string): string {
  if (!d) return "—";
  const dt = new Date(d);
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function progressColor(val: number): string {
  if (val >= 80) return "bg-emerald-500";
  if (val >= 60) return "bg-blue-500";
  if (val >= 40) return "bg-amber-500";
  return "bg-red-500";
}

function getTaskStatusDisplay(task: StaffTask) {
  const done = ["done", "completed"].includes(task.status);
  const cancelled = task.status === "cancelled";
  const inProgress = ["in_progress", "in-progress", "review"].includes(task.status);

  if (cancelled) return { icon: <XCircle className="w-4 h-4 text-slate-400" />, label: "Cancelled", cls: "text-slate-400 bg-slate-50 border-slate-200" };
  if (done && task.is_on_time === true) return { icon: <CheckCheck className="w-4 h-4 text-emerald-600" />, label: "On Time", cls: "text-emerald-700 bg-emerald-50 border-emerald-200 font-semibold" };
  if (done && task.is_on_time === false) return { icon: <AlertTriangle className="w-4 h-4 text-amber-600" />, label: "Late", cls: "text-amber-700 bg-amber-50 border-amber-200 font-semibold" };
  if (done) return { icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />, label: "Done", cls: "text-emerald-700 bg-emerald-50 border-emerald-200" };
  if (inProgress) return { icon: <Clock className="w-4 h-4 text-blue-500" />, label: "In Progress", cls: "text-blue-700 bg-blue-50 border-blue-200" };
  return { icon: <Minus className="w-4 h-4 text-slate-400" />, label: "Pending", cls: "text-slate-600 bg-slate-100 border-slate-200" };
}

// ─── Subcomponents ─────────────────────────────────────────────────────────────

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
    <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-2 shadow-sm hover:border-slate-300 transition-all">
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
      <div className="w-8 h-8 bg-indigo-50 rounded-lg flex items-center justify-center shrink-0 mt-0.5 text-indigo-600">
        {icon}
      </div>
      <div>
        <h3 className="font-bold text-slate-800 text-base">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function MonthlyStaffReportPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

  const [report, setReport] = useState<MonthlyStaffReport | null>(null);
  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [deliverables, setDeliverables] = useState<StaffDeliverable[]>([]);
  const [selectedDeliverableId, setSelectedDeliverableId] = useState<number | null>(null);

  // Filters for Task Achievement tab
  const [taskSearch, setTaskSearch] = useState("");
  const [taskStatusFilter, setTaskStatusFilter] = useState<string>("all");

  const [loading, setLoading] = useState(false);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [approving, setApproving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [approveScore, setApproveScore] = useState<number>(70);
  const [rejectReason, setRejectReason] = useState("");
  const [showApprovePanel, setShowApprovePanel] = useState(false);
  const [showRejectInput, setShowRejectInput] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "deliverables" | "tasks" | "evaluation">("overview");

  const [form, setForm] = useState({
    self_evaluation: "",
    key_achievements: "",
    challenges_faced: "",
    learning_notes: "",
    support_request: "",
    next_month_goals: "",
  });

  const normalizePayload = useCallback((payload: any): MonthlyStaffReport | null => {
    if (!payload) return null;
    if (Array.isArray(payload)) return payload[0] ?? null;
    if (payload.data && Array.isArray(payload.data)) return payload.data[0] ?? null;
    if (payload.data?.data && Array.isArray(payload.data.data)) return payload.data.data[0] ?? null;
    return payload as MonthlyStaffReport;
  }, []);

  // Fetch staff list for dropdown picker
  useEffect(() => {
    apiClient.request<any>(`/reports/monthly-staff/team-summary?month=${month}&year=${year}`)
      .then(res => {
        if (Array.isArray(res?.data)) {
          const members: StaffMember[] = res.data.map((item: any) => ({
            id: item.user.id,
            name: item.user.name,
            avatar: item.user.avatar,
            department: item.user.department,
          }));
          setStaffList(members);
        }
      })
      .catch(() => {});
  }, [month, year]);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const userParam = selectedUserId ? `&user_id=${selectedUserId}` : "";
      const data = await apiClient.request<any>(
        `/reports/monthly-staff?month=${month}&year=${year}${userParam}`
      );
      const found = normalizePayload(data);
      setReport(found);
      if (found?.user?.id && !selectedUserId) {
        setSelectedUserId(found.user.id);
      }
    } catch {
      setError("Failed to load report.");
    } finally {
      setLoading(false);
    }
  }, [normalizePayload, month, year, selectedUserId]);

  // Sync form state when report loads or updates
  useEffect(() => {
    if (report) {
      setForm({
        self_evaluation: report.self_evaluation ?? "",
        key_achievements: (report as any).what_went_well ?? report.key_achievements ?? "",
        challenges_faced: (report as any).what_went_wrong ?? report.challenges_faced ?? "",
        learning_notes: (report as any).learning_growth ?? report.learning_notes ?? "",
        support_request: (report as any).improvement_action ?? report.support_request ?? "",
        next_month_goals: (report as any).next_month_target ?? report.next_month_goals ?? "",
      });
    } else {
      setForm({
        self_evaluation: "",
        key_achievements: "",
        challenges_faced: "",
        learning_notes: "",
        support_request: "",
        next_month_goals: "",
      });
    }
  }, [report]);

  const fetchTasks = useCallback(async () => {
    setTasksLoading(true);
    try {
      const targetId = selectedUserId ?? report?.user?.id;
      const userParam = targetId ? `&user_id=${targetId}` : "";
      const data = await apiClient.request<any>(
        `/reports/monthly-staff/tasks?month=${month}&year=${year}${userParam}`
      );
      const list = Array.isArray(data?.data) ? data.data : [];
      const delList = Array.isArray(data?.deliverables) ? data.deliverables : [];
      setTasks(list);
      setDeliverables(delList);
    } catch {
      setTasks([]);
      setDeliverables([]);
    } finally {
      setTasksLoading(false);
    }
  }, [month, year, selectedUserId, report?.user?.id]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  function shiftMonth(delta: number) {
    let m = month + delta;
    let y = year;
    if (m > 12) { m = 1; y++; }
    if (m < 1) { m = 12; y--; }
    setMonth(m);
    setYear(y);
    setReport(null);
    setTasks([]);
    setError(null);
    setActiveTab("overview");
  }

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    try {
      const targetId = selectedUserId ?? report?.user?.id;
      const bodyPayload: any = { month, year };
      if (targetId) bodyPayload.user_id = targetId;

      const data = await apiClient.request<{ data: MonthlyStaffReport }>(
        `/reports/monthly-staff/generate`,
        { method: "POST", body: JSON.stringify(bodyPayload) }
      );
      setReport(data.data);
      await fetchTasks();
    } catch {
      setError("Failed to generate report.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleSave() {
    if (!report?.id) return;
    setSaving(true);
    try {
      const data = await apiClient.request<{ data: MonthlyStaffReport }>(
        `/reports/monthly-staff/${report.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            self_evaluation: form.self_evaluation,
            key_achievements: form.key_achievements,
            challenges_faced: form.challenges_faced,
            learning_notes: form.learning_notes,
            support_request: form.support_request,
            next_month_goals: form.next_month_goals,
          }),
        }
      );
      setReport(data.data);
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
      const data = await apiClient.request<{ data: MonthlyStaffReport }>(
        `/reports/monthly-staff/${report.id}/submit`,
        { method: "POST" }
      );
      setReport(data.data);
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
      const data = await apiClient.request<{ data: MonthlyStaffReport }>(
        `/reports/monthly-staff/${report.id}/approve`,
        { method: "POST", body: JSON.stringify({ score: approveScore }) }
      );
      setReport(data.data);
      setShowApprovePanel(false);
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
      const data = await apiClient.request<{ data: MonthlyStaffReport }>(
        `/reports/monthly-staff/${report.id}/reject`,
        { method: "POST", body: JSON.stringify({ rejection_reason: rejectReason }) }
      );
      setReport(data.data);
      setShowRejectInput(false);
      setRejectReason("");
    } catch {
      setError("Failed to reject.");
    } finally {
      setRejecting(false);
    }
  }

  const statusInfo = report
    ? STATUS_LABEL[report.status] ?? { label: report.status, variant: "secondary" as const }
    : null;
  const kpi = report?.kpi_summary_json;
  const gradeConfig = report?.grade ? GRADE_CONFIG[report.grade] : null;

  const completedTasks = tasks.filter(t => ["done", "completed"].includes(t.status));
  const onTimeTasks = completedTasks.filter(t => t.is_on_time === true);
  const lateTasks = completedTasks.filter(t => t.is_on_time === false);
  const inProgressTasks = tasks.filter(t => ["in_progress", "in-progress", "review"].includes(t.status));
  const pendingTasks = tasks.filter(t => !["done", "completed", "cancelled", "in_progress", "in-progress", "review"].includes(t.status));
  const totalLoggedMinutes = tasks.reduce((sum, t) => sum + (t.logged_minutes || 0), 0);

  // Filter tasks for Task Achievement view
  const filteredTasks = tasks.filter(task => {
    if (selectedDeliverableId && task.deliverable_id !== selectedDeliverableId) return false;
    
    // Status filter
    if (taskStatusFilter === "completed" && !["done", "completed"].includes(task.status)) return false;
    if (taskStatusFilter === "on_time" && (!["done", "completed"].includes(task.status) || task.is_on_time !== true)) return false;
    if (taskStatusFilter === "late" && (!["done", "completed"].includes(task.status) || task.is_on_time !== false)) return false;
    if (taskStatusFilter === "in_progress" && !["in_progress", "in-progress", "review"].includes(task.status)) return false;
    if (taskStatusFilter === "pending" && ["done", "completed", "cancelled", "in_progress", "in-progress", "review"].includes(task.status)) return false;

    // Search filter
    if (taskSearch.trim()) {
      const q = taskSearch.toLowerCase();
      const matchTitle = task.title.toLowerCase().includes(q);
      const matchDel = task.deliverable_title?.toLowerCase().includes(q) ?? false;
      const matchContract = task.contract_title?.toLowerCase().includes(q) ?? false;
      if (!matchTitle && !matchDel && !matchContract) return false;
    }
    return true;
  });

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div>
          <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Monthly Staff Report</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
            Monthly performance review with KPIs, task achievements, and manager evaluation
          </p>
        </div>

        {/* Controls: Month Navigator & Staff Selector */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 bg-card border border-border/60 rounded-lg px-2 py-0.5 shadow-2xs">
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

          <div className="flex items-center gap-1.5 bg-card border border-border/60 rounded-lg px-2.5 py-1">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">Staff:</span>
            <select
              value={selectedUserId ?? ""}
              onChange={(e) => {
                const val = e.target.value ? Number(e.target.value) : null;
                setSelectedUserId(val);
                setReport(null);
                setTasks([]);
                setSelectedDeliverableId(null);
              }}
              className="bg-transparent text-foreground text-xs font-semibold focus:outline-none cursor-pointer"
            >
              {staffList.length > 0 ? (
                staffList.map((st) => (
                  <option key={st.id} value={st.id} className="bg-popover text-foreground">
                    {st.name} {st.department ? `(${st.department})` : ""}
                  </option>
                ))
              ) : (
                <option value={report?.user?.id ?? ""} className="bg-popover text-foreground">
                  {report?.user?.name ?? "Select Staff Member"}
                </option>
              )}
            </select>
          </div>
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
              <FileText className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-600 font-medium mb-1">
                No report generated for {staffList.find(s => s.id === selectedUserId)?.name ?? "selected staff"} in {MONTHS[month - 1]} {year}
              </p>
              <p className="text-sm text-slate-400 mb-6">Generate the report to pull in KPIs and task data.</p>
              <Button onClick={handleGenerate} disabled={generating} className="bg-indigo-600 hover:bg-indigo-700 text-white">
                {generating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
                Generate Report
              </Button>
            </div>
          ) : (
            <>
              {/* Report Header Banner */}
              <div className="bg-gradient-to-r from-indigo-700 via-indigo-600 to-blue-600 rounded-2xl p-6 text-white shadow-lg">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center text-white font-bold text-xl">
                      {report.user?.name?.charAt(0) ?? "?"}
                    </div>
                    <div>
                      <p className="text-xs font-medium text-indigo-200 uppercase tracking-widest mb-0.5">Staff Performance Report</p>
                      <h1 className="text-xl font-bold leading-tight">{report.user?.name ?? "—"}</h1>
                      <p className="text-sm text-indigo-200 mt-0.5">{report.department?.name ?? "—"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="text-right">
                      <p className="text-xs text-indigo-200">Period</p>
                      <p className="font-bold">{MONTHS[month - 1]} {year}</p>
                    </div>
                    {statusInfo && (
                      <Badge
                        variant={statusInfo.variant}
                        className="bg-white/20 text-white border-white/30 px-3 py-1"
                      >
                        {statusInfo.label}
                      </Badge>
                    )}
                    {gradeConfig && (
                      <div className={`px-3 py-1.5 rounded-lg border text-sm font-bold flex items-center gap-1.5 ${gradeConfig.bg} ${gradeConfig.color} ${gradeConfig.border}`}>
                        <Award className="w-4 h-4" />
                        {report.grade}
                        {report.score != null && <span className="ml-1 opacity-70">· {report.score}/100</span>}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleGenerate}
                        disabled={generating}
                        className="bg-white/10 border-white/30 text-white hover:bg-white/20"
                      >
                        {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                        <span className="ml-1.5 hidden sm:inline">Regenerate</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => window.print()}
                        className="bg-white/10 border-white/30 text-white hover:bg-white/20"
                      >
                        <Printer className="w-4 h-4" />
                        <span className="ml-1.5 hidden sm:inline">Print</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tab Navigation */}
              <div className="flex gap-1 bg-white border border-slate-200 rounded-xl p-1 shadow-sm">
                {([
                  { id: "overview",     label: "Performance Overview",                       icon: <BarChart3 className="w-4 h-4" /> },
                  { id: "deliverables", label: `Deliverables (${deliverables.length})`,     icon: <Target className="w-4 h-4" /> },
                  { id: "tasks",        label: `Task Achievement (${tasks.length})`,        icon: <CheckCheck className="w-4 h-4" /> },
                  { id: "evaluation",   label: "Self-Evaluation",                            icon: <FileText className="w-4 h-4" /> },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveTab(tab.id);
                      if (tab.id !== "tasks") setSelectedDeliverableId(null);
                    }}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                      activeTab === tab.id
                        ? "bg-indigo-600 text-white shadow-sm font-semibold"
                        : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {tab.icon}
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                ))}
              </div>

              {/* ── TAB: PERFORMANCE OVERVIEW ── */}
              {activeTab === "overview" && kpi && (
                <div className="space-y-6">
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                    <SectionHeading
                      icon={<BarChart3 className="w-4 h-4" />}
                      title="Key Performance Indicators"
                      subtitle={`Aggregated metrics for ${MONTHS[month - 1]} ${year}`}
                    />
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                      <KpiCard label="Assigned Tasks"   value={kpi.assigned_tasks}     icon={<Target className="w-4 h-4" />} sub="Total for the month" />
                      <KpiCard label="Completed"        value={kpi.completed_tasks}     icon={<CheckCircle2 className="w-4 h-4" />} sub={`of ${kpi.assigned_tasks} assigned`} progress={kpi.completion_rate} progressColor={progressColor(kpi.completion_rate)} />
                      <KpiCard label="Completion Rate"  value={`${kpi.completion_rate}%`} icon={<TrendingUp className="w-4 h-4" />} progress={kpi.completion_rate} progressColor={progressColor(kpi.completion_rate)} />
                      <KpiCard label="On-Time Rate"     value={`${kpi.on_time_rate}%`}  icon={<Clock className="w-4 h-4" />} progress={kpi.on_time_rate} progressColor={progressColor(kpi.on_time_rate)} />
                      <KpiCard label="Overdue Tasks"    value={kpi.overdue_tasks}       icon={<AlertTriangle className="w-4 h-4" />} sub="Unresolved past due" />
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 mt-4">
                      <KpiCard label="Time Logged"   value={fmtMins(kpi.time_logged_minutes)} icon={<Clock className="w-4 h-4" />} sub="Total hours this month" />
                      <KpiCard label="Attendance"    value={`${kpi.attendance_rate}%`} icon={<UserCheck className="w-4 h-4" />} progress={kpi.attendance_rate} progressColor={progressColor(kpi.attendance_rate)} sub={kpi.attendance_days != null ? `${kpi.attendance_days} days present` : undefined} />
                      <KpiCard label="Leave Days"    value={kpi.leave_days}            icon={<Calendar className="w-4 h-4" />} sub="Approved leave taken" />
                      <KpiCard label="Deliverables"  value={kpi.deliverables_touched}  icon={<CheckCheck className="w-4 h-4" />} sub="Deliverables contributed" />
                    </div>
                  </div>

                  {/* Performance Scorecard Table */}
                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                    <div className="px-6 pt-6 pb-3">
                      <SectionHeading
                        icon={<Star className="w-4 h-4" />}
                        title="Performance Scorecard"
                        subtitle="Detailed breakdown by category"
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
                            { metric: "Task Completion Rate",      category: "Productivity", value: `${kpi.completion_rate}%`,  progress: kpi.completion_rate,  status: kpi.completion_rate >= 80 ? "Excellent" : kpi.completion_rate >= 60 ? "Good" : "Needs Work",    statusColor: kpi.completion_rate >= 80 ? "text-emerald-600 bg-emerald-50" : kpi.completion_rate >= 60 ? "text-blue-600 bg-blue-50" : "text-amber-600 bg-amber-50" },
                            { metric: "On-Time Delivery Rate",     category: "Reliability",  value: `${kpi.on_time_rate}%`,    progress: kpi.on_time_rate,     status: kpi.on_time_rate >= 80 ? "Excellent" : kpi.on_time_rate >= 60 ? "Good" : "Needs Work",          statusColor: kpi.on_time_rate >= 80 ? "text-emerald-600 bg-emerald-50" : kpi.on_time_rate >= 60 ? "text-blue-600 bg-blue-50" : "text-amber-600 bg-amber-50" },
                            { metric: "Attendance Rate",           category: "Attendance",   value: `${kpi.attendance_rate}%`, progress: kpi.attendance_rate,  status: kpi.attendance_rate >= 90 ? "Excellent" : kpi.attendance_rate >= 75 ? "Good" : "Needs Work",     statusColor: kpi.attendance_rate >= 90 ? "text-emerald-600 bg-emerald-50" : kpi.attendance_rate >= 75 ? "text-blue-600 bg-blue-50" : "text-amber-600 bg-amber-50" },
                            { metric: "Tasks Assigned",            category: "Workload",     value: kpi.assigned_tasks,         progress: undefined,            status: "—", statusColor: "text-slate-500 bg-slate-50" },
                            { metric: "Tasks Completed",           category: "Workload",     value: kpi.completed_tasks,        progress: undefined,            status: "—", statusColor: "text-slate-500 bg-slate-50" },
                            { metric: "Overdue Tasks",             category: "Risk",         value: kpi.overdue_tasks,          progress: undefined,            status: kpi.overdue_tasks === 0 ? "Clear" : kpi.overdue_tasks <= 2 ? "Low Risk" : "High Risk", statusColor: kpi.overdue_tasks === 0 ? "text-emerald-600 bg-emerald-50" : kpi.overdue_tasks <= 2 ? "text-amber-600 bg-amber-50" : "text-red-600 bg-red-50" },
                            { metric: "Time Logged",               category: "Effort",       value: fmtMins(kpi.time_logged_minutes), progress: undefined,    status: "—", statusColor: "text-slate-500 bg-slate-50" },
                            { metric: "Leave Days Taken",          category: "Attendance",   value: kpi.leave_days,             progress: undefined,            status: "—", statusColor: "text-slate-500 bg-slate-50" },
                            { metric: "Deliverables Contributed",  category: "Output",       value: kpi.deliverables_touched,   progress: undefined,            status: "—", statusColor: "text-slate-500 bg-slate-50" },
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

                  {/* Grade panel if approved */}
                  {report.grade && report.score != null && (
                    <div className={`border rounded-2xl p-6 ${gradeConfig?.bg ?? "bg-slate-50"} ${gradeConfig?.border ?? "border-slate-200"}`}>
                      <div className="flex items-center justify-between flex-wrap gap-4">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">Manager Evaluation Result</p>
                          <div className="flex items-center gap-3">
                            <div className={`text-4xl font-black ${gradeConfig?.color ?? "text-slate-700"}`}>{report.score}/100</div>
                            <div className={`px-4 py-1.5 rounded-xl text-sm font-bold border ${gradeConfig?.bg} ${gradeConfig?.color} ${gradeConfig?.border}`}>
                              <Award className="w-4 h-4 inline mr-1.5" />{report.grade}
                            </div>
                          </div>
                        </div>
                        {(report.manager_evaluation ?? report.manager_feedback) && (
                          <div className="max-w-sm">
                            <p className="text-xs font-semibold text-slate-500 mb-1">Manager Notes</p>
                            <p className="text-sm text-slate-700 italic">"{report.manager_evaluation ?? report.manager_feedback}"</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ── TAB: DELIVERABLES ── */}
              {activeTab === "deliverables" && (
                <div className="space-y-4">
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                    <SectionHeading
                      icon={<Target className="w-4 h-4" />}
                      title="Deliverables Touched & Assigned"
                      subtitle={`Deliverables worked on or assigned in ${MONTHS[month - 1]} ${year}`}
                    />

                    {tasksLoading ? (
                      <div className="flex items-center justify-center py-16 text-slate-400">
                        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading deliverables…
                      </div>
                    ) : deliverables.length === 0 ? (
                      <div className="text-center py-16">
                        <Target className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                        <p className="text-slate-500">No deliverables recorded for this period.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200">
                              <th className="text-left px-5 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide w-10">#</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Deliverable Name</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Client Project / Contract</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Type</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Due Date</th>
                              <th className="text-center px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Tasks Progress</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Status</th>
                              <th className="text-right px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {deliverables.map((del, idx) => {
                              const isDone = ["done", "completed"].includes(del.status);
                              const rate = del.total_tasks > 0 ? Math.round((del.completed_tasks / del.total_tasks) * 100) : (isDone ? 100 : 0);
                              return (
                                <tr key={del.id} className="hover:bg-slate-50 transition-colors">
                                  <td className="px-5 py-3.5 text-slate-400 font-mono text-xs">{idx + 1}</td>
                                  <td className="px-4 py-3.5">
                                    <p className="font-semibold text-slate-800">{del.name}</p>
                                  </td>
                                  <td className="px-4 py-3.5 text-slate-600 text-xs font-medium">{del.contract_title ?? "—"}</td>
                                  <td className="px-4 py-3.5">
                                    <span className="px-2 py-0.5 rounded text-xs bg-indigo-50 text-indigo-700 font-medium capitalize">{del.type || "Deliverable"}</span>
                                  </td>
                                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">{fmtDate(del.due_date)}</td>
                                  <td className="px-4 py-3.5">
                                    <div className="flex items-center gap-2 max-w-[140px] mx-auto">
                                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                        <div className={`h-full rounded-full ${progressColor(rate)}`} style={{ width: `${rate}%` }} />
                                      </div>
                                      <span className="text-xs text-slate-500 font-medium whitespace-nowrap">{del.completed_tasks}/{del.total_tasks}</span>
                                    </div>
                                  </td>
                                  <td className="px-4 py-3.5">
                                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wider ${
                                      isDone ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                                      del.status === "in_progress" ? "bg-blue-50 text-blue-700 border border-blue-200" :
                                      "bg-slate-100 text-slate-600"
                                    }`}>
                                      {del.status}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3.5 text-right">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        setSelectedDeliverableId(del.id);
                                        setActiveTab("tasks");
                                      }}
                                      className="text-xs text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50"
                                    >
                                      View Tasks →
                                    </Button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── TAB: TASK ACHIEVEMENT ── */}
              {activeTab === "tasks" && (
                <div className="space-y-4">

                  {/* Top Stats Banner for Task Achievement */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col justify-between shadow-sm">
                      <span className="text-xs font-medium text-slate-500">Total Tasks</span>
                      <p className="text-xl font-bold text-slate-800">{tasks.length}</p>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex flex-col justify-between shadow-sm">
                      <span className="text-xs font-semibold text-emerald-700">Completed</span>
                      <p className="text-xl font-bold text-emerald-800">{completedTasks.length} <span className="text-xs font-normal text-emerald-600">({tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0}%)</span></p>
                    </div>
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex flex-col justify-between shadow-sm">
                      <span className="text-xs font-semibold text-blue-700">On Time</span>
                      <p className="text-xl font-bold text-blue-800">{onTimeTasks.length} <span className="text-xs font-normal text-blue-600">({completedTasks.length > 0 ? Math.round((onTimeTasks.length / completedTasks.length) * 100) : 0}%)</span></p>
                    </div>
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex flex-col justify-between shadow-sm">
                      <span className="text-xs font-semibold text-amber-700">Late</span>
                      <p className="text-xl font-bold text-amber-800">{lateTasks.length}</p>
                    </div>
                    <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 flex flex-col justify-between shadow-sm">
                      <span className="text-xs font-semibold text-indigo-700">Time Logged</span>
                      <p className="text-xl font-bold text-indigo-800">{fmtMins(totalLoggedMinutes)}</p>
                    </div>
                  </div>

                  {/* Deliverable Filter Banner */}
                  {selectedDeliverableId && (
                    <div className="flex items-center justify-between bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-2.5">
                      <span className="text-xs font-semibold text-indigo-800">
                        Filtering by Deliverable: {deliverables.find(d => d.id === selectedDeliverableId)?.name}
                      </span>
                      <button
                        className="text-xs font-bold text-indigo-600 underline hover:text-indigo-900"
                        onClick={() => setSelectedDeliverableId(null)}
                      >
                        Show All Tasks
                      </button>
                    </div>
                  )}

                  {/* Filter & Search Bar */}
                  <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
                    {/* Status Tabs */}
                    <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                      {[
                        { id: "all",         label: `All (${tasks.length})` },
                        { id: "completed",   label: `Completed (${completedTasks.length})` },
                        { id: "on_time",     label: `On Time (${onTimeTasks.length})` },
                        { id: "late",        label: `Late (${lateTasks.length})` },
                        { id: "in_progress", label: `In Progress (${inProgressTasks.length})` },
                        { id: "pending",     label: `Pending (${pendingTasks.length})` },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          onClick={() => setTaskStatusFilter(tab.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                            taskStatusFilter === tab.id
                              ? "bg-indigo-600 text-white shadow-sm"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {/* Search Input */}
                    <div className="w-full sm:w-64">
                      <input
                        type="text"
                        placeholder="Search task title, deliverable..."
                        value={taskSearch}
                        onChange={(e) => setTaskSearch(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  {/* Tasks Table */}
                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                    {tasksLoading ? (
                      <div className="flex items-center justify-center py-16 text-slate-400">
                        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading tasks…
                      </div>
                    ) : filteredTasks.length === 0 ? (
                      <div className="text-center py-16">
                        <CheckCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                        <p className="text-slate-500 font-medium">No tasks match your selection or filters.</p>
                        <p className="text-xs text-slate-400 mt-1">Try resetting the status filter or search query.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200">
                              <th className="text-left px-5 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide w-10">#</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Task Name</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide hidden md:table-cell">Deliverable / Contract</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide hidden sm:table-cell">Subtasks</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide hidden sm:table-cell">Priority</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Due Date</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide hidden sm:table-cell">Completed</th>
                              <th className="text-left px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase tracking-wide">Result</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {filteredTasks.map((task, idx) => {
                              const sd = getTaskStatusDisplay(task);
                              const isDone = ["done", "completed"].includes(task.status);
                              return (
                                <tr key={task.id} className={`hover:bg-slate-50 transition-colors ${isDone ? "" : "bg-slate-50/40"}`}>
                                  <td className="px-5 py-3.5 text-slate-400 font-mono text-xs">{idx + 1}</td>
                                  <td className="px-4 py-3.5">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <TaskIdBadge id={task.id} taskCode={(task as any).task_code} size="xs" />
                                      <p className={`font-semibold truncate ${isDone ? "text-slate-800" : "text-slate-700"}`}>{task.title}</p>
                                    </div>
                                    {task.logged_minutes && task.logged_minutes > 0 ? (
                                      <p className="text-[11px] text-indigo-600 font-medium mt-0.5">
                                        ⏱ {fmtMins(task.logged_minutes)} logged
                                      </p>
                                    ) : null}
                                  </td>
                                  <td className="px-4 py-3.5 hidden md:table-cell text-slate-500 text-xs">
                                    {task.deliverable_title ? (
                                      <span className="font-semibold text-slate-700 block truncate max-w-[220px]">{task.deliverable_title}</span>
                                    ) : null}
                                    {task.contract_title ? (
                                      <span className="text-slate-400 block truncate max-w-[220px]">{task.contract_title}</span>
                                    ) : !task.deliverable_title ? "—" : null}
                                  </td>
                                  <td className="px-4 py-3.5 hidden sm:table-cell text-xs text-slate-500">
                                    {task.subtasks_total && task.subtasks_total > 0 ? (
                                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono font-medium border border-slate-200">
                                        {task.subtasks_done}/{task.subtasks_total}
                                      </span>
                                    ) : "—"}
                                  </td>
                                  <td className="px-4 py-3.5 hidden sm:table-cell">
                                    {task.priority
                                      ? <span className={`px-2 py-0.5 rounded text-xs font-semibold border capitalize ${PRIORITY_BADGE[task.priority] ?? "bg-slate-100 text-slate-600 border-slate-200"}`}>{task.priority}</span>
                                      : <span className="text-slate-300">—</span>}
                                  </td>
                                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap text-xs">{fmtDate(task.due_date)}</td>
                                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap hidden sm:table-cell text-xs">{task.completed_at ? fmtDate(task.completed_at) : <span className="text-slate-300">—</span>}</td>
                                  <td className="px-4 py-3.5">
                                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border ${sd.cls}`}>
                                      {sd.icon}
                                      <span className="whitespace-nowrap">{sd.label}</span>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 font-medium">
                          <span>Showing {filteredTasks.length} of {tasks.length} tasks</span>
                          <span>Completed {completedTasks.length} · On-time {onTimeTasks.length} · Late {lateTasks.length}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── TAB: SELF-EVALUATION ── */}
              {activeTab === "evaluation" && (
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
                      title="Self-Evaluation"
                      subtitle="Reflect on the month — achievements, challenges, and goals"
                    />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {([
                        { key: "self_evaluation",  label: "Overall Self Assessment",     placeholder: "How do you rate your overall performance this month?" },
                        { key: "key_achievements", label: "Key Achievements",             placeholder: "What are you most proud of this month?" },
                        { key: "challenges_faced", label: "Challenges Faced",             placeholder: "What obstacles did you encounter?" },
                        { key: "learning_notes",   label: "Learning & Growth",            placeholder: "What did you learn or improve on?" },
                        { key: "support_request",  label: "Support / Resources Needed",  placeholder: "What support would help you perform better?" },
                        { key: "next_month_goals", label: "Goals for Next Month",         placeholder: "What do you aim to achieve next month?" },
                      ] as const).map(({ key, label, placeholder }) => (
                        <div key={key} className="space-y-1.5">
                          <label className="text-xs font-semibold text-slate-700 uppercase tracking-wide">{label}</label>
                          <textarea
                            value={form[key]}
                            disabled={report.status !== "draft"}
                            onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                          />
                        </div>
                      ))}
                    </div>

                    {(report.manager_feedback ?? report.manager_evaluation) && (
                      <div className="mt-6 p-4 bg-indigo-50 border border-indigo-200 rounded-xl">
                        <p className="text-xs font-bold text-indigo-600 uppercase tracking-wide mb-2">Manager Feedback</p>
                        <p className="text-sm text-indigo-800">{report.manager_feedback ?? report.manager_evaluation}</p>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-3 pt-5 mt-5 border-t border-slate-100">
                      {report.status === "draft" && (
                        <>
                          <Button variant="outline" onClick={handleSave} disabled={saving}>
                            {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Save Draft
                          </Button>
                          <Button onClick={handleSubmit} disabled={submitting} className="bg-indigo-600 hover:bg-indigo-700 text-white">
                            {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                            Submit to Manager
                          </Button>
                        </>
                      )}
                      {report.status === "rejected" && (
                        <Button onClick={handleSubmit} disabled={submitting} className="bg-indigo-600 hover:bg-indigo-700 text-white">
                          {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                          Resubmit Report
                        </Button>
                      )}
                      {report.status === "submitted" && !showApprovePanel && !showRejectInput && (
                        <>
                          <Button onClick={() => setShowApprovePanel(true)} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                            <ThumbsUp className="w-4 h-4 mr-2" /> Approve Report
                          </Button>
                          <Button variant="outline" onClick={() => setShowRejectInput(true)} className="text-red-600 border-red-300 hover:bg-red-50">
                            <ThumbsDown className="w-4 h-4 mr-2" /> Return for Revision
                          </Button>
                        </>
                      )}
                      {showApprovePanel && (
                        <div className="flex items-center gap-3 w-full p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                          <label className="text-sm font-semibold text-emerald-700 shrink-0">Score (0–100):</label>
                          <input
                            type="number" min={0} max={100}
                            className="w-24 border border-emerald-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                            value={approveScore}
                            onChange={(e) => setApproveScore(Number(e.target.value))}
                          />
                          <Button onClick={handleApprove} disabled={approving} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                            {approving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ThumbsUp className="w-4 h-4 mr-2" />}
                            Confirm Approve
                          </Button>
                          <Button variant="ghost" onClick={() => setShowApprovePanel(false)}>Cancel</Button>
                        </div>
                      )}
                      {showRejectInput && (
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
