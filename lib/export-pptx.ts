/**
 * lib/export-pptx.ts
 * Professional 10-slide Weekly Team Report PowerPoint generator.
 * Design: clean white background, navy/blue palette, enterprise SaaS style.
 * Uses pptxgenjs for fully editable .pptx output.
 */

// ─── Colour Palette ──────────────────────────────────────────────────────────
const C = {
  // Primary brand
  navy:       "1E3A5F",   // headings, dark text
  blue:       "2563EB",   // primary accent
  blueLight:  "3B82F6",   // secondary accent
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
  slate600:   "475569",
  slate700:   "334155",
  slate800:   "1E293B",
};

// ─── Layout constants ────────────────────────────────────────────────────────
const W  = 13.33; // slide width  inches (LAYOUT_WIDE)
const H  = 7.5;   // slide height inches

// ─── Helper functions ────────────────────────────────────────────────────────

function fmtMins(m: number): string {
  const v = Number(m) || 0;
  const h = Math.floor(v / 60); const r = v % 60;
  if (h > 0 && r > 0) return `${h}h ${r}m`;
  return h > 0 ? `${h}h` : `${r}m`;
}

function fmtDate(iso?: string | null): string {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }); }
  catch { return "—"; }
}

function cut(s: string | null | undefined, n = 40): string {
  if (!s) return "—";
  return s.length > n ? s.slice(0, n - 1) + "\u2026" : s;
}

function pct(num: number): string { return `${Math.round(Number(num) || 0)}%`; }

type PPT = any;
type Sld = any;

// ─── Common slide chrome ─────────────────────────────────────────────────────

/** White slide with top blue header bar */
function addHeader(s: Sld, title: string, subtitle?: string, slideNum?: number, total?: number) {
  // White background
  s.background = { fill: C.white };

  // Top blue bar (0.75 in)
  s.addShape("rect", { x: 0, y: 0, w: W, h: 0.75, fill: { color: C.navy }, line: { color: C.navy } });

  // Slide title in header
  s.addText(title, {
    x: 0.45, y: 0, w: W - 2.5, h: 0.75,
    fontSize: 18, bold: true, color: C.white, valign: "middle", fontFace: "Calibri",
  });

  if (subtitle) {
    s.addText(subtitle, {
      x: 0.45, y: 0.78, w: W - 1, h: 0.28,
      fontSize: 10, color: C.slate600, italic: true,
    });
  }

  // Slide number (top-right corner)
  if (slideNum !== undefined && total !== undefined) {
    s.addText(`${slideNum} / ${total}`, {
      x: W - 1.4, y: 0, w: 1.3, h: 0.75,
      fontSize: 9, color: "A5C4F3", align: "right", valign: "middle",
    });
  }

  // Bottom thin blue rule
  s.addShape("rect", { x: 0, y: H - 0.28, w: W, h: 0.04, fill: { color: C.blue }, line: { color: C.blue } });

  // Footer text
  s.addText("Brand Growth Digital Agency  |  Confidential", {
    x: 0.45, y: H - 0.28, w: W - 1, h: 0.28,
    fontSize: 7.5, color: C.slate400, valign: "middle",
  });
}

/** Thin horizontal separator line */
function hRule(s: Sld, y: number, color = C.slate200) {
  s.addShape("rect", { x: 0.45, y, w: W - 0.9, h: 0.02, fill: { color }, line: { color } });
}

/** Rounded KPI card */
function kpiCard(s: Sld, x: number, y: number, w: number, h: number, opts: {
  label: string; value: string; sub?: string; accent: string; bgColor?: string;
}) {
  const bg = opts.bgColor || C.bluePale;
  s.addShape("roundRect", { x, y, w, h, rectRadius: 0.1, fill: { color: bg }, line: { color: opts.accent, transparency: 60 } });
  // left accent stripe
  s.addShape("rect", { x, y, w: 0.05, h, fill: { color: opts.accent }, line: { color: opts.accent } });
  s.addText(opts.value, { x: x + 0.15, y: y + 0.08, w: w - 0.25, h: h * 0.52, fontSize: 28, bold: true, color: opts.accent, fontFace: "Calibri", valign: "middle" });
  s.addText(opts.label, { x: x + 0.15, y: y + h * 0.55, w: w - 0.25, h: h * 0.26, fontSize: 9, bold: true, color: C.slate700, wrap: true });
  if (opts.sub) s.addText(opts.sub, { x: x + 0.15, y: y + h * 0.78, w: w - 0.25, h: h * 0.22, fontSize: 8, color: C.slate400, wrap: true });
}

/** Status badge (colored rounded rect + text) */
function statusBadge(s: Sld, x: number, y: number, w: number, h: number, label: string, bg: string, fg: string) {
  s.addShape("roundRect", { x, y, w, h, rectRadius: 0.06, fill: { color: bg }, line: { color: bg } });
  s.addText(label, { x, y, w, h, fontSize: 7.5, bold: true, color: fg, align: "center", valign: "middle" });
}

// ─── TABLE HELPERS ────────────────────────────────────────────────────────────

const TH = (text: string, align: "left"|"center"|"right" = "left", colSpan?: number): any => ({
  text, options: {
    bold: true, fontSize: 9, color: C.white, align,
    fill: { color: C.navy }, valign: "middle", fontFace: "Segoe UI",
    margin: [3, 5, 3, 5],
    ...(colSpan ? { colspan: colSpan } : {}),
  },
});

