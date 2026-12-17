/**
 * lib/export-monthly-ops-pptx.ts
 * Professional 11-slide Monthly Operations Report PowerPoint generator.
 * Design: clean white background, navy/blue palette, enterprise SaaS style.
 * Generates fully editable .pptx output using pptxgenjs.
 */

// ─── Colour Palette ──────────────────────────────────────────────────────────
const C = {
  // Primary brand
  navy:       "0F172A",   // deep modern slate-navy
  navyMid:    "1E293B",   // secondary dark slate
  blue:       "2563EB",   // primary accent
  blueLight:  "60A5FA",   // secondary accent
  indigo:     "4F46E5",   // accent highlight
  bluePale:   "EFF6FF",   // light bg tints

  // Status colours
  green:      "059669",
  greenPale:  "ECFDF5",
  amber:      "D97706",
  amberPale:  "FFFBEB",
  red:        "DC2626",
  redPale:    "FEF2F2",
  orange:     "EA580C",
  orangePale: "FFF7ED",

  // Neutrals
  white:      "FFFFFF",
  slate50:    "F8FAFC",
  slate100:   "F1F5F9",
  slate200:   "E2E8F0",
  slate400:   "94A3B8",
  slate500:   "64748B",
  slate600:   "475569",
  slate700:   "334155",
  slate800:   "1E293B",
};

// ─── Layout constants ────────────────────────────────────────────────────────
const W = 13.33; // slide width inches (LAYOUT_WIDE)
const H = 7.5;   // slide height inches

// ─── Helper functions ────────────────────────────────────────────────────────

function fmtDate(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return "—";
  }
}

function cut(s: string | null | undefined, n = 40): string {
  if (!s) return "—";
  return s.length > n ? s.slice(0, n - 1) + "\u2026" : s;
}

function pct(num: number): string {
  return `${Math.round(Number(num) || 0)}%`;
}

type PPT = any;
type Sld = any;

// ─── Slide Chrome ────────────────────────────────────────────────────────────

function addHeader(s: Sld, title: string, subtitle?: string, slideNum?: number, total?: number, periodLabel?: string) {
  s.background = { fill: C.white };

  // Top navy bar (0.68 in) + electric blue accent stripe
  s.addShape("rect", { x: 0, y: 0, w: W, h: 0.68, fill: { color: C.navy }, line: { color: C.navy } });
  s.addShape("rect", { x: 0, y: 0.68, w: W, h: 0.04, fill: { color: C.blue }, line: { color: C.blue } });

  // Brand tag + Slide title in header
  s.addText(title, {
    x: 0.45, y: 0, w: W - 2.6, h: 0.68,
    fontSize: 17, bold: true, color: C.white, valign: "middle", fontFace: "Calibri",
  });

  if (subtitle) {
    s.addShape("rect", { x: 0, y: 0.72, w: W, h: 0.30, fill: { color: C.slate50 }, line: { color: C.slate200, pt: 0.5 } });
    s.addText(subtitle, {
      x: 0.45, y: 0.72, w: W - 0.9, h: 0.30,
      fontSize: 9.5, color: C.slate600, valign: "middle", fontFace: "Calibri",
    });
  }

  // Slide number pill (top-right corner)
  if (slideNum !== undefined && total !== undefined) {
    s.addShape("roundRect", {
      x: W - 1.25, y: 0.18, w: 0.85, h: 0.32, rectRadius: 0.14,
      fill: { color: C.navyMid }, line: { color: C.blue, pt: 0.75 },
    });
    s.addText(`${slideNum} / ${total}`, {
      x: W - 1.25, y: 0.18, w: 0.85, h: 0.32,
      fontSize: 9, bold: true, color: C.blueLight, align: "center", valign: "middle",
    });
  }

  // Bottom thin rule + Footer text
  s.addShape("rect", { x: 0, y: H - 0.28, w: W, h: 0.02, fill: { color: C.slate200 }, line: { color: C.slate200 } });
  s.addText(`BG BrandGrowth  |  Monthly Operations Report  |  ${periodLabel || "Monthly"}`, {
    x: 0.45, y: H - 0.26, w: W - 1, h: 0.24,
    fontSize: 7.5, color: C.slate400, valign: "middle",
  });
}

function hRule(s: Sld, y: number, color = C.slate200) {
  s.addShape("rect", { x: 0.45, y, w: W - 0.9, h: 0.02, fill: { color }, line: { color } });
}

function kpiCard(s: Sld, x: number, y: number, w: number, h: number, opts: {
  label: string; value: string; sub?: string; accent: string; bgColor?: string;
}) {
  s.addShape("roundRect", { x, y, w, h, rectRadius: 0.08, fill: { color: C.white }, line: { color: C.slate200, pt: 1 } });
  s.addShape("rect", { x, y: y + 0.08, w: 0.06, h: h - 0.16, fill: { color: opts.accent }, line: { color: opts.accent } });
  s.addText(opts.value, { x: x + 0.16, y: y + 0.08, w: w - 0.26, h: h * 0.48, fontSize: 26, bold: true, color: opts.accent, fontFace: "Calibri", valign: "middle" });
  s.addText(opts.label.toUpperCase(), { x: x + 0.16, y: y + h * 0.54, w: w - 0.26, h: h * 0.24, fontSize: 8.5, bold: true, color: C.slate700, wrap: true });
  if (opts.sub) s.addText(opts.sub, { x: x + 0.16, y: y + h * 0.76, w: w - 0.26, h: h * 0.22, fontSize: 7.5, color: C.slate400, wrap: true });
}

// ─── Table Helpers ────────────────────────────────────────────────────────────

const TH = (text: string, align: "left"|"center"|"right" = "left", colSpan?: number): any => ({
  text, options: {
    bold: true, fontSize: 9, color: C.white, align,
    fill: { color: C.navy }, valign: "middle",
    margin: [3, 5, 3, 5],
    ...(colSpan ? { colspan: colSpan } : {}),
  },
});

const TD = (text: string, opts: any = {}): any => ({
  text, options: {
    fontSize: 9, color: C.slate700, align: "left", valign: "middle",
    margin: [3, 5, 3, 5],
    ...opts,
  },
});

const TDNum = (text: string, color?: string): any => TD(text, { align: "center", bold: !!color, color: color || C.slate700 });

function statusColor(st: string): { bg: string; fg: string } {
  const s = (st || "").toLowerCase().replace(/\s/g, "_");
  if (s === "completed" || s === "done") return { bg: C.greenPale, fg: C.green };
  if (s === "in_progress" || s === "review") return { bg: C.bluePale, fg: C.blue };
  if (s === "overdue") return { bg: C.redPale, fg: C.red };
  if (s === "pending") return { bg: C.amberPale, fg: C.amber };
  if (s === "cancelled") return { bg: C.slate100, fg: C.slate600 };
  return { bg: C.slate100, fg: C.slate600 };
}

// ─── Export Options Interface ─────────────────────────────────────────────────

export interface MonthlyOpsExportOpts {
  deliverables: any[];
  kpis: {
    total: number;
    completed: number;
    in_progress: number;
    pending: number;
    overdue: number;
    cancelled?: number;
    completion_rate: number;
  };
  teamCounts: Array<{
    id: string;
    name: string;
    department?: string;
    total: number;
    completed: number;
    in_progress: number;
    pending: number;
    overdue: number;
    cancelled?: number;
    completionRate: number;
  }>;
  clientCounts: Array<{
    id: string;
    name: string;
    total: number;
    completed: number;
    in_progress: number;
    pending: number;
    overdue: number;
    cancelled?: number;
    completionRate: number;
  }>;
  typeCounts?: Record<string, number>;
  periodLabel: string;
  monthLabel: string;
  yearLabel: string;
  departmentName?: string;
  customerFilter?: string;
  assigneeFilter?: string;
  managerName?: string;
  whatWentWell?: string;
  whatWentWrong?: string;
  nextMonthFocus?: string;
}

function parseNoteLines(raw?: string): string[] {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\s•\-*✓⚠→]+/, "").trim())
    .filter((l) => l.length > 0);
}

// ─── Slide 1 — Cover ─────────────────────────────────────────────────────────

