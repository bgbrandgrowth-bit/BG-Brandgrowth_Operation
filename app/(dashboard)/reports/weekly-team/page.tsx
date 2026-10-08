"use client";

import { useEffect, useState, useCallback, useMemo, useTransition } from "react";
import { apiClient } from "@/lib/api-client";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Presentation,
  Building2,
  Users,
  Layers,
  Filter,
  Search,
  Clock,
  CheckCheck,
  Target,
  ShieldAlert,
  Printer,
  TrendingUp,
  Save,
  Send,
  ThumbsUp,
  AlertTriangle,
  ArrowUpDown,
  UserX,
  Lightbulb,
  Sparkles,
  MessageSquareQuote,
  CalendarDays,
} from "lucide-react";

// ─── Helpers ───────────────────────────────────────────────────────────────────

function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function fmtMins(mins: number): string {
  const mVal = Number(mins) || 0;
  const h = Math.floor(mVal / 60);
  const m = mVal % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function getInitials(name: string): string {
  if (!name) return "US";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const TYPE_CONFIG: Record<string, { label: string; colorClass: string; bgClass: string; borderClass: string; icon: string }> = {
  "design-production": {
    label: "Design Production",
    colorClass: "text-purple-700 dark:text-purple-300",
    bgClass: "bg-purple-50 dark:bg-purple-950/20",
    borderClass: "border-purple-200 dark:border-purple-800",
    icon: "🎨"
  },
  "digital-marketing": {
    label: "Digital Marketing",
    colorClass: "text-blue-700 dark:text-blue-300",
    bgClass: "bg-blue-50 dark:bg-blue-950/20",
    borderClass: "border-blue-200 dark:border-blue-800",
    icon: "📢"
  },
  "performance-marketing": {
    label: "Performance Marketing",
    colorClass: "text-rose-700 dark:text-rose-300",
    bgClass: "bg-rose-50 dark:bg-rose-950/20",
    borderClass: "border-rose-200 dark:border-rose-800",
    icon: "📈"
  },
  "photo-shooting": {
    label: "Photo Shooting",
    colorClass: "text-amber-700 dark:text-amber-300",
    bgClass: "bg-amber-50 dark:bg-amber-950/20",
    borderClass: "border-amber-200 dark:border-amber-800",
    icon: "📷"
  },
  "video-production": {
    label: "Video Production",
    colorClass: "text-red-700 dark:text-red-300",
    bgClass: "bg-red-50 dark:bg-red-950/20",
    borderClass: "border-red-200 dark:border-red-800",
    icon: "🎥"
  },
  "unspecified": {
    label: "Unspecified Type",
    colorClass: "text-slate-700 dark:text-slate-300",
    bgClass: "bg-slate-50 dark:bg-slate-900/20",
    borderClass: "border-slate-200 dark:border-slate-800",
    icon: "❓"
  }
};

function getTypeConfig(type: string) {
  if (TYPE_CONFIG[type]) return TYPE_CONFIG[type];
  const label = type
    ? type.split("-").map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(" ")
    : "Unspecified Type";
  return {
    label,
    colorClass: "text-indigo-700 dark:text-indigo-300",
    bgClass: "bg-indigo-50 dark:bg-indigo-950/20",
    borderClass: "border-indigo-200 dark:border-indigo-800",
    icon: "📁"
  };
}

const USER_GRADIENTS = [
  { gradient: "from-indigo-600 to-blue-600", lightBg: "bg-indigo-50/50 dark:bg-indigo-950/20", border: "border-indigo-200 dark:border-indigo-800", text: "text-indigo-700 dark:text-indigo-300" },
  { gradient: "from-purple-600 to-pink-600", lightBg: "bg-purple-50/50 dark:bg-purple-950/20", border: "border-purple-200 dark:border-purple-800", text: "text-purple-700 dark:text-purple-300" },
  { gradient: "from-teal-600 to-emerald-600", lightBg: "bg-teal-50/50 dark:bg-teal-950/20", border: "border-teal-200 dark:border-teal-800", text: "text-teal-700 dark:text-teal-300" },
  { gradient: "from-orange-600 to-amber-600", lightBg: "bg-orange-50/50 dark:bg-orange-950/20", border: "border-orange-200 dark:border-orange-800", text: "text-orange-700 dark:text-orange-300" },
  { gradient: "from-sky-600 to-cyan-600", lightBg: "bg-sky-50/50 dark:bg-sky-950/20", border: "border-sky-200 dark:border-sky-800", text: "text-sky-700 dark:text-sky-300" },
  { gradient: "from-rose-600 to-red-600", lightBg: "bg-rose-50/50 dark:bg-rose-950/20", border: "border-rose-200 dark:border-rose-800", text: "text-rose-700 dark:text-rose-300" },
];

function getUserGradient(index: number) {
  return USER_GRADIENTS[index % USER_GRADIENTS.length];
}

const RISK_CONFIG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  low:      { label: "Low Risk",      color: "text-emerald-700", bg: "bg-emerald-50", border: "border-emerald-200" },
  medium:   { label: "Medium Risk",   color: "text-amber-700",   bg: "bg-amber-50",   border: "border-amber-200" },
  high:     { label: "High Risk",     color: "text-orange-700",  bg: "bg-orange-50",  border: "border-orange-200" },
  critical: { label: "Critical Risk", color: "text-red-700",     bg: "bg-red-50",     border: "border-red-200" },
};

// ─── Excel Exporter ─────────────────────────────────────────────────────────────

function exportToExcel(
  deliverables: any[],
  tasks: any[],
  teamWorkload: any[],
  kpis: any,
  periodLabel: string,
  staffReflections: any[] = []
) {
  const generatedDate = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  
  const th = (txt: string, right = false) =>
    `<td style="background:#1e3a5f;color:#fff;font-weight:700;padding:6px 10px;border:1px solid #1e3a5f;font-size:11px;${right ? "text-align:right" : ""}">${txt}</td>`;
  const td = (txt: string, bold = false, right = false, bg = "") =>
    `<td style="padding:5px 10px;border:1px solid #d1d5db;font-size:11px;${bold ? "font-weight:700;" : ""}${right ? "text-align:right;" : ""}${bg ? `background:${bg};` : ""}">${txt}</td>`;

  const teamRows = teamWorkload.map((m) => `<tr>
    ${td(m.name, true)}
    ${td(m.position || "—")}
    ${td(String(m.assigned_tasks), true, true)}
    ${td(String(m.completed_tasks), true, true, "#ecfdf5")}
    ${td(String(m.completed_deliverables), true, true, "#eff6ff")}
    ${td(`${m.completion_rate}%`, true, true, "#ecfdf5")}
    ${td(fmtMins(m.time_logged_minutes), false, true)}
  </tr>`).join("");

  const reflectionRows = staffReflections.map((r, i) => `<tr>
    ${td(String(i + 1), false, true)}
    ${td(r.name, true)}
    ${td(r.position || "—")}
    ${td(r.has_submitted || r.what_went_well || r.what_went_wrong ? "Submitted" : "Pending", true, false, r.has_submitted ? "#d1fae5" : "#fef3c7")}
    ${td((r.risk_level || "low").toUpperCase(), true)}
    ${td(r.what_went_well || "—")}
    ${td(r.what_went_wrong || "—")}
    ${td(r.why_it_went_wrong || "—")}
    ${td(r.support_needed || "—")}
  </tr>`).join("");

  const delivRows = deliverables.map((d, i) => `<tr>
    ${td(String(i + 1), false, true)}
    ${td(d.name)}
    ${td(d.type || "—")}
    ${td(d.customer_name)}
    ${td(d.assigned_staff || "—")}
    ${td(formatDisplayDate(d.request_date))}
    ${td(formatDisplayDate(d.due_date))}
    ${td(formatDisplayDate(d.completed_at))}
    ${td((d.status || "").replace(/_/g, " ").toUpperCase(), true, false, d.status === "completed" ? "#d1fae5" : d.status === "overdue" ? "#fee2e2;color:#b91c1c" : d.status === "in_progress" ? "#dbeafe" : "#f3f4f6")}
    ${td(`${d.progress_pct}%`, true, true)}
  </tr>`).join("");

  const taskRows = tasks.map((t, i) => `<tr>
    ${td(String(i + 1), false, true)}
    ${td(t.title)}
    ${td(t.deliverable_name || "—")}
    ${td(t.customer_name || "—")}
    ${td(t.assignee_name || "—")}
    ${td(formatDisplayDate(t.due_date))}
    ${td(formatDisplayDate(t.completed_at))}
    ${td(fmtMins(t.minutes_logged), false, true)}
    ${td("COMPLETED", true, false, "#d1fae5")}
  </tr>`).join("");

  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
<head><meta charset="UTF-8">
  <xml><x:ExcelWorkbook><x:ExcelWorksheets>
    <x:ExcelWorksheet><x:Name>Weekly Operations Report</x:Name>
    <x:WorksheetOptions><x:Selected/><x:Print><x:FitWidth/><x:Landscape/></x:Print></x:WorksheetOptions>
    </x:ExcelWorksheet>
  </x:ExcelWorksheets></x:ExcelWorkbook></xml>
</head>
<body style="font-family:Arial;font-size:11px">
  <h2 style="color:#1e3a5f;font-size:16px;margin-bottom:2px">Weekly Team Report</h2>
  <p style="font-size:10px;color:#666;margin-bottom:10px">Period: ${periodLabel} &nbsp;·&nbsp; Generated: ${generatedDate}</p>

  <h3 style="color:#1e3a5f;font-size:12px;margin-bottom:4px">KPI Summary</h3>
  <table style="border-collapse:collapse;margin-bottom:16px">
    <thead>
      <tr>
        ${th("Active Staff")}
        ${th("Tasks Assigned")}
        ${th("Completed Tasks")}
        ${th("Deliverables Done")}
        ${th("Hours Logged")}
      </tr>
    </thead>
    <tbody>
      <tr>
        ${td(String(kpis.active_staff), true, true, "#f8fafc")}
        ${td(String(kpis.tasks_assigned), true, true, "#eff6ff")}
        ${td(String(kpis.completed_tasks), true, true, "#ecfdf5")}
        ${td(String(kpis.deliverables_done), true, true, "#f0fdf4")}
        ${td(fmtMins(kpis.hours_logged_minutes), true, true, "#fffbeb")}
      </tr>
    </tbody>
  </table>

  <h3 style="color:#1e3a5f;font-size:12px;margin-bottom:4px">Team Member Workload & Task Progress</h3>
  <table style="border-collapse:collapse;margin-bottom:16px">
    <thead>
      <tr>
        ${th("Team Member")}
        ${th("Position")}
        ${th("Assigned Tasks")}
        ${th("Completed Tasks")}
        ${th("Deliverables Done")}
        ${th("Progress Rate")}
        ${th("Time Logged")}
      </tr>
    </thead>
    <tbody>
      ${teamRows}
    </tbody>
  </table>

  <h3 style="color:#1e3a5f;font-size:12px;margin-bottom:4px">Team Member Reflections & Solutions</h3>
  <table style="border-collapse:collapse;margin-bottom:16px">
    <thead>
      <tr>
        ${th("No.")}
        ${th("Team Member")}
        ${th("Position")}
        ${th("Status")}
        ${th("Risk Level")}
        ${th("What Went Well (Key Wins)")}
        ${th("What Went Wrong (Challenges)")}
        ${th("Root Cause Analysis")}
        ${th("Solution & Support Needed")}
      </tr>
    </thead>
    <tbody>
      ${reflectionRows}
    </tbody>
  </table>

  <h3 style="color:#1e3a5f;font-size:12px;margin-bottom:4px">Completed Deliverables</h3>
  <table style="border-collapse:collapse;margin-bottom:16px">
    <thead>
      <tr>
        ${th("No.")}
        ${th("Deliverable Title")}
        ${th("Type")}
        ${th("Customer")}
        ${th("Assignee")}
        ${th("Request Date")}
        ${th("Due Date")}
        ${th("Completed Date")}
        ${th("Status")}
        ${th("Progress %")}
      </tr>
    </thead>
    <tbody>
      ${delivRows}
    </tbody>
  </table>

  <h3 style="color:#1e3a5f;font-size:12px;margin-bottom:4px">Completed Tasks</h3>
  <table style="border-collapse:collapse">
    <thead>
      <tr>
        ${th("No.")}
        ${th("Task Title")}
        ${th("Deliverable")}
        ${th("Customer")}
        ${th("Assignee")}
        ${th("Due Date")}
        ${th("Completed Date")}
        ${th("Time Logged")}
        ${th("Status")}
      </tr>
    </thead>
    <tbody>
      ${taskRows}
    </tbody>
  </table>
</body></html>`;

  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const filePeriod = periodLabel.replace(/[\/\s:]+/g, "-");
  a.download = `weekly-team-report-${filePeriod}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ─── Main Component ────────────────────────────────────────────────────────────

export default function WeeklyTeamReportPage() {
  const [weekStart, setWeekStart] = useState<string>(() => formatDate(getMonday(new Date())));
  const [departmentId, setDepartmentId] = useState<string>("6");

  // Filters State
  const [customer, setCustomer] = useState("all");
  const [selectedUser, setSelectedUser] = useState("all");
  const [selectedType, setSelectedType] = useState("all");
  const [status, setStatus] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"overview" | "deliverables" | "tasks" | "reflection">("overview");
  const [sortBy, setSortBy] = useState<"assigned" | "name" | "completion" | "logged" | "overdue">("assigned");

  // Data State
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, startRefresh] = useTransition();
  const [reportData, setReportData] = useState<any>(null);

  // Reflection form state
  const [reflections, setReflections] = useState({
    what_went_well: "",
    what_went_wrong: "",
    why_it_went_wrong: "",
    management_action: "",
    next_week_focus: "",
    risk_level: "low",
  });

  // Team member reflections state & handlers
  const [reflectionStatusFilter, setReflectionStatusFilter] = useState<"all" | "submitted" | "pending">("all");
  const [reflectionSearchQuery, setReflectionSearchQuery] = useState("");
  const [editedStaffReflections, setEditedStaffReflections] = useState<any[]>([]);
  const [savingStaffReflections, setSavingStaffReflections] = useState(false);
  const [savingUserId, setSavingUserId] = useState<number | null>(null);

  const staffReflections = useMemo(() => {
    return (reportData?.staff_reflections as any[]) || [];
  }, [reportData?.staff_reflections]);

  useEffect(() => {
    if (reportData?.staff_reflections) {
      setEditedStaffReflections(JSON.parse(JSON.stringify(reportData.staff_reflections)));
    }
  }, [reportData?.staff_reflections]);

  const handleMemberReflectionChange = (userId: number, field: string, value: string) => {
    setEditedStaffReflections((prev) =>
      prev.map((m) => {
        if (m.user_id === userId) {
          const updated = { ...m, [field]: value };
          const hasContent = !!(
            (updated.what_went_well && updated.what_went_well.trim()) ||
            (updated.what_went_wrong && updated.what_went_wrong.trim()) ||
            (updated.support_needed && updated.support_needed.trim())
          );
          updated.has_submitted = hasContent;
          updated.status = hasContent ? "submitted" : "pending";
          return updated;
        }
        return m;
      })
    );
  };

  const handleSaveStaffReflections = async () => {
    if (!editedStaffReflections || editedStaffReflections.length === 0) return;
    setSavingStaffReflections(true);
    try {
      await apiClient.request("/reports/weekly-team/staff-reflections", {
        method: "POST",
        body: JSON.stringify({
          week_start: weekStart,
          staff_reflections: editedStaffReflections,
        }),
      });
      await fetchReport();
    } catch (err: any) {
      alert("Failed to save team reflections: " + (err?.message || "Unknown error"));
    } finally {
      setSavingStaffReflections(false);
    }
  };

  const handleSaveSingleStaffReflection = async (userId: number) => {
    const listToSearch = editedStaffReflections.length > 0 ? editedStaffReflections : staffReflections;
    const memberToSave = listToSearch.find((m) => m.user_id === userId);
    if (!memberToSave) return;

    setSavingUserId(userId);
    try {
      await apiClient.request("/reports/weekly-team/staff-reflections", {
        method: "POST",
        body: JSON.stringify({
          week_start: weekStart,
          staff_reflections: [memberToSave],
        }),
      });
      await fetchReport();
    } catch (err: any) {
      alert("Failed to save reflection: " + (err?.message || "Unknown error"));
    } finally {
      setSavingUserId(null);
    }
  };

  const currentReflectionsList = useMemo(() => {
    return editedStaffReflections.length > 0 ? editedStaffReflections : staffReflections;
  }, [editedStaffReflections, staffReflections]);

  const filteredStaffReflections = useMemo(() => {
    let list = [...currentReflectionsList];

    if (reflectionStatusFilter === "submitted") {
      list = list.filter((m: any) => m.has_submitted || m.what_went_well || m.what_went_wrong || m.support_needed);
    } else if (reflectionStatusFilter === "pending") {
      list = list.filter((m: any) => !m.has_submitted && !m.what_went_well && !m.what_went_wrong && !m.support_needed);
    }

    if (reflectionSearchQuery.trim()) {
      const q = reflectionSearchQuery.toLowerCase();
      list = list.filter((m: any) =>
        (m.name && m.name.toLowerCase().includes(q)) ||
        (m.position && m.position.toLowerCase().includes(q)) ||
        (m.what_went_well && m.what_went_well.toLowerCase().includes(q)) ||
        (m.what_went_wrong && m.what_went_wrong.toLowerCase().includes(q)) ||
        (m.support_needed && m.support_needed.toLowerCase().includes(q)) ||
        (m.why_it_went_wrong && m.why_it_went_wrong.toLowerCase().includes(q))
      );
    }

    return list;
  }, [currentReflectionsList, reflectionStatusFilter, reflectionSearchQuery]);

  const submittedReflectionsCount = useMemo(() => {
    return currentReflectionsList.filter((m: any) => m.has_submitted || m.what_went_well || m.what_went_wrong || m.support_needed).length;
  }, [currentReflectionsList]);

  const weekEndDate = useMemo(() => {
    const start = new Date(weekStart);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return formatDate(end);
  }, [weekStart]);

  const periodLabel = useMemo(() => {
    const startStr = formatDisplayDate(weekStart);
    const endStr = formatDisplayDate(weekEndDate);
    return `${startStr} – ${endStr}`;
  }, [weekStart, weekEndDate]);

  // Fetch Report Data
  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let url = "/reports/weekly-team/generate";
      const payload: any = { week_start: weekStart, department_id: departmentId || "6" };

      const res = await apiClient.request<{ success: boolean; data: any }>(url, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (res.data) {
        setReportData(res.data);
        if (res.data.selected_department_id && !departmentId) {
          setDepartmentId(String(res.data.selected_department_id));
        } else if (res.data.report?.department_id && !departmentId) {
          setDepartmentId(String(res.data.report.department_id));
        }

        const rep = res.data.report;
        if (rep) {
          setReflections({
            what_went_well: rep.what_went_well || "",
            what_went_wrong: rep.what_went_wrong || "",
            why_it_went_wrong: rep.why_it_went_wrong || "",
            management_action: rep.management_action || "",
            next_week_focus: rep.next_week_focus || "",
            risk_level: rep.risk_level || "low",
          });
        }
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load Weekly Team Report.");
    } finally {
      setLoading(false);
    }
  }, [weekStart, departmentId]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handlePrevWeek = () => {
    const cur = new Date(weekStart);
    cur.setDate(cur.getDate() - 7);
    setWeekStart(formatDate(getMonday(cur)));
  };

  const handleNextWeek = () => {
    const cur = new Date(weekStart);
    cur.setDate(cur.getDate() + 7);
    setWeekStart(formatDate(getMonday(cur)));
  };

  const handleCurrentWeek = () => {
    setWeekStart(formatDate(getMonday(new Date())));
  };

  const handleResetFilters = () => {
    setCustomer("all");
    setSelectedUser("all");
    setSelectedType("all");
    setStatus("all");
    setSearchQuery("");
  };

  const handleSaveReflections = async () => {
    if (!reportData?.report?.id) return;
    setSaving(true);
    try {
      await apiClient.request(`/reports/weekly-team/${reportData.report.id}`, {
        method: "PATCH",
        body: JSON.stringify(reflections),
      });
      await fetchReport();
    } catch (err: any) {
      alert("Failed to save reflections: " + (err?.message || "Unknown error"));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitReport = async () => {
    if (!reportData?.report?.id) return;
    setSubmitting(true);
    try {
      await apiClient.request(`/reports/weekly-team/${reportData.report.id}/submit`, {
        method: "POST",
      });
      await fetchReport();
    } catch (err: any) {
      alert("Failed to submit report: " + (err?.message || "Unknown error"));
    } finally {
      setSubmitting(false);
    }
  };

  const [exportingPptx, setExportingPptx] = useState(false);
  const [pptxNotif, setPptxNotif] = useState<{ type: "success" | "error"; msg: string } | null>(null);

  const handlePrintPDF = () => {
    const originalTitle = document.title;
    document.title = `weekly-team-report-${periodLabel.replace(/[\/\s:]+/g, "-")}`;
    window.print();
    setTimeout(() => {
      document.title = originalTitle;
    }, 100);
  };


  // Filtered Deliverables
  const filteredDeliverables = useMemo(() => {
    let list = [...(reportData?.deliverables ?? [])];

    // Authoritative Weekly Team Report Rule:
    // Deliverables must be included ONLY when: deliverable.dueDate >= weekStart AND deliverable.dueDate <= weekEndDate
    list = list.filter((d) => {
      if (!d.due_date) return false;
      const dDate = d.due_date.slice(0, 10);
      return dDate >= weekStart && dDate <= weekEndDate;
    });

    if (customer !== "all") {
      list = list.filter((d) => String(d.crm_client_id) === customer || (d.customer_name && d.customer_name.toLowerCase().includes(customer.toLowerCase())));
    }

    if (selectedUser !== "all") {
      list = list.filter((d) => {
        if (selectedUser === "unassigned") return !d.assigned_staff || d.assigned_staff === "Unassigned";
        return String(d.assigned_to) === selectedUser || String(d.assigned_staff_id) === selectedUser || (d.assigned_staff && d.assigned_staff.toLowerCase().includes(selectedUser.toLowerCase()));
      });
    }

    if (selectedType !== "all") {
      list = list.filter((d) => (selectedType === "unspecified" ? !d.type || d.type === "unspecified" : d.type === selectedType));
    }

    if (status !== "all") {
      list = list.filter((d) => {
        if (status === "completed") return d.status === "completed" || d.status === "done";
        if (status === "in_progress") return d.status === "in_progress" || d.status === "review";
        return d.status === status;
      });
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((d) =>
        (d.name && d.name.toLowerCase().includes(q)) ||
        (d.customer_name && d.customer_name.toLowerCase().includes(q)) ||
        (d.assigned_staff && d.assigned_staff.toLowerCase().includes(q))
      );
    }

    return list;
  }, [reportData?.deliverables, customer, selectedUser, selectedType, status, searchQuery, weekStart, weekEndDate]);

  // Filtered Tasks
  const filteredTasks = useMemo(() => {
    let list = [...(reportData?.tasks ?? [])];

    // Deliverable IDs of the week
    const weeklyDelivIds = new Set((reportData?.deliverables ?? []).map((d: any) => String(d.id)));

    list = list.filter((t) => {
      const delivId = t.deliverable_id || t.prod_deliverable_id;
      if (delivId && weeklyDelivIds.has(String(delivId))) return true;
      if (!t.due_date) return false;
      const tDate = t.due_date.slice(0, 10);
      return tDate >= weekStart && tDate <= weekEndDate;
    });

    if (customer !== "all") {
      list = list.filter((t) => t.customer_name && t.customer_name.toLowerCase().includes(customer.toLowerCase()));
    }

    if (selectedUser !== "all") {
      list = list.filter((t) => String(t.assignee_id) === selectedUser || (t.assignee_name && t.assignee_name.toLowerCase().includes(selectedUser.toLowerCase())));
    }

    if (status !== "all") {
      list = list.filter((t) => {
        if (status === "completed") return t.status === "completed" || t.status === "done";
        if (status === "in_progress") return t.status === "in_progress" || t.status === "review";
        return t.status === status;
      });
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((t) =>
        (t.title && t.title.toLowerCase().includes(q)) ||
        (t.deliverable_name && t.deliverable_name.toLowerCase().includes(q)) ||
        (t.assignee_name && t.assignee_name.toLowerCase().includes(q))
      );
    }

    // Sort Due Date ASC, then title ASC
    list.sort((a, b) => {
      const dueA = (a.due_date || "9999-99-99").slice(0, 10);
      const dueB = (b.due_date || "9999-99-99").slice(0, 10);
      if (dueA !== dueB) return dueA.localeCompare(dueB);
      return (a.title || "").localeCompare(b.title || "");
    });

    return list;
  }, [reportData?.tasks, customer, selectedUser, status, searchQuery, weekStart, weekEndDate]);

  // Group completed tasks by daily completion date
  const dailyGroupedTasks = useMemo(() => {
    const groups: Record<string, any[]> = {};

    for (const task of filteredTasks) {
      const dateKey = task.completed_date || "unknown";
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(task);
    }

    // Sort date keys (most recent first), with "unknown" at the end
    const sortedKeys = Object.keys(groups).sort((a, b) => {
      if (a === "unknown") return 1;
      if (b === "unknown") return -1;
      return b.localeCompare(a);
    });

    return sortedKeys.map((dateKey) => {
      let label: string;
      if (dateKey === "unknown") {
        label = "Unknown Date";
      } else {
        const d = new Date(dateKey + "T00:00:00");
        label = d.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
      }
      return { date: dateKey, label, tasks: groups[dateKey] };
    });
  }, [filteredTasks]);

  // Filtered & Sorted Team Workload
  const filteredTeamWorkload = useMemo(() => {
    let list = [...(reportData?.team_workload ?? [])];

    if (selectedUser !== "all" && selectedUser !== "unassigned") {
      list = list.filter((m) => String(m.user_id) === selectedUser);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((m) => m.name && m.name.toLowerCase().includes(q));
    }

    if (sortBy === "assigned") {
      list.sort((a, b) => b.assigned_tasks - a.assigned_tasks || b.completed_tasks - a.completed_tasks);
    } else if (sortBy === "name") {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === "completion") {
      list.sort((a, b) => b.completion_rate - a.completion_rate || b.completed_tasks - a.completed_tasks);
    } else if (sortBy === "logged") {
      list.sort((a, b) => b.time_logged_minutes - a.time_logged_minutes);
    } else if (sortBy === "overdue") {
      list.sort((a, b) => (b.overdue_tasks || 0) - (a.overdue_tasks || 0));
    }

    return list;
  }, [reportData?.team_workload, selectedUser, searchQuery, sortBy]);

  const kpis = useMemo(() => {
    const baseKpis = reportData?.kpis || {};
    return {
      active_staff: baseKpis.active_staff || 0,
      on_leave: baseKpis.on_leave || 0,
      tasks_assigned: baseKpis.tasks_assigned || 0,
      new_requests: baseKpis.new_requests || 0,
      completed_tasks: baseKpis.completed_tasks || 0,
      completion_rate: baseKpis.completion_rate || 0,
      deliverables_done: baseKpis.deliverables_done || 0,
      blocked_items: baseKpis.blocked_items || 0,
      hours_logged_minutes: baseKpis.hours_logged_minutes || 0,
      tasks_overdue: baseKpis.tasks_overdue || 0,
    };
  }, [reportData?.kpis]);

  const reportStatus = reportData?.report?.status || "draft";
  const riskInfo = RISK_CONFIG[reflections.risk_level || "low"] || RISK_CONFIG.low;
  const deptName = reportData?.report?.department?.name || "Production";

  const handleExportPPTX = async () => {
    if (exportingPptx) return;
    if (!reportData) {
      setPptxNotif({ type: "error", msg: "No report data available to export." });
      setTimeout(() => setPptxNotif(null), 4000);
      return;
    }
    setExportingPptx(true);
    setPptxNotif(null);
    try {
      // 1. Authoritative Backend PPTX generation (as required by Section 20-21)
      const token = typeof window !== "undefined" ? localStorage.getItem("token") || localStorage.getItem("auth_token") : null;
      const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";
      let downloaded = false;

      try {
        const query = new URLSearchParams({
          week_start: weekStart,
          week_end: weekEndDate,
          department_id: departmentId || "production",
        });
        const res = await fetch(`${backendUrl}/reports/weekly-team/export/pptx?${query.toString()}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (res.ok) {
          const blob = await res.blob();
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `Weekly_Team_Report_${weekStart}_${weekEndDate}.pptx`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.URL.revokeObjectURL(url);
          downloaded = true;
        }
      } catch (beErr) {
        console.warn("[Backend PPTX export failed, falling back to client-side]", beErr);
      }

      if (!downloaded) {
        const { exportToPowerPoint } = await import("@/lib/export-pptx");
        await exportToPowerPoint({
          deliverables:  filteredDeliverables,
          tasks:         filteredTasks,
          teamWorkload:  filteredTeamWorkload,
          kpis,
          reflections,
          periodLabel,
          weekStart,
          weekEnd:       weekEndDate,
          deptName,
          managerName:   reportData?.report?.manager?.name || "Admin User",
          reportStatus,
          riskLevel:     reflections.risk_level || "low",
          staffReflections,
        });
      }

      setPptxNotif({ type: "success", msg: "PowerPoint report exported successfully." });
      setTimeout(() => setPptxNotif(null), 5000);
    } catch (err: any) {
      console.error("[PPTX Export Error]", err);
      const isNoData = err?.message?.includes("No report data");
      setPptxNotif({
        type: "error",
        msg: isNoData
          ? "No report data available to export."
          : "Unable to export PowerPoint. Please try again.",
      });
      setTimeout(() => setPptxNotif(null), 5000);
    } finally {
      setExportingPptx(false);
    }
  };

  return (
    <div id="print-report-area" className="w-full p-3 md:p-4 space-y-3">
      {/* Landscape print configuration CSS */}
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          @page {
            size: A4 landscape;
            margin: 0.8cm;
          }
          body * {
            visibility: hidden;
          }
          #print-report-area, #print-report-area * {
            visibility: visible;
          }
          #print-report-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: white !important;
            color: black !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .no-print, button, select, input, .lucide, footer {
            display: none !important;
          }
          .grid {
            display: grid !important;
            grid-template-columns: repeat(4, 1fr) !important;
            gap: 12px !important;
          }
          .card {
            border: 1px solid #cbd5e1 !important;
            box-shadow: none !important;
            background: white !important;
          }
          table {
            border-collapse: collapse !important;
            width: 100% !important;
          }
        }
      `}} />

        {/* ── 1. COMPACT PAGE HEADER ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
          <div>
            <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Weekly Team Report</h1>
            <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
              Weekly department operations, team capacity, task workload distribution, and reflections
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {/* ── 2. WEEK CONTROL BAR ─────────────────────────────────────────── */}
          <Card className="border shadow-sm no-print bg-card">
            <CardContent className="p-3.5 flex flex-wrap items-center justify-between gap-4">
              {/* Left / Center: Prev Week | Date Period | Next Week */}
              <div className="flex items-center gap-2 sm:gap-3">
                <Button variant="outline" size="sm" onClick={handlePrevWeek} className="h-9 px-3 text-xs font-semibold">
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Prev Week
                </Button>

                <div className="text-center px-3 sm:px-4 py-0.5 border-x">
                  <span className="text-xs font-bold text-foreground block">{periodLabel}</span>
                  <span className="text-[10px] text-muted-foreground font-medium">Weekly Team Period</span>
                </div>

                <Button variant="outline" size="sm" onClick={handleNextWeek} className="h-9 px-3 text-xs font-semibold">
                  Next Week
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>

                <Button variant="ghost" size="sm" onClick={handleCurrentWeek} className="h-9 px-2 text-xs text-muted-foreground hover:text-foreground">
                  This Week
                </Button>
              </div>

              {/* Right Controls: Department Selector | Refresh | Print | Export */}
              <div className="flex flex-wrap items-center gap-2">
                {reportData?.departments && reportData.departments.length > 0 && (
                  <div className="flex items-center gap-1.5 bg-background border rounded-lg px-3 py-1 shadow-sm">
                    <Building2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <select
                      value={departmentId}
                      onChange={(e) => setDepartmentId(e.target.value)}
                      className="text-xs font-semibold bg-transparent border-0 focus:outline-none cursor-pointer text-foreground"
                    >
                      {reportData.departments.map((d: any) => (
                        <option key={d.id} value={d.id} className="bg-popover text-popover-foreground">
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <Button variant="outline" size="sm" onClick={() => startRefresh(() => { fetchReport() })} disabled={loading || isRefreshing} className="h-9 text-xs">
                  <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading || isRefreshing ? "animate-spin" : ""}`} />
                  Refresh
                </Button>

                <Button variant="outline" size="sm" onClick={handlePrintPDF} className="h-9 text-xs">
                  <Printer className="w-3.5 h-3.5 mr-1.5" />
                  Print
                </Button>

                <Button
                  variant="default"
                  size="sm"
                  onClick={() => exportToExcel(filteredDeliverables, filteredTasks, filteredTeamWorkload, kpis, periodLabel, currentReflectionsList)}
                  className="h-9 text-xs bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5" />
                  Export
                </Button>

                <Button
                  variant="default"
                  size="sm"
                  onClick={handleExportPPTX}
                  disabled={exportingPptx || loading || !reportData}
                  title={!reportData ? "No report data available to export." : "Export as PowerPoint presentation"}
                  className="h-9 text-xs bg-blue-700 hover:bg-blue-800 text-white shadow-sm font-semibold"
                >
                  {exportingPptx
                    ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    : <Presentation className="w-3.5 h-3.5 mr-1.5" />}
                  {exportingPptx ? "Generating…" : "Export PowerPoint"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* ── PPTX Export Notification ──────────────────────────────── */}
          {pptxNotif && (
            <div
              className={`flex items-center justify-between rounded-lg px-4 py-3 text-xs font-medium shadow-sm border no-print transition-all duration-300
                ${pptxNotif.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/20 dark:border-emerald-800 dark:text-emerald-300"
                  : "bg-red-50 border-red-200 text-red-700 dark:bg-red-950/20 dark:border-red-800 dark:text-red-300"}`}
            >
              <div className="flex items-center gap-2">
                {pptxNotif.type === "success"
                  ? <CheckCircle2 className="w-4 h-4 shrink-0" />
                  : <AlertCircle className="w-4 h-4 shrink-0" />}
                <span>{pptxNotif.msg}</span>
              </div>
              <button
                onClick={() => setPptxNotif(null)}
                className="ml-4 text-current opacity-60 hover:opacity-100 font-bold text-sm leading-none"
                aria-label="Dismiss"
              >
                ×
              </button>
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div className="flex items-center justify-between text-red-600 bg-red-50 border border-red-200 rounded-lg p-4 text-xs no-print">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              <Button variant="outline" size="sm" onClick={fetchReport} className="h-7 text-xs border-red-300">
                Retry
              </Button>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-24 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin mr-3 text-indigo-500" /> Loading Weekly Team Report…
            </div>
          ) : (
            <>
              {/* ── 3. DEPARTMENT HEADER / BANNER CARD ────────────────────────── */}
              {reportData?.report && (
                <Card className="border shadow-sm bg-gradient-to-r from-card to-accent/20">
                  <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-base font-bold tracking-tight">
                            {deptName} — Weekly Team Report
                          </h2>
                          <Badge variant={reportStatus === "approved" ? "default" : "secondary"} className="capitalize text-[10px]">
                            {reportStatus}
                          </Badge>
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${riskInfo.bg} ${riskInfo.color} ${riskInfo.border}`}>
                            {riskInfo.label}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Manager: <span className="font-medium text-foreground">{reportData.report.manager?.name || "Admin User"}</span> • Period: {periodLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 no-print">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleSaveReflections}
                        disabled={saving || reportStatus === "locked"}
                        className="h-8 text-xs"
                      >
                        <Save className={`w-3.5 h-3.5 mr-1.5 ${saving ? "animate-spin" : ""}`} />
                        Save Draft
                      </Button>

                      {reportStatus === "draft" && (
                        <Button
                          size="sm"
                          onClick={handleSubmitReport}
                          disabled={submitting}
                          className="h-8 text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
                        >
                          <Send className={`w-3.5 h-3.5 mr-1.5 ${submitting ? "animate-spin" : ""}`} />
                          Submit Report
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* ── 4. 5 HORIZONTAL KPI CARDS (Matching Monthly Operations) ───────── */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {/* 1. ACTIVE STAFF */}
                <Card className="border shadow-sm">
                  <CardContent className="p-4 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span className="text-[10px] font-bold uppercase tracking-wider">Active Staff</span>
                      <Users className="w-4 h-4 text-blue-500" />
                    </div>
                    <div className="text-2xl font-bold text-foreground mt-2">{kpis.active_staff}</div>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {kpis.active_staff} total staff • {kpis.on_leave} on leave
                    </p>
                  </CardContent>
                </Card>

                {/* 2. TASKS ASSIGNED */}
                <Card className="border shadow-sm">
                  <CardContent className="p-4 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span className="text-[10px] font-bold uppercase tracking-wider">Tasks Assigned</span>
                      <Target className="w-4 h-4 text-indigo-500" />
                    </div>
                    <div className="text-2xl font-bold text-foreground mt-2">{kpis.tasks_assigned}</div>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {kpis.new_requests} new tasks created
                    </p>
                  </CardContent>
                </Card>

                {/* 3. COMPLETED TASKS */}
                <Card className="border shadow-sm border-emerald-100 bg-emerald-50/10">
                  <CardContent className="p-4 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between text-emerald-600">
                      <span className="text-[10px] font-bold uppercase tracking-wider">Completed Tasks</span>
                      <CheckCheck className="w-4 h-4" />
                    </div>
                    <div className="flex items-baseline justify-between mt-2">
                      <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{kpis.completed_tasks}</p>
                      <span className="text-xs bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 px-1.5 py-0.5 rounded font-bold">
                        {kpis.completion_rate}%
                      </span>
                    </div>
                    <div className="mt-2 space-y-1">
                      <div className="w-full h-1.5 bg-emerald-100 dark:bg-emerald-950/40 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, kpis.completion_rate)}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-emerald-600 font-medium">
                        {kpis.completion_rate}% completion rate
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* 4. DELIVERABLES DONE */}
                <Card className="border shadow-sm border-purple-100 bg-purple-50/10">
                  <CardContent className="p-4 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between text-purple-600">
                      <span className="text-[10px] font-bold uppercase tracking-wider">Deliverables Done</span>
                      <Layers className="w-4 h-4" />
                    </div>
                    <div className="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-2">{kpis.deliverables_done}</div>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {kpis.blocked_items} blocked items
                    </p>
                  </CardContent>
                </Card>

                {/* 5. HOURS LOGGED */}
                <Card className="border shadow-sm border-amber-100 bg-amber-50/10">
                  <CardContent className="p-4 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between text-amber-600">
                      <span className="text-[10px] font-bold uppercase tracking-wider">Hours Logged</span>
                      <Clock className="w-4 h-4" />
                    </div>
                    <div className="text-2xl font-bold text-foreground mt-2">{fmtMins(kpis.hours_logged_minutes)}</div>
                    <p className={`text-[11px] mt-1 ${kpis.tasks_overdue > 0 ? "text-red-600 dark:text-red-400 font-bold" : "text-muted-foreground"}`}>
                      {kpis.tasks_overdue} overdue tasks
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* ── 5. TABS ──────────────────────────────────────────────────────── */}
              <div className="space-y-4">
                <div className="flex border-b text-xs font-semibold gap-6 no-print">
                  <button
                    onClick={() => setActiveTab("overview")}
                    className={`pb-3 relative transition-colors ${
                      activeTab === "overview" ? "text-primary border-b-2 border-primary font-bold" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      <span>Team Overview ({filteredTeamWorkload.length} Members)</span>
                    </div>
                  </button>

                  <button
                    onClick={() => setActiveTab("deliverables")}
                    className={`pb-3 relative transition-colors ${
                      activeTab === "deliverables" ? "text-primary border-b-2 border-primary font-bold" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4" />
                      <span>Completed Deliverables ({kpis.deliverables_done})</span>
                    </div>
                  </button>

                  <button
                    onClick={() => setActiveTab("tasks")}
                    className={`pb-3 relative transition-colors ${
                      activeTab === "tasks" ? "text-primary border-b-2 border-primary font-bold" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <CheckCheck className="w-4 h-4" />
                      <span>Completed Tasks ({kpis.completed_tasks})</span>
                    </div>
                  </button>

                  <button
                    onClick={() => setActiveTab("reflection")}
                    className={`pb-3 relative transition-colors ${
                      activeTab === "reflection" ? "text-primary border-b-2 border-primary font-bold" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      <span>Weekly Review & Reflection</span>
                    </div>
                  </button>
                </div>

                {/* ── 6 & 7. TAB 1: TEAM OVERVIEW GRID (Deliverables by Assignee Quick View) ── */}
                {activeTab === "overview" && (
                  <div className="space-y-4">
                    {/* Header Card matching Monthly Operations Report Deliverables by Assignee Quick View */}
                    <Card className="border shadow-sm">
                      <CardHeader className="pb-3 pt-4 px-4 border-b">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <CardTitle className="text-sm font-bold flex items-center gap-2">
                              <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                              TEAM MEMBER WORKLOAD & TASK PROGRESS
                            </CardTitle>
                            <CardDescription className="text-[11px]">
                              Weekly workload, task completion, and hours logged this week.
                            </CardDescription>
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5 no-print">
                            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900">
                              {filteredTeamWorkload.length} Members
                            </span>

                            {/* Search */}
                            <div className="relative w-44">
                              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                              <input
                                type="text"
                                placeholder="Search member..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full h-8 pl-8 pr-2 text-xs bg-background border rounded-md focus:outline-none focus:ring-1 focus:ring-primary"
                              />
                            </div>

                            {/* Sort Selector */}
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <ArrowUpDown className="w-3.5 h-3.5" />
                              <select
                                value={sortBy}
                                onChange={(e: any) => setSortBy(e.target.value)}
                                className="h-8 px-2 text-xs font-medium bg-background border rounded-md focus:outline-none focus:ring-1 focus:ring-primary"
                              >
                                <option value="assigned">Sort by Workload</option>
                                <option value="name">Name (A – Z)</option>
                                <option value="completion">Completion %</option>
                                <option value="logged">Hours Logged</option>
                                <option value="overdue">Overdue Tasks</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      </CardHeader>

                      <CardContent className="p-4">
                        {/* Empty State */}
                        {filteredTeamWorkload.length === 0 ? (
                          <div className="py-12 text-center space-y-3 flex flex-col items-center justify-center">
                            <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
                              <UserX className="w-6 h-6" />
                            </div>
                            <h4 className="text-sm font-bold text-foreground">No team members found</h4>
                            <p className="text-xs text-muted-foreground max-w-sm">
                              There are no active team members in this department for the selected week.
                            </p>
                          </div>
                        ) : (
                          /* Responsive Grid: 4 per row Desktop (xl), 2 Tablet (md), 1 Mobile */
                          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                            {filteredTeamWorkload.map((member: any, idx: number) => {
                              const uGrad = getUserGradient(idx);
                              const isSelected = selectedUser === String(member.user_id);
                              const isFull = member.completion_rate === 100;
                              const isGood = member.completion_rate >= 50;

                              return (
                                <Card
                                  key={member.user_id}
                                  onClick={() => setSelectedUser(isSelected ? "all" : String(member.user_id))}
                                  className={`border shadow-sm transition-all duration-200 cursor-pointer hover:shadow-md ${
                                    isSelected
                                      ? "ring-2 ring-indigo-500 border-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/20"
                                      : "hover:border-indigo-300 dark:hover:border-indigo-700"
                                  }`}
                                >
                                  <CardContent className="p-4 space-y-3">
                                    {/* 1. Header: Avatar Initials [HP], Name, Department/Position, Workload % */}
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${uGrad.gradient} text-white font-bold text-xs flex items-center justify-center shadow-sm shrink-0`}>
                                          {getInitials(member.name)}
                                        </div>
                                        <div className="min-w-0">
                                          <h4 className="text-xs font-bold text-foreground truncate" title={member.name}>
                                            {member.name}
                                          </h4>
                                          <p className="text-[11px] text-muted-foreground truncate" title={member.position || deptName}>
                                            {member.position || deptName}
                                          </p>
                                        </div>
                                      </div>
                                      <Badge variant="secondary" className="text-[10px] font-bold shrink-0 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-800">
                                        {member.workload_pct || 0}%
                                      </Badge>
                                    </div>

                                    {/* 2. Tasks & Deliverables Assigned & Completion % */}
                                    <div className="flex items-baseline justify-between pt-1">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="text-xs font-bold text-foreground">
                                          {member.assigned_tasks} {member.assigned_tasks === 1 ? "Task" : "Tasks"}
                                        </span>
                                        <span className="text-muted-foreground text-[10px]">·</span>
                                        <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400" title="Deliverables due this week">
                                          {member.deliverables_count ?? member.completed_deliverables ?? 0} {((member.deliverables_count ?? member.completed_deliverables ?? 0) === 1) ? "Deliv" : "Delivs"}
                                        </span>
                                      </div>
                                      <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded border ${
                                        isFull
                                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300"
                                          : isGood
                                          ? "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-300"
                                          : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300"
                                      }`}>
                                        {member.completion_rate}% Done
                                      </span>
                                    </div>

                                    {/* 3. Progress Bar */}
                                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                      <div
                                        className={`h-full rounded-full transition-all duration-500 ${
                                          isFull ? "bg-emerald-500" : isGood ? "bg-indigo-500" : "bg-amber-500"
                                        }`}
                                        style={{ width: `${Math.min(100, member.completion_rate)}%` }}
                                      />
                                    </div>

                                    {/* 4. Status Breakdown: ✓ completed  ◷ in_progress  ⚠ overdue  ! blocked */}
                                    <div className="flex items-center justify-between gap-1 pt-1 text-[11px]">
                                      <span className="flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400" title={`${member.completed_tasks} Completed`}>
                                        <span className="font-bold">✓</span> {member.completed_tasks}
                                      </span>
                                      <span className="flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400" title={`${member.in_progress_tasks || 0} In Progress`}>
                                        <span className="font-bold">◷</span> {member.in_progress_tasks || 0}
                                      </span>
                                      <span className={`flex items-center gap-1 font-semibold ${(member.overdue_tasks || 0) > 0 ? "text-red-600 dark:text-red-400 font-bold" : "text-slate-400"}`} title={`${member.overdue_tasks || 0} Overdue`}>
                                        <span className="font-bold">⚠</span> {member.overdue_tasks || 0}
                                      </span>
                                      <span className="flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400" title={`${member.blocked_tasks || 0} Blocked`}>
                                        <span className="font-bold">!</span> {member.blocked_tasks || 0}
                                      </span>
                                    </div>

                                    {/* 5. Bottom Line: Hours Logged */}
                                    <div className="pt-2 border-t flex items-center justify-between text-[11px] text-muted-foreground">
                                      <span className="flex items-center gap-1">
                                        <Clock className="w-3 h-3 text-slate-400" />
                                        <span>Logged</span>
                                      </span>
                                      <span className="font-bold text-foreground">
                                        {fmtMins(member.time_logged_minutes)} logged this week
                                      </span>
                                    </div>
                                  </CardContent>
                                </Card>
                              );
                            })}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                )}

                {/* ── 9. TAB 2: COMPLETED DELIVERABLES ──────────────────────────────── */}
                {activeTab === "deliverables" && (
                  <Card className="border shadow-sm">
                    <CardHeader className="p-4 pb-3 border-b">
                      <CardTitle className="text-sm font-bold flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Layers className="w-4 h-4 text-indigo-600" />
                          <span>COMPLETED DELIVERABLES LIST</span>
                          <Badge variant="secondary" className="ml-1 text-[11px] bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 font-semibold">
                            {filteredDeliverables.length} {filteredDeliverables.length === 1 ? "deliverable" : "deliverables"}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 no-print">
                          {/* Search */}
                          <div className="relative w-44">
                            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                            <input
                              type="text"
                              placeholder="Search deliverable..."
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              className="w-full h-8 pl-8 pr-2 text-xs bg-background border rounded-md focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                          </div>

                          {/* Status Filter */}
                          <select
                            value={status}
                            onChange={(e) => setStatus(e.target.value)}
                            className="h-8 px-2 text-xs bg-background border rounded-md focus:outline-none focus:ring-1 focus:ring-primary"
                          >
                            <option value="all">All Statuses</option>
                            <option value="completed">Completed</option>
                            <option value="in_progress">In Progress</option>
                            <option value="pending">Pending</option>
                            <option value="overdue">Overdue</option>
                          </select>

                          {(customer !== "all" || selectedUser !== "all" || selectedType !== "all" || status !== "all" || searchQuery !== "") && (
                            <Button variant="ghost" size="sm" onClick={handleResetFilters} className="h-8 text-xs">
                              Reset
                            </Button>
                          )}
                        </div>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                      {filteredDeliverables.length === 0 ? (
                        <div className="py-14 text-center space-y-2 flex flex-col items-center justify-center">
                          <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-lg font-bold">
                            ✓
                          </div>
                          <h4 className="text-sm font-bold text-foreground">No completed deliverables</h4>
                          <p className="text-xs text-muted-foreground max-w-sm">
                            No deliverables were completed during this week.
                          </p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="border-b bg-muted/40 text-muted-foreground font-semibold">
                                <th className="py-3 px-4 w-12 text-center">NO.</th>
                                <th className="py-3 px-4">DELIVERABLE TITLE</th>
                                <th className="py-3 px-4">TYPE</th>
                                <th className="py-3 px-4">CUSTOMER</th>
                                <th className="py-3 px-4">ASSIGNEE</th>
                                <th className="py-3 px-4">REQUEST DATE</th>
                                <th className="py-3 px-4">DUE DATE</th>
                                <th className="py-3 px-4">COMPLETED DATE</th>
                                <th className="py-3 px-4 text-center">PROGRESS</th>
                                <th className="py-3 px-4 text-center">STATUS</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y">
                              {filteredDeliverables.map((d: any, idx: number) => {
                                const typeCfg = getTypeConfig(d.type);
                                const isDone = d.status === "completed" || d.status === "done";
                                const isOverdue = d.status === "overdue";
                                return (
                                  <tr
                                    key={d.id}
                                    className={`transition-colors ${
                                      isOverdue
                                        ? "bg-red-50/50 dark:bg-red-950/20 hover:bg-red-50/80 dark:hover:bg-red-950/30"
                                        : "hover:bg-muted/30"
                                    }`}
                                  >
                                    <td className="py-3 px-4 text-center font-medium text-muted-foreground">{idx + 1}</td>
                                    <td className="py-3 px-4 font-bold text-foreground max-w-[260px] truncate">{d.name}</td>
                                    <td className="py-3 px-4">
                                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${typeCfg.bgClass} ${typeCfg.colorClass} ${typeCfg.borderClass}`}>
                                        {typeCfg.icon} {typeCfg.label}
                                      </span>
                                    </td>
                                    <td className="py-3 px-4 font-medium text-foreground max-w-[180px] truncate">{d.customer_name}</td>
                                    <td className="py-3 px-4 font-medium text-foreground">{d.assigned_staff}</td>
                                    <td className="py-3 px-4 text-muted-foreground">{formatDisplayDate(d.request_date)}</td>
                                    <td className={`py-3 px-4 whitespace-nowrap ${isOverdue ? "font-bold text-red-600 dark:text-red-400" : "text-muted-foreground"}`}>
                                      {formatDisplayDate(d.due_date)}
                                    </td>
                                    <td className="py-3 px-4 whitespace-nowrap">
                                      {d.completed_at ? (
                                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                          {formatDisplayDate(d.completed_at)}
                                        </span>
                                      ) : (
                                        <span className={isOverdue ? "font-bold text-red-600 dark:text-red-400" : "text-muted-foreground"}>—</span>
                                      )}
                                    </td>
                                    <td className="py-3 px-4 text-center font-bold">
                                      <span className={isDone ? "text-emerald-600 dark:text-emerald-400" : isOverdue ? "text-red-600 dark:text-red-400" : "text-primary"}>
                                        {d.progress_pct}%
                                      </span>
                                    </td>
                                    <td className="py-3 px-4 text-center">
                                      <Badge
                                        variant={isDone ? "default" : isOverdue ? "destructive" : "secondary"}
                                        className={`text-[10px] capitalize font-bold ${
                                          isDone
                                            ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                                            : isOverdue
                                            ? "bg-red-600 hover:bg-red-700 text-white shadow-sm"
                                            : ""
                                        }`}
                                      >
                                        {d.status}
                                      </Badge>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* ── 9. TAB 3: COMPLETED TASKS (Grouped by Daily Date) ────────────────── */}
                {activeTab === "tasks" && (
                  <Card className="border shadow-sm">
                    <CardHeader className="p-4 border-b">
                      <CardTitle className="text-sm font-bold flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <CheckCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span>COMPLETED TASKS LIST</span>
                          <Badge variant="secondary" className="ml-1 text-[11px] bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 font-semibold">
                            {filteredTasks.length} tasks
                          </Badge>
                          <Badge variant="secondary" className="text-[11px] bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 font-semibold">
                            {dailyGroupedTasks.length} {dailyGroupedTasks.length === 1 ? "day" : "days"}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                            <input
                              type="text"
                              placeholder="Search task, deliverable, assignee..."
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              className="h-8 pl-8 pr-3 text-xs bg-background border rounded-md w-48 sm:w-64 focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                          </div>
                          {searchQuery && (
                            <Button variant="ghost" size="sm" onClick={() => setSearchQuery("")} className="h-8 text-xs">
                              Clear
                            </Button>
                          )}
                        </div>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                      {filteredTasks.length === 0 ? (
                        <div className="py-14 text-center space-y-2 flex flex-col items-center justify-center">
                          <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-lg font-bold">
                            ✓
                          </div>
                          <h4 className="text-sm font-bold text-foreground">No completed tasks</h4>
                          <p className="text-xs text-muted-foreground max-w-sm">
                            No tasks were completed during this week.
                          </p>
                        </div>
                      ) : (
                        <div className="divide-y">
                          {dailyGroupedTasks.map((group) => (
                            <div key={group.date}>
                              {/* ── Daily Date Header ── */}
                              <div className="px-4 py-3 bg-gradient-to-r from-indigo-50/80 via-slate-50/50 to-transparent dark:from-indigo-950/30 dark:via-background/50 border-b flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                                    <CalendarDays className="w-3.5 h-3.5" />
                                  </div>
                                  <div>
                                    <h4 className="text-xs font-bold text-foreground">{group.label}</h4>
                                    <p className="text-[10px] text-muted-foreground">Daily completed tasks</p>
                                  </div>
                                </div>
                                <Badge variant="secondary" className="text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-800">
                                  ✓ {group.tasks.length} {group.tasks.length === 1 ? "task" : "tasks"} completed
                                </Badge>
                              </div>

                              {/* ── Tasks Table for this Day ── */}
                              <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                  <thead>
                                    <tr className="border-b bg-muted/40 text-muted-foreground font-semibold">
                                      <th className="py-2.5 px-4 w-12 text-center">NO.</th>
                                      <th className="py-2.5 px-4">TASK TITLE</th>
                                      <th className="py-2.5 px-4">DELIVERABLE</th>
                                      <th className="py-2.5 px-4">CUSTOMER</th>
                                      <th className="py-2.5 px-4">ASSIGNEE</th>
                                      <th className="py-2.5 px-4">DUE DATE</th>
                                      <th className="py-2.5 px-4">COMPLETED DATE</th>
                                      <th className="py-2.5 px-4 text-right">TIME LOGGED</th>
                                      <th className="py-2.5 px-4 text-center">STATUS</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y">
                                    {group.tasks.map((t: any, idx: number) => (
                                      <tr key={t.id || idx} className="hover:bg-muted/30 transition-colors">
                                        <td className="py-3 px-4 text-center font-medium text-muted-foreground">{idx + 1}</td>
                                        <td className="py-3 px-4 font-bold text-foreground max-w-[280px] truncate">{t.title}</td>
                                        <td className="py-3 px-4 text-muted-foreground max-w-[200px] truncate font-medium">
                                          {t.deliverable_name || "—"}
                                        </td>
                                        <td className="py-3 px-4 font-medium text-foreground max-w-[160px] truncate">{t.customer_name || "—"}</td>
                                        <td className="py-3 px-4 font-medium text-foreground">{t.assignee_name || "Unassigned"}</td>
                                        <td className="py-3 px-4 text-muted-foreground">{formatDisplayDate(t.due_date)}</td>
                                        <td className="py-3 px-4 whitespace-nowrap font-semibold text-emerald-600 dark:text-emerald-400">
                                          {formatDisplayDate(t.completed_at)}
                                        </td>
                                        <td className="py-3 px-4 text-right font-medium text-muted-foreground">
                                          {fmtMins(t.minutes_logged)}
                                        </td>
                                        <td className="py-3 px-4 text-center">
                                          <Badge
                                            variant={t.status === "completed" || t.status === "done" ? "default" : t.status === "overdue" ? "destructive" : "secondary"}
                                            className={`text-[10px] capitalize font-bold ${
                                              t.status === "completed" || t.status === "done"
                                                ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                                                : t.status === "overdue"
                                                ? "bg-red-600 hover:bg-red-700 text-white shadow-sm"
                                                : ""
                                            }`}
                                          >
                                            {(t.status || "in_progress").replace(/_/g, " ")}
                                          </Badge>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* ── 10. TAB 4: WEEKLY REVIEW & REFLECTION ────────────────────────── */}
                {activeTab === "reflection" && (
                  <div className="space-y-6">
                    {/* 1. Manager Reflection Card */}
                    <Card className="border shadow-sm">
                      <CardHeader className="p-4 border-b">
                        <CardTitle className="text-sm font-bold flex items-center justify-between">
                          <span>WEEKLY MANAGER REVIEW & REFLECTION</span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">Overall Risk Assessment:</span>
                            <select
                              value={reflections.risk_level}
                              onChange={(e) => setReflections((prev) => ({ ...prev, risk_level: e.target.value }))}
                              disabled={reportStatus === "locked"}
                              className="h-8 px-2.5 text-xs font-semibold bg-background border rounded-md focus:outline-none focus:ring-1 focus:ring-primary"
                            >
                              <option value="low">Low Risk</option>
                              <option value="medium">Medium Risk</option>
                              <option value="high">High Risk</option>
                              <option value="critical">Critical Risk</option>
                            </select>
                          </div>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-6 space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-2">
                            <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                              <ThumbsUp className="w-3.5 h-3.5 text-emerald-600" />
                              What Went Well (Key Wins)
                            </label>
                            <textarea
                              rows={4}
                              placeholder="Highlights, milestones achieved, exceptional outputs, team productivity..."
                              value={reflections.what_went_well}
                              onChange={(e) => setReflections((prev) => ({ ...prev, what_went_well: e.target.value }))}
                              disabled={reportStatus === "locked"}
                              className="w-full p-3 text-xs bg-background border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                          </div>

                          <div className="space-y-2">
                            <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                              What Went Wrong (Challenges & Blockers)
                            </label>
                            <textarea
                              rows={4}
                              placeholder="Delays, bottleneck deliverables, asset dependencies, technical difficulties..."
                              value={reflections.what_went_wrong}
                              onChange={(e) => setReflections((prev) => ({ ...prev, what_went_wrong: e.target.value }))}
                              disabled={reportStatus === "locked"}
                              className="w-full p-3 text-xs bg-background border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                          </div>

                          <div className="space-y-2">
                            <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                              <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                              Why It Went Wrong (Root Cause Analysis)
                            </label>
                            <textarea
                              rows={4}
                              placeholder="Underlying root cause: scope change, resource shortage, missing brief, client feedback delay..."
                              value={reflections.why_it_went_wrong}
                              onChange={(e) => setReflections((prev) => ({ ...prev, why_it_went_wrong: e.target.value }))}
                              disabled={reportStatus === "locked"}
                              className="w-full p-3 text-xs bg-background border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                          </div>

                          <div className="space-y-2">
                            <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                              <Target className="w-3.5 h-3.5 text-indigo-600" />
                              Management Action & Corrective Steps
                            </label>
                            <textarea
                              rows={4}
                              placeholder="Actions taken to resolve issues, workload rebalancing, resource allocation, next week priorities..."
                              value={reflections.next_week_focus}
                              onChange={(e) => setReflections((prev) => ({ ...prev, next_week_focus: e.target.value }))}
                              disabled={reportStatus === "locked"}
                              className="w-full p-3 text-xs bg-background border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end gap-3 pt-4 border-t no-print">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleSaveReflections}
                            disabled={saving || reportStatus === "locked"}
                            className="h-9 text-xs"
                          >
                            <Save className={`w-3.5 h-3.5 mr-1.5 ${saving ? "animate-spin" : ""}`} />
                            Save Reflections
                          </Button>

                          {reportStatus === "draft" && (
                            <Button
                              size="sm"
                              onClick={handleSubmitReport}
                              disabled={submitting}
                              className="h-9 text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
                            >
                              <Send className={`w-3.5 h-3.5 mr-1.5 ${submitting ? "animate-spin" : ""}`} />
                              Submit Weekly Report
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>

                    {/* 2. Team Member Reflections & Solutions Card */}
                    <Card className="border shadow-sm">
                      <CardHeader className="p-4 border-b">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <CardTitle className="text-sm font-bold flex items-center gap-2">
                              <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                              <span>TEAM MEMBER REFLECTIONS & SOLUTIONS</span>
                            </CardTitle>
                            <CardDescription className="text-[11px]">
                              What went well, what went wrong, and solutions/support needed submitted by each production team member this week.
                            </CardDescription>
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5 no-print">
                            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900">
                              {submittedReflectionsCount} / {currentReflectionsList.length} Submitted
                            </span>

                            {/* Search */}
                            <div className="relative w-44">
                              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                              <input
                                type="text"
                                placeholder="Search reflections..."
                                value={reflectionSearchQuery}
                                onChange={(e) => setReflectionSearchQuery(e.target.value)}
                                className="w-full h-8 pl-8 pr-2 text-xs bg-background border rounded-md focus:outline-none focus:ring-1 focus:ring-primary"
                              />
                            </div>

                            {/* Status Filter */}
                            <select
                              value={reflectionStatusFilter}
                              onChange={(e: any) => setReflectionStatusFilter(e.target.value)}
                              className="h-8 px-2 text-xs font-medium bg-background border rounded-md focus:outline-none focus:ring-1 focus:ring-primary"
                            >
                              <option value="all">All Members ({currentReflectionsList.length})</option>
                              <option value="submitted">Submitted ({submittedReflectionsCount})</option>
                              <option value="pending">Pending ({currentReflectionsList.length - submittedReflectionsCount})</option>
                            </select>

                            <Button
                              size="sm"
                              onClick={handleSaveStaffReflections}
                              disabled={savingStaffReflections || reportStatus === "locked"}
                              className="h-8 text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-sm"
                            >
                              <Save className={`w-3.5 h-3.5 mr-1.5 ${savingStaffReflections ? "animate-spin" : ""}`} />
                              {savingStaffReflections ? "Saving..." : "Save All Reflections"}
                            </Button>
                          </div>
                        </div>
                      </CardHeader>

                      <CardContent className="p-4 space-y-4">
                        {filteredStaffReflections.length === 0 ? (
                          <div className="py-12 text-center space-y-2 flex flex-col items-center justify-center">
                            <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
                              <MessageSquareQuote className="w-5 h-5" />
                            </div>
                            <h4 className="text-xs font-bold text-foreground">No team reflections found</h4>
                            <p className="text-[11px] text-muted-foreground max-w-sm">
                              No team members match the current filter criteria for this week.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {filteredStaffReflections.map((member: any, idx: number) => {
                              const uGrad = getUserGradient(idx);
                              const hasSubmitted = member.has_submitted || member.what_went_well || member.what_went_wrong || member.support_needed;
                              const risk = member.risk_level || "low";
                              const riskStyle = RISK_CONFIG[risk] || RISK_CONFIG.low;

                              return (
                                <Card key={member.user_id || idx} className="border shadow-sm overflow-hidden">
                                  {/* Member Header */}
                                  <div className="p-3.5 bg-muted/30 border-b flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5">
                                      <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${uGrad.gradient} text-white font-bold text-xs flex items-center justify-center shadow-sm shrink-0`}>
                                        {getInitials(member.name)}
                                      </div>
                                      <div>
                                        <h4 className="text-xs font-bold text-foreground flex items-center gap-2">
                                          <span>{member.name}</span>
                                          {member.position && (
                                            <span className="text-[10px] font-normal text-muted-foreground">
                                              • {member.position}
                                            </span>
                                          )}
                                        </h4>
                                        {member.submitted_at && (
                                          <p className="text-[10px] text-muted-foreground">
                                            Submitted: {formatDisplayDate(member.submitted_at)}
                                          </p>
                                        )}
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                      <select
                                        value={member.risk_level || "low"}
                                        onChange={(e) => handleMemberReflectionChange(member.user_id, "risk_level", e.target.value)}
                                        disabled={reportStatus === "locked"}
                                        className="h-6 px-1.5 text-[10px] font-semibold bg-background border rounded focus:outline-none focus:ring-1 focus:ring-primary no-print"
                                      >
                                        <option value="low">Low Risk</option>
                                        <option value="medium">Medium Risk</option>
                                        <option value="high">High Risk</option>
                                        <option value="critical">Critical Risk</option>
                                      </select>
                                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${riskStyle.bg} ${riskStyle.color} ${riskStyle.border}`}>
                                        {riskStyle.label}
                                      </span>
                                      <Badge
                                        variant={hasSubmitted ? "default" : "secondary"}
                                        className={`text-[10px] capitalize ${
                                          hasSubmitted
                                            ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                                            : "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                                        }`}
                                      >
                                        {hasSubmitted ? "✓ Submitted" : "⏳ Pending"}
                                      </Badge>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => handleSaveSingleStaffReflection(member.user_id)}
                                        disabled={savingUserId === member.user_id || reportStatus === "locked"}
                                        className="h-7 px-2.5 text-[11px] font-semibold border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-950/50 no-print"
                                      >
                                        <Save className={`w-3 h-3 mr-1 ${savingUserId === member.user_id ? "animate-spin" : ""}`} />
                                        {savingUserId === member.user_id ? "Saving..." : "Save"}
                                      </Button>
                                    </div>
                                  </div>

                                  {/* 3 Reflection Columns: What Went Well, What Went Wrong, Solution & Support */}
                                  <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                                    {/* 1. What Went Well */}
                                    <div className="p-3 rounded-lg border border-emerald-200/70 bg-emerald-50/30 dark:bg-emerald-950/20 dark:border-emerald-900/40 space-y-1.5">
                                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                                        <ThumbsUp className="w-3.5 h-3.5 shrink-0" />
                                        <span>What Went Well (Key Wins)</span>
                                      </div>
                                      <textarea
                                        rows={3}
                                        placeholder="Highlights, key wins, team achievements..."
                                        value={member.what_went_well || ""}
                                        onChange={(e) => handleMemberReflectionChange(member.user_id, "what_went_well", e.target.value)}
                                        disabled={reportStatus === "locked"}
                                        className="w-full p-2.5 text-xs bg-background/90 border border-emerald-200 dark:border-emerald-900 rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-y"
                                      />
                                    </div>

                                    {/* 2. What Went Wrong */}
                                    <div className="p-3 rounded-lg border border-red-200/70 bg-red-50/30 dark:bg-red-950/20 dark:border-red-900/40 space-y-1.5">
                                      <div className="flex items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-400">
                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                        <span>What Went Wrong (Challenges & Blockers)</span>
                                      </div>
                                      <textarea
                                        rows={3}
                                        placeholder="Delays, bottleneck deliverables, blockers..."
                                        value={member.what_went_wrong || ""}
                                        onChange={(e) => handleMemberReflectionChange(member.user_id, "what_went_wrong", e.target.value)}
                                        disabled={reportStatus === "locked"}
                                        className="w-full p-2.5 text-xs bg-background/90 border border-red-200 dark:border-red-900 rounded-md focus:outline-none focus:ring-1 focus:ring-red-500 resize-y"
                                      />
                                    </div>

                                    {/* 3. Solution & Support Needed */}
                                    <div className="p-3 rounded-lg border border-indigo-200/70 bg-indigo-50/30 dark:bg-indigo-950/20 dark:border-indigo-900/40 space-y-2">
                                      <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-400">
                                        <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                                        <span>Solution & Support Needed</span>
                                      </div>
                                      <textarea
                                        rows={2}
                                        placeholder="Support or solutions needed..."
                                        value={member.support_needed || ""}
                                        onChange={(e) => handleMemberReflectionChange(member.user_id, "support_needed", e.target.value)}
                                        disabled={reportStatus === "locked"}
                                        className="w-full p-2.5 text-xs bg-background/90 border border-indigo-200 dark:border-indigo-900 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-y"
                                      />
                                      <div className="space-y-1 pt-1.5 border-t border-indigo-100 dark:border-indigo-900/50">
                                        <label className="text-[10px] font-bold text-muted-foreground block">Why It Went Wrong (Root Cause):</label>
                                        <input
                                          type="text"
                                          placeholder="Underlying root cause..."
                                          value={member.why_it_went_wrong || ""}
                                          onChange={(e) => handleMemberReflectionChange(member.user_id, "why_it_went_wrong", e.target.value)}
                                          disabled={reportStatus === "locked"}
                                          className="w-full h-7 px-2 text-[11px] bg-background/90 border rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                        />
                                      </div>
                                    </div>
                                  </div>
                                </Card>
                              );
                            })}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
  );
}
