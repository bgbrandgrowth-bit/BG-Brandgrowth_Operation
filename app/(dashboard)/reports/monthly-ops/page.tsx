"use client";

import { useEffect, useState, useCallback, useMemo, useTransition } from "react";
import { apiClient } from "@/lib/api-client";
import { getPageCache, setPageCache, PAGE_KEYS } from "@/lib/page-cache";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Presentation,
  Building2,
  Users,
  Layers,
  Filter,
} from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
];

// Excel Exporter
function exportToExcel(
  deliverables: any[], 
  kpis: any, 
  filters: { 
    customer: string; 
    teamMember: string;
    type: string;
    status: string; 
    creationDate: string;
    dueMonth: string;
  },
  periodLabel: string
) {
  const generatedDate = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  
  const th = (txt: string, right = false) =>
    `<td style="background:#1e3a5f;color:#fff;font-weight:700;padding:6px 10px;border:1px solid #1e3a5f;font-size:11px;${right ? "text-align:right" : ""}">${txt}</td>`;
  const td = (txt: string, bold = false, right = false, bg = "") =>
    `<td style="padding:5px 10px;border:1px solid #d1d5db;font-size:11px;${bold ? "font-weight:700;" : ""}${right ? "text-align:right;" : ""}${bg ? `background:${bg};` : ""}">${txt}</td>`;

  const filterInfo = `Customer: ${filters.customer} | Team Member: ${filters.teamMember} | Category: ${filters.type} | Status: ${filters.status} | Creation Date: ${filters.creationDate || "—"} | Due Month: ${filters.dueMonth || "—"}`;

  // Calculate deliverables count by category/type
  const typeCounts: Record<string, number> = {};
  deliverables.forEach((d) => {
    const t = d.category || d.type || "Unspecified";
    typeCounts[t] = (typeCounts[t] ?? 0) + 1;
  });

  // Calculate deliverables count by client
  const clientSummary: Record<string, { total: number; completed: number; in_progress: number; pending: number; overdue: number; cancelled: number }> = {};
  deliverables.forEach((d) => {
    const c = d.customer_name || "Internal / Others";
    if (!clientSummary[c]) {
      clientSummary[c] = { total: 0, completed: 0, in_progress: 0, pending: 0, overdue: 0, cancelled: 0 };
    }
    clientSummary[c].total += 1;
    const st = d.status;
    if (st === "completed" || st === "done") clientSummary[c].completed += 1;
    else if (st === "in_progress" || st === "review") clientSummary[c].in_progress += 1;
    else if (st === "overdue") clientSummary[c].overdue += 1;
    else if (st === "cancelled") clientSummary[c].cancelled += 1;
    else clientSummary[c].pending += 1;
  });

  // Calculate deliverables count by team member / assignee
  const teamSummary: Record<string, { total: number; completed: number; in_progress: number; pending: number; overdue: number; cancelled: number }> = {};
  deliverables.forEach((d) => {
    const s = d.assigned_staff || "Unassigned";
    if (!teamSummary[s]) {
      teamSummary[s] = { total: 0, completed: 0, in_progress: 0, pending: 0, overdue: 0, cancelled: 0 };
    }
    teamSummary[s].total += 1;
    const st = d.status;
    if (st === "completed" || st === "done") teamSummary[s].completed += 1;
    else if (st === "in_progress" || st === "review") teamSummary[s].in_progress += 1;
    else if (st === "overdue") teamSummary[s].overdue += 1;
    else if (st === "cancelled") teamSummary[s].cancelled += 1;
    else teamSummary[s].pending += 1;
  });

  const totalCount = deliverables.length;
  const typeRows = Object.entries(typeCounts)
    .sort((a, b) => b[1] - a[1]) // Sort descending by amount
    .map(([type, count]) => {
      const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
      const label = type === "Unspecified"
        ? "Unspecified Category"
        : type.includes("-")
            ? type.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ")
            : type;
      return `<tr>
        ${td(label)}
        ${td(String(count), true, true)}
        ${td(`${pct}%`, false, true)}
      </tr>`;
    })
    .join("");

  const clientRows = Object.entries(clientSummary)
    .sort((a, b) => b[1].total - a[1].total)
    .map(([cName, cStats]) => {
      const pct = totalCount > 0 ? Math.round((cStats.total / totalCount) * 100) : 0;
      const compRate = (cStats.total - cStats.cancelled) > 0 ? Math.round((cStats.completed / (cStats.total - cStats.cancelled)) * 100) : 0;
      return `<tr>
        ${td(cName, true)}
        ${td(String(cStats.total), true, true)}
        ${td(`${pct}%`, false, true)}
        ${td(String(cStats.completed), false, true, "#ecfdf5")}
        ${td(String(cStats.in_progress), false, true, "#eff6ff")}
        ${td(String(cStats.pending), false, true, "#fffbeb")}
        ${td(String(cStats.overdue), false, true, "#fef2f2")}
        ${td(String(cStats.cancelled), false, true, "#f3f4f6")}
        ${td(`${compRate}%`, true, true, "#ecfdf5")}
      </tr>`;
    })
    .join("");

  const teamRows = Object.entries(teamSummary)
    .sort((a, b) => b[1].total - a[1].total)
    .map(([tName, tStats]) => {
      const pct = totalCount > 0 ? Math.round((tStats.total / totalCount) * 100) : 0;
      const compRate = (tStats.total - tStats.cancelled) > 0 ? Math.round((tStats.completed / (tStats.total - tStats.cancelled)) * 100) : 0;
      return `<tr>
        ${td(tName, true)}
        ${td(String(tStats.total), true, true)}
        ${td(`${pct}%`, false, true)}
        ${td(String(tStats.completed), false, true, "#ecfdf5")}
        ${td(String(tStats.in_progress), false, true, "#eff6ff")}
        ${td(String(tStats.pending), false, true, "#fffbeb")}
        ${td(String(tStats.overdue), false, true, "#fef2f2")}
        ${td(String(tStats.cancelled), false, true, "#f3f4f6")}
        ${td(`${compRate}%`, true, true, "#ecfdf5")}
      </tr>`;
    })
    .join("");

  const rows = deliverables.map((d, i) => `<tr>
    ${td(String(i + 1), false, true)}
    ${td(d.name)}
    ${td(d.category || d.type || "—")}
    ${td(d.customer_name)}
    ${td(d.assigned_staff || "—")}
    ${td(d.request_date ? new Date(d.request_date).toLocaleDateString("en-GB") : "—")}
    ${td(d.due_date ? new Date(d.due_date).toLocaleDateString("en-GB") : "—")}
    ${td(d.status.replace(/_/g, " ").toUpperCase(), true, false, d.status === "completed" ? "#d1fae5" : d.status === "in_progress" ? "#dbeafe" : d.status === "overdue" ? "#fee2e2" : "#f3f4f6")}
    ${td(`${d.progress_pct}%`, true, true)}
  </tr>`).join("");

  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
<head><meta charset="UTF-8">
  <xml><x:ExcelWorkbook><x:ExcelWorksheets>
    <x:ExcelWorksheet><x:Name>Monthly Operations Report</x:Name>
    <x:WorksheetOptions>
      <x:Selected/>
      <x:Print><x:FitWidth/><x:Landscape/></x:Print>
    </x:WorksheetOptions>
    </x:ExcelWorksheet>
  </x:ExcelWorksheets></x:ExcelWorkbook></xml>
</head>
<body style="font-family:Arial;font-size:11px">
  <h2 style="color:#1e3a5f;font-size:16px;margin-bottom:2px">Monthly Operations Report</h2>
  <p style="font-size:10px;color:#666;margin-bottom:10px">Generated: ${generatedDate} &nbsp;·&nbsp; Filters: ${filterInfo}</p>

  <h3 style="color:#1e3a5f;font-size:12px;margin-bottom:4px">KPI Summary</h3>
  <table style="border-collapse:collapse;margin-bottom:16px">
    <thead>
      <tr>
        ${th("Total Deliverables")}
        ${th("Completed")}
        ${th("In Progress")}
        ${th("Pending")}
        ${th("Overdue")}
        ${th("Cancelled")}
        ${th("Completion Rate")}
      </tr>
    </thead>
    <tbody>
      <tr>
        ${td(String(kpis.total), true, true, "#f8fafc")}
        ${td(String(kpis.completed), true, true, "#ecfdf5")}
        ${td(String(kpis.in_progress), true, true, "#eff6ff")}
        ${td(String(kpis.pending), true, true, "#fffbeb")}
        ${td(String(kpis.overdue), true, true, "#fef2f2")}
        ${td(String(kpis.cancelled ?? 0), true, true, "#f3f4f6")}
        ${td(`${kpis.completion_rate}%`, true, true, "#ecfdf5")}
      </tr>
    </tbody>
  </table>

  <h3 style="color:#1e3a5f;font-size:12px;margin-bottom:4px">Deliverables by Team Member / Assignee</h3>
  <table style="border-collapse:collapse;margin-bottom:16px">
    <thead>
      <tr>
        ${th("Team Member / Assignee")}
        ${th("Total Deliverables")}
        ${th("Percentage")}
        ${th("Completed")}
        ${th("In Progress")}
        ${th("Pending")}
        ${th("Overdue")}
        ${th("Cancelled")}
        ${th("Completion Rate")}
      </tr>
    </thead>
    <tbody>
      ${teamRows}
    </tbody>
  </table>

  <h3 style="color:#1e3a5f;font-size:12px;margin-bottom:4px">Deliverables by Client</h3>
  <table style="border-collapse:collapse;margin-bottom:16px">
    <thead>
      <tr>
        ${th("Client / Customer")}
        ${th("Total Deliverables")}
        ${th("Percentage")}
        ${th("Completed")}
        ${th("In Progress")}
        ${th("Pending")}
        ${th("Overdue")}
        ${th("Cancelled")}
        ${th("Completion Rate")}
      </tr>
    </thead>
    <tbody>
      ${clientRows}
    </tbody>
  </table>

  <h3 style="color:#1e3a5f;font-size:12px;margin-bottom:4px">Deliverables by Category</h3>
  <table style="border-collapse:collapse;margin-bottom:16px">
    <thead>
      <tr>
        ${th("Category")}
        ${th("Amount")}
        ${th("Percentage")}
      </tr>
    </thead>
    <tbody>
      ${typeRows}
    </tbody>
  </table>

  <h3 style="color:#1e3a5f;font-size:12px;margin-bottom:4px">Deliverables list</h3>
  <table style="border-collapse:collapse">
    <thead>
      <tr>
        ${th("No.")}
        ${th("Deliverable Title")}
        ${th("Category")}
        ${th("Customer")}
        ${th("Assignee")}
        ${th("Request Date")}
        ${th("Due Date")}
        ${th("Status")}
        ${th("Progress %")}
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
  </table>
</body></html>`;

  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const filePeriod = periodLabel.replace(/[\/\s:]+/g, "-");
  a.download = `monthly-operations-report-${filePeriod}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const TYPE_CONFIG: Record<string, { label: string; colorClass: string; bgClass: string; borderClass: string; icon: string }> = {
  "design-production": {
    label: "Design Production",
    colorClass: "text-purple-700 dark:text-purple-300",
    bgClass: "bg-purple-50 dark:bg-purple-950/20",
    borderClass: "border-purple-200 dark:border-purple-800",
    icon: "🎨"
  },
  "video-production": {
    label: "Video Production",
    colorClass: "text-red-700 dark:text-red-300",
    bgClass: "bg-red-50 dark:bg-red-950/20",
    borderClass: "border-red-200 dark:border-red-800",
    icon: "🎥"
  },
  "content-strategy-planning": {
    label: "Content Strategy & Planning",
    colorClass: "text-emerald-700 dark:text-emerald-300",
    bgClass: "bg-emerald-50 dark:bg-emerald-950/20",
    borderClass: "border-emerald-200 dark:border-emerald-800",
    icon: "📝"
  },
  "digital-marketing": {
    label: "Digital Marketing",
    colorClass: "text-blue-700 dark:text-blue-300",
    bgClass: "bg-blue-50 dark:bg-blue-950/20",
    borderClass: "border-blue-200 dark:border-blue-800",
    icon: "📢"
  },
  "social-media-management": {
    label: "Social Media Management",
    colorClass: "text-sky-700 dark:text-sky-300",
    bgClass: "bg-sky-50 dark:bg-sky-950/20",
    borderClass: "border-sky-200 dark:border-sky-800",
    icon: "📱"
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
  "printing-packaging": {
    label: "Printing & Packaging",
    colorClass: "text-teal-700 dark:text-teal-300",
    bgClass: "bg-teal-50 dark:bg-teal-950/20",
    borderClass: "border-teal-200 dark:border-teal-800",
    icon: "📦"
  },
  "website-tech": {
    label: "Website & Tech",
    colorClass: "text-indigo-700 dark:text-indigo-300",
    bgClass: "bg-indigo-50 dark:bg-indigo-950/20",
    borderClass: "border-indigo-200 dark:border-indigo-800",
    icon: "💻"
  },
  "unspecified": {
    label: "Unspecified Category",
    colorClass: "text-slate-700 dark:text-slate-300",
    bgClass: "bg-slate-50 dark:bg-slate-900/20",
    borderClass: "border-slate-200 dark:border-slate-800",
    icon: "❓"
  }
};

function getTypeConfig(type: string) {
  const normalizedKey = type.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (TYPE_CONFIG[normalizedKey]) return TYPE_CONFIG[normalizedKey];
  if (TYPE_CONFIG[type]) return TYPE_CONFIG[type];
  
  const label = type.includes("-")
    ? type.split("-").map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(" ")
    : type;
    
  return {
    label,
    colorClass: "text-indigo-700 dark:text-indigo-300",
    bgClass: "bg-indigo-50 dark:bg-indigo-950/20",
    borderClass: "border-indigo-200 dark:border-indigo-800",
    icon: "📁"
  };
}

const CLIENT_GRADIENTS = [
  { gradient: "from-blue-600 to-indigo-600", lightBg: "bg-blue-50/50 dark:bg-blue-950/20", border: "border-blue-200 dark:border-blue-800", ring: "ring-blue-500", text: "text-blue-700 dark:text-blue-300" },
  { gradient: "from-emerald-600 to-teal-600", lightBg: "bg-emerald-50/50 dark:bg-emerald-950/20", border: "border-emerald-200 dark:border-emerald-800", ring: "ring-emerald-500", text: "text-emerald-700 dark:text-emerald-300" },
  { gradient: "from-violet-600 to-purple-600", lightBg: "bg-violet-50/50 dark:bg-violet-950/20", border: "border-violet-200 dark:border-violet-800", ring: "ring-violet-500", text: "text-violet-700 dark:text-violet-300" },
  { gradient: "from-amber-600 to-orange-600", lightBg: "bg-amber-50/50 dark:bg-amber-950/20", border: "border-amber-200 dark:border-amber-800", ring: "ring-amber-500", text: "text-amber-700 dark:text-amber-300" },
  { gradient: "from-rose-600 to-pink-600", lightBg: "bg-rose-50/50 dark:bg-rose-950/20", border: "border-rose-200 dark:border-rose-800", ring: "ring-rose-500", text: "text-rose-700 dark:text-rose-300" },
  { gradient: "from-cyan-600 to-blue-600", lightBg: "bg-cyan-50/50 dark:bg-cyan-950/20", border: "border-cyan-200 dark:border-cyan-800", ring: "ring-cyan-500", text: "text-cyan-700 dark:text-cyan-300" },
  { gradient: "from-fuchsia-600 to-pink-600", lightBg: "bg-fuchsia-50/50 dark:bg-fuchsia-950/20", border: "border-fuchsia-200 dark:border-fuchsia-800", ring: "ring-fuchsia-500", text: "text-fuchsia-700 dark:text-fuchsia-300" },
  { gradient: "from-teal-600 to-emerald-600", lightBg: "bg-teal-50/50 dark:bg-teal-950/20", border: "border-teal-200 dark:border-teal-800", ring: "ring-teal-500", text: "text-teal-700 dark:text-teal-300" },
];

function getClientGradient(index: number) {
  return CLIENT_GRADIENTS[index % CLIENT_GRADIENTS.length];
}

const USER_GRADIENTS = [
  { gradient: "from-indigo-600 to-blue-600", lightBg: "bg-indigo-50/50 dark:bg-indigo-950/20", border: "border-indigo-200 dark:border-indigo-800", ring: "ring-indigo-500", text: "text-indigo-700 dark:text-indigo-300" },
  { gradient: "from-purple-600 to-pink-600", lightBg: "bg-purple-50/50 dark:bg-purple-950/20", border: "border-purple-200 dark:border-purple-800", ring: "ring-purple-500", text: "text-purple-700 dark:text-purple-300" },
  { gradient: "from-teal-600 to-emerald-600", lightBg: "bg-teal-50/50 dark:bg-teal-950/20", border: "border-teal-200 dark:border-teal-800", ring: "ring-teal-500", text: "text-teal-700 dark:text-teal-300" },
  { gradient: "from-orange-600 to-amber-600", lightBg: "bg-orange-50/50 dark:bg-orange-950/20", border: "border-orange-200 dark:border-orange-800", ring: "ring-orange-500", text: "text-orange-700 dark:text-orange-300" },
  { gradient: "from-sky-600 to-cyan-600", lightBg: "bg-sky-50/50 dark:bg-sky-950/20", border: "border-sky-200 dark:border-sky-800", ring: "ring-sky-500", text: "text-sky-700 dark:text-sky-300" },
  { gradient: "from-rose-600 to-red-600", lightBg: "bg-rose-50/50 dark:bg-rose-950/20", border: "border-rose-200 dark:border-rose-800", ring: "ring-rose-500", text: "text-rose-700 dark:text-rose-300" },
];

function getUserGradient(index: number) {
  return USER_GRADIENTS[index % USER_GRADIENTS.length];
}

function getInitials(name: string) {
  if (!name) return "US";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const PRINT_STATUS_CONFIG: Record<string, { bg: string; text: string; border: string; label: string }> = {
  completed: { bg: "#ecfdf5", text: "#047857", border: "#a7f3d0", label: "COMPLETED" },
  done: { bg: "#ecfdf5", text: "#047857", border: "#a7f3d0", label: "COMPLETED" },
  in_progress: { bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe", label: "IN PROGRESS" },
  review: { bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe", label: "IN REVIEW" },
  pending: { bg: "#fffbeb", text: "#b45309", border: "#fde68a", label: "PENDING" },
  overdue: { bg: "#fef2f2", text: "#b91c1c", border: "#fecaca", label: "OVERDUE" },
  cancelled: { bg: "#f3f4f6", text: "#4b5563", border: "#d1d5db", label: "CANCELLED" },
};

function getPrintStatusBadge(status: string) {
  const cfg = PRINT_STATUS_CONFIG[status] || {
    bg: "#f8fafc",
    text: "#334155",
    border: "#cbd5e1",
    label: (status || "—").replace(/_/g, " ").toUpperCase()
  };

  return (
    <span
      style={{
        backgroundColor: cfg.bg,
        color: cfg.text,
        border: `1px solid ${cfg.border}`,
        padding: "2px 6px",
        borderRadius: "4px",
        fontSize: "8px",
        fontWeight: 800,
        display: "inline-block",
        whiteSpace: "nowrap",
        letterSpacing: "0.03em"
      }}
    >
      {cfg.label}
    </span>
  );
}


export default function MonthlyOpsReportPage() {
  const [mounted, setMounted] = useState(false);
  
  // Dashboard & Filter States
  const [customer, setCustomer] = useState("all");
  const [selectedUser, setSelectedUser] = useState("all");
  const [selectedType, setSelectedType] = useState("all");
  const [status, setStatus] = useState("all");
  const [creationDate, setCreationDate] = useState("");
  const [dueMonth, setDueMonth] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState("default");
  const [sortOrder, setSortOrder] = useState("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const _defaultCache = getPageCache<any>(PAGE_KEYS.REPORT_MONTHLY_OPS);
  const [dashboardData, setDashboardData] = useState<any>(_defaultCache);
  const [loading, setLoading] = useState(!_defaultCache);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, startRefresh] = useTransition();

  // Monthly Review Notes (What Went Well / What Went Wrong / Next Month Priorities)
  const [whatWentWell, setWhatWentWell] = useState("");
  const [whatWentWrong, setWhatWentWrong] = useState("");
  const [nextMonthFocus, setNextMonthFocus] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesStatus, setNotesStatus] = useState<string | null>(null);

  const getSelectedYearMonth = useCallback(() => {
    if (dueMonth && dueMonth.includes("-")) {
      const [yStr, mStr] = dueMonth.split("-");
      return { year: parseInt(yStr, 10) || new Date().getFullYear(), month: parseInt(mStr, 10) || (new Date().getMonth() + 1) };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }, [dueMonth]);

  useEffect(() => {
    const { year, month } = getSelectedYearMonth();
    apiClient.request<{ data: { what_went_well?: string; what_went_wrong?: string; next_month_focus?: string } }>(
      `/reports/monthly-ops/notes?year=${year}&month=${month}`
    ).then((res) => {
      if (res?.data) {
        setWhatWentWell(res.data.what_went_well || "");
        setWhatWentWrong(res.data.what_went_wrong || "");
        setNextMonthFocus(res.data.next_month_focus || "");
      }
    }).catch(() => {});
  }, [getSelectedYearMonth]);

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    setNotesStatus(null);
    try {
      const { year, month } = getSelectedYearMonth();
      await apiClient.request("/reports/monthly-ops/notes", {
        method: "POST",
        body: JSON.stringify({
          year,
          month,
          what_went_well: whatWentWell,
          what_went_wrong: whatWentWrong,
          next_month_focus: nextMonthFocus,
        }),
      });
      setNotesStatus("Saved!");
      setTimeout(() => setNotesStatus(null), 3000);
    } catch {
      setNotesStatus("Save failed");
    } finally {
      setSavingNotes(false);
    }
  };

  // Recharts hydration guard
  useEffect(() => {
    setMounted(true);
  }, []);

  const isDefaultFilter = customer === "all" && status === "all" && selectedType === "all" && selectedUser === "all" && !creationDate && !dueMonth;

  const fetchDashboardData = useCallback(async () => {
    if (!dashboardData) setLoading(true);
    setError(null);
    try {
      let url = `/reports/monthly-ops/deliverables?customer_id=${customer}&status=${status}&type=${selectedType}&user_id=${selectedUser}`;
      if (creationDate) {
        url += `&creation_date=${creationDate}`;
      }
      if (dueMonth) {
        url += `&due_date=${dueMonth}`;
      }
      const res = await apiClient.request<{ data: any }>(url);
      if (res?.data) {
        setDashboardData(res.data);
        if (isDefaultFilter) {
          setPageCache(PAGE_KEYS.REPORT_MONTHLY_OPS, res.data);
        }
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load operations dashboard metrics.");
    } finally {
      setLoading(false);
    }
  }, [customer, status, selectedType, selectedUser, creationDate, dueMonth, isDefaultFilter]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleResetFilters = () => {
    setCustomer("all");
    setSelectedUser("all");
    setSelectedType("all");
    setStatus("all");
    setCreationDate("");
    setDueMonth("");
    setSearchQuery("");
    setSortField("default");
    setSortOrder("asc");
    setCurrentPage(1);
  };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(prev => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
    setCurrentPage(1);
  };

  const handlePrintPDF = () => {
    const originalTitle = document.title;
    const filePeriod = formattedPeriodLabel.replace(/[\/\s:]+/g, "-");
    document.title = `monthly-operations-report-${filePeriod}`;
    window.print();
    setTimeout(() => {
      document.title = originalTitle;
    }, 100);
  };

  // Filter, search & sort deliverables list on client-side
  const filteredDeliverables = useMemo(() => {
    let list = [...(dashboardData?.deliverables ?? [])];

    // Customer filter
    if (customer !== "all") {
      list = list.filter((d) => {
        if (String(d.crm_client_id) === customer) return true;
        const custObj = dashboardData?.customers?.find((c: any) => String(c.id) === customer);
        if (custObj && d.customer_name && d.customer_name.toLowerCase().includes(custObj.name.toLowerCase())) return true;
        return false;
      });
    }

    // Team Member / Assignee filter
    if (selectedUser !== "all") {
      const targetName = assigneeNameForFilters.toLowerCase();
      const targetId = String(selectedUser).toLowerCase();

      list = list.filter((d) => {
        if (selectedUser === "unassigned") {
          return !d.assigned_staff || d.assigned_staff === "Unassigned" || d.assigned_to == null;
        }
        const dAssignedTo = d.assigned_to != null ? String(d.assigned_to).toLowerCase() : "";
        const dStaffId = d.assigned_staff_id != null ? String(d.assigned_staff_id).toLowerCase() : "";
        const dStaffName = (d.assigned_staff || "").toLowerCase();

        if (dAssignedTo && dAssignedTo === targetId) return true;
        if (dStaffId && dStaffId === targetId) return true;
        if (dStaffName && (dStaffName === targetName || dStaffName.includes(targetName) || targetName.includes(dStaffName))) return true;

        return false;
      });
    }

    // Category / Type filter
    if (selectedType !== "all") {
      list = list.filter((d) => {
        const cat = (d.category || d.type || "").toLowerCase();
        const sel = selectedType.toLowerCase();
        if (selectedType === "unspecified") return !cat || cat === "unspecified";
        return cat === sel || cat.includes(sel) || sel.includes(cat);
      });
    }

    // Status filter
    if (status !== "all") {
      list = list.filter((d) => {
        if (status === "completed") return d.status === "completed" || d.status === "done";
        if (status === "in_progress") return d.status === "in_progress" || d.status === "review";
        if (status === "pending") return d.status === "pending" || d.status === "todo" || d.status === "draft";
        if (status === "overdue") return d.status === "overdue";
        if (status === "cancelled") return d.status === "cancelled";
        return d.status === status;
      });
    }

    // Due Month filter: strictly match due_date; only fallback to request_date if due_date is not set
    if (dueMonth && dueMonth !== "") {
      list = list.filter((d) => {
        const dueDate = d.due_date ? d.due_date.split("T")[0] : "";
        const reqDate = d.request_date ? d.request_date.split("T")[0] : "";
        if (dueDate) {
          return dueDate.startsWith(dueMonth);
        }
        return reqDate ? reqDate.startsWith(dueMonth) : false;
      });
    }

    // Creation Date filter
    if (creationDate && creationDate !== "") {
      list = list.filter((d) => {
        const dDate = d.request_date ? d.request_date : d.due_date;
        if (!dDate) return false;
        return dDate >= creationDate;
      });
    }

    // Search query matching
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (d) =>
          (d.name && d.name.toLowerCase().includes(q)) ||
          (d.customer_name && d.customer_name.toLowerCase().includes(q)) ||
          ((d.category || d.type) && (d.category || d.type).toLowerCase().includes(q)) ||
          (d.assigned_staff && d.assigned_staff.toLowerCase().includes(q))
      );
    }

    // Sort list
    if (sortField === "default") {
      list.sort((a: any, b: any) => {
        const custA = a.customer_name ?? "";
        const custB = b.customer_name ?? "";
        const custCompare = custA.localeCompare(custB);
        if (custCompare !== 0) {
          return custCompare;
        }
        const dateA = a.request_date ? new Date(a.request_date).getTime() : 0;
        const dateB = b.request_date ? new Date(b.request_date).getTime() : 0;
        return dateA - dateB;
      });
    } else {
      list.sort((a: any, b: any) => {
        let valA = a[sortField];
        let valB = b[sortField];

        if (sortField === "request_date" || sortField === "due_date") {
          const timeA = valA ? new Date(valA).getTime() : 0;
          const timeB = valB ? new Date(valB).getTime() : 0;
          return sortOrder === "asc" ? timeA - timeB : timeB - timeA;
        }

        if (valA == null) return sortOrder === "asc" ? 1 : -1;
        if (valB == null) return sortOrder === "asc" ? -1 : 1;

        if (typeof valA === "string") {
          return sortOrder === "asc"
            ? valA.localeCompare(valB)
            : valB.localeCompare(valA);
        } else {
          return sortOrder === "asc" ? valA - valB : valB - valA;
        }
      });
    }

    return list;
  }, [dashboardData?.deliverables, dashboardData?.customers, dashboardData?.users, customer, selectedUser, selectedType, status, dueMonth, creationDate, searchQuery, sortField, sortOrder]);

  // Paginate list
  const paginatedDeliverables = useMemo(() => {
    const startIdx = (currentPage - 1) * itemsPerPage;
    return filteredDeliverables.slice(startIdx, startIdx + itemsPerPage);
  }, [filteredDeliverables, currentPage]);

  const totalPages = Math.ceil(filteredDeliverables.length / itemsPerPage);

  // Dynamic KPI cards based on active filters
  const kpis = useMemo(() => {
    if (customer === "all" && selectedUser === "all" && selectedType === "all" && status === "all" && !dueMonth && !creationDate && !searchQuery) {
      if (dashboardData?.kpis) return dashboardData.kpis;
    }

    let completed = 0;
    let in_progress = 0;
    let pending = 0;
    let overdue = 0;
    let cancelled = 0;

    filteredDeliverables.forEach((d: any) => {
      const st = d.status;
      if (st === "completed" || st === "done") {
        completed++;
      } else if (st === "in_progress" || st === "review") {
        in_progress++;
      } else if (st === "overdue") {
        overdue++;
      } else if (st === "cancelled") {
        cancelled++;
      } else {
        pending++;
      }
    });

    const total = filteredDeliverables.length;
    const totalActive = total - cancelled;
    const completion_rate = totalActive > 0 ? Math.round((completed / totalActive) * 1000) / 10 : 0;

    return {
      total,
      completed,
      in_progress,
      pending,
      overdue,
      cancelled,
      completion_rate,
    };
  }, [filteredDeliverables, dashboardData?.kpis, customer, selectedUser, selectedType, status, dueMonth, creationDate, searchQuery]);

  const charts = useMemo(() => {
    if (customer === "all" && selectedUser === "all" && selectedType === "all" && status === "all" && !dueMonth && !creationDate && !searchQuery) {
      if (dashboardData?.charts) return dashboardData.charts;
    }

    // Customer Performance dataset based on filteredDeliverables
    const custMap: Record<string, number> = {};
    filteredDeliverables.forEach((d: any) => {
      if (d.status === "completed" || d.status === "done") {
        const cName = d.customer_name || "Internal / Others";
        custMap[cName] = (custMap[cName] ?? 0) + 1;
      }
    });

    const customerPerformanceDataset = Object.entries(custMap)
      .map(([name, completed]) => ({ name, completed }))
      .sort((a, b) => b.completed - a.completed);

    // Team Performance dataset based on filteredDeliverables
    const teamMap: Record<string, number> = {};
    filteredDeliverables.forEach((d: any) => {
      if (d.status === "completed" || d.status === "done") {
        const uName = d.assigned_staff || "Unassigned";
        teamMap[uName] = (teamMap[uName] ?? 0) + 1;
      }
    });

    const teamPerformanceDataset = Object.entries(teamMap)
      .map(([name, completed]) => ({ name, completed }))
      .sort((a, b) => b.completed - a.completed);

    return {
      trend: dashboardData?.charts?.trend ?? [],
      status: dashboardData?.charts?.status ?? [],
      customer: customerPerformanceDataset,
      team: teamPerformanceDataset,
    };
  }, [filteredDeliverables, dashboardData?.charts, customer, selectedUser, selectedType, status, dueMonth, creationDate, searchQuery]);

  const customerNameForFilters = useMemo(() => {
    if (customer === "all") return "All Customers";
    const found = dashboardData?.customers?.find((c: any) => String(c.id) === customer);
    return found ? found.name : "All Customers";
  }, [customer, dashboardData?.customers]);

  // List of all unique assignees merged from users list and deliverables
  const assigneesList = useMemo(() => {
    const list: Array<{ id: string; name: string; department?: string }> = [];
    const seen = new Set<string>();

    if (dashboardData?.users) {
      dashboardData.users.forEach((u: any) => {
        const idStr = String(u.id);
        seen.add(u.name.toLowerCase());
        list.push({ id: idStr, name: u.name, department: u.department });
      });
    }

    if (dashboardData?.deliverables) {
      dashboardData.deliverables.forEach((d: any) => {
        const s = d.assigned_staff;
        if (s && s !== "Unassigned" && !seen.has(s.toLowerCase())) {
          seen.add(s.toLowerCase());
          list.push({ id: d.assigned_staff_id ? String(d.assigned_staff_id) : s, name: s });
        }
      });
    }

    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [dashboardData?.users, dashboardData?.deliverables]);

  const assigneeNameForFilters = useMemo(() => {
    if (selectedUser === "all") return "All Assignees";
    if (selectedUser === "unassigned") return "Unassigned";
    const found = assigneesList.find((u) => String(u.id) === selectedUser || u.name.toLowerCase() === selectedUser.toLowerCase());
    return found ? found.name : selectedUser;
  }, [selectedUser, assigneesList]);

  const formattedPeriodLabel = useMemo(() => {
    let label = "Operations Report";
    if (dueMonth) {
      const parts = dueMonth.split("-");
      if (parts.length === 2) {
        const monthNum = parseInt(parts[1], 10);
        const yearNum = parts[0];
        label += ` (Due: ${MONTHS[monthNum - 1]} ${yearNum})`;
      } else {
        label += ` (Due: ${dueMonth})`;
      }
    }
    if (creationDate) {
      label += ` (Created on/after: ${new Date(creationDate).toLocaleDateString("en-GB")})`;
    }
    if (!dueMonth && !creationDate) {
      label += " (All-Time)";
    }
    return label;
  }, [creationDate, dueMonth]);

  // Calculate counts of each type from the dashboardData.deliverables
  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    const allTypes = dashboardData?.types ?? [];
    
    allTypes.forEach((t: string) => {
      counts[t] = 0;
    });

    let hasUnspecified = false;
    if (dashboardData?.deliverables) {
      dashboardData.deliverables.forEach((d: any) => {
        const t = d.category || d.type;
        if (!t) {
          counts["unspecified"] = (counts["unspecified"] ?? 0) + 1;
          hasUnspecified = true;
        } else {
          counts[t] = (counts[t] ?? 0) + 1;
        }
      });
    }
    return { counts, hasUnspecified };
  }, [dashboardData?.deliverables, dashboardData?.types]);

  // Calculate deliverables count by team member for Quick View
  const teamCounts = useMemo(() => {
    const map: Record<string, {
      id: string;
      name: string;
      department?: string;
      total: number;
      completed: number;
      in_progress: number;
      pending: number;
      overdue: number;
      cancelled: number;
      completionRate: number;
    }> = {};

    // Initialize from users list if available
    if (dashboardData?.users) {
      dashboardData.users.forEach((u: any) => {
        const idStr = String(u.id);
        map[idStr] = {
          id: idStr,
          name: u.name,
          department: u.department || "",
          total: 0,
          completed: 0,
          in_progress: 0,
          pending: 0,
          overdue: 0,
          cancelled: 0,
          completionRate: 0,
        };
      });
    }

    // Aggregate deliverables by assignee (use filteredDeliverables)
    const sourceDeliverables = filteredDeliverables;

    if (sourceDeliverables) {
      sourceDeliverables.forEach((d: any) => {
        const rawId = d.assigned_to ? String(d.assigned_to) : (d.assigned_staff_id ? String(d.assigned_staff_id) : "");
        let uId = rawId;
        const uName = d.assigned_staff || "Unassigned";

        if (!uId) {
          const found = Object.values(map).find(u => u.name.toLowerCase() === uName.toLowerCase());
          uId = found ? found.id : uName;
        }

        if (!map[uId]) {
          map[uId] = {
            id: uId,
            name: uName,
            total: 0,
            completed: 0,
            in_progress: 0,
            pending: 0,
            overdue: 0,
            cancelled: 0,
            completionRate: 0,
          };
        }

        map[uId].total += 1;
        const st = d.status;
        if (st === "completed" || st === "done") {
          map[uId].completed += 1;
        } else if (st === "in_progress" || st === "review") {
          map[uId].in_progress += 1;
        } else if (st === "overdue") {
          map[uId].overdue += 1;
        } else if (st === "cancelled") {
          map[uId].cancelled = (map[uId].cancelled ?? 0) + 1;
        } else {
          map[uId].pending += 1;
        }
      });
    }

    return Object.values(map)
      .map(u => ({
        ...u,
        completionRate: (u.total - (u.cancelled ?? 0)) > 0 ? Math.round((u.completed / (u.total - (u.cancelled ?? 0))) * 100) : 0,
      }))
      .filter(u => u.total > 0 || selectedUser === u.id || (selectedUser !== "all" && assigneeNameForFilters.toLowerCase() === u.name.toLowerCase()))
      .sort((a, b) => b.total - a.total);
  }, [filteredDeliverables, dashboardData?.users, selectedUser, assigneeNameForFilters]);

  // Calculate deliverables count by client/customer for Quick View
  const clientCounts = useMemo(() => {
    const map: Record<string, {
      id: string;
      name: string;
      total: number;
      completed: number;
      in_progress: number;
      pending: number;
      overdue: number;
      cancelled: number;
      completionRate: number;
    }> = {};

    // Initialize from customer list if available
    if (dashboardData?.customers) {
      dashboardData.customers.forEach((c: any) => {
        const idStr = String(c.id);
        map[idStr] = {
          id: idStr,
          name: c.name,
          total: 0,
          completed: 0,
          in_progress: 0,
          pending: 0,
          overdue: 0,
          cancelled: 0,
          completionRate: 0,
        };
      });
    }

    // Aggregate deliverables by client (always use filteredDeliverables)
    const sourceDeliverables = filteredDeliverables;

    if (sourceDeliverables) {
      sourceDeliverables.forEach((d: any) => {
        const rawId = d.crm_client_id ? String(d.crm_client_id) : "";
        let cId = rawId;
        const cName = d.customer_name || "Internal / Others";

        if (!cId) {
          const found = Object.values(map).find(c => c.name.toLowerCase() === cName.toLowerCase());
          cId = found ? found.id : cName;
        }

        if (!map[cId]) {
          map[cId] = {
            id: cId,
            name: cName,
            total: 0,
            completed: 0,
            in_progress: 0,
            pending: 0,
            overdue: 0,
            cancelled: 0,
            completionRate: 0,
          };
        }

        map[cId].total += 1;
        const st = d.status;
        if (st === "completed" || st === "done") {
          map[cId].completed += 1;
        } else if (st === "in_progress" || st === "review") {
          map[cId].in_progress += 1;
        } else if (st === "overdue") {
          map[cId].overdue += 1;
        } else if (st === "cancelled") {
          map[cId].cancelled = (map[cId].cancelled ?? 0) + 1;
        } else {
          map[cId].pending += 1;
        }
      });
    }

    return Object.values(map)
      .map(c => ({
        ...c,
        completionRate: (c.total - (c.cancelled ?? 0)) > 0 ? Math.round((c.completed / (c.total - (c.cancelled ?? 0))) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [dashboardData?.deliverables, dashboardData?.customers, filteredDeliverables, selectedUser, selectedType, status, dueMonth, creationDate, searchQuery]);

  const [exportingPptx, setExportingPptx] = useState(false);
  const [pptxNotif, setPptxNotif] = useState<{ type: "success" | "error"; msg: string } | null>(null);

  const filteredTypeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredDeliverables.forEach((d: any) => {
      const t = d.category || d.type || "unspecified";
      counts[t] = (counts[t] ?? 0) + 1;
    });
    return counts;
  }, [filteredDeliverables]);

  const handleExportPPTX = async () => {
    if (exportingPptx) return;
    if (!filteredDeliverables || filteredDeliverables.length === 0) {
      setPptxNotif({ type: "error", msg: "No report data available to export." });
      setTimeout(() => setPptxNotif(null), 5000);
      return;
    }

    setExportingPptx(true);
    setPptxNotif(null);

    try {
      const { exportMonthlyOpsToPowerPoint } = await import("@/lib/export-monthly-ops-pptx");

      let monthLabel = "";
      let yearLabel = "";
      if (dueMonth) {
        const parts = dueMonth.split("-");
        if (parts.length === 2) {
          const mIdx = parseInt(parts[1], 10) - 1;
          monthLabel = MONTHS[mIdx] || parts[1];
          yearLabel = parts[0];
        } else {
          monthLabel = dueMonth;
          yearLabel = "";
        }
      } else {
        const now = new Date();
        monthLabel = MONTHS[now.getMonth()];
        yearLabel = String(now.getFullYear());
      }

      await exportMonthlyOpsToPowerPoint({
        deliverables: filteredDeliverables,
        kpis,
        teamCounts,
        clientCounts,
        typeCounts: filteredTypeCounts,
        periodLabel: formattedPeriodLabel,
        monthLabel,
        yearLabel,
        departmentName: "Production",
        customerFilter: customerNameForFilters,
        assigneeFilter: assigneeNameForFilters,
        managerName: "Management Team",
        whatWentWell,
        whatWentWrong,
        nextMonthFocus,
      });

      setPptxNotif({ type: "success", msg: "Monthly PowerPoint report exported successfully." });
      setTimeout(() => setPptxNotif(null), 5000);
    } catch (err: any) {
      console.error("[Monthly Ops PPTX Export Error]", err);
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
      {/* Dynamic landscape print configuration CSS */}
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
            grid-template-columns: repeat(7, 1fr) !important;
            gap: 10px !important;
          }
          .grid-cols-1.md\\:grid-cols-2 {
            grid-template-columns: 1fr 1fr !important;
            gap: 15px !important;
          }
          .card {
            border: 1px solid #cbd5e1 !important;
            box-shadow: none !important;
            background: white !important;
          }
          table {
            border-collapse: collapse !important;
            width: 100% !important;
            table-layout: fixed !important;
          }
          th, td {
            box-sizing: border-box !important;
          }
        }
      `}} />

        {/* ── Compact Header ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
          <div>
            <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Monthly Operations Report</h1>
            <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
              Department-level monthly KPIs, operational workload analytics & deliverable completion
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap no-print">
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportToExcel(filteredDeliverables, kpis, { customer: customerNameForFilters, teamMember: assigneeNameForFilters, type: selectedType, status, creationDate, dueMonth }, formattedPeriodLabel)}
              className="h-7 gap-1 px-2 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50 font-semibold"
            >
              <FileSpreadsheet className="h-3 w-3 mr-0.5" /> Excel
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrintPDF}
              className="h-7 gap-1 px-2 text-xs border-rose-200 text-rose-700 hover:bg-rose-50 font-semibold"
            >
              <FileText className="h-3 w-3 mr-0.5" /> PDF
            </Button>
            <Button
              id="export-pptx-header-btn"
              variant="default"
              size="sm"
              onClick={handleExportPPTX}
              disabled={exportingPptx || loading}
              title="Export current report view as PowerPoint presentation"
              className="h-7 gap-1 px-2.5 text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs"
            >
              {exportingPptx ? (
                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
              ) : (
                <Presentation className="h-3 w-3 mr-1" />
              )}
              {exportingPptx ? "Exporting…" : "Export PPTX"}
            </Button>
          </div>
        </div>

        <div className="space-y-3">

          {/* PPTX Export Notification */}
          {pptxNotif && (
            <div
              className={`flex items-center justify-between rounded-lg px-4 py-3 text-xs font-medium shadow-sm border no-print transition-all duration-300 ${
                pptxNotif.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/20 dark:border-emerald-800 dark:text-emerald-300"
                  : "bg-red-50 border-red-200 text-red-700 dark:bg-red-950/20 dark:border-red-800 dark:text-red-300"
              }`}
            >
              <div className="flex items-center gap-2">
                {pptxNotif.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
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

          {/* Alert messages */}
          {error && (
            <div className="flex items-center gap-2 text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm no-print">
              <AlertCircle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}

          {/* Print Only Report Metadata Header */}
          <div className="hidden print:block border-b-2 border-slate-800 pb-3 mb-6">
            <h2 className="text-xl font-bold text-slate-800">Monthly Operations Analytics Summary</h2>
            <p className="text-xs text-slate-500 mt-1">
              Generated: {new Date().toLocaleDateString("en-GB")} &nbsp;·&nbsp; 
              Period: {formattedPeriodLabel} &nbsp;·&nbsp; 
              Customer Filter: {customerNameForFilters} &nbsp;·&nbsp; 
              Assignee Filter: {assigneeNameForFilters}
            </p>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-24 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin mr-3 text-indigo-500" /> Loading Operations Dashboard…
            </div>
          ) : (
            <>
              {/* KPI Cards Section */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3.5">
                <Card className="border-slate-200 hover:shadow-md transition-all duration-300">
                  <CardContent className="p-4 flex flex-col justify-between h-full">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Deliverables</p>
                    <div className="flex items-baseline justify-between mt-2">
                      <p className="text-2xl font-bold text-slate-800">{kpis.total}</p>
                      <span className="text-xs bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-bold">100%</span>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-emerald-100 bg-emerald-50/10 hover:shadow-md transition-all duration-300">
                  <CardContent className="p-4 flex flex-col justify-between h-full">
                    <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Completed</p>
                    <div className="flex items-baseline justify-between mt-2">
                      <p className="text-2xl font-bold text-emerald-700">{kpis.completed}</p>
                      <span className="text-xs bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-bold">
                        {kpis.total > 0 ? Math.round((kpis.completed / kpis.total) * 100) : 0}%
                      </span>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-blue-100 bg-blue-50/10 hover:shadow-md transition-all duration-300">
                  <CardContent className="p-4 flex flex-col justify-between h-full">
                    <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">In Progress</p>
                    <div className="flex items-baseline justify-between mt-2">
                      <p className="text-2xl font-bold text-blue-700">{kpis.in_progress}</p>
                      <span className="text-xs bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded font-bold">
                        {kpis.total > 0 ? Math.round((kpis.in_progress / kpis.total) * 100) : 0}%
                      </span>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-amber-100 bg-amber-50/10 hover:shadow-md transition-all duration-300">
                  <CardContent className="p-4 flex flex-col justify-between h-full">
                    <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wider">Pending</p>
                    <div className="flex items-baseline justify-between mt-2">
                      <p className="text-2xl font-bold text-amber-700">{kpis.pending}</p>
                      <span className="text-xs bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-bold">
                        {kpis.total > 0 ? Math.round((kpis.pending / kpis.total) * 100) : 0}%
                      </span>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-red-100 bg-red-50/10 hover:shadow-md transition-all duration-300">
                  <CardContent className="p-4 flex flex-col justify-between h-full">
                    <p className="text-[10px] font-bold text-red-600 uppercase tracking-wider">Overdue</p>
                    <div className="flex items-baseline justify-between mt-2">
                      <p className="text-2xl font-bold text-red-700">{kpis.overdue}</p>
                      <span className="text-xs bg-red-100 text-red-800 px-1.5 py-0.5 rounded font-bold">
                        {kpis.total > 0 ? Math.round((kpis.overdue / kpis.total) * 100) : 0}%
                      </span>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-slate-200 bg-slate-50/20 hover:shadow-md transition-all duration-300">
                  <CardContent className="p-4 flex flex-col justify-between h-full">
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Cancelled</p>
                    <div className="flex items-baseline justify-between mt-2">
                      <p className="text-2xl font-bold text-slate-700">{kpis.cancelled ?? 0}</p>
                      <span className="text-xs bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-bold">
                        {kpis.total > 0 ? Math.round(((kpis.cancelled ?? 0) / kpis.total) * 100) : 0}%
                      </span>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-indigo-100 bg-indigo-50/10 hover:shadow-md transition-all duration-300">
                  <CardContent className="p-4 flex flex-col justify-between h-full">
                    <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">Completion Rate</p>
                    <div className="flex items-baseline justify-between mt-2">
                      <p className="text-2xl font-bold text-indigo-700">{kpis.completion_rate}%</p>
                      <span className="text-xs bg-indigo-100 text-indigo-800 px-1.5 py-0.5 rounded font-bold">Rate (%)</span>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Deliverables by Assignee Quick View Card */}
              <Card className="border-slate-200 hover:shadow-md transition-all duration-300">
                <CardHeader className="pb-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-indigo-600" /> Deliverables by Assignee Quick View
                      </CardTitle>
                      <CardDescription className="text-[11px]">
                        Deliverables workload, completed volume, and completion rate per assignee. Click any assignee to filter.
                      </CardDescription>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900">
                        {teamCounts.filter(u => u.total > 0).length} Active Assignees
                      </span>
                      {selectedUser !== "all" && (
                        <button
                          onClick={() => setSelectedUser("all")}
                          className="text-[10px] font-bold text-slate-500 hover:text-indigo-600 underline cursor-pointer"
                        >
                          Clear Filter (Showing: {assigneeNameForFilters})
                        </button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {teamCounts.length === 0 ? (
                    <div className="text-center py-6 text-slate-400 text-xs">No assignee deliverables found.</div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
                      {teamCounts
                        .filter(user => {
                          if (selectedUser === "all") return user.total > 0;
                          const targetName = assigneeNameForFilters.toLowerCase();
                          const targetId = String(selectedUser).toLowerCase();
                          const uName = user.name.toLowerCase();
                          const uId = String(user.id).toLowerCase();
                          return uId === targetId || uName === targetName || uName.includes(targetName) || targetName.includes(uName);
                        })
                        .map((user, idx) => {
                          const theme = getUserGradient(idx);
                          const isSelected = selectedUser === user.id || (selectedUser !== "all" && assigneeNameForFilters.toLowerCase() === user.name.toLowerCase());
                          const pctOfTotal = kpis.total > 0 ? Math.round((user.total / kpis.total) * 100) : 0;

                          return (
                            <div
                              key={user.id || user.name}
                              onClick={() => {
                                setSelectedUser(selectedUser === user.id ? "all" : user.id);
                                setCurrentPage(1);
                              }}
                              className={`p-3.5 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                                isSelected
                                  ? `ring-2 ${theme.ring} shadow-md bg-indigo-50/70 border-indigo-300 dark:bg-indigo-950/40 dark:border-indigo-700`
                                  : `${theme.lightBg} ${theme.border} hover:shadow-md hover:-translate-y-0.5`
                              }`}
                              title={`Click to filter deliverables for ${user.name}`}
                            >
                              {/* User Header Info */}
                              <div>
                                <div className="flex items-center justify-between gap-2 mb-2.5">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <div
                                      className={`w-7 h-7 rounded-lg bg-gradient-to-br ${theme.gradient} text-white font-black text-[11px] flex items-center justify-center shadow-sm flex-shrink-0`}
                                    >
                                      {getInitials(user.name)}
                                    </div>
                                    <div className="min-w-0">
                                      <span className="font-bold text-xs text-slate-800 dark:text-slate-100 truncate block" title={user.name}>
                                        {user.name}
                                      </span>
                                      {user.department && (
                                        <span className="text-[9px] text-slate-400 font-medium truncate block">
                                          {user.department}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
                                    {pctOfTotal}%
                                  </span>
                                </div>

                                {/* Deliverables Count & Completion Rate */}
                                <div className="flex items-baseline justify-between mb-2">
                                  <div>
                                    <span className="text-2xl font-black text-slate-900 dark:text-white">
                                      {user.total}
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-medium ml-1">
                                      deliverables
                                    </span>
                                  </div>
                                  <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 px-1.5 py-0.5 rounded border border-emerald-100 dark:border-emerald-800">
                                    {user.completionRate}% Done
                                  </span>
                                </div>

                                {/* Mini Completion Progress Bar */}
                                <div className="w-full bg-slate-200/70 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden mb-2.5">
                                  <div
                                    className={`h-full rounded-full transition-all duration-500 ${
                                      user.completionRate === 100
                                        ? "bg-emerald-500"
                                        : user.completionRate >= 50
                                        ? "bg-indigo-500"
                                        : "bg-amber-500"
                                    }`}
                                    style={{ width: `${user.completionRate}%` }}
                                  />
                                </div>
                              </div>

                              {/* Status Pills Mini Grid */}
                              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/50 dark:border-slate-700/50 text-[10px]">
                                <span className="px-1.5 py-0.5 rounded bg-emerald-100/70 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 font-semibold" title="Completed deliverables">
                                  ✓ {user.completed}
                                </span>
                                {user.in_progress > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-blue-100/70 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300 font-semibold" title="In-progress deliverables">
                                    ⚡ {user.in_progress}
                                  </span>
                                )}
                                {user.pending > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-100/70 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 font-semibold" title="Pending deliverables">
                                    ⏳ {user.pending}
                                  </span>
                                )}
                                {user.overdue > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-red-100/70 text-red-800 dark:bg-red-950/40 dark:text-red-300 font-bold" title="Overdue deliverables">
                                    ⚠️ {user.overdue}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Deliverables by Client Quick View Card */}
              <Card className="border-slate-200 hover:shadow-md transition-all duration-300">
                <CardHeader className="pb-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 text-indigo-600" /> Deliverables by Client Quick View
                      </CardTitle>
                      <CardDescription className="text-[11px]">
                        Deliverables volume, workload status, and completion rate per client. Click any client to filter.
                      </CardDescription>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900">
                        {clientCounts.filter(c => c.total > 0).length} Active Clients
                      </span>
                      {customer !== "all" && (
                        <button
                          onClick={() => setCustomer("all")}
                          className="text-[10px] font-bold text-slate-500 hover:text-indigo-600 underline cursor-pointer"
                        >
                          Clear Filter (Showing: {customerNameForFilters})
                        </button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
                    {clientCounts
                      .filter(c => c.total > 0 || customer === "all")
                      .map((client, idx) => {
                        const theme = getClientGradient(idx);
                        const isSelected = customer === client.id || (customer !== "all" && customerNameForFilters.toLowerCase() === client.name.toLowerCase());
                        const pctOfTotal = kpis.total > 0 ? Math.round((client.total / kpis.total) * 100) : 0;

                        return (
                          <div
                            key={client.id || client.name}
                            onClick={() => {
                              setCustomer(customer === client.id ? "all" : client.id);
                              setCurrentPage(1);
                            }}
                            className={`p-3.5 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                              isSelected
                                ? `ring-2 ${theme.ring} shadow-md bg-indigo-50/70 border-indigo-300 dark:bg-indigo-950/40 dark:border-indigo-700`
                                : `${theme.lightBg} ${theme.border} hover:shadow-md hover:-translate-y-0.5`
                            }`}
                            title={`Click to filter deliverables for ${client.name}`}
                          >
                            {/* Client Header Info */}
                            <div>
                              <div className="flex items-center justify-between gap-2 mb-2.5">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div
                                    className={`w-7 h-7 rounded-lg bg-gradient-to-br ${theme.gradient} text-white font-black text-[11px] flex items-center justify-center shadow-sm flex-shrink-0`}
                                  >
                                    {getInitials(client.name)}
                                  </div>
                                  <span className="font-bold text-xs text-slate-800 dark:text-slate-100 truncate" title={client.name}>
                                    {client.name}
                                  </span>
                                </div>
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
                                  {pctOfTotal}%
                                </span>
                              </div>

                              {/* Deliverables Count & Completion Rate */}
                              <div className="flex items-baseline justify-between mb-2">
                                <div>
                                  <span className="text-2xl font-black text-slate-900 dark:text-white">
                                    {client.total}
                                  </span>
                                  <span className="text-[10px] text-slate-400 font-medium ml-1">
                                    deliverables
                                  </span>
                                </div>
                                <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 px-1.5 py-0.5 rounded border border-emerald-100 dark:border-emerald-800">
                                  {client.completionRate}% Done
                                </span>
                              </div>

                              {/* Mini Completion Progress Bar */}
                              <div className="w-full bg-slate-200/70 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden mb-2.5">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    client.completionRate === 100
                                      ? "bg-emerald-500"
                                      : client.completionRate >= 50
                                      ? "bg-indigo-500"
                                      : "bg-amber-500"
                                  }`}
                                  style={{ width: `${client.completionRate}%` }}
                                />
                              </div>
                            </div>

                            {/* Status Pills Mini Grid */}
                            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/50 dark:border-slate-700/50 text-[10px]">
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100/70 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 font-semibold">
                                ✓ {client.completed}
                              </span>
                              {client.in_progress > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-blue-100/70 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300 font-semibold">
                                  ⚡ {client.in_progress}
                                </span>
                              )}
                              {client.pending > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100/70 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 font-semibold">
                                  ⏳ {client.pending}
                                </span>
                              )}
                              {client.overdue > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-red-100/70 text-red-800 dark:bg-red-950/40 dark:text-red-300 font-bold">
                                  ⚠️ {client.overdue}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </CardContent>
              </Card>

              {/* Deliverable Categories Breakdown Card */}
              <Card className="border-slate-200 hover:shadow-md transition-all duration-300">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" /> Deliverables by Category Quick View
                  </CardTitle>
                  <CardDescription className="text-[11px]">Breakdown of currently retrieved deliverables by their category.</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                    {Object.entries(typeCounts.counts)
                      .filter(([type]) => type !== "unspecified" || typeCounts.hasUnspecified)
                      .map(([type, count]) => {
                        const config = getTypeConfig(type);
                        return (
                          <div
                            key={type}
                            className={`p-3 rounded-lg border ${config.bgClass} ${config.borderClass} flex flex-col justify-between hover:shadow-sm transition-all duration-200`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-lg">{config.icon}</span>
                              <span className={`text-[10px] font-bold uppercase tracking-wider ${config.colorClass}`}>
                                {config.label}
                              </span>
                            </div>
                            <div className="mt-3 flex items-baseline justify-between">
                              <span className="text-2xl font-black text-slate-800 dark:text-slate-100">{count}</span>
                              <span className="text-[10px] text-slate-400 font-medium">
                                {kpis.total > 0 ? Math.round((count / kpis.total) * 100) : 0}%
                              </span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </CardContent>
              </Card>

              {/* Analytics Charts */}

              {mounted && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Line Chart: Monthly Deliverables Trend */}
                  <Card className="border-slate-200">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Deliverables Trend
                      </CardTitle>
                      <CardDescription className="text-[11px]">Timeline of created vs completed deliverables.</CardDescription>
                    </CardHeader>
                    <CardContent className="h-64">
                      {charts.trend.length === 0 ? (
                        <div className="flex h-full items-center justify-center text-slate-400 text-xs">
                          No trend data available.
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={charts.trend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} tickLine={false} />
                            <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                            <Tooltip />
                            <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                            <Line type="monotone" dataKey="created" name="Created" stroke="#3B82F6" strokeWidth={2} activeDot={{ r: 6 }} dot={false} />
                            <Line type="monotone" dataKey="completed" name="Completed" stroke="#10B981" strokeWidth={2} activeDot={{ r: 6 }} dot={false} />
                          </LineChart>
                        </ResponsiveContainer>
                      )}
                    </CardContent>
                  </Card>

                  {/* Donut Chart: Deliverable Status Distribution */}
                  <Card className="border-slate-200">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Status Distribution
                      </CardTitle>
                      <CardDescription className="text-[11px]">Donut chart of deliverables breakdown by status.</CardDescription>
                    </CardHeader>
                    <CardContent className="h-64 flex items-center justify-center">
                      {kpis.total === 0 ? (
                        <div className="text-slate-400 text-xs">No status data available.</div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={charts.status}
                              cx="50%"
                              cy="50%"
                              innerRadius={55}
                              outerRadius={75}
                              paddingAngle={3}
                              dataKey="value"
                            >
                              {charts.status.map((entry: any, index: number) => (
                                <Cell key={`cell-${index}`} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip />
                            <Legend verticalAlign="middle" align="right" layout="vertical" iconType="circle" wrapperStyle={{ fontSize: 11, paddingLeft: 10 }} />
                          </PieChart>
                        </ResponsiveContainer>
                      )}
                    </CardContent>
                  </Card>

                  {/* Horizontal Bar Chart: Team Member Performance */}
                  <Card className="border-slate-200">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" /> Team Member Performance
                      </CardTitle>
                      <CardDescription className="text-[11px]">Top team members by completed deliverables count.</CardDescription>
                    </CardHeader>
                    <CardContent className="h-64">
                      {charts.team && charts.team.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={charts.team}
                            layout="vertical"
                            margin={{ top: 5, right: 10, left: 10, bottom: 5 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                            <XAxis type="number" stroke="#94a3b8" fontSize={9} tickLine={false} />
                            <YAxis dataKey="name" type="category" stroke="#94a3b8" fontSize={9} tickLine={false} width={100} />
                            <Tooltip />
                            <Bar dataKey="completed" name="Completed" fill="#6366F1" radius={[0, 4, 4, 0]} barSize={12} />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="flex h-full items-center justify-center text-slate-400 text-xs">
                          No team completion data available.
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Horizontal Bar Chart: Customer Performance */}
                  <Card className="border-slate-200">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Customer Performance
                      </CardTitle>
                      <CardDescription className="text-[11px]">Top customers by completed deliverables count.</CardDescription>
                    </CardHeader>
                    <CardContent className="h-64">
                      {charts.customer.length === 0 ? (
                        <div className="flex h-full items-center justify-center text-slate-400 text-xs">
                          No completed data available.
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={charts.customer}
                            layout="vertical"
                            margin={{ top: 5, right: 10, left: 10, bottom: 5 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                            <XAxis type="number" stroke="#94a3b8" fontSize={9} tickLine={false} />
                            <YAxis dataKey="name" type="category" stroke="#94a3b8" fontSize={9} tickLine={false} width={100} />
                            <Tooltip />
                            <Bar dataKey="completed" name="Completed" fill="#10B981" radius={[0, 4, 4, 0]} barSize={12} />
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Monthly Review Notes: What Went Well & What Went Wrong (for PowerPoint Export) */}
              <Card className="border-slate-200 dark:border-slate-800 shadow-sm no-print">
                <CardHeader className="pb-3 flex flex-row items-center justify-between gap-4 flex-wrap">
                  <div>
                    <CardTitle className="text-sm font-bold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      Monthly Review Notes (Included in PowerPoint Summary Slides)
                    </CardTitle>
                    <CardDescription className="text-[11px]">
                      Enter one point per line for What Went Well, What Went Wrong, and Next Month Priorities. Saved per month.
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    {notesStatus && (
                      <span className={`text-xs font-semibold ${notesStatus === "Saved!" ? "text-emerald-600" : "text-red-600"}`}>
                        {notesStatus}
                      </span>
                    )}
                    <Button
                      size="sm"
                      onClick={handleSaveNotes}
                      disabled={savingNotes}
                      className="h-8 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                    >
                      {savingNotes ? "Saving..." : "Save Review Notes"}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      What Went Well (Achievements)
                    </label>
                    <textarea
                      rows={4}
                      value={whatWentWell}
                      onChange={(e) => setWhatWentWell(e.target.value)}
                      placeholder={"Completed all 60 deliverables on time\nMagic Iron 100% delivery rate\nStrong team collaboration"}
                      className="w-full rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/10 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-red-700 dark:text-red-400">
                      What Went Wrong (Issues &amp; Attention)
                    </label>
                    <textarea
                      rows={4}
                      value={whatWentWrong}
                      onChange={(e) => setWhatWentWrong(e.target.value)}
                      placeholder={"Late client feedback on video edits\nAsset brief delays in week 2\nRevision rounds exceeded target"}
                      className="w-full rounded-md border border-red-200 dark:border-red-800 bg-red-50/40 dark:bg-red-950/10 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-blue-700 dark:text-blue-400">
                      Next Month Strategic Priorities
                    </label>
                    <textarea
                      rows={4}
                      value={nextMonthFocus}
                      onChange={(e) => setNextMonthFocus(e.target.value)}
                      placeholder={"Lock content calendar 1 week early\nStreamline client approval flow\nBalance video editing workload"}
                      className="w-full rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/10 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Deliverables Google-Sheet Style Table */}
              {pptxNotif && (
                <div
                  role="status"
                  className={`flex items-center justify-between rounded-lg px-4 py-3 text-xs font-medium shadow-sm border no-print transition-all duration-300 ${
                    pptxNotif.type === "success"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/20 dark:border-emerald-800 dark:text-emerald-300"
                      : "bg-red-50 border-red-200 text-red-700 dark:bg-red-950/20 dark:border-red-800 dark:text-red-300"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {pptxNotif.type === "success" ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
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
              <Card className="border-slate-200 overflow-hidden no-print">
                <CardHeader className="pb-3 flex flex-row items-center justify-between no-print flex-wrap gap-4 border-b">
                  <div className="space-y-1">
                    <CardTitle className="text-base flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-indigo-500" /> Deliverables Record Grid
                    </CardTitle>
                    <CardDescription className="text-xs">Detailed records matching selected filter criteria.</CardDescription>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="text"
                      placeholder="Search title, customer, assignee…"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400 w-52 bg-background"
                    />
                    
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => exportToExcel(filteredDeliverables, kpis, { customer: customerNameForFilters, teamMember: assigneeNameForFilters, type: selectedType, status, creationDate, dueMonth }, formattedPeriodLabel)} className="h-8 gap-1 px-2.5 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50 font-semibold">
                        <FileSpreadsheet className="h-3.5 w-3.5 mr-1" /> Excel
                      </Button>
                      <Button variant="outline" size="sm" onClick={handlePrintPDF} className="h-8 gap-1 px-2.5 text-xs border-rose-200 text-rose-700 hover:bg-rose-50 font-semibold">
                        <FileText className="h-3.5 w-3.5 mr-1" /> PDF
                      </Button>
                      <Button
                        id="export-pptx-grid-btn"
                        variant="default"
                        size="sm"
                        onClick={handleExportPPTX}
                        disabled={exportingPptx || loading}
                        title="Export current report view as PowerPoint presentation"
                        className="h-8 gap-1.5 px-3 text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm"
                      >
                        {exportingPptx ? (
                          <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                        ) : (
                          <Presentation className="h-3.5 w-3.5 mr-1" />
                        )}
                        {exportingPptx ? "Exporting…" : "Export PowerPoint"}
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-0">
                  {/* Dashboard Filters Toolbar inside the Grid Card */}
                  <div className="bg-slate-50/60 border-b border-slate-100 p-3 no-print space-y-3">
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="space-y-1 w-40">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Customer</label>
                        <select
                          value={customer}
                          onChange={(e) => {
                            setCustomer(e.target.value);
                            setCurrentPage(1);
                          }}
                          className="w-full border border-slate-200 rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-background"
                        >
                          <option value="all">All Customers</option>
                          {dashboardData?.customers?.map((c: any) => (
                            <option key={c.id} value={String(c.id)}>{c.name}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1 w-44">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assignee</label>
                        <select
                          value={selectedUser}
                          onChange={(e) => {
                            setSelectedUser(e.target.value);
                            setCurrentPage(1);
                          }}
                          className="w-full border border-slate-200 rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-background"
                        >
                          <option value="all">All Assignees</option>
                          <option value="unassigned">Unassigned</option>
                          {assigneesList.map((u) => (
                            <option key={u.id || u.name} value={u.id}>
                              {u.name} {u.department ? `(${u.department})` : ""}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1 w-44">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Category</label>
                        <select
                          value={selectedType}
                          onChange={(e) => {
                            setSelectedType(e.target.value);
                            setCurrentPage(1);
                          }}
                          className="w-full border border-slate-200 rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-background"
                        >
                          <option value="all">All Categories</option>
                          {dashboardData?.types?.map((t: string) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1 w-36">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status</label>
                        <select
                          value={status}
                          onChange={(e) => {
                            setStatus(e.target.value);
                            setCurrentPage(1);
                          }}
                          className="w-full border border-slate-200 rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-background"
                        >
                          <option value="all">All Statuses</option>
                          <option value="pending">Pending</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                          <option value="overdue">Overdue</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>

                      <div className="space-y-1 w-32">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Creation Date</label>
                        <input
                          type="date"
                          value={creationDate}
                          onChange={(e) => {
                            setCreationDate(e.target.value);
                            setCurrentPage(1);
                          }}
                          className="w-full border border-slate-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-background"
                        />
                      </div>

                      <div className="space-y-1 w-32">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Due Month</label>
                        <input
                          type="month"
                          value={dueMonth}
                          onChange={(e) => {
                            setDueMonth(e.target.value);
                            setCurrentPage(1);
                          }}
                          className="w-full border border-slate-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-background"
                        />
                      </div>

                      <div className="flex gap-2">
                        <Button
                          onClick={() => {
                            setCurrentPage(1);
                            startRefresh(() => { fetchDashboardData(); });
                          }}
                          size="sm"
                          className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
                        >
                          Apply
                        </Button>
                        <Button variant="outline" size="sm" onClick={handleResetFilters} className="h-7 text-xs">
                          Reset
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto max-h-[500px] overflow-y-auto relative">
                    <table className="w-full text-[11px] border-collapse table-fixed min-w-[950px]">
                      <thead className="sticky top-0 z-10 bg-slate-100 shadow-sm border-b border-slate-200">
                        <tr className="text-[10px] uppercase font-bold text-slate-500 tracking-wider h-9">
                          <th className="px-3 border-r border-slate-200 w-10 text-center">No.</th>
                          <th className="px-3 border-r border-slate-200 text-left w-[20%] cursor-pointer hover:bg-slate-200/50" onClick={() => handleSort('name')}>
                            Deliverable Title {sortField === 'name' ? (sortOrder === 'asc' ? ' ▲' : ' ▼') : ''}
                          </th>
                          <th className="px-3 border-r border-slate-200 text-left w-[14%] cursor-pointer hover:bg-slate-200/50" onClick={() => handleSort('type')}>
                            Category {sortField === 'type' ? (sortOrder === 'asc' ? ' ▲' : ' ▼') : ''}
                          </th>
                          <th className="px-3 border-r border-slate-200 text-left w-[18%] cursor-pointer hover:bg-slate-200/50" onClick={() => handleSort('customer_name')}>
                            Customer {sortField === 'customer_name' ? (sortOrder === 'asc' ? ' ▲' : ' ▼') : ''}
                          </th>
                          <th className="px-3 border-r border-slate-200 text-left w-[15%] cursor-pointer hover:bg-slate-200/50" onClick={() => handleSort('assigned_staff')}>
                            Assignee {sortField === 'assigned_staff' ? (sortOrder === 'asc' ? ' ▲' : ' ▼') : ''}
                          </th>
                          <th className="px-3 border-r border-slate-200 text-center w-[10%] cursor-pointer hover:bg-slate-200/50" onClick={() => handleSort('request_date')}>
                            Request Date {sortField === 'request_date' ? (sortOrder === 'asc' ? ' ▲' : ' ▼') : ''}
                          </th>
                          <th className="px-3 border-r border-slate-200 text-center w-[10%] cursor-pointer hover:bg-slate-200/50" onClick={() => handleSort('due_date')}>
                            Due Date {sortField === 'due_date' ? (sortOrder === 'asc' ? ' ▲' : ' ▼') : ''}
                          </th>
                          <th className="px-3 border-r border-slate-200 text-center w-[8%] cursor-pointer hover:bg-slate-200/50" onClick={() => handleSort('status')}>
                            Status {sortField === 'status' ? (sortOrder === 'asc' ? ' ▲' : ' ▼') : ''}
                          </th>
                          <th className="px-3 text-center w-[7%] cursor-pointer hover:bg-slate-200/50" onClick={() => handleSort('progress_pct')}>
                            Progress % {sortField === 'progress_pct' ? (sortOrder === 'asc' ? ' ▲' : ' ▼') : ''}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white font-mono">
                        {paginatedDeliverables.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="px-3 py-8 text-center text-slate-400 font-sans text-xs">
                              No deliverables found for the selected filter criteria.
                            </td>
                          </tr>
                        ) : (
                          paginatedDeliverables.map((d: any, idx: number) => {
                            const serialNo = (currentPage - 1) * itemsPerPage + idx + 1;
                            const badgeCls: Record<string, string> = {
                              completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
                              done: "bg-emerald-50 text-emerald-700 border-emerald-200",
                              in_progress: "bg-blue-50 text-blue-700 border-blue-200",
                              review: "bg-blue-50 text-blue-700 border-blue-200",
                              pending: "bg-amber-50 text-amber-700 border-amber-200",
                              todo: "bg-amber-50 text-amber-700 border-amber-200",
                              draft: "bg-amber-50 text-amber-700 border-amber-200",
                              overdue: "bg-red-50 text-red-700 border-red-200",
                              cancelled: "bg-slate-100 text-slate-600 border-slate-200",
                            };

                            return (
                              <tr key={d.id} className={`hover:bg-slate-50 transition-colors h-8 ${idx % 2 === 1 ? "bg-slate-50/40" : ""}`}>
                                <td className="px-3 border-r border-slate-200 text-center text-slate-400 text-[10px]">{serialNo}</td>
                                <td className="px-3 border-r border-slate-200 font-sans break-words whitespace-normal text-slate-800 font-semibold py-2" title={d.name}>
                                  {d.name}
                                </td>
                                <td className="px-3 border-r border-slate-200 font-sans truncate text-slate-700" title={d.category || d.type}>
                                  {d.category || d.type || "—"}
                                </td>
                                <td className="px-3 border-r border-slate-200 font-sans truncate text-slate-700" title={d.customer_name}>{d.customer_name}</td>
                                <td className="px-3 border-r border-slate-200 font-sans truncate text-slate-700" title={d.assigned_staff}>
                                  <span className="inline-flex items-center gap-1.5">
                                    <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 text-[9px] font-bold inline-flex items-center justify-center">
                                      {getInitials(d.assigned_staff)}
                                    </span>
                                    {d.assigned_staff || "—"}
                                  </span>
                                </td>
                                <td className="px-3 border-r border-slate-200 text-center">{d.request_date ? new Date(d.request_date).toLocaleDateString("en-GB") : "—"}</td>
                                <td className="px-3 border-r border-slate-200 text-center">{d.due_date ? new Date(d.due_date).toLocaleDateString("en-GB") : "—"}</td>
                                <td className="px-3 border-r border-slate-200 text-center">
                                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase ${badgeCls[d.status] ?? "bg-slate-100"}`}>
                                    {d.status.replace(/_/g, " ")}
                                  </span>
                                </td>
                                <td className="px-3 text-center">
                                  <div className="flex items-center gap-1 justify-center">
                                    <div className="w-10 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                                      <div className={`h-full rounded-full ${d.status === "completed" ? "bg-emerald-500" : "bg-indigo-500"}`} style={{ width: `${d.progress_pct}%` }} />
                                    </div>
                                    <span className="font-bold text-[9px] w-6 text-right">{d.progress_pct}%</span>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination Footer */}
                  {totalPages > 1 && (
                    <div className="border-t border-slate-200 px-4 py-3 flex items-center justify-between bg-slate-50 no-print">
                      <div className="text-xs text-slate-500">
                        Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredDeliverables.length)} of {filteredDeliverables.length} records
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={currentPage === 1}
                          onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                          className="h-7 px-2 text-xs"
                        >
                          Previous
                        </Button>
                        {Array.from({ length: totalPages }).map((_, i) => (
                          <Button
                            key={i}
                            variant={currentPage === i + 1 ? "default" : "outline"}
                            size="sm"
                            onClick={() => setCurrentPage(i + 1)}
                            className="h-7 w-7 text-xs p-0"
                          >
                            {i + 1}
                          </Button>
                        ))}
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={currentPage === totalPages}
                          onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                          className="h-7 px-2 text-xs"
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Print-Only Full Table (Visible only in PDF/Print) */}
              <div className="hidden print:block mt-6">
                <h3 className="text-xs font-bold text-slate-800 mb-2 uppercase tracking-wider">All Deliverables List</h3>
                <table className="w-full text-[10px] border-collapse border border-slate-300 table-fixed">
                  <thead>
                    <tr className="bg-slate-50 text-[9px] uppercase font-bold text-slate-600">
                      <th className="p-2 border border-slate-300 w-[3%] text-center">No.</th>
                      <th className="p-2 border border-slate-300 text-left w-[21%]">Deliverable Title</th>
                      <th className="p-2 border border-slate-300 text-left w-[13%]">Category</th>
                      <th className="p-2 border border-slate-300 text-left w-[15%]">Customer</th>
                      <th className="p-2 border border-slate-300 text-left w-[11%]">Assignee</th>
                      <th className="p-2 border border-slate-300 text-center w-[9%]">Request Date</th>
                      <th className="p-2 border border-slate-300 text-center w-[9%]">Due Date</th>
                      <th className="p-2 border border-slate-300 text-center w-[11%]">Status</th>
                      <th className="p-2 border border-slate-300 text-center w-[8%]">Progress %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDeliverables.map((d: any, idx: number) => (
                      <tr key={d.id} className="h-auto">
                        <td className="p-2 border border-slate-300 text-center text-slate-400">{idx + 1}</td>
                        <td className="p-2 border border-slate-300 font-sans break-words whitespace-normal text-slate-800 font-semibold" style={{ wordBreak: 'break-word', overflowWrap: 'break-word' }}>
                          {d.name}
                        </td>
                        <td className="p-2 border border-slate-300 font-sans break-words whitespace-normal text-slate-600" style={{ wordBreak: 'break-word', overflowWrap: 'break-word' }}>
                          {d.category || d.type || "—"}
                        </td>
                        <td className="p-2 border border-slate-300 font-sans break-words whitespace-normal text-slate-700">{d.customer_name}</td>
                        <td className="p-2 border border-slate-300 font-sans break-words whitespace-normal text-slate-700">{d.assigned_staff || "—"}</td>
                        <td className="p-2 border border-slate-300 text-center whitespace-nowrap">{d.request_date ? new Date(d.request_date).toLocaleDateString("en-GB") : "—"}</td>
                        <td className="p-2 border border-slate-300 text-center whitespace-nowrap">{d.due_date ? new Date(d.due_date).toLocaleDateString("en-GB") : "—"}</td>
                        <td className="p-2 border border-slate-300 text-center whitespace-nowrap">
                          {getPrintStatusBadge(d.status)}
                        </td>
                        <td className="p-2 border border-slate-300 text-center font-bold text-[9px] text-slate-800 whitespace-nowrap">
                          {d.progress_pct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
  );
}