function slide01Cover(pptx: PPT, o: MonthlyOpsExportOpts) {
  const s = pptx.addSlide();
  s.background = { fill: C.slate50 };

  // Full-height left dark slate-navy hero panel
  s.addShape("rect", { x: 0, y: 0, w: 4.4, h: H, fill: { color: C.navy }, line: { color: C.navy } });
  // Vertical electric blue accent divider
  s.addShape("rect", { x: 4.4, y: 0, w: 0.06, h: H, fill: { color: C.blue }, line: { color: C.blue } });

  // Agency pill badge at top of left panel
  s.addShape("roundRect", {
    x: 0.45, y: 0.55, w: 2.15, h: 0.34, rectRadius: 0.16,
    fill: { color: C.navyMid }, line: { color: C.blue, pt: 1 },
  });
  s.addText("BG BRANDGROWTH", {
    x: 0.45, y: 0.55, w: 2.15, h: 0.34,
    fontSize: 9, bold: true, color: C.blueLight, align: "center", valign: "middle", charSpacing: 1.5,
  });

  // Left panel hero title
  s.addText("Monthly\nOperations\nReport", {
    x: 0.45, y: 1.15, w: 3.6, h: 1.85,
    fontSize: 34, bold: true, color: C.white, fontFace: "Calibri", valign: "top",
  });

  // Electric blue accent bar under title
  s.addShape("rect", { x: 0.45, y: 3.12, w: 1.2, h: 0.06, fill: { color: C.blue }, line: { color: C.blue } });

  // Structured metadata rows on left panel
  const metaItems = [
    { label: "REPORTING PERIOD", val: `${o.monthLabel} ${o.yearLabel}` },
    { label: "DEPARTMENT",       val: o.departmentName ? `${o.departmentName} Department` : "Operations / Production" },
    { label: "SCOPE / FILTERS",  val: `${o.customerFilter || "All Customers"} • ${o.assigneeFilter || "All Assignees"}` },
    { label: "GENERATED ON",     val: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" }) },
  ];
  metaItems.forEach((m, i) => {
    const my = 3.55 + i * 0.78;
    s.addShape("rect", { x: 0.45, y: my, w: 3.5, h: 0.015, fill: { color: C.navyMid }, line: { color: C.navyMid } });
    s.addText(m.label, { x: 0.45, y: my + 0.08, w: 3.5, h: 0.22, fontSize: 7.5, color: C.blueLight, bold: true, charSpacing: 1 });
    s.addText(m.val,   { x: 0.45, y: my + 0.30, w: 3.5, h: 0.32, fontSize: 10.5, bold: true, color: C.white, wrap: true });
  });

  // Right panel — Executive Performance Snapshot
  s.addText("EXECUTIVE PERFORMANCE SNAPSHOT", {
    x: 4.95, y: 0.65, w: 7.8, h: 0.28,
    fontSize: 9, bold: true, color: C.blue, charSpacing: 1.5,
  });
  s.addText("Monthly Operational Metrics & Delivery Capacity", {
    x: 4.95, y: 0.95, w: 7.8, h: 0.45,
    fontSize: 20, bold: true, color: C.navy, fontFace: "Calibri",
  });
  // Right-only divider line (does not cross left panel)
  s.addShape("rect", { x: 4.95, y: 1.52, w: 7.85, h: 0.02, fill: { color: C.slate200 }, line: { color: C.slate200 } });

  const snap = [
    { label: "Total Deliverables", value: String(o.kpis.total),         sub: "Scheduled workload",   color: C.navy },
    { label: "Completed",          value: String(o.kpis.completed),     sub: "Delivered & approved", color: C.green },
    { label: "In Progress",        value: String(o.kpis.in_progress),   sub: "Active production",    color: C.blue },
    { label: "Pending",            value: String(o.kpis.pending),       sub: "Awaiting brief/asset", color: C.amber },
    { label: "Overdue",            value: String(o.kpis.overdue),       sub: o.kpis.overdue > 0 ? "Needs escalation" : "Zero delays", color: o.kpis.overdue > 0 ? C.red : C.green },
    { label: "Completion Rate",    value: `${o.kpis.completion_rate}%`, sub: "Overall SLA score",    color: C.indigo },
  ];

  const cW2 = 2.45, cH2 = 1.85, gapX = 0.25, gapY = 0.30, startX = 4.95, startY = 1.85;
  snap.forEach((item, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = startX + col * (cW2 + gapX);
    const y = startY + row * (cH2 + gapY);
    s.addShape("roundRect", { x, y, w: cW2, h: cH2, rectRadius: 0.1, fill: { color: C.white }, line: { color: C.slate200, pt: 1 } });
    s.addShape("rect", { x, y: y + 0.14, w: 0.07, h: cH2 - 0.28, fill: { color: item.color }, line: { color: item.color } });
    s.addText(item.value, { x: x + 0.22, y: y + 0.20, w: cW2 - 0.35, h: 0.80, fontSize: 34, bold: true, color: item.color, fontFace: "Calibri", valign: "middle" });
    s.addText(item.label.toUpperCase(), { x: x + 0.22, y: y + 1.05, w: cW2 - 0.35, h: 0.30, fontSize: 9, bold: true, color: C.navy });
    s.addText(item.sub, { x: x + 0.22, y: y + 1.35, w: cW2 - 0.35, h: 0.28, fontSize: 8.5, color: C.slate400 });
  });

  // Footer bar on right
  s.addShape("rect", { x: 4.46, y: H - 0.44, w: W - 4.46, h: 0.44, fill: { color: C.white }, line: { color: C.slate200, pt: 0.75 } });
  s.addText(`Brand Growth Digital Agency  •  Monthly Operations Report  •  ${o.monthLabel} ${o.yearLabel}`, {
    x: 4.95, y: H - 0.44, w: W - 5.3, h: 0.44, fontSize: 8.5, color: C.slate400, valign: "middle",
  });
}

// ─── Slide 2 — Executive Summary ─────────────────────────────────────────────

function slide02ExecutiveSummary(pptx: PPT, o: MonthlyOpsExportOpts, n: number, total: number) {
  const s = pptx.addSlide();
  addHeader(s, "Executive Summary", `Monthly operational performance, deliverable velocity, and key highlights  |  ${o.periodLabel}`, n, total, o.periodLabel);

  // 7 KPI Cards across the top
  const kpis = [
    { label: "Total Deliverables", value: String(o.kpis.total),         sub: "All active requests",    accent: C.navy,      bg: C.slate50  },
    { label: "Completed",          value: String(o.kpis.completed),     sub: "Delivered successfully", accent: C.green,     bg: C.greenPale },
    { label: "In Progress",        value: String(o.kpis.in_progress),   sub: "Currently in production",accent: C.blueLight, bg: C.bluePale  },
    { label: "Pending",            value: String(o.kpis.pending),       sub: "Queued / awaiting brief",accent: C.amber,     bg: C.amberPale },
    { label: "Overdue",            value: String(o.kpis.overdue),       sub: "Past due date",          accent: C.red,       bg: C.redPale   },
    { label: "Cancelled",          value: String(o.kpis.cancelled ?? 0),sub: "Discarded / cancelled",  accent: C.slate500,  bg: C.slate100 },
    { label: "Completion Rate",    value: `${o.kpis.completion_rate}%`, sub: "Overall delivery rate",  accent: C.blue,      bg: C.bluePale  },
  ];

  const cW = 1.67, cH = 1.55, gap = 0.12, startX = 0.45, startY = 1.15;
  kpis.forEach((card, i) => {
    kpiCard(s, startX + i * (cW + gap), startY, cW, cH, card);
  });

  // Narrative summary container
  const narrY = 2.95;
  const narrH = 1.35;
  s.addShape("roundRect", { x: 0.45, y: narrY, w: W - 0.9, h: narrH, rectRadius: 0.1, fill: { color: C.bluePale }, line: { color: C.blue, transparency: 50 } });
  s.addShape("rect", { x: 0.45, y: narrY, w: 0.08, h: narrH, fill: { color: C.blue }, line: { color: C.blue } });

  s.addText("MONTHLY OPERATIONS OVERVIEW & SUMMARY", {
    x: 0.75, y: narrY + 0.14, w: W - 1.5, h: 0.28,
    fontSize: 10, bold: true, color: C.navy, charSpacing: 0.5,
  });

  const cancelledCount = o.kpis.cancelled ?? 0;
  const cancelledNarr = cancelledCount > 0 ? ` Additionally, ${cancelledCount} deliverable${cancelledCount > 1 ? "s were" : " was"} cancelled.` : "";
  const narrative = `Overall monthly deliverable completion reached ${o.kpis.completion_rate}%, with ${o.kpis.completed} out of ${o.kpis.total} deliverables successfully delivered across client accounts.${cancelledNarr} ${
    o.kpis.overdue > 0
      ? `${o.kpis.overdue} deliverable${o.kpis.overdue > 1 ? "s remain" : " remains"} overdue and require${o.kpis.overdue === 1 ? "s" : ""} immediate management follow-up.`
      : "All active deliverables are on schedule with zero overdue items."
  } A total of ${o.kpis.in_progress} deliverable${o.kpis.in_progress !== 1 ? "s are" : " is"} currently in progress, handled by ${
    o.teamCounts.filter(t => t.total > 0).length
  } active team members for ${o.clientCounts.filter(c => c.total > 0).length} client accounts.`;

  s.addText(narrative, {
    x: 0.75, y: narrY + 0.45, w: W - 1.5, h: 0.75,
    fontSize: 10.5, color: C.slate700, wrap: true,
  });

  // Two Lower Quadrants: Workload Health & Client Portfolio Summary
  const qY = 4.55;
  const qW = (W - 1.1) / 2;
  const qH = H - qY - 0.45;

  // Left Quadrant: Team Capacity & Workload
  s.addShape("roundRect", { x: 0.45, y: qY, w: qW, h: qH, rectRadius: 0.1, fill: { color: C.slate50 }, line: { color: C.slate200 } });
  s.addShape("rect", { x: 0.45, y: qY, w: qW, h: 0.06, fill: { color: C.blue }, line: { color: C.blue } });
  s.addText("TEAM WORKLOAD & CAPACITY HIGHLIGHTS", { x: 0.65, y: qY + 0.14, w: qW - 0.4, h: 0.28, fontSize: 10, bold: true, color: C.navy });

  const activeStaff = o.teamCounts.filter(t => t.total > 0);
  const topStaff = activeStaff.slice(0, 4);
  topStaff.forEach((st, idx) => {
    s.addText(`• ${st.name} — ${st.total} deliverables (${st.completed} completed, ${st.completionRate}% Done)`, {
      x: 0.65, y: qY + 0.5 + idx * 0.42, w: qW - 0.4, h: 0.38,
      fontSize: 9.5, color: C.slate700,
    });
  });

  // Right Quadrant: Client Delivery Health
  s.addShape("roundRect", { x: 0.45 + qW + 0.2, y: qY, w: qW, h: qH, rectRadius: 0.1, fill: { color: C.slate50 }, line: { color: C.slate200 } });
  s.addShape("rect", { x: 0.45 + qW + 0.2, y: qY, w: qW, h: 0.06, fill: { color: C.green }, line: { color: C.green } });
  s.addText("CLIENT ACCOUNT PORTFOLIO STATUS", { x: 0.65 + qW + 0.2, y: qY + 0.14, w: qW - 0.4, h: 0.28, fontSize: 10, bold: true, color: C.green });

  const activeClients = o.clientCounts.filter(c => c.total > 0);
  const topClients = activeClients.slice(0, 4);
  topClients.forEach((cl, idx) => {
    s.addText(`• ${cl.name} — ${cl.total} deliverables (${cl.completed} done, ${cl.overdue > 0 ? `${cl.overdue} overdue` : "0 overdue"})`, {
      x: 0.65 + qW + 0.2, y: qY + 0.5 + idx * 0.42, w: qW - 0.4, h: 0.38,
      fontSize: 9.5, color: cl.overdue > 0 ? C.red : C.slate700,
    });
  });
}

// ─── Slide 3 — Monthly Performance Overview ──────────────────────────────────

function slide03PerformanceOverview(pptx: PPT, o: MonthlyOpsExportOpts, n: number, total: number) {
  const s = pptx.addSlide();
  addHeader(s, "Monthly Performance Overview", `Deliverable status distribution and completion analytics  |  ${o.periodLabel}`, n, total, o.periodLabel);

  // Left chart: Deliverable Status Breakdown Pie / Bar
  s.addText("Deliverable Status Breakdown", { x: 0.45, y: 1.1, w: 5.8, h: 0.3, fontSize: 11, bold: true, color: C.navy });

  const statusValues = [
    o.kpis.completed,
    o.kpis.in_progress,
    o.kpis.pending,
    o.kpis.overdue,
    o.kpis.cancelled ?? 0,
  ];

  s.addChart(pptx.ChartType.pie, [
    { name: "Status", labels: ["Completed", "In Progress", "Pending", "Overdue", "Cancelled"], values: statusValues },
  ], {
    x: 0.35, y: 1.45, w: 5.8, h: 5.2,
    chartColors: [C.green, C.blueLight, C.amber, C.red, C.slate500],
    showLabel: true, showValue: true, showPercent: true,
    dataLabelFontSize: 10, dataLabelFontBold: true, dataLabelColor: C.white,
    legendPos: "b", legendColor: C.slate700, legendFontSize: 9.5,
    chartAreaBkgndColor: C.white, plotAreaBkgndColor: C.white,
  });

  // Right side: Completion Rate & Volume Metrics
  const rX = 6.6;
  const rW = W - rX - 0.45;

  s.addText("Operational Completion Progress", { x: rX, y: 1.1, w: rW, h: 0.3, fontSize: 11, bold: true, color: C.navy });
  s.addText(`${o.kpis.completion_rate}% Completed`, { x: rX, y: 1.45, w: rW, h: 0.4, fontSize: 16, bold: true, color: C.blue });

  // Progress track bar
  s.addShape("roundRect", { x: rX, y: 1.95, w: rW, h: 0.38, rectRadius: 0.08, fill: { color: C.slate200 }, line: { color: C.slate200 } });
  const fillW = Math.max(0.3, rW * Math.min(100, o.kpis.completion_rate) / 100);
  const barColor = o.kpis.completion_rate >= 80 ? C.green : o.kpis.completion_rate >= 50 ? C.amber : C.red;
  s.addShape("roundRect", { x: rX, y: 1.95, w: fillW, h: 0.38, rectRadius: 0.08, fill: { color: barColor }, line: { color: barColor } });

  // 4 KPI Mini-Boxes on right side
  const bY = 2.65;
  const bW = (rW - 0.2) / 2;
  const bH = 1.7;

  const boxes = [
    { label: "Active Assignees",  val: String(o.teamCounts.filter(t => t.total > 0).length), sub: "Team members with deliverables", color: C.blue,  bg: C.bluePale },
    { label: "Active Clients",    val: String(o.clientCounts.filter(c => c.total > 0).length), sub: "Client accounts served", color: C.navy,  bg: C.slate50 },
    { label: "Completed Volume",  val: String(o.kpis.completed), sub: `Out of ${o.kpis.total} total`, color: C.green, bg: C.greenPale },
    { label: "Overdue Items",     val: String(o.kpis.overdue), sub: o.kpis.overdue > 0 ? "Requires attention" : "All on track", color: o.kpis.overdue > 0 ? C.red : C.green, bg: o.kpis.overdue > 0 ? C.redPale : C.greenPale },
  ];

  boxes.forEach((b, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = rX + col * (bW + 0.2);
    const y = bY + row * (bH + 0.2);
    s.addShape("roundRect", { x, y, w: bW, h: bH, rectRadius: 0.1, fill: { color: b.bg }, line: { color: b.color, transparency: 60 } });
    s.addShape("rect", { x, y, w: bW, h: 0.05, fill: { color: b.color }, line: { color: b.color } });
    s.addText(b.val, { x: x + 0.15, y: y + 0.15, w: bW - 0.3, h: 0.7, fontSize: 28, bold: true, color: b.color, fontFace: "Calibri" });
    s.addText(b.label, { x: x + 0.15, y: y + 0.9, w: bW - 0.3, h: 0.3, fontSize: 9.5, bold: true, color: C.slate700 });
    s.addText(b.sub, { x: x + 0.15, y: y + 1.25, w: bW - 0.3, h: 0.3, fontSize: 8, color: C.slate400 });
  });
}

// ─── Slide 4 — Deliverables by Assignee ───────────────────────────────────────

function slide04DeliverablesByAssignee(pptx: PPT, o: MonthlyOpsExportOpts, tracker: { current: number; total: number }) {
  const staff = o.teamCounts.filter(t => t.total > 0);

  if (!staff.length) {
    const s = pptx.addSlide();
    addHeader(s, "Deliverables by Assignee", `Team member workload & completion volume  |  ${o.periodLabel}`, tracker.current++, tracker.total, o.periodLabel);
    s.addText("No assignee deliverables recorded for this period.", { x: 0.45, y: 3, w: W - 0.9, h: 0.5, fontSize: 12, color: C.slate400, align: "center" });
    return;
  }

  const pageSize = 14;
  const pages = Math.ceil(staff.length / pageSize);

  for (let p = 0; p < pages; p++) {
    const s = pptx.addSlide();
    const pageLabel = pages > 1 ? ` (${p + 1}/${pages})` : "";
    addHeader(s, `Deliverables by Assignee${pageLabel}`, `Team member workload & completion volume  |  ${o.periodLabel}`, tracker.current++, tracker.total, o.periodLabel);

    const chunk = staff.slice(p * pageSize, (p + 1) * pageSize);

    const rows: any[][] = [
      [TH("#","center"), TH("Assignee Name"), TH("Department"), TH("Total","center"), TH("Completed","center"), TH("In Progress","center"), TH("Pending","center"), TH("Overdue","center"), TH("Cancelled","center"), TH("Completion Rate","center")],
      ...chunk.map((m: any, i: number) => {
        const fill = { color: i % 2 === 0 ? C.white : C.slate50 };
        const rate = m.completionRate || 0;
        const rColor = rate >= 80 ? C.green : rate >= 50 ? C.amber : C.red;
        return [
          TDNum(String(p * pageSize + i + 1)),
          TD(cut(m.name || "—", 26), { bold: true, color: C.navy, fill }),
          TD(cut(m.department || o.departmentName || "Production", 20), { fill }),
          TDNum(String(m.total), C.navy),
          TDNum(String(m.completed), C.green),
          TDNum(String(m.in_progress), C.blue),
          TDNum(String(m.pending), C.amber),
          TDNum(String(m.overdue), m.overdue > 0 ? C.red : C.green),
          TDNum(String(m.cancelled ?? 0), C.slate500),
          { text: `${rate}%`, options: { bold: true, fontSize: 9, color: rColor, align: "center", valign: "middle", margin: [3,5,3,5], fill } },
        ];
      }),
    ];

    s.addTable(rows, {
      x: 0.35, y: 1.15, w: W - 0.7, h: 5.95,
      rowH: 0.36, colW: [0.45, 2.5, 1.9, 0.9, 1.0, 1.0, 0.9, 0.9, 0.9, 1.4],
      border: { type: "solid", color: C.slate200, pt: 1 },
      autoPage: false,
    });
  }
}

// ─── Slide 5 — Team Member Performance ───────────────────────────────────────

function slide05TeamPerformance(pptx: PPT, o: MonthlyOpsExportOpts, n: number, total: number) {
  const s = pptx.addSlide();
  addHeader(s, "Team Member Performance", `Monthly workload and completion performance comparison  |  ${o.periodLabel}`, n, total, o.periodLabel);

  const staff = o.teamCounts.filter(t => t.total > 0).slice(0, 12);

  if (!staff.length) {
    s.addText("No team performance data available.", { x: 0.45, y: 3, w: W - 0.9, h: 0.5, fontSize: 12, color: C.slate400, align: "center" });
    return;
  }

  // Left table: Rankings & Metrics
  const rows: any[][] = [
    [TH("Rank","center"), TH("Team Member"), TH("Total","center"), TH("Completed","center"), TH("Overdue","center"), TH("Rate %","center")],
    ...staff.map((m: any, i: number) => {
      const fill = { color: i % 2 === 0 ? C.white : C.slate50 };
      const rate = m.completionRate || 0;
      const rColor = rate >= 80 ? C.green : rate >= 50 ? C.amber : C.red;
      return [
        TDNum(String(i + 1)),
        TD(cut(m.name || "—", 24), { bold: true, color: C.navy, fill }),
        TDNum(String(m.total)),
        TDNum(String(m.completed), C.green),
        TDNum(String(m.overdue), m.overdue > 0 ? C.red : C.green),
        { text: `${rate}%`, options: { bold: true, fontSize: 9, color: rColor, align: "center", valign: "middle", margin: [3,5,3,5], fill } },
      ];
    }),
  ];

  s.addTable(rows, {
    x: 0.35, y: 1.15, w: 5.8, h: 5.9,
    rowH: 0.38, colW: [0.6, 2.3, 0.7, 0.8, 0.7, 0.7],
    border: { type: "solid", color: C.slate200, pt: 1 },
    autoPage: false,
  });

  // Right chart: Clustered Bar chart of Top 8 Members
  const top8 = staff.slice(0, 8);
  s.addText("Team Member Completed Deliverables", { x: 6.5, y: 1.15, w: W - 6.8, h: 0.3, fontSize: 11, bold: true, color: C.navy });

  s.addChart(pptx.ChartType.bar, [
    { name: "Completed", labels: top8.map(m => cut(m.name, 14)), values: top8.map(m => m.completed) },
    { name: "Total",     labels: top8.map(m => cut(m.name, 14)), values: top8.map(m => m.total) },
  ], {
    x: 6.45, y: 1.5, w: W - 6.8, h: 5.5,
    barDir: "bar", barGrouping: "clustered",
    chartColors: [C.green, C.blueLight],
    showValue: true, dataLabelColor: C.slate700, dataLabelFontSize: 8.5, dataLabelFontBold: true,
    catAxisLabelColor: C.slate700, catAxisLabelFontSize: 9,
    valAxisLabelColor: C.slate400, valAxisLabelFontSize: 8,
    plotAreaBkgndColor: C.white, chartAreaBkgndColor: C.white,
    gridLineColor: C.slate200,
    legendPos: "b", legendColor: C.slate700, legendFontSize: 9,
  });
}

// ─── Slide 6 — Deliverables by Client ────────────────────────────────────────

function slide06DeliverablesByClient(pptx: PPT, o: MonthlyOpsExportOpts, tracker: { current: number; total: number }) {
  const clients = o.clientCounts.filter(c => c.total > 0);

  if (!clients.length) {
    const s = pptx.addSlide();
    addHeader(s, "Deliverables by Client", `Client account deliverable volume & completion rates  |  ${o.periodLabel}`, tracker.current++, tracker.total, o.periodLabel);
    s.addText("No client deliverables recorded for this period.", { x: 0.45, y: 3, w: W - 0.9, h: 0.5, fontSize: 12, color: C.slate400, align: "center" });
    return;
  }

  const pageSize = 14;
  const pages = Math.ceil(clients.length / pageSize);

  for (let p = 0; p < pages; p++) {
    const s = pptx.addSlide();
    const pageLabel = pages > 1 ? ` (${p + 1}/${pages})` : "";
    addHeader(s, `Deliverables by Client${pageLabel}`, `Client account deliverable volume & completion rates  |  ${o.periodLabel}`, tracker.current++, tracker.total, o.periodLabel);

    const chunk = clients.slice(p * pageSize, (p + 1) * pageSize);

    const rows: any[][] = [
      [TH("#","center"), TH("Client / Customer"), TH("Total","center"), TH("Completed","center"), TH("In Progress","center"), TH("Pending","center"), TH("Overdue","center"), TH("Cancelled","center"), TH("Completion Rate","center")],
      ...chunk.map((c: any, i: number) => {
        const fill = { color: i % 2 === 0 ? C.white : C.slate50 };
        const rate = c.completionRate || 0;
        const rColor = rate >= 80 ? C.green : rate >= 50 ? C.amber : C.red;
        return [
          TDNum(String(p * pageSize + i + 1)),
          TD(cut(c.name || "—", 30), { bold: true, color: C.navy, fill }),
          TDNum(String(c.total), C.navy),
          TDNum(String(c.completed), C.green),
          TDNum(String(c.in_progress), C.blue),
          TDNum(String(c.pending), C.amber),
          TDNum(String(c.overdue), c.overdue > 0 ? C.red : C.green),
          TDNum(String(c.cancelled ?? 0), C.slate500),
          { text: `${rate}%`, options: { bold: true, fontSize: 9, color: rColor, align: "center", valign: "middle", margin: [3,5,3,5], fill } },
        ];
      }),
    ];

    s.addTable(rows, {
      x: 0.35, y: 1.15, w: W - 0.7, h: 5.95,
      rowH: 0.36, colW: [0.45, 3.4, 1.0, 1.1, 1.1, 1.0, 1.0, 1.0, 1.5],
      border: { type: "solid", color: C.slate200, pt: 1 },
      autoPage: false,
    });
  }
}

// ─── Slide 7 — Client Operational Performance ────────────────────────────────

function slide07ClientOperationalPerformance(pptx: PPT, o: MonthlyOpsExportOpts, n: number, total: number) {
  const s = pptx.addSlide();
  addHeader(s, "Client Operational Performance", `Strategic account workload, delivery health, and attention areas  |  ${o.periodLabel}`, n, total, o.periodLabel);

  const clients = o.clientCounts.filter(c => c.total > 0);

  // Top 3 Highlights across top
  const topWorkload = clients[0];
  const bestComp = [...clients].sort((a, b) => b.completionRate - a.completionRate || b.completed - a.completed)[0];
  const attentionReq = [...clients].filter(c => c.overdue > 0).sort((a, b) => b.overdue - a.overdue)[0];

  const cardW = (W - 1.1) / 3;
  const cardH = 1.35;
  const topY = 1.15;

  // Card 1: Top Workload
  s.addShape("roundRect", { x: 0.45, y: topY, w: cardW, h: cardH, rectRadius: 0.1, fill: { color: C.bluePale }, line: { color: C.blue } });
  s.addShape("rect", { x: 0.45, y: topY, w: cardW, h: 0.06, fill: { color: C.blue }, line: { color: C.blue } });
  s.addText("TOP WORKLOAD ACCOUNT", { x: 0.65, y: topY + 0.14, w: cardW - 0.4, h: 0.25, fontSize: 9.5, bold: true, color: C.navy, charSpacing: 0.5 });
  s.addText(cut(topWorkload ? topWorkload.name : "None", 28), { x: 0.65, y: topY + 0.42, w: cardW - 0.4, h: 0.4, fontSize: 13, bold: true, color: C.blue });
  s.addText(topWorkload ? `${topWorkload.total} deliverables  (${topWorkload.completed} done, ${topWorkload.completionRate}%)` : "—", { x: 0.65, y: topY + 0.85, w: cardW - 0.4, h: 0.35, fontSize: 9, color: C.slate600 });

  // Card 2: Best Completion
  s.addShape("roundRect", { x: 0.45 + cardW + 0.1, y: topY, w: cardW, h: cardH, rectRadius: 0.1, fill: { color: C.greenPale }, line: { color: C.green } });
  s.addShape("rect", { x: 0.45 + cardW + 0.1, y: topY, w: cardW, h: 0.06, fill: { color: C.green }, line: { color: C.green } });
  s.addText("HIGHEST COMPLETION RATE", { x: 0.65 + cardW + 0.1, y: topY + 0.14, w: cardW - 0.4, h: 0.25, fontSize: 9.5, bold: true, color: C.green, charSpacing: 0.5 });
  s.addText(cut(bestComp ? bestComp.name : "None", 28), { x: 0.65 + cardW + 0.1, y: topY + 0.42, w: cardW - 0.4, h: 0.4, fontSize: 13, bold: true, color: C.green });
  s.addText(bestComp ? `${bestComp.completionRate}% completion  (${bestComp.completed}/${bestComp.total} delivered)` : "—", { x: 0.65 + cardW + 0.1, y: topY + 0.85, w: cardW - 0.4, h: 0.35, fontSize: 9, color: C.slate600 });

  // Card 3: Attention Required
  const hasOverdue = !!(attentionReq && attentionReq.overdue > 0);
  s.addShape("roundRect", { x: 0.45 + (cardW + 0.1) * 2, y: topY, w: cardW, h: cardH, rectRadius: 0.1, fill: { color: hasOverdue ? C.redPale : C.greenPale }, line: { color: hasOverdue ? C.red : C.green } });
  s.addShape("rect", { x: 0.45 + (cardW + 0.1) * 2, y: topY, w: cardW, h: 0.06, fill: { color: hasOverdue ? C.red : C.green }, line: { color: hasOverdue ? C.red : C.green } });
  s.addText("ATTENTION REQUIRED", { x: 0.65 + (cardW + 0.1) * 2, y: topY + 0.14, w: cardW - 0.4, h: 0.25, fontSize: 9.5, bold: true, color: hasOverdue ? C.red : C.green, charSpacing: 0.5 });
  s.addText(hasOverdue ? cut(attentionReq.name, 28) : "All Accounts On Track", { x: 0.65 + (cardW + 0.1) * 2, y: topY + 0.42, w: cardW - 0.4, h: 0.4, fontSize: 13, bold: true, color: hasOverdue ? C.red : C.green });
  s.addText(hasOverdue ? `${attentionReq.overdue} overdue deliverables require follow-up` : "No overdue deliverables across clients", { x: 0.65 + (cardW + 0.1) * 2, y: topY + 0.85, w: cardW - 0.4, h: 0.35, fontSize: 9, color: C.slate600 });

  // Detailed Client Portfolio Table Below
  const tableY = 2.75;
  const top10Clients = clients.slice(0, 10);
  const rows: any[][] = [
    [TH("#","center"), TH("Client Account"), TH("Total","center"), TH("Completed","center"), TH("In Progress","center"), TH("Overdue","center"), TH("Rate %","center"), TH("Health Status","center")],
    ...top10Clients.map((c: any, i: number) => {
      const fill = { color: i % 2 === 0 ? C.white : C.slate50 };
      const rate = c.completionRate || 0;
      const statusLabel = c.overdue > 0 ? "ATTENTION" : rate === 100 ? "EXCELLENT" : rate >= 70 ? "HEALTHY" : "IN PROGRESS";
      const statusBg = c.overdue > 0 ? C.redPale : rate === 100 ? C.greenPale : C.bluePale;
      const statusFg = c.overdue > 0 ? C.red : rate === 100 ? C.green : C.blue;

      return [
        TDNum(String(i + 1)),
        TD(cut(c.name || "—", 32), { bold: true, color: C.navy, fill }),
        TDNum(String(c.total)),
        TDNum(String(c.completed), C.green),
        TDNum(String(c.in_progress), C.blue),
        TDNum(String(c.overdue), c.overdue > 0 ? C.red : C.green),
        TDNum(`${rate}%`, rate >= 80 ? C.green : rate >= 50 ? C.amber : C.red),
        { text: statusLabel, options: { bold: true, fontSize: 8, color: statusFg, fill: { color: statusBg }, align: "center", valign: "middle", margin: [3,5,3,5] } },
      ];
    }),
  ];

  s.addTable(rows, {
    x: 0.35, y: tableY, w: W - 0.7, h: H - tableY - 0.4,
    rowH: 0.38, colW: [0.45, 3.8, 1.0, 1.1, 1.1, 1.0, 1.2, 1.4],
    border: { type: "solid", color: C.slate200, pt: 1 },
    autoPage: false,
  });
}

// ─── Slide 8 — Overdue & At-Risk Deliverables ─────────────────────────────────

function slide08OverdueDeliverables(pptx: PPT, o: MonthlyOpsExportOpts, tracker: { current: number; total: number }) {
  const overdues = o.deliverables.filter(d => (d.status || "").toLowerCase() === "overdue");

  if (!overdues.length) {
    const s = pptx.addSlide();
    addHeader(s, "Overdue & At-Risk Deliverables", `Immediate follow-up and delivery escalation  |  ${o.periodLabel}`, tracker.current++, tracker.total, o.periodLabel);
    s.addShape("roundRect", { x: 2, y: 2.8, w: W - 4, h: 1.2, rectRadius: 0.12, fill: { color: C.greenPale }, line: { color: C.green } });
    s.addText("Excellent Delivery Record!", { x: 2, y: 3.1, w: W - 4, h: 0.4, fontSize: 16, bold: true, color: C.green, align: "center" });
    s.addText("All deliverables for this monthly period are on schedule. Zero overdue items detected.", { x: 2, y: 3.55, w: W - 4, h: 0.35, fontSize: 11, color: C.slate600, align: "center" });
    return;
  }

  const pageSize = 14;
  const pages = Math.ceil(overdues.length / pageSize);

  for (let p = 0; p < pages; p++) {
    const s = pptx.addSlide();
    const pageLabel = pages > 1 ? ` (${p + 1}/${pages})` : "";
    addHeader(s, `Overdue & At-Risk Deliverables${pageLabel}`, `Items requiring immediate management attention  |  ${o.periodLabel}`, tracker.current++, tracker.total, o.periodLabel);

    // Overdue summary banner
    s.addShape("roundRect", { x: 0.45, y: 1.1, w: W - 0.9, h: 0.42, rectRadius: 0.08, fill: { color: C.redPale }, line: { color: C.red } });
    s.addText(`⚠️ ${overdues.length} deliverable${overdues.length > 1 ? "s require" : " requires"} follow-up and management escalation.`, {
      x: 0.65, y: 1.1, w: W - 1.2, h: 0.42,
      fontSize: 10.5, bold: true, color: C.red, valign: "middle",
    });

    const chunk = overdues.slice(p * pageSize, (p + 1) * pageSize);
    const today = new Date();

    const rows: any[][] = [
      [TH("#","center"), TH("Deliverable Title"), TH("Category","center"), TH("Assignee"), TH("Client Account"), TH("Due Date","center"), TH("Days Overdue","center"), TH("Status","center")],
      ...chunk.map((d: any, i: number) => {
        const fill = { color: i % 2 === 0 ? C.white : C.redPale };
        let daysOv = "—";
        if (d.due_date) {
          const due = new Date(d.due_date);
          const diff = Math.floor((today.getTime() - due.getTime()) / 86400000);
          if (diff > 0) daysOv = `${diff}d`;
        }

        return [
          TDNum(String(p * pageSize + i + 1)),
          TD(cut(d.name || "—", 32), { bold: true, color: C.navy, fill }),
          TD(d.category || d.type ? cut(d.category || d.type, 14) : "—", { align: "center", fill }),
          TD(cut(d.assigned_staff || "Unassigned", 18), { fill }),
          TD(cut(d.customer_name || "Internal / Others", 20), { fill }),
          TDNum(fmtDate(d.due_date), C.red),
          TDNum(daysOv, C.red),
          { text: "OVERDUE", options: { bold: true, fontSize: 8, color: C.red, fill: { color: C.redPale }, align: "center", valign: "middle", margin: [3,5,3,5] } },
        ];
      }),
    ];

    s.addTable(rows, {
      x: 0.35, y: 1.62, w: W - 0.7, h: 5.5,
      rowH: 0.35, colW: [0.45, 3.5, 1.1, 1.7, 1.8, 1.1, 1.1, 1.1],
      border: { type: "solid", color: C.slate200, pt: 1 },
      autoPage: false,
    });
  }
}

// ─── Slide 9 — Monthly Workload Analysis ─────────────────────────────────────

function slide09WorkloadAnalysis(pptx: PPT, o: MonthlyOpsExportOpts, n: number, total: number) {
  const s = pptx.addSlide();
  addHeader(s, "Monthly Workload Analysis", `Deliverable distribution by service category and operational volume  |  ${o.periodLabel}`, n, total, o.periodLabel);

  // Calculate deliverable categories from deliverables array
  const typeMap: Record<string, number> = {};
  o.deliverables.forEach((d) => {
    const raw = (d.category || d.type || "Unspecified").trim();
    const label = raw.includes("-")
      ? raw.split("-").map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")
      : raw;
    typeMap[label] = (typeMap[label] || 0) + 1;
  });

  const sortedTypes = Object.entries(typeMap).sort((a, b) => b[1] - a[1]);
  const totalD = o.deliverables.length;

  // Left table: Deliverable Categories
  const rows: any[][] = [
    [TH("#","center"), TH("Deliverable Category"), TH("Volume","center"), TH("Workload Share %","center")],
    ...sortedTypes.slice(0, 12).map(([type, count], i) => {
      const fill = { color: i % 2 === 0 ? C.white : C.slate50 };
      const pctVal = totalD > 0 ? Math.round((count / totalD) * 100) : 0;
      return [
        TDNum(String(i + 1)),
        TD(type, { bold: true, color: C.navy, fill }),
        TDNum(String(count), C.navy),
        TDNum(`${pctVal}%`, C.blue),
      ];
    }),
  ];

  s.addTable(rows, {
    x: 0.35, y: 1.15, w: 5.8, h: 5.9,
    rowH: 0.38, colW: [0.6, 2.9, 1.1, 1.2],
    border: { type: "solid", color: C.slate200, pt: 1 },
    autoPage: false,
  });

  // Right chart: Bar chart of types
  const top8Types = sortedTypes.slice(0, 8);
  s.addText("Deliverable Volume by Service Category", { x: 6.5, y: 1.15, w: W - 6.8, h: 0.3, fontSize: 11, bold: true, color: C.navy });

  if (top8Types.length) {
    s.addChart(pptx.ChartType.bar, [
      { name: "Deliverables", labels: top8Types.map(t => cut(t[0], 15)), values: top8Types.map(t => t[1]) },
    ], {
      x: 6.45, y: 1.5, w: W - 6.8, h: 5.5,
      barDir: "bar", barGrouping: "clustered",
      chartColors: [C.blue],
      showValue: true, dataLabelColor: C.slate700, dataLabelFontSize: 9, dataLabelFontBold: true,
      catAxisLabelColor: C.slate700, catAxisLabelFontSize: 9,
      valAxisLabelColor: C.slate400, valAxisLabelFontSize: 8,
      plotAreaBkgndColor: C.white, chartAreaBkgndColor: C.white,
      gridLineColor: C.slate200,
      showLegend: false,
    });
  } else {
    s.addText("No category data available.", { x: 6.5, y: 3, w: 5.5, h: 0.4, fontSize: 11, color: C.slate400, align: "center" });
  }
}

// ─── Slide 10 — Key Achievements & Issues ────────────────────────────────────

function slide10KeyAchievementsIssues(pptx: PPT, o: MonthlyOpsExportOpts, n: number, total: number) {
  const s = pptx.addSlide();
  addHeader(s, "Key Achievements & Issues", `Operational successes and critical areas requiring intervention  |  ${o.periodLabel}`, n, total, o.periodLabel);

  const midX = W / 2;
  const contentY = 1.12;
  const contentH = H - contentY - 0.35;

  // LEFT — Achievements (Green)
  s.addShape("roundRect", { x: 0.35, y: contentY, w: midX - 0.55, h: contentH, rectRadius: 0.1, fill: { color: C.greenPale }, line: { color: C.green, transparency: 50 } });
  s.addShape("rect", { x: 0.35, y: contentY, w: midX - 0.55, h: 0.08, fill: { color: C.green }, line: { color: C.green } });
  s.addText("KEY OPERATIONAL ACHIEVEMENTS", { x: 0.55, y: contentY + 0.14, w: midX - 0.9, h: 0.35, fontSize: 11, bold: true, color: C.green, charSpacing: 1 });
  hRule(s, contentY + 0.56, C.green);

  const completedD = o.deliverables.filter(d => ["completed", "done"].includes((d.status || "").toLowerCase()));
  const top100Clients = o.clientCounts.filter(c => c.total > 0 && c.completionRate === 100);

  const customWell = parseNoteLines(o.whatWentWell);
  const achList = customWell.length > 0 ? customWell.slice(0, 6) : [
    `Achieved overall completion rate of ${o.kpis.completion_rate}% for the monthly period.`,
    `Successfully completed and delivered ${o.kpis.completed} client deliverables.`,
    `${top100Clients.length} client accounts reached 100% full delivery fulfillment.`,
    `${o.teamCounts.filter(t => t.total > 0 && t.completionRate >= 80).length} team members maintained high performance (≥80% completion rate).`,
  ];

  achList.forEach((ach, i) => {
    const step = achList.length > 4 ? 0.38 : 0.52;
    s.addShape("ellipse", { x: 0.55, y: contentY + 0.72 + i * step, w: 0.14, h: 0.14, fill: { color: C.green }, line: { color: C.green } });
    s.addText(ach, { x: 0.85, y: contentY + 0.68 + i * step, w: midX - 1.3, h: 0.36, fontSize: 9.5, bold: true, color: C.navy, wrap: true });
  });

  // Recent Major Completed Deliverables List
  s.addText("Notable Completed Deliverables:", { x: 0.55, y: contentY + 2.85, w: midX - 0.9, h: 0.28, fontSize: 9.5, bold: true, color: C.green });
  completedD.slice(0, 5).forEach((d, i) => {
    s.addText(`• ${cut(d.name || "—", 38)} (${cut(d.customer_name || "Client", 20)})`, {
      x: 0.65, y: contentY + 3.2 + i * 0.38, w: midX - 1.1, h: 0.32,
      fontSize: 9, color: C.slate700,
    });
  });

  // RIGHT — Issues & Attention Required (Red)
  const rCardX = midX + 0.2;
  s.addShape("roundRect", { x: rCardX, y: contentY, w: midX - 0.55, h: contentH, rectRadius: 0.1, fill: { color: C.redPale }, line: { color: C.red, transparency: 50 } });
  s.addShape("rect", { x: rCardX, y: contentY, w: midX - 0.55, h: 0.08, fill: { color: C.red }, line: { color: C.red } });
  s.addText("ISSUES & ATTENTION REQUIRED", { x: rCardX + 0.2, y: contentY + 0.14, w: midX - 0.9, h: 0.35, fontSize: 11, bold: true, color: C.red, charSpacing: 1 });
  hRule(s, contentY + 0.56, C.red);

  const overdueItems = o.deliverables.filter(d => (d.status || "").toLowerCase() === "overdue");
  const unassignedItems = o.deliverables.filter(d => !d.assigned_staff || d.assigned_staff === "Unassigned");

  const customWrong = parseNoteLines(o.whatWentWrong);
  const issueList = customWrong.length > 0 ? customWrong.slice(0, 6) : [
    o.kpis.overdue > 0
      ? `${o.kpis.overdue} deliverables are overdue and require immediate escalation.`
      : "Zero overdue deliverables recorded for this period.",
    unassignedItems.length > 0
      ? `${unassignedItems.length} deliverables are currently unassigned to team members.`
      : "All active deliverables have designated assignees.",
    `${o.kpis.in_progress} deliverables remain in progress and need tracking toward completion.`,
    `${o.kpis.pending} deliverables are in pending state awaiting briefs or assets.`,
  ];

  issueList.forEach((issue, i) => {
    const step = issueList.length > 4 ? 0.38 : 0.52;
    s.addShape("rect", { x: rCardX + 0.2, y: contentY + 0.72 + i * step, w: 0.14, h: 0.14, fill: { color: C.red }, line: { color: C.red } });
    s.addText(issue, { x: rCardX + 0.48, y: contentY + 0.68 + i * step, w: midX - 1.3, h: 0.36, fontSize: 9.5, bold: true, color: C.navy, wrap: true });
  });

  // Overdue items breakdown
  if (overdueItems.length) {
    s.addText("Critical Overdue Deliverables:", { x: rCardX + 0.2, y: contentY + 2.85, w: midX - 0.9, h: 0.28, fontSize: 9.5, bold: true, color: C.red });
    overdueItems.slice(0, 5).forEach((d, i) => {
      s.addText(`• ${cut(d.name || "—", 34)} — ${cut(d.assigned_staff || "Unassigned", 16)} (Due: ${fmtDate(d.due_date)})`, {
        x: rCardX + 0.3, y: contentY + 3.2 + i * 0.38, w: midX - 1.1, h: 0.32,
        fontSize: 9, color: C.red,
      });
    });
  } else {
    s.addText("No overdue items detected. Excellent operational delivery discipline!", {
      x: rCardX + 0.2, y: contentY + 3.2, w: midX - 0.9, h: 0.5,
      fontSize: 10, color: C.green, italic: true,
    });
  }
}

// ─── Slide — All Deliverables List (with Empty Image Column) ──────────────────

function slideDeliverablesList(pptx: PPT, o: MonthlyOpsExportOpts, tracker: { current: number; total: number }) {
  const list = o.deliverables || [];
  if (!list.length) {
    const s = pptx.addSlide();
    addHeader(s, "All Deliverables List", `Complete deliverable records with image placement column  |  ${o.periodLabel}`, tracker.current++, tracker.total, o.periodLabel);
    s.addText("No deliverables recorded for this period.", { x: 0.45, y: 3, w: W - 0.9, h: 0.5, fontSize: 12, color: C.slate400, align: "center" });
    return;
  }

  const pageSize = 10;
  const pages = Math.ceil(list.length / pageSize);

  for (let p = 0; p < pages; p++) {
    const s = pptx.addSlide();
    const pageLabel = pages > 1 ? ` (${p + 1}/${pages})` : "";
    addHeader(
      s,
      `All Deliverables List${pageLabel}`,
      `Total ${list.length} deliverables  |  Insert deliverable image/screenshot in the right column  |  ${o.periodLabel}`,
      tracker.current++,
      tracker.total,
      o.periodLabel
    );

    const chunk = list.slice(p * pageSize, (p + 1) * pageSize);

    const rows: any[][] = [
      [
        TH("#", "center"),
        TH("Deliverable Title"),
        TH("Category", "center"),
        TH("Customer"),
        TH("Assignee"),
        TH("Req. Date", "center"),
        TH("Due Date", "center"),
        TH("Status", "center"),
        TH("Progress", "center"),
        TH("Image / Visual", "center"),
      ],
      ...chunk.map((d: any, i: number) => {
        const fill = { color: i % 2 === 0 ? C.white : C.slate50 };
        const st = (d.status || "pending").replace(/_/g, " ").toUpperCase();
        const sc = statusColor(d.status || "");
        const prog = d.progress_pct !== undefined && d.progress_pct !== null ? `${Math.round(Number(d.progress_pct))}%` : "0%";

        return [
          TDNum(String(p * pageSize + i + 1)),
          TD(cut(d.name || "—", 48), { bold: true, color: C.navy, fontSize: 8.5, fill }),
          TD(cut(d.category || d.type || "—", 18), { align: "center", fontSize: 8, fill }),
          TD(cut(d.customer_name || "—", 18), { fontSize: 8.5, fill }),
          TD(cut(d.assigned_staff || "—", 18), { fontSize: 8.5, fill }),
          TD(fmtDate(d.request_date), { align: "center", fontSize: 8, fill }),
          TD(fmtDate(d.due_date), { align: "center", fontSize: 8, fill }),
          { text: st, options: { bold: true, fontSize: 7.5, color: sc.fg, fill: { color: sc.bg }, align: "center", valign: "middle", margin: [3, 4, 3, 4] } },
          TDNum(prog, C.navy),
          // Empty column for user to insert deliverable image/screenshot in PowerPoint
          { text: "", options: { fill: { color: C.white }, align: "center", valign: "middle", margin: [2, 2, 2, 2] } },
        ];
      }),
    ];

    s.addTable(rows, {
      x: 0.35, y: 1.12, w: W - 0.7, h: 5.95,
      rowH: 0.52,
      colW: [0.40, 3.05, 1.35, 1.35, 1.35, 0.90, 0.90, 0.95, 0.68, 1.70],
      border: { type: "solid", color: C.slate200, pt: 1 },
      autoPage: false,
    });
  }
}

// ─── Slide 11 — Management Summary & Next Month ──────────────────────────────

function slide11ManagementSummary(pptx: PPT, o: MonthlyOpsExportOpts, n: number, total: number) {
  const s = pptx.addSlide();
  addHeader(s, "Management Summary & Next Month", `Executive operational review, risk rating, and next month priorities  |  ${o.periodLabel}`, n, total, o.periodLabel);

  const startY = 1.12;

  // Top Rating Band
  const rate = o.kpis.completion_rate;
  const rateColor = rate >= 85 ? C.green : rate >= 60 ? C.blue : rate >= 40 ? C.amber : C.red;
  const rateLabel = rate >= 85 ? "EXCELLENT" : rate >= 70 ? "GOOD" : rate >= 50 ? "SATISFACTORY" : "ACTION REQUIRED";

  s.addShape("roundRect", { x: 0.45, y: startY, w: W - 0.9, h: 0.72, rectRadius: 0.1, fill: { color: rateColor, transparency: 88 }, line: { color: rateColor, transparency: 50 } });
  s.addShape("rect", { x: 0.45, y: startY, w: 0.06, h: 0.72, fill: { color: rateColor }, line: { color: rateColor } });
  s.addText(`Overall Operational Health: ${rateLabel}  (${rate}% completion rate  •  ${o.kpis.completed} of ${o.kpis.total} deliverables completed)`, {
    x: 0.65, y: startY, w: W - 1.2, h: 0.72,
    fontSize: 13, bold: true, color: rateColor, valign: "middle",
  });

  // 4 Management Quadrants
  const qY = startY + 0.88;
  const qW = (W - 1.1) / 2;
  const qH = 2.2;
  const qGap = 0.2;

  // Q1 — Monthly Performance
  const q1x = 0.45;
  s.addShape("roundRect", { x: q1x, y: qY, w: qW, h: qH, rectRadius: 0.1, fill: { color: C.slate50 }, line: { color: C.slate200 } });
  s.addShape("rect", { x: q1x, y: qY, w: qW, h: 0.06, fill: { color: C.blue }, line: { color: C.blue } });
  s.addText("MONTHLY PERFORMANCE METRICS", { x: q1x + 0.15, y: qY + 0.14, w: qW - 0.3, h: 0.28, fontSize: 9.5, bold: true, color: C.navy, charSpacing: 0.5 });

  const perfLines = [
    `Total Deliverables: ${o.kpis.total}`,
    `Completed Volume: ${o.kpis.completed} (${o.kpis.completion_rate}%)`,
    `In Progress: ${o.kpis.in_progress} deliverables`,
    `Pending Backlog: ${o.kpis.pending} deliverables`,
    `Overdue Count: ${o.kpis.overdue} deliverables`,
  ];
  perfLines.forEach((l, i) => {
    s.addText(`• ${l}`, { x: q1x + 0.15, y: qY + 0.5 + i * 0.32, w: qW - 0.3, h: 0.28, fontSize: 9, color: C.slate700 });
  });

  // Q2 — Key Achievements
  const q2x = q1x + qW + qGap;
  s.addShape("roundRect", { x: q2x, y: qY, w: qW, h: qH, rectRadius: 0.1, fill: { color: C.greenPale }, line: { color: C.green, transparency: 40 } });
  s.addShape("rect", { x: q2x, y: qY, w: qW, h: 0.06, fill: { color: C.green }, line: { color: C.green } });
  s.addText("TOP OPERATIONAL ACHIEVEMENTS", { x: q2x + 0.15, y: qY + 0.14, w: qW - 0.3, h: 0.28, fontSize: 9.5, bold: true, color: C.green, charSpacing: 0.5 });

  const customWell = parseNoteLines(o.whatWentWell);
  const achLines = customWell.length > 0 ? customWell.slice(0, 5) : [
    `Strong delivery rate of ${o.kpis.completion_rate}% achieved.`,
    `${o.clientCounts.filter(c => c.total > 0 && c.completionRate === 100).length} client accounts reached 100% delivery.`,
    `${o.teamCounts.filter(t => t.total > 0).length} active team members deployed effectively.`,
    `Successful deliverable output across ${Object.keys(o.typeCounts || {}).length} categories.`,
  ];
  achLines.forEach((l, i) => {
    s.addText(`✓ ${l}`, { x: q2x + 0.15, y: qY + 0.5 + i * 0.32, w: qW - 0.3, h: 0.28, fontSize: 9, color: C.navy });
  });

  const q2Y = qY + qH + 0.2;
  const q3H = H - q2Y - 0.38;

  // Q3 — Areas Requiring Attention
  s.addShape("roundRect", { x: q1x, y: q2Y, w: qW, h: q3H, rectRadius: 0.1, fill: { color: C.redPale }, line: { color: C.red, transparency: 40 } });
  s.addShape("rect", { x: q1x, y: q2Y, w: qW, h: 0.06, fill: { color: C.red }, line: { color: C.red } });
  s.addText("AREAS REQUIRING ATTENTION", { x: q1x + 0.15, y: q2Y + 0.14, w: qW - 0.3, h: 0.28, fontSize: 9.5, bold: true, color: C.red, charSpacing: 0.5 });

  const customWrong = parseNoteLines(o.whatWentWrong);
  const attLines = customWrong.length > 0 ? customWrong.slice(0, 5) : [
    o.kpis.overdue > 0 ? `Follow up on ${o.kpis.overdue} overdue deliverables immediately.` : "Maintain zero-overdue delivery discipline.",
    `Progress tracking on ${o.kpis.in_progress} currently active deliverables.`,
    `Clear ${o.kpis.pending} pending requests by securing client assets and briefs.`,
  ];
  attLines.forEach((l, i) => {
    s.addText(`⚠ ${l}`, { x: q1x + 0.15, y: q2Y + 0.48 + i * 0.32, w: qW - 0.3, h: 0.28, fontSize: 9, color: C.navy });
  });

  // Q4 — Next Month Priorities
  s.addShape("roundRect", { x: q2x, y: q2Y, w: qW, h: q3H, rectRadius: 0.1, fill: { color: C.bluePale }, line: { color: C.blue, transparency: 40 } });
  s.addShape("rect", { x: q2x, y: q2Y, w: qW, h: 0.06, fill: { color: C.blue }, line: { color: C.blue } });
  s.addText("NEXT MONTH STRATEGIC PRIORITIES", { x: q2x + 0.15, y: q2Y + 0.14, w: qW - 0.3, h: 0.28, fontSize: 9.5, bold: true, color: C.blue, charSpacing: 0.5 });

  const customPrior = parseNoteLines(o.nextMonthFocus);
  const priorLines = customPrior.length > 0 ? customPrior.slice(0, 5) : [
    "Accelerate delivery velocity to target ≥95% completion rate.",
    "Balance workload distribution across active team members.",
    "Strengthen client feedback cycles to prevent asset bottleneck delays.",
  ];
  priorLines.forEach((l, i) => {
    s.addText(`→ ${l}`, { x: q2x + 0.15, y: q2Y + 0.48 + i * 0.32, w: qW - 0.3, h: 0.28, fontSize: 9, color: C.navy });
  });
}

// ─── Main Export Function ─────────────────────────────────────────────────────

export async function exportMonthlyOpsToPowerPoint(opts: MonthlyOpsExportOpts): Promise<void> {
  if (!opts.deliverables?.length) {
    throw new Error("No report data available to export.");
  }

  const PptxGenJS = (await import("pptxgenjs")).default;
  const pptx = new PptxGenJS();

  // Presentation metadata
  pptx.layout  = "LAYOUT_WIDE";
  pptx.title   = `Monthly Operations Report \u2014 ${opts.periodLabel}`;
  pptx.subject = `${opts.departmentName || "Production"} Department \u2014 Monthly Operations Report`;
  pptx.author  = opts.managerName || "Brand Growth";
  pptx.company = "Brand Growth Digital Agency";

  // Calculate dynamic slide counts
  const activeStaff = opts.teamCounts.filter(t => t.total > 0);
  const activeClients = opts.clientCounts.filter(c => c.total > 0);
  const overdues = opts.deliverables.filter(d => (d.status || "").toLowerCase() === "overdue");

  const staffPages = Math.max(1, Math.ceil(activeStaff.length / 14));
  const clientPages = Math.max(1, Math.ceil(activeClients.length / 14));
  const overduePages = overdues.length > 0 ? Math.ceil(overdues.length / 14) : 1;
  const deliverablesPages = Math.max(1, Math.ceil(opts.deliverables.length / 10));

  // Fixed slides: Cover(1), ExecSummary(1), PerformanceOverview(1), TeamPerformance(1), ClientPerformance(1), WorkloadAnalysis(1), ManagementSummary(1) = 7
  // Paginated slides: DeliverablesByAssignee(staffPages), DeliverablesByClient(clientPages), OverdueDeliverables(overduePages), AllDeliverablesList(deliverablesPages)
  const TOTAL = 7 + staffPages + clientPages + overduePages + deliverablesPages;
  const tracker = { current: 2, total: TOTAL };

  // 1. Cover
  slide01Cover(pptx, opts);

  // 2. Executive Summary
  slide02ExecutiveSummary(pptx, opts, tracker.current++, tracker.total);

  // 3. Monthly Performance Overview
  slide03PerformanceOverview(pptx, opts, tracker.current++, tracker.total);

  // 4. Deliverables by Assignee
  slide04DeliverablesByAssignee(pptx, opts, tracker);

  // 5. Team Member Performance
  slide05TeamPerformance(pptx, opts, tracker.current++, tracker.total);

  // 6. Deliverables by Client
  slide06DeliverablesByClient(pptx, opts, tracker);

  // 7. Client Operational Performance
  slide07ClientOperationalPerformance(pptx, opts, tracker.current++, tracker.total);

  // 8. Overdue & At-Risk Deliverables
  slide08OverdueDeliverables(pptx, opts, tracker);

  // 9. Monthly Workload Analysis
  slide09WorkloadAnalysis(pptx, opts, tracker.current++, tracker.total);

  // 10. All Deliverables List (with empty Image / Visual column)
  slideDeliverablesList(pptx, opts, tracker);

  // 11. Management Summary & Next Month
  slide11ManagementSummary(pptx, opts, tracker.current++, tracker.total);

  // File name format: Monthly_Operations_Report_[Month]_[Year].pptx or Monthly_Operations_Report_[Month]_[Year]_[Dept].pptx
  const mStr = (opts.monthLabel || "Month").replace(/\s+/g, "_");
  const yStr = (opts.yearLabel || "2026").replace(/\s+/g, "_");
  const deptSuffix = opts.departmentName ? `_${opts.departmentName.replace(/\s+/g, "_")}` : "";
  const fileName = `Monthly_Operations_Report_${mStr}_${yStr}${deptSuffix}.pptx`;

  await pptx.writeFile({ fileName });
}