const TD = (text: string, opts: any = {}): any => ({
  text, options: {
    fontSize: 9, color: C.slate700, align: "left", valign: "middle", fontFace: "Segoe UI",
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
  return { bg: C.slate100, fg: C.slate600 };
}

// ─── Slide 1 — Cover ─────────────────────────────────────────────────────────

function slide01Cover(pptx: PPT, o: ExportOpts) {
  const s = pptx.addSlide();
  s.background = { fill: C.white };

  // Full-height left navy panel
  s.addShape("rect", { x: 0, y: 0, w: 4.4, h: H, fill: { color: C.navy }, line: { color: C.navy } });

  // Decorative blue circle inside navy panel
  s.addShape("ellipse", { x: -1.0, y: 4.5, w: 4.5, h: 4.5, fill: { color: C.blue, transparency: 80 }, line: { color: C.blue, transparency: 80 } });
  s.addShape("ellipse", { x: 1.8, y: -0.8, w: 2.5, h: 2.5, fill: { color: C.blueLight, transparency: 85 }, line: { color: C.blueLight, transparency: 85 } });

  // Left panel content
  s.addText("WEEKLY TEAM", { x: 0.4, y: 1.2, w: 3.6, h: 0.55, fontSize: 13, bold: true, color: "A5C4F3", charSpacing: 3, fontFace: "Calibri" });
  s.addText("REPORT", { x: 0.4, y: 1.72, w: 3.6, h: 1.0, fontSize: 48, bold: true, color: C.white, fontFace: "Calibri" });

  // Blue accent stripe below title
  s.addShape("rect", { x: 0.4, y: 2.78, w: 2.0, h: 0.07, fill: { color: C.blue }, line: { color: C.blue } });

  // Meta block on left
  const metaItems = [
    { icon: "Period",    val: o.periodLabel },
    { icon: "Dept",     val: o.deptName + " Department" },
    { icon: "Manager",  val: o.managerName },
    { icon: "Status",   val: o.reportStatus.toUpperCase() + "  |  Risk: " + o.riskLevel.toUpperCase() },
    { icon: "Generated",val: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" }) },
  ];
  metaItems.forEach((m, i) => {
    s.addText(m.icon.toUpperCase(), { x: 0.4, y: 3.1 + i * 0.58, w: 1.0, h: 0.24, fontSize: 7, color: "A5C4F3", bold: true, charSpacing: 1 });
    s.addText(m.val,                { x: 0.4, y: 3.3 + i * 0.58, w: 3.6, h: 0.26, fontSize: 10.5, color: C.white, wrap: true });
  });

  // Right panel — visual decoration
  s.addShape("rect", { x: 4.4, y: 0, w: W - 4.4, h: H, fill: { color: C.white }, line: { color: C.white } });

  // Decorative elements right
  s.addShape("rect", { x: 4.4, y: 0, w: 0.06, h: H, fill: { color: C.blue }, line: { color: C.blue } });
  s.addShape("ellipse", { x: 8.5, y: -2.5, w: 7, h: 7, fill: { color: C.bluePale }, line: { color: C.bluePale } });

  // KPI mini-preview on right panel
  s.addText("Performance Snapshot", { x: 5.0, y: 1.1, w: 7.8, h: 0.4, fontSize: 13, bold: true, color: C.navy });
  hRule(s, 1.55, C.slate200);

  const snap = [
    { label: "Active Staff",    value: String(o.kpis.active_staff),       color: C.blue    },
    { label: "Tasks Assigned",  value: String(o.kpis.tasks_assigned),     color: C.navy    },
    { label: "Completed",       value: String(o.kpis.completed_tasks),    color: C.green   },
    { label: "Overdue",         value: String(o.kpis.tasks_overdue),      color: o.kpis.tasks_overdue > 0 ? C.red : C.green },
    { label: "Completion Rate", value: pct(o.kpis.completion_rate),       color: C.blue    },
    { label: "Deliverables",    value: String(o.kpis.deliverables_done),  color: C.navy    },
  ];
  const cW2 = 2.1, cH2 = 1.4, gapX = 0.18, startX = 5.0, startY = 1.7;
  snap.forEach((item, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = startX + col * (cW2 + gapX);
    const y = startY + row * (cH2 + 0.18);
    s.addShape("roundRect", { x, y, w: cW2, h: cH2, rectRadius: 0.1, fill: { color: C.slate50 }, line: { color: C.slate200 } });
    s.addShape("rect", { x, y, w: cW2, h: 0.05, fill: { color: item.color }, line: { color: item.color } });
    s.addText(item.value, { x: x + 0.1, y: y + 0.15, w: cW2 - 0.2, h: 0.75, fontSize: 32, bold: true, color: item.color, align: "center", fontFace: "Calibri" });
    s.addText(item.label, { x: x + 0.1, y: y + 0.9,  w: cW2 - 0.2, h: 0.35, fontSize: 9,  bold: true, color: C.slate600, align: "center", wrap: true });
  });

  // Bottom company bar right side
  s.addShape("rect", { x: 4.4, y: H - 0.42, w: W - 4.4, h: 0.42, fill: { color: C.slate50 }, line: { color: C.slate200 } });
  s.addText("Brand Growth Digital Agency  |  Confidential  |  " + o.periodLabel, {
    x: 4.6, y: H - 0.42, w: W - 5, h: 0.42, fontSize: 8, color: C.slate400, valign: "middle",
  });
}

// ─── Slide 2 — Weekly Overview (KPI Dashboard) ───────────────────────────────

function slide02Overview(pptx: PPT, o: ExportOpts, n: number, total: number) {
  const s = pptx.addSlide();
  addHeader(s, "Weekly Overview", `${o.deptName}  |  ${o.periodLabel}`, n, total);

  const allTasks = [...o.deliverables, ...o.tasks];
  const completed   = allTasks.filter(t => ["completed","done"].includes((t.status||"").toLowerCase())).length;
  const inProgress  = allTasks.filter(t => ["in_progress","review"].includes((t.status||"").toLowerCase())).length;
  const pending     = allTasks.filter(t => (t.status||"").toLowerCase() === "pending").length;
  const overdue     = allTasks.filter(t => (t.status||"").toLowerCase() === "overdue").length;
  const total2      = allTasks.length;
  const rate        = total2 > 0 ? Math.round((completed / total2) * 100) : o.kpis.completion_rate;

  const kpis = [
    { label: "Total Tasks",       value: String(o.kpis.tasks_assigned),    sub: `${o.kpis.new_requests} new this week`, accent: C.blue,   bg: C.bluePale  },
    { label: "Completed",         value: String(o.kpis.completed_tasks),   sub: "Tasks finished",                       accent: C.green,  bg: C.greenPale },
    { label: "In Progress",       value: String(inProgress),               sub: "Currently active",                     accent: C.blueLight, bg: C.bluePale },
    { label: "Pending",           value: String(pending),                  sub: "Not yet started",                      accent: C.amber,  bg: C.amberPale },
    { label: "Overdue",           value: String(o.kpis.tasks_overdue),     sub: "Need attention",                       accent: C.red,    bg: C.redPale   },
    { label: "Completion Rate",   value: pct(o.kpis.completion_rate),      sub: "Overall this week",                    accent: C.blue,   bg: C.bluePale  },
  ];

  const cW = 1.98, cH = 1.55, gap = 0.18, startX = 0.45, startY = 1.18;
  kpis.forEach((card, i) => {
    const col = i % 6;
    kpiCard(s, startX + col * (cW + gap), startY, cW, cH, card);
  });

  // Completion rate visual bar
  const barY = 2.95;
  s.addText("Weekly Completion Rate", { x: 0.45, y: barY, w: 4, h: 0.3, fontSize: 10, bold: true, color: C.navy });
  s.addText(pct(o.kpis.completion_rate), { x: W - 1.5, y: barY, w: 1, h: 0.3, fontSize: 10, bold: true, color: C.blue, align: "right" });

  // Track bg
  s.addShape("roundRect", { x: 0.45, y: barY + 0.38, w: W - 0.9, h: 0.36, rectRadius: 0.08, fill: { color: C.slate200 }, line: { color: C.slate200 } });
  // Fill
  const fillW = Math.max(0.25, (W - 0.9) * Math.min(100, o.kpis.completion_rate) / 100);
  const fillColor = o.kpis.completion_rate >= 80 ? C.green : o.kpis.completion_rate >= 50 ? C.amber : C.red;
  s.addShape("roundRect", { x: 0.45, y: barY + 0.38, w: fillW, h: 0.36, rectRadius: 0.08, fill: { color: fillColor }, line: { color: fillColor } });

  // Hours / deliverables / team stat row
  hRule(s, 3.85);
  const stats = [
    { label: "Active Staff",      value: String(o.kpis.active_staff),                color: C.navy  },
    { label: "On Leave",          value: String(o.kpis.on_leave),                    color: C.slate600 },
    { label: "Deliverables Done", value: String(o.kpis.deliverables_done),           color: C.green },
    { label: "Blocked Items",     value: String(o.kpis.blocked_items),               color: o.kpis.blocked_items > 0 ? C.amber : C.green },
    { label: "Hours Logged",      value: fmtMins(o.kpis.hours_logged_minutes),       color: C.blue  },
    { label: "Risk Level",        value: (o.riskLevel || "Low").toUpperCase(),       color: o.riskLevel === "high" || o.riskLevel === "critical" ? C.red : C.amber },
  ];
  const sW = (W - 0.9) / 6;
  stats.forEach((st, i) => {
    const x = 0.45 + i * sW;
    s.addText(st.value, { x, y: 4.05, w: sW, h: 0.45, fontSize: 20, bold: true, color: st.color, align: "center", fontFace: "Calibri" });
    s.addText(st.label, { x, y: 4.52, w: sW, h: 0.28, fontSize: 8.5, color: C.slate600, align: "center", bold: true });
  });

  // Reflection summary band
  hRule(s, 4.88);
  if (o.reflections.what_went_well || o.reflections.what_went_wrong) {
    s.addText("Manager Notes", { x: 0.45, y: 5.05, w: 3, h: 0.25, fontSize: 9, bold: true, color: C.navy });
    const well   = o.reflections.what_went_well || "—";
    const wrong  = o.reflections.what_went_wrong || "—";
    const focus  = o.reflections.next_week_focus || "—";
    s.addText(`Went Well: ${cut(well, 100)}`, { x: 0.45, y: 5.35, w: W - 0.9, h: 0.28, fontSize: 9, color: C.green });
    s.addText(`Concerns: ${cut(wrong, 100)}`,  { x: 0.45, y: 5.65, w: W - 0.9, h: 0.28, fontSize: 9, color: C.red });
    s.addText(`Next Week: ${cut(focus, 100)}`, { x: 0.45, y: 5.95, w: W - 0.9, h: 0.28, fontSize: 9, color: C.blue });
  }
}

// ─── Slide 3 — Team Performance ──────────────────────────────────────────────

function slide03TeamPerformance(pptx: PPT, o: ExportOpts, n: number, total: number) {
  const s = pptx.addSlide();
  addHeader(s, "Team Performance", `Member workload & completion rates  |  ${o.periodLabel}`, n, total);

  if (!o.teamWorkload.length) {
    s.addText("No team workload data available for this period.", { x: 0.45, y: 2.5, w: W - 0.9, h: 0.5, fontSize: 12, color: C.slate400, align: "center" });
    return;
  }

  const rows: any[][] = [
    [
      TH("Team Member"),
      TH("Position"),
      TH("Deliverables", "center"),
      TH("Assigned Tasks", "center"),
      TH("Completed Tasks", "center"),
      TH("In Progress", "center"),
      TH("Pending", "center"),
      TH("Overdue", "center"),
      TH("Rate %", "center"),
      TH("Time Logged", "center"),
    ],
    ...o.teamWorkload.slice(0, 14).map((m: any, i: number) => {
      const rate   = Number(m.completion_rate) || 0;
      const rColor = rate >= 80 ? C.green : rate >= 50 ? C.amber : C.red;
      const fill   = { color: i % 2 === 0 ? C.white : C.slate50 };
      const delivCount = m.deliverables_count !== undefined
        ? Number(m.deliverables_count)
        : m.completed_deliverables !== undefined
        ? Number(m.completed_deliverables)
        : (o.deliverables || []).filter((d: any) =>
            (d.assigned_to && String(d.assigned_to) === String(m.user_id)) ||
            (d.assigned_staff_id && String(d.assigned_staff_id) === String(m.user_id)) ||
            (d.assigned_staff && d.assigned_staff === m.name)
          ).length;

      return [
        TD(cut(m.name || "—", 22),              { bold: true, color: C.navy,    fill }),
        TD(cut(m.position || "—", 20),          { fill }),
        TDNum(String(delivCount || 0),          delivCount > 0 ? C.blue : C.slate400   ),
        TDNum(String(m.assigned_tasks   || 0),  undefined                              ),
        TDNum(String(m.completed_tasks  || 0),  C.green                                ),
        TDNum(String(m.in_progress_tasks|| 0),  C.blueLight                            ),
        TDNum(String(m.pending_tasks    || 0),  C.amber                                ),
        TDNum(String(m.overdue_tasks    || 0),  (m.overdue_tasks || 0) > 0 ? C.red : C.green ),
        { text: pct(rate), options: { fontSize: 9, bold: true, color: rColor, align: "center", valign: "middle", margin: [3,5,3,5], fill } },
        TDNum(fmtMins(m.time_logged_minutes)),
      ];
    }),
  ];

  s.addTable(rows, {
    x: 0.5, y: 1.1, w: W - 1.0, h: 6.0,
    rowH: 0.36, colW: [2.1, 1.7, 1.2, 0.95, 0.95, 0.95, 0.85, 0.85, 0.9, 1.1],
    border: { type: "solid", color: C.slate200, pt: 1 },
    autoPage: false,
  });
}

// ─── Slide 4 — Deliverables Summary (Deliverables ONLY) ───────────────────────

function slide04DeliverablesSummary(pptx: PPT, o: ExportOpts, tracker: { current: number; total: number }) {
  const items = o.deliverables || [];

  if (!items.length) {
    const s = pptx.addSlide();
    addHeader(s, "Deliverables Summary", `All project deliverables  |  ${o.periodLabel}`, tracker.current++, tracker.total);
    s.addText("No deliverables found for this period.", { x: 0.45, y: 3, w: W - 0.9, h: 0.5, fontSize: 12, color: C.slate400, align: "center" });
    return;
  }

  const pageSize = 11;
  const pages = Math.ceil(items.length / pageSize);

  for (let p = 0; p < pages; p++) {
    const s = pptx.addSlide();
    const pageLabel = pages > 1 ? ` (${p + 1}/${pages})` : "";
    addHeader(s, `Deliverables Summary${pageLabel}`, `All project deliverables  |  ${o.periodLabel}  |  RUNTIME TEST — RESULT COLUMN BUILD V2`, tracker.current++, tracker.total);

    const chunk = items.slice(p * pageSize, (p + 1) * pageSize);

    const rows: any[][] = [
      [
        TH("#", "center"),
        TH("Deliverable Name"),
        TH("Type", "center"),
        TH("Assigned To"),
        TH("Customer"),
        TH("Request Date", "center"),
        TH("Due Date", "center"),
        TH("Status", "center"),
        TH("Progress", "center"),
        TH("Result / Outcome", "left"),
      ],
      ...chunk.map((item: any, i: number) => {
        const st = (item.status || "").toLowerCase();
        const { fg } = statusColor(st);
        const fill = { color: i % 2 === 0 ? C.white : C.slate50 };
        const storedResult = item.result_outcome || item.result || item.outcome || item.achievementResult || item.deliveryResult || item.delivery_result || "";
        return [
          TDNum(String(p * pageSize + i + 1)),
          TD(cut(item.name || item.title || "—", 50), { bold: true, color: C.navy, fill }),
          { text: item.type ? cut(item.type, 14) : "—", options: { fontSize: 8, bold: true, color: C.blue, align: "center", valign: "middle", margin: [3, 5, 3, 5], fill, fontFace: "Segoe UI" } },
          TD(cut(item.assigned_staff || item.assignee || "—", 18), { fill }),
          TD(cut(item.customer_name || "—", 18), { fill }),
          TDNum(fmtDate(item.request_date)),
          TDNum(fmtDate(item.due_date)),
          { text: st.replace(/_/g, " ").toUpperCase(), options: { fontSize: 8, bold: true, color: fg, align: "center", valign: "middle", margin: [3, 5, 3, 5], fill, fontFace: "Segoe UI" } },
          TDNum(item.progress_pct != null ? pct(item.progress_pct) : "—"),
          TD(storedResult, { fill, align: "left", fontSize: 8.5 }),
        ];
      }),
    ];

    s.addTable(rows, {
      x: 0.35, y: 1.1, w: W - 0.7, h: 6.05,
      rowH: 0.38, colW: [0.38, 2.70, 0.90, 1.35, 1.40, 1.00, 1.00, 0.95, 0.85, 2.10],
      border: { type: "solid", color: C.slate200, pt: 1 },
      autoPage: false,
    });
  }
}

// ─── Slide 5 — Tasks Summary (Tasks ONLY) ─────────────────────────────────────

function slide05TasksSummary(pptx: PPT, o: ExportOpts, tracker: { current: number; total: number }) {
  const items = o.tasks || [];

  if (!items.length) {
    const s = pptx.addSlide();
    addHeader(s, "Task Summary", `All individual team tasks  |  ${o.periodLabel}`, tracker.current++, tracker.total);
    s.addText("No tasks found for this period.", { x: 0.45, y: 3, w: W - 0.9, h: 0.5, fontSize: 12, color: C.slate400, align: "center" });
    return;
  }

  const pageSize = 14;
  const pages = Math.ceil(items.length / pageSize);

  for (let p = 0; p < pages; p++) {
    const s = pptx.addSlide();
    const pageLabel = pages > 1 ? ` (${p + 1}/${pages})` : "";
    addHeader(s, `Task Summary${pageLabel}`, `All individual team tasks  |  ${o.periodLabel}`, tracker.current++, tracker.total);

    const chunk = items.slice(p * pageSize, (p + 1) * pageSize);

    const rows: any[][] = [
      [TH("#","center"), TH("Task Title"), TH("Deliverable"), TH("Assigned To"), TH("Customer"), TH("Due Date","center"), TH("Status","center"), TH("Time Logged","center")],
      ...chunk.map((item: any, i: number) => {
        const st = (item.status || "").toLowerCase();
        const { fg } = statusColor(st);
        const fill = { color: i % 2 === 0 ? C.white : C.slate50 };
        return [
          TDNum(String(p * pageSize + i + 1)),
          TD(cut(item.title || "—", 30), { bold: true, color: C.navy, fill }),
          TD(cut(item.deliverable_name || "—", 24), { color: C.blue, fill }),
          TD(cut(item.assignee_name || item.assignee || "—", 18), { fill }),
          TD(cut(item.customer_name || "—", 18), { fill }),
          TDNum(fmtDate(item.due_date)),
          { text: st.replace(/_/g, " ").toUpperCase(), options: { fontSize: 8, bold: true, color: fg, align: "center", valign: "middle", margin: [3,5,3,5], fill } },
          TDNum(item.minutes_logged ? fmtMins(item.minutes_logged) : (item.time_logged_minutes ? fmtMins(item.time_logged_minutes) : "—")),
        ];
      }),
    ];

    s.addTable(rows, {
      x: 0.35, y: 1.1, w: W - 0.7, h: 6.05,
      rowH: 0.35, colW: [0.45, 2.9, 2.3, 1.65, 1.7, 1.25, 1.25, 1.1],
      border: { type: "solid", color: C.slate200, pt: 1 },
      autoPage: false,
    });
  }
}


// ─── Slide 5 — Completed Work ─────────────────────────────────────────────────

function slide05CompletedWork(pptx: PPT, o: ExportOpts, n: number, total: number) {
  const completed = [
    ...o.deliverables.filter(d => ["completed","done"].includes((d.status||"").toLowerCase())),
    ...o.tasks.filter(t => ["completed","done"].includes((t.status||"").toLowerCase())),
  ];

  const s = pptx.addSlide();
  addHeader(s, "Completed Work", `Major achievements this week  |  ${o.periodLabel}`, n, total);

  // Achievement banner
  s.addShape("roundRect", { x: 0.45, y: 1.12, w: W - 0.9, h: 0.45, rectRadius: 0.07, fill: { color: C.greenPale }, line: { color: C.green, transparency: 50 } });
  s.addText(`${completed.length} items completed this week — Great work!`, {
    x: 0.6, y: 1.12, w: W - 1.2, h: 0.45, fontSize: 11, bold: true, color: C.green, valign: "middle",
  });

  if (!completed.length) {
    s.addText("No completed tasks or deliverables for this period.", { x: 0.45, y: 3, w: W - 0.9, h: 0.5, fontSize: 12, color: C.slate400, align: "center" });
    return;
  }

  const rows: any[][] = [
    [TH("#","center"), TH("Task / Deliverable"), TH("Type","center"), TH("Assigned To"), TH("Customer"), TH("Completed Date","center"), TH("Time Logged","center"), TH("Notes")],
    ...completed.slice(0, 16).map((item: any, i: number) => {
      const fill = { color: i % 2 === 0 ? C.white : C.greenPale };
      const name = item.name || item.title || "—";
      const assignee = item.assigned_staff || item.assignee_name || "—";
      const isDeliv = !!item.name;
      return [
        TDNum(String(i + 1)),
        TD(cut(name, 32), { bold: true, color: C.navy, fill }),
        { text: isDeliv ? "Deliverable" : "Task", options: { fontSize: 8, bold: true, color: isDeliv ? C.blue : C.slate600, align: "center", valign: "middle", margin: [3,5,3,5], fill } },
        TD(cut(assignee, 18), { fill }),
        TD(cut(item.customer_name || "—", 18), { fill }),
        TDNum(fmtDate(item.completed_at)),
        TDNum(item.minutes_logged ? fmtMins(item.minutes_logged) : (item.time_logged_minutes ? fmtMins(item.time_logged_minutes) : "—")),
        TD(cut(item.description || item.deliverable_name || "—", 28), { color: C.slate600, fill }),
      ];
    }),
  ];

  s.addTable(rows, {
    x: 0.3, y: 1.65, w: W - 0.6, h: 5.55,
    rowH: 0.33, colW: [0.38, 2.5, 0.9, 1.4, 1.4, 1.0, 0.92, 1.95],
    border: { type: "solid", color: C.slate200, pt: 1 },
    autoPage: false,
  });
}

// ─── Slide 6 — Pending & Overdue ─────────────────────────────────────────────

function slide06PendingOverdue(pptx: PPT, o: ExportOpts, n: number, total: number) {
  const allItems = [
    ...o.deliverables.map(d => ({ ...d, _src: "deliverable", assignee: d.assigned_staff, title: d.name })),
    ...o.tasks.map(t => ({ ...t, _src: "task", assignee: t.assignee_name })),
  ];

  const overdue = allItems.filter(i => (i.status||"").toLowerCase() === "overdue");
  const pending = allItems.filter(i => (i.status||"").toLowerCase() === "pending");

  const s = pptx.addSlide();
  addHeader(s, "Pending & Overdue", `Items requiring attention  |  ${o.periodLabel}`, n, total);

  // Summary pills
  const pillW = 1.8, pillH = 0.42;
  s.addShape("roundRect", { x: 0.45, y: 1.12, w: pillW, h: pillH, rectRadius: 0.08, fill: { color: C.amberPale }, line: { color: C.amber } });
  s.addText(`${pending.length} Pending`, { x: 0.45, y: 1.12, w: pillW, h: pillH, fontSize: 11, bold: true, color: C.amber, align: "center", valign: "middle" });

  s.addShape("roundRect", { x: 0.45 + pillW + 0.2, y: 1.12, w: pillW, h: pillH, rectRadius: 0.08, fill: { color: C.redPale }, line: { color: C.red } });
  s.addText(`${overdue.length} Overdue`, { x: 0.45 + pillW + 0.2, y: 1.12, w: pillW, h: pillH, fontSize: 11, bold: true, color: C.red, align: "center", valign: "middle" });

  const combined = [...overdue, ...pending];

  if (!combined.length) {
    s.addShape("roundRect", { x: 2, y: 3, w: W - 4, h: 0.8, rectRadius: 0.1, fill: { color: C.greenPale }, line: { color: C.green } });
    s.addText("All tasks are on track — No pending or overdue items!", { x: 2, y: 3, w: W - 4, h: 0.8, fontSize: 12, bold: true, color: C.green, align: "center", valign: "middle" });
    return;
  }

  const today = new Date();
  const rows: any[][] = [
    [TH("#","center"), TH("Task / Deliverable"), TH("Type","center"), TH("Owner"), TH("Customer"), TH("Due Date","center"), TH("Days Overdue","center"), TH("Status","center")],
    ...combined.slice(0, 16).map((item: any, i: number) => {
      const st = (item.status || "").toLowerCase();
      const { bg, fg } = statusColor(st);
      const fill = { color: i % 2 === 0 ? C.white : C.slate50 };
      let daysOv = "—";
      if (item.due_date) {
        const due = new Date(item.due_date);
        const diff = Math.floor((today.getTime() - due.getTime()) / 86400000);
        if (diff > 0) daysOv = `${diff}d`;
      }
      return [
        TDNum(String(i + 1)),
        TD(cut(item.title || item.name || "—", 32), { bold: true, color: C.navy, fill }),
        { text: item._src === "deliverable" ? "Deliv." : "Task", options: { fontSize: 8, bold: true, color: item._src === "deliverable" ? C.blue : C.slate600, align: "center", valign: "middle", margin: [3,5,3,5], fill } },
        TD(cut(item.assignee || "—", 18), { fill }),
        TD(cut(item.customer_name || "—", 18), { fill }),
        { text: fmtDate(item.due_date), options: { fontSize: 9, color: st === "overdue" ? C.red : C.slate700, align: "center", valign: "middle", margin: [3,5,3,5], fill } },
        { text: daysOv, options: { fontSize: 9, bold: daysOv !== "—", color: daysOv !== "—" ? C.red : C.slate400, align: "center", valign: "middle", margin: [3,5,3,5], fill } },
        { text: st.replace(/_/g, " ").toUpperCase(), options: { fontSize: 8, bold: true, color: fg, fill: { color: bg }, align: "center", valign: "middle", margin: [3,5,3,5] } },
      ];
    }),
  ];

  s.addTable(rows, {
    x: 0.3, y: 1.65, w: W - 0.6, h: 5.55,
    rowH: 0.33, colW: [0.38, 2.5, 0.72, 1.4, 1.4, 1.0, 1.0, 1.15],
    border: { type: "solid", color: C.slate200, pt: 1 },
    autoPage: false,
  });
}

// ─── Slide 7 — Weekly Progress Charts ────────────────────────────────────────

function slide07ProgressCharts(pptx: PPT, o: ExportOpts, n: number, total: number) {
  const s = pptx.addSlide();
  addHeader(s, "Weekly Progress Charts", `Visual performance analytics  |  ${o.periodLabel}`, n, total);

  const allItems = [...o.deliverables, ...o.tasks];
  const completedN   = allItems.filter(t => ["completed","done"].includes((t.status||"").toLowerCase())).length;
  const inProgressN  = allItems.filter(t => ["in_progress","review"].includes((t.status||"").toLowerCase())).length;
  const pendingN     = allItems.filter(t => (t.status||"").toLowerCase() === "pending").length;
  const overdueN     = allItems.filter(t => (t.status||"").toLowerCase() === "overdue").length;

  // Left chart — Status Donut (as bar since pptxgenjs donut can be tricky)
  s.addText("Task Status Breakdown", { x: 0.45, y: 1.05, w: 5.5, h: 0.3, fontSize: 11, bold: true, color: C.navy });

  const statusData = [
    { name: "Status Distribution", labels: ["Completed", "In Progress", "Pending", "Overdue"], values: [completedN, inProgressN, pendingN, overdueN] },
  ];

  s.addChart(pptx.ChartType.pie, statusData, {
    x: 0.35, y: 1.38, w: 5.8, h: 5.0,
    chartColors: [C.green, C.blueLight, C.amber, C.red],
    showLabel: true, showValue: false, showPercent: true,
    dataLabelFontSize: 10, dataLabelFontBold: true, dataLabelColor: C.white,
    legendPos: "b", legendColor: C.slate700, legendFontSize: 9,
    chartAreaBkgndColor: C.white, plotAreaBkgndColor: C.white,
  });

  // Right chart — Team completion bar
  s.addText("Team Completion Rate (%)", { x: 6.55, y: 1.05, w: 6.5, h: 0.3, fontSize: 11, bold: true, color: C.navy });

  const top8 = o.teamWorkload.slice(0, 8);
  if (top8.length) {
    s.addChart(pptx.ChartType.bar, [
      { name: "Completion %", labels: top8.map((m: any) => cut(m.name || "—", 14)), values: top8.map((m: any) => Number(m.completion_rate) || 0) },
    ], {
      x: 6.5, y: 1.38, w: 6.5, h: 5.0,
      barDir: "bar", barGrouping: "clustered",
      chartColors: [C.blue],
      showValue: true, dataLabelColor: C.slate700, dataLabelFontSize: 9, dataLabelFontBold: true,
      catAxisLabelColor: C.slate600, catAxisLabelFontSize: 9,
      valAxisLabelColor: C.slate400, valAxisLabelFontSize: 8, valAxisMaxVal: 100,
      plotAreaBkgndColor: C.white, chartAreaBkgndColor: C.white,
      gridLineColor: C.slate200,
      showLegend: false,
    });
  } else {
    s.addText("No team data available.", { x: 6.55, y: 3, w: 5.5, h: 0.4, fontSize: 11, color: C.slate400, align: "center" });
  }
}

// ─── Slide 8 — Key Achievements & Issues ─────────────────────────────────────

function slide08AchievementsIssues(pptx: PPT, o: ExportOpts, n: number, total: number) {
  const s = pptx.addSlide();
  addHeader(s, "Key Achievements & Issues", `What worked and what needs attention`, n, total);

  const midX = W / 2;
  const contentY = 1.12;
  const contentH = H - contentY - 0.35;

  // LEFT — Achievements
  s.addShape("roundRect", { x: 0.3, y: contentY, w: midX - 0.5, h: contentH, rectRadius: 0.1, fill: { color: C.greenPale }, line: { color: C.green, transparency: 50 } });
  s.addShape("rect", { x: 0.3, y: contentY, w: midX - 0.5, h: 0.08, fill: { color: C.green }, line: { color: C.green } });
  s.addText("KEY ACHIEVEMENTS", { x: 0.5, y: contentY + 0.14, w: midX - 0.9, h: 0.35, fontSize: 11, bold: true, color: C.green, charSpacing: 1 });
  hRule(s, contentY + 0.56, C.green);

  // Completed deliverables as achievements
  const achievements = o.deliverables
    .filter(d => ["completed","done"].includes((d.status||"").toLowerCase()))
    .slice(0, 8);

  if (o.reflections.what_went_well) {
    s.addText(`Manager Note: "${o.reflections.what_went_well}"`, {
      x: 0.5, y: contentY + 0.68, w: midX - 0.9, h: 0.45,
      fontSize: 9, color: C.green, italic: true, wrap: true,
    });
  }

  const aStartY = contentY + (o.reflections.what_went_well ? 1.22 : 0.72);
  achievements.forEach((d: any, i: number) => {
    const y = aStartY + i * 0.52;
    if (y > H - 0.5) return;
    s.addShape("ellipse", { x: 0.5, y: y + 0.08, w: 0.18, h: 0.18, fill: { color: C.green }, line: { color: C.green } });
    s.addText(cut(d.name || "—", 40), { x: 0.8, y, w: midX - 1.2, h: 0.28, fontSize: 9.5, bold: true, color: C.navy });
    s.addText(`${cut(d.assigned_staff || "—", 25)}  |  ${fmtDate(d.completed_at)}`, { x: 0.8, y: y + 0.28, w: midX - 1.2, h: 0.2, fontSize: 8, color: C.slate600 });
  });

  if (!achievements.length && !o.reflections.what_went_well) {
    s.addText("No significant achievements recorded this week.", { x: 0.5, y: contentY + 1.5, w: midX - 0.9, h: 0.5, fontSize: 10, color: C.slate400, align: "center", italic: true });
  }

  // RIGHT — Issues
  s.addShape("roundRect", { x: midX + 0.2, y: contentY, w: midX - 0.5, h: contentH, rectRadius: 0.1, fill: { color: C.redPale }, line: { color: C.red, transparency: 50 } });
  s.addShape("rect", { x: midX + 0.2, y: contentY, w: midX - 0.5, h: 0.08, fill: { color: C.red }, line: { color: C.red } });
  s.addText("ISSUES & CHALLENGES", { x: midX + 0.4, y: contentY + 0.14, w: midX - 0.9, h: 0.35, fontSize: 11, bold: true, color: C.red, charSpacing: 1 });
  hRule(s, contentY + 0.56, C.red);

  const issues = [
    ...o.deliverables.filter(d => (d.status||"").toLowerCase() === "overdue"),
    ...o.tasks.filter(t => (t.status||"").toLowerCase() === "overdue"),
  ].slice(0, 8);

  if (o.reflections.what_went_wrong) {
    s.addText(`Manager Note: "${o.reflections.what_went_wrong}"`, {
      x: midX + 0.4, y: contentY + 0.68, w: midX - 0.9, h: 0.45,
      fontSize: 9, color: C.red, italic: true, wrap: true,
    });
  }

  const iStartY = contentY + (o.reflections.what_went_wrong ? 1.22 : 0.72);
  issues.forEach((item: any, i: number) => {
    const y = iStartY + i * 0.52;
    if (y > H - 0.5) return;
    s.addShape("rect", { x: midX + 0.4, y: y + 0.06, w: 0.16, h: 0.16, fill: { color: C.red }, line: { color: C.red } });
    s.addText(cut(item.name || item.title || "—", 38), { x: midX + 0.68, y, w: midX - 1.1, h: 0.28, fontSize: 9.5, bold: true, color: C.navy });
    s.addText(`${cut(item.assigned_staff || item.assignee_name || "—", 22)}  |  Due: ${fmtDate(item.due_date)}`, { x: midX + 0.68, y: y + 0.28, w: midX - 1.1, h: 0.2, fontSize: 8, color: C.slate600 });
  });

  if (!issues.length && !o.reflections.what_went_wrong) {
    s.addText("No overdue items — excellent!", { x: midX + 0.4, y: contentY + 1.5, w: midX - 0.9, h: 0.5, fontSize: 10, color: C.green, align: "center", italic: true });
  }

  // Action items strip at bottom from management_action
  if (o.reflections.management_action) {
    hRule(s, H - 0.65, C.slate200);
    s.addText("Management Action: " + o.reflections.management_action, {
      x: 0.45, y: H - 0.62, w: W - 0.9, h: 0.28,
      fontSize: 8.5, color: C.navy, italic: true, bold: true,
    });
  }
}

// ─── Slide 8b — Team Member Reflections (What Went Well, Issues, Solutions) ─────

function slide08bTeamMemberReflections(pptx: PPT, o: ExportOpts, tracker: { current: number; total: number }) {
  const staff = (o.staffReflections || []).filter(
    (m: any) => m.has_submitted || m.what_went_well || m.what_went_wrong || m.support_needed
  );

  if (!staff.length) {
    const s = pptx.addSlide();
    addHeader(s, "Team Member Reflections", `What went well, what went wrong, and solutions  |  ${o.periodLabel}`, tracker.current++, tracker.total);
    s.addText("No team member reflections submitted for this period.", { x: 0.45, y: 3, w: W - 0.9, h: 0.5, fontSize: 12, color: C.slate400, align: "center" });
    return;
  }

  const pageSize = 5;
  const pages = Math.ceil(staff.length / pageSize);

  for (let p = 0; p < pages; p++) {
    const s = pptx.addSlide();
    const pageLabel = pages > 1 ? ` (${p + 1}/${pages})` : "";
    addHeader(s, `Team Member Reflections${pageLabel}`, `What went well, what went wrong, and solutions  |  ${o.periodLabel}`, tracker.current++, tracker.total);

    const chunk = staff.slice(p * pageSize, (p + 1) * pageSize);

    const rows: any[][] = [
      [TH("#","center"), TH("Staff Member"), TH("What Went Well (Key Wins)"), TH("What Went Wrong (Blockers)"), TH("Solution / Support Needed"), TH("Risk","center")],
      ...chunk.map((m: any, i: number) => {
        const fill = { color: i % 2 === 0 ? C.white : C.slate50 };
        const risk = (m.risk_level || "low").toLowerCase();
        const rColor = risk === "high" || risk === "critical" ? C.red : risk === "medium" ? C.amber : C.green;
        const solText = [
          m.why_it_went_wrong ? `Root: ${m.why_it_went_wrong}` : "",
          m.support_needed ? `Solution: ${m.support_needed}` : "",
        ].filter(Boolean).join(" | ");

        return [
          TDNum(String(p * pageSize + i + 1)),
          { text: `${m.name || "—"}\n${m.position || "Staff"}`, options: { bold: true, fontSize: 9, color: C.navy, fill, valign: "middle", margin: [3,5,3,5] } },
          TD(cut(m.what_went_well || "—", 120), { color: C.green, fill, fontSize: 8.5 }),
          TD(cut(m.what_went_wrong || "—", 120), { color: C.red, fill, fontSize: 8.5 }),
          TD(cut(solText || "—", 110), { color: C.blue, fill, fontSize: 8.5 }),
          { text: risk.toUpperCase(), options: { bold: true, fontSize: 8, color: rColor, align: "center", valign: "middle", margin: [3,5,3,5], fill } },
        ];
      }),
    ];

    s.addTable(rows, {
      x: 0.35, y: 1.15, w: W - 0.7, h: 5.9,
      rowH: 0.95, colW: [0.4, 2.0, 3.4, 3.4, 2.7, 0.73],
      border: { type: "solid", color: C.slate200, pt: 1 },
      autoPage: false,
    });
  }
}

// ─── Slide 9 — Next Week Plan ─────────────────────────────────────────────────

function slide09NextWeekPlan(pptx: PPT, o: ExportOpts, n: number, total: number) {
  const s = pptx.addSlide();
  addHeader(s, "Next Week Plan", `Upcoming priorities & targets`, n, total);

  // Priorities from reflection
  const contentY = 1.12;

  if (o.reflections.next_week_focus) {
    s.addShape("roundRect", { x: 0.45, y: contentY, w: W - 0.9, h: 0.6, rectRadius: 0.08, fill: { color: C.bluePale }, line: { color: C.blue, transparency: 40 } });
    s.addShape("rect", { x: 0.45, y: contentY, w: 0.06, h: 0.6, fill: { color: C.blue }, line: { color: C.blue } });
    s.addText("Manager's Focus: " + o.reflections.next_week_focus, {
      x: 0.65, y: contentY, w: W - 1.2, h: 0.6,
      fontSize: 10, color: C.navy, valign: "middle", bold: true, wrap: true,
    });
  }

  // Pending tasks = next week's work
  const pending = [
    ...o.deliverables.filter(d => !["completed","done"].includes((d.status||"").toLowerCase()))
      .map(d => ({ ...d, title: d.name, assignee: d.assigned_staff, _type: "Deliverable" })),
    ...o.tasks.filter(t => !["completed","done"].includes((t.status||"").toLowerCase()))
      .map(t => ({ ...t, _type: "Task" })),
  ].sort((a, b) => {
    // sort by due date
    if (!a.due_date && !b.due_date) return 0;
    if (!a.due_date) return 1;
    if (!b.due_date) return -1;
    return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
  });

  const startY = o.reflections.next_week_focus ? contentY + 0.7 : contentY;

  s.addText(`${pending.length} items carried over / upcoming`, {
    x: 0.45, y: startY + 0.08, w: W - 0.9, h: 0.28, fontSize: 10, color: C.slate600, bold: true,
  });

  if (!pending.length) {
    s.addShape("roundRect", { x: 2, y: 3.5, w: W - 4, h: 0.8, rectRadius: 0.1, fill: { color: C.greenPale }, line: { color: C.green } });
    s.addText("All tasks are completed! No pending items for next week.", { x: 2, y: 3.5, w: W - 4, h: 0.8, fontSize: 12, bold: true, color: C.green, align: "center", valign: "middle" });
    return;
  }

  const rows: any[][] = [
    [TH("#","center"), TH("Task / Deliverable"), TH("Type","center"), TH("Responsible"), TH("Customer"), TH("Due Date","center"), TH("Status","center"), TH("Priority","center")],
    ...pending.slice(0, 15).map((item: any, i: number) => {
      const st = (item.status || "pending").toLowerCase();
      const { fg } = statusColor(st);
      const fill = { color: i % 2 === 0 ? C.white : C.slate50 };
      const isDue = item.due_date && new Date(item.due_date) < new Date();
      return [
        TDNum(String(i + 1)),
        TD(cut(item.title || item.name || "—", 30), { bold: true, color: isDue ? C.red : C.navy, fill }),
        { text: item._type, options: { fontSize: 8, bold: true, color: item._type === "Deliverable" ? C.blue : C.slate600, align: "center", valign: "middle", margin: [3,5,3,5], fill } },
        TD(cut(item.assignee || item.assigned_staff || "—", 18), { fill }),
        TD(cut(item.customer_name || "—", 18), { fill }),
        { text: fmtDate(item.due_date), options: { fontSize: 9, color: isDue ? C.red : C.slate700, bold: isDue, align: "center", valign: "middle", margin: [3,5,3,5], fill } },
        { text: st.replace(/_/g, " ").toUpperCase(), options: { fontSize: 8, bold: true, color: fg, align: "center", valign: "middle", margin: [3,5,3,5], fill } },
        { text: isDue ? "HIGH" : "NORMAL", options: { fontSize: 8, bold: true, color: isDue ? C.red : C.slate600, align: "center", valign: "middle", margin: [3,5,3,5], fill } },
      ];
    }),
  ];

  s.addTable(rows, {
    x: 0.3, y: startY + 0.42, w: W - 0.6, h: H - startY - 0.8,
    rowH: 0.34, colW: [0.38, 2.4, 0.88, 1.4, 1.4, 0.95, 1.0, 0.85],
    border: { type: "solid", color: C.slate200, pt: 1 },
    autoPage: false,
  });
}

// ─── Slide 10 — Executive Summary ────────────────────────────────────────────

function slide10ExecutiveSummary(pptx: PPT, o: ExportOpts, n: number, total: number) {
  const s = pptx.addSlide();
  addHeader(s, "Executive Summary", `Management overview  |  ${o.periodLabel}`, n, total);

  const startY = 1.12;

  // Top band — overall performance rating
  const rateColor = o.kpis.completion_rate >= 80 ? C.green : o.kpis.completion_rate >= 50 ? C.amber : C.red;
  const rateLabel = o.kpis.completion_rate >= 80 ? "EXCELLENT" : o.kpis.completion_rate >= 60 ? "GOOD" : o.kpis.completion_rate >= 40 ? "FAIR" : "NEEDS IMPROVEMENT";

  s.addShape("roundRect", { x: 0.45, y: startY, w: W - 0.9, h: 0.75, rectRadius: 0.1, fill: { color: rateColor, transparency: 88 }, line: { color: rateColor, transparency: 50 } });
  s.addShape("rect", { x: 0.45, y: startY, w: 0.06, h: 0.75, fill: { color: rateColor }, line: { color: rateColor } });
  s.addText(`Overall Performance: ${rateLabel}  (${pct(o.kpis.completion_rate)} completion rate)`, {
    x: 0.65, y: startY, w: W - 1.2, h: 0.75,
    fontSize: 13, bold: true, color: rateColor, valign: "middle",
  });

  // Four summary quadrants
  const qY = startY + 0.9;
  const qW = (W - 1.1) / 2;
  const qH = 2.15;
  const qGap = 0.2;

  // Q1 — Performance
  const q1x = 0.45;
  s.addShape("roundRect", { x: q1x, y: qY, w: qW, h: qH, rectRadius: 0.1, fill: { color: C.slate50 }, line: { color: C.slate200 } });
  s.addShape("rect", { x: q1x, y: qY, w: qW, h: 0.07, fill: { color: C.blue }, line: { color: C.blue } });
  s.addText("PERFORMANCE METRICS", { x: q1x + 0.15, y: qY + 0.14, w: qW - 0.3, h: 0.28, fontSize: 9.5, bold: true, color: C.navy, charSpacing: 0.5 });
  const perf = [
    `Active Staff: ${o.kpis.active_staff} (${o.kpis.on_leave} on leave)`,
    `Tasks Assigned: ${o.kpis.tasks_assigned}`,
    `Completed: ${o.kpis.completed_tasks} (${pct(o.kpis.completion_rate)})`,
    `Deliverables Done: ${o.kpis.deliverables_done}`,
    `Hours Logged: ${fmtMins(o.kpis.hours_logged_minutes)}`,
    `Overdue: ${o.kpis.tasks_overdue}  |  Blocked: ${o.kpis.blocked_items}`,
  ];
  perf.forEach((line, i) => {
    s.addText(line, { x: q1x + 0.15, y: qY + 0.5 + i * 0.27, w: qW - 0.3, h: 0.25, fontSize: 9, color: C.slate700 });
  });

  // Q2 — Risk
  const q2x = q1x + qW + qGap;
  const riskColors: Record<string, string> = { low: C.green, medium: C.amber, high: C.orange, critical: C.red };
  const rColor = riskColors[o.riskLevel] || C.slate600;
  s.addShape("roundRect", { x: q2x, y: qY, w: qW, h: qH, rectRadius: 0.1, fill: { color: C.slate50 }, line: { color: rColor, transparency: 40 } });
  s.addShape("rect", { x: q2x, y: qY, w: qW, h: 0.07, fill: { color: rColor }, line: { color: rColor } });
  s.addText("RISK & STATUS", { x: q2x + 0.15, y: qY + 0.14, w: qW - 0.3, h: 0.28, fontSize: 9.5, bold: true, color: C.navy, charSpacing: 0.5 });
  s.addText(`Risk Level: ${(o.riskLevel || "Low").toUpperCase()}`, { x: q2x + 0.15, y: qY + 0.5, w: qW - 0.3, h: 0.3, fontSize: 11, bold: true, color: rColor });
  s.addText(`Report Status: ${o.reportStatus.toUpperCase()}`, { x: q2x + 0.15, y: qY + 0.85, w: qW - 0.3, h: 0.28, fontSize: 9, color: C.slate700 });
  if (o.reflections.why_it_went_wrong) {
    s.addText("Root cause: " + cut(o.reflections.why_it_went_wrong, 80), { x: q2x + 0.15, y: qY + 1.18, w: qW - 0.3, h: 0.45, fontSize: 8.5, color: C.slate600, italic: true, wrap: true });
  }
  if (o.reflections.management_action) {
    s.addText("Action taken: " + cut(o.reflections.management_action, 80), { x: q2x + 0.15, y: qY + 1.65, w: qW - 0.3, h: 0.42, fontSize: 8.5, color: C.navy, wrap: true, bold: true });
  }

  const q2Y = qY + qH + 0.2;

  // Q3 — Major Achievements
  const q3x = 0.45;
  const q3H = H - q2Y - 0.38;
  s.addShape("roundRect", { x: q3x, y: q2Y, w: qW, h: q3H, rectRadius: 0.1, fill: { color: C.greenPale }, line: { color: C.green, transparency: 50 } });
  s.addShape("rect", { x: q3x, y: q2Y, w: qW, h: 0.07, fill: { color: C.green }, line: { color: C.green } });
  s.addText("MAJOR ACHIEVEMENTS", { x: q3x + 0.15, y: q2Y + 0.14, w: qW - 0.3, h: 0.28, fontSize: 9.5, bold: true, color: C.green, charSpacing: 0.5 });

  const topCompleted = o.deliverables.filter(d => ["completed","done"].includes((d.status||"").toLowerCase())).slice(0, 4);
  if (o.reflections.what_went_well) {
    s.addText(cut(o.reflections.what_went_well, 120), { x: q3x + 0.15, y: q2Y + 0.5, w: qW - 0.3, h: 0.5, fontSize: 9, color: C.green, italic: true, wrap: true });
  }
  const achY = q2Y + (o.reflections.what_went_well ? 1.05 : 0.5);
  topCompleted.forEach((d: any, i: number) => {
    s.addText(`• ${cut(d.name || "—", 45)}`, { x: q3x + 0.15, y: achY + i * 0.32, w: qW - 0.3, h: 0.3, fontSize: 9, color: C.slate700 });
  });

  // Q4 — Concerns & Next Steps
  const q4x = q2x;
  s.addShape("roundRect", { x: q4x, y: q2Y, w: qW, h: q3H, rectRadius: 0.1, fill: { color: C.amberPale }, line: { color: C.amber, transparency: 50 } });
  s.addShape("rect", { x: q4x, y: q2Y, w: qW, h: 0.07, fill: { color: C.amber }, line: { color: C.amber } });
  s.addText("NEXT WEEK PRIORITIES", { x: q4x + 0.15, y: q2Y + 0.14, w: qW - 0.3, h: 0.28, fontSize: 9.5, bold: true, color: C.amber, charSpacing: 0.5 });
  if (o.reflections.next_week_focus) {
    s.addText(cut(o.reflections.next_week_focus, 120), { x: q4x + 0.15, y: q2Y + 0.5, w: qW - 0.3, h: 0.5, fontSize: 9, color: C.amber, italic: true, wrap: true });
  }
  const overTop = [
    ...o.deliverables.filter(d => (d.status||"").toLowerCase() === "overdue"),
    ...o.tasks.filter(t => (t.status||"").toLowerCase() === "overdue"),
  ].slice(0, 3);
  const concY = q2Y + (o.reflections.next_week_focus ? 1.05 : 0.5);
  overTop.forEach((item: any, i: number) => {
    s.addText(`• ${cut(item.name || item.title || "—", 45)}  (OVERDUE)`, { x: q4x + 0.15, y: concY + i * 0.32, w: qW - 0.3, h: 0.3, fontSize: 9, color: C.red });
  });
}

// ─── Export Options interface ─────────────────────────────────────────────────

export interface ExportOpts {
  deliverables:  any[];
  tasks:         any[];
  teamWorkload:  any[];
  staffReflections?: any[];
  kpis:          any;
  reflections:   { what_went_well: string; what_went_wrong: string; why_it_went_wrong: string; management_action: string; next_week_focus: string; risk_level: string; };
  periodLabel:   string;
  weekStart:     string;
  weekEnd:       string;
  deptName:      string;
  managerName:   string;
  reportStatus:  string;
  riskLevel:     string;
}

// ─── Main export function ─────────────────────────────────────────────────────

// ─── Presentation Builder ───────────────────────────────────────────────────

async function buildPresentation(opts: ExportOpts) {
  const wStart = opts.weekStart ? opts.weekStart.slice(0, 10) : "";
  const wEnd   = opts.weekEnd ? opts.weekEnd.slice(0, 10) : "";

  const scopedDeliverables = (opts.deliverables || []).filter((d: any) => {
    if (!d.due_date) return false;
    const date = String(d.due_date).slice(0, 10);
    return (!wStart || date >= wStart) && (!wEnd || date <= wEnd);
  }).sort((a: any, b: any) => {
    const dueA = String(a.due_date || "9999-99-99").slice(0, 10);
    const dueB = String(b.due_date || "9999-99-99").slice(0, 10);
    if (dueA !== dueB) return dueA.localeCompare(dueB);
    return String(a.name || "").localeCompare(String(b.name || ""));
  });

  const scopedDelivIdSet = new Set(scopedDeliverables.map((d: any) => String(d.id)));

  // Tasks belonging to the week's Deliverables, OR standalone tasks due in the week
  const scopedTasks = (opts.tasks || []).filter((t: any) => {
    const dId = t.deliverable_id || t.prod_deliverable_id;
    if (dId && scopedDelivIdSet.has(String(dId))) return true;
    if (!t.due_date) return false;
    const d = String(t.due_date).slice(0, 10);
    return (!wStart || d >= wStart) && (!wEnd || d <= wEnd);
  }).sort((a: any, b: any) => {
    const dueA = String(a.due_date || "9999-99-99").slice(0, 10);
    const dueB = String(b.due_date || "9999-99-99").slice(0, 10);
    if (dueA !== dueB) return dueA.localeCompare(dueB);
    return String(a.title || "").localeCompare(String(b.title || ""));
  });

  const cleanOpts: ExportOpts = {
    ...opts,
    tasks: scopedTasks,
    deliverables: scopedDeliverables,
  };

  const PptxGenJS = (await import("pptxgenjs")).default;
  const pptx = new PptxGenJS();

  // Presentation metadata
  pptx.layout  = "LAYOUT_WIDE";
  pptx.title   = `Weekly Team Report \u2014 ${cleanOpts.periodLabel}`;
  pptx.subject = `${cleanOpts.deptName} Department \u2014 Weekly Team Report`;
  pptx.author  = cleanOpts.managerName || "Brand Growth";
  pptx.company = "Brand Growth Digital Agency";

  const delivPages = Math.max(1, Math.ceil((scopedDeliverables.length || 0) / 11));
  const taskPages  = Math.max(1, Math.ceil((scopedTasks.length || 0) / 14));
  const staffRefl  = (cleanOpts.staffReflections || []).filter((m: any) => m.has_submitted || m.what_went_well || m.what_went_wrong || m.support_needed);
  const reflPages  = Math.max(1, Math.ceil(staffRefl.length / 5));
  const TOTAL = 9 + delivPages + taskPages + reflPages;
  const tracker = { current: 2, total: TOTAL };

  // Build slides in order
  slide01Cover(pptx, cleanOpts);
  slide02Overview(pptx, cleanOpts, tracker.current++, tracker.total);
  slide03TeamPerformance(pptx, cleanOpts, tracker.current++, tracker.total);
  slide04DeliverablesSummary(pptx, cleanOpts, tracker);
  slide05TasksSummary(pptx, cleanOpts, tracker);
  slide05CompletedWork(pptx, cleanOpts, tracker.current++, tracker.total);
  slide06PendingOverdue(pptx, cleanOpts, tracker.current++, tracker.total);
  slide07ProgressCharts(pptx, cleanOpts, tracker.current++, tracker.total);
  slide08AchievementsIssues(pptx, cleanOpts, tracker.current++, tracker.total);
  slide08bTeamMemberReflections(pptx, cleanOpts, tracker);
  slide09NextWeekPlan(pptx, cleanOpts, tracker.current++, tracker.total);
  slide10ExecutiveSummary(pptx, cleanOpts, tracker.current++, tracker.total);

  const start = cleanOpts.weekStart || "";
  const end   = cleanOpts.weekEnd   || "";
  const fileName = `Weekly_Team_Report_V2_ResultColumn_${start}_${end}.pptx`;

  return { pptx, fileName };
}

// ─── Main export function (Browser download) ──────────────────────────────────

export async function exportToPowerPoint(opts: ExportOpts): Promise<void> {
  if (!opts.deliverables?.length && !opts.tasks?.length && !opts.teamWorkload?.length) {
    throw new Error("No report data available to export.");
  }

  const { pptx, fileName } = await buildPresentation(opts);
  console.log("[WEEKLY TEAM PPT] USING GENERATOR V2 RESULT COLUMN", fileName);
  await pptx.writeFile({ fileName });
}

// ─── Buffer export function (Node.js backend) ─────────────────────────────────

export async function exportToPowerPointBuffer(opts: ExportOpts): Promise<{ buffer: Buffer; fileName: string }> {
  if (!opts.deliverables?.length && !opts.tasks?.length && !opts.teamWorkload?.length) {
    throw new Error("No report data available to export.");
  }

  const { pptx, fileName } = await buildPresentation(opts);
  const buffer = (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
  return { buffer, fileName };
}
