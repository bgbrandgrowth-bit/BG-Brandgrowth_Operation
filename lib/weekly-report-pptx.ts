import pptxgen from "pptxgenjs";

export interface PptxStaffTask {
  id: number | string;
  task_code?: string;
  formatted_id?: string;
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

export interface PptxStaffDeliverable {
  id: number | string;
  title?: string;
  name?: string;
  type?: string;
  role?: string;
  status: string;
  due_date?: string | null;
  completed_at?: string | null;
  completed_by_name?: string | null;
  owner_name?: string | null;
  contract_title?: string | null;
  client_name?: string | null;
  result_outcome?: string | null;
}

export interface PptxWeeklyReportData {
  staffName: string;
  departmentName: string;
  weekStart: string; // YYYY-MM-DD
  weekEnd: string;   // YYYY-MM-DD
  status: string;
  kpis: {
    assignedTasks: number;
    completedTasks: number;
    completionRate: number;
    overdueTasks: number;
    onTimeRate: number;
    deliverablesTouched: number;
    timeLoggedMinutes: number;
    attendanceDays: number;
  };
  tasks: PptxStaffTask[];
  deliverables: PptxStaffDeliverable[];
  commentary: {
    whatHappened?: string;
    whatWentWell?: string;
    whatWentWrong?: string;
    whyItWentWrong?: string;
    rootCauseCategory?: string;
    supportNeeded?: string;
    nextWeekPlan?: string;
  };
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function fmtDateDisplay(iso?: string | null): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return iso;
  }
}

function fmtDateFile(iso: string): string {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso.replace(/[^a-zA-Z0-9]/g, "-");
    const day = String(d.getDate()).padStart(2, "0");
    const month = d.toLocaleDateString("en-US", { month: "short" });
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  } catch {
    return iso;
  }
}

function fmtMins(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function sanitizeFileName(name: string): string {
  return name.trim().replace(/[\s\t\n]+/g, "_").replace(/[^a-zA-Z0-9_\-]/g, "");
}

// ── Colors ───────────────────────────────────────────────────────────────────

const C = {
  BRAND_NAVY: "0F172A",
  BRAND_BLUE: "1E3A8A",
  PRIMARY_INDIGO: "4338CA",
  ACCENT_PURPLE: "6366F1",
  BG_LIGHT: "F8FAFC",
  CARD_BG: "FFFFFF",
  BORDER_LIGHT: "E2E8F0",
  BORDER_INPUT: "CBD5E1",
  TEXT_MAIN: "1E293B",
  TEXT_MUTED: "64748B",
  TEXT_LIGHT: "94A3B8",
  STATUS_DONE: "059669",
  STATUS_PROGRESS: "2563EB",
  STATUS_LATE: "D97706",
  STATUS_OVERDUE: "DC2626",
  WHITE: "FFFFFF",
};

// ── Typography ────────────────────────────────────────────────────────────────
// "Segoe UI" is the universal modern Windows/Office typography supporting English,
// numbers, symbols, and native Khmer Unicode glyphs with robust baseline alignment.
const FONT_PRIMARY = "Segoe UI";

// ── Main PPTX Generation Function ────────────────────────────────────────────

export function getWeeklyReportPptxFileName(data: PptxWeeklyReportData): string {
  const staffClean = sanitizeFileName(data.staffName || "Staff");
  const startFile = fmtDateFile(data.weekStart);
  const endFile = fmtDateFile(data.weekEnd);
  return `Weekly_Report_${staffClean}_${startFile}_to_${endFile}.pptx`;
}

export function buildWeeklyReportPptx(rawData: PptxWeeklyReportData): { pptx: pptxgen; fileName: string } {
  const wStart = rawData.weekStart ? rawData.weekStart.slice(0, 10) : "";
  const wEnd   = rawData.weekEnd   ? rawData.weekEnd.slice(0, 10)   : "";

  const scopedTasks = (rawData.tasks || []).filter((t: any) => {
    if (!t.due_date) return false;
    const d = String(t.due_date).slice(0, 10);
    return (!wStart || d >= wStart) && (!wEnd || d <= wEnd);
  });

  const scopedDeliverables = (rawData.deliverables || []).filter((d: any) => {
    if (!d.due_date) return false;
    const date = String(d.due_date).slice(0, 10);
    return (!wStart || date >= wStart) && (!wEnd || date <= wEnd);
  });

  const data: PptxWeeklyReportData = {
    ...rawData,
    tasks: scopedTasks,
    deliverables: scopedDeliverables,
  };

  const pptx = new pptxgen();

  // 16:9 Widescreen Layout (13.33 x 7.5 inches)
  pptx.defineLayout({ name: "WIDESCREEN_16_9", width: 13.33, height: 7.5 });
  pptx.layout = "WIDESCREEN_16_9";
  pptx.author = "Brand Growth Digital Agency";
  pptx.company = "Brand Growth Digital Agency";
  pptx.subject = `Weekly Performance Report - ${data.staffName}`;
  pptx.title = `Weekly Report - ${data.staffName} (${data.weekStart} to ${data.weekEnd})`;

  const fileName = getWeeklyReportPptxFileName(data);
  const periodDisplay = `${fmtDateDisplay(data.weekStart)} – ${fmtDateDisplay(data.weekEnd)}`;

  // ───────────────────────────────────────────────────────────────────────────
  // SLIDE 1 — COVER
  // ───────────────────────────────────────────────────────────────────────────
  {
    const slide = pptx.addSlide();
    slide.background = { color: C.BG_LIGHT };

    // Decorative Top Accent Bar
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 13.33,
      h: 0.25,
      fill: { color: C.PRIMARY_INDIGO },
    });

    // Decorative Secondary Line
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0.25,
      w: 13.33,
      h: 0.05,
      fill: { color: C.ACCENT_PURPLE },
    });

    // Company Header Tag
    slide.addText("BRAND GROWTH DIGITAL AGENCY", {
      x: 1.2,
      y: 1.2,
      w: 10.93,
      h: 0.4,
      fontSize: 12,
      fontFace: FONT_PRIMARY,
      color: C.PRIMARY_INDIGO,
      bold: true,
      charSpacing: 2,
    });

    // Main Cover Title
    slide.addText("WEEKLY PERFORMANCE REPORT", {
      x: 1.2,
      y: 1.6,
      w: 10.93,
      h: 1.1,
      fontSize: 34,
      fontFace: FONT_PRIMARY,
      color: C.BRAND_NAVY,
      bold: true,
    });

    // Subtitle
    slide.addText(`Management Performance & Operational Achievement Review`, {
      x: 1.2,
      y: 2.7,
      w: 10.93,
      h: 0.4,
      fontSize: 14,
      fontFace: FONT_PRIMARY,
      color: C.TEXT_MUTED,
    });

    // Central Card
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 1.2,
      y: 3.4,
      w: 10.93,
      h: 3.2,
      rectRadius: 0.15,
      fill: { color: C.CARD_BG },
      line: { color: C.BORDER_LIGHT, width: 1.5 },
    });

    const metaItems = [
      { label: "STAFF MEMBER", value: data.staffName || "—" },
      { label: "DEPARTMENT", value: data.departmentName || "Production" },
      { label: "REPORTING WEEK", value: periodDisplay },
      { label: "COMPANY", value: "Brand Growth Digital Agency" },
      { label: "REPORT STATUS", value: (data.status || "Draft").toUpperCase() },
      { label: "MEETING PURPOSE", value: "Weekly Staff Performance & Deliverable Sign-off" },
    ];

    const colW = 5.2;
    const rowH = 0.85;
    metaItems.forEach((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 1.6 + col * 5.4;
      const y = 3.65 + row * rowH;

      slide.addText(
        [
          { text: `${item.label}\n`, options: { fontSize: 9, bold: true, color: C.TEXT_MUTED } },
          { text: item.value, options: { fontSize: 13, bold: true, color: C.BRAND_NAVY } },
        ],
        { x, y, w: colW, h: rowH - 0.1, fontFace: FONT_PRIMARY }
      );
    });

    // Footer
    slide.addText("CONFIDENTIAL · PREPARED FOR MANAGEMENT REVIEW", {
      x: 1.2,
      y: 6.9,
      w: 10.93,
      h: 0.3,
      fontSize: 9,
      fontFace: FONT_PRIMARY,
      color: C.TEXT_LIGHT,
    });
  }

  // Helper for slide headers
  function addSlideHeader(slide: pptxgen.Slide, title: string, subtitle: string, pageBadge?: string) {
    slide.background = { color: C.BG_LIGHT };

    // Top Brand Accent Bar
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 13.33,
      h: 0.12,
      fill: { color: C.PRIMARY_INDIGO },
    });

    // Title
    slide.addText(title, {
      x: 0.8,
      y: 0.35,
      w: 9.0,
      h: 0.45,
      fontSize: 20,
      fontFace: FONT_PRIMARY,
      color: C.BRAND_NAVY,
      bold: true,
    });

    // Subtitle
    slide.addText(subtitle, {
      x: 0.8,
      y: 0.8,
      w: 9.0,
      h: 0.3,
      fontSize: 10,
      fontFace: FONT_PRIMARY,
      color: C.TEXT_MUTED,
    });

    // Page / Context Badge on top right
    const badgeText = pageBadge || `${data.staffName} · ${periodDisplay}`;
    slide.addText(badgeText, {
      x: 8.5,
      y: 0.45,
      w: 4.0,
      h: 0.45,
      fontSize: 10,
      fontFace: FONT_PRIMARY,
      color: C.PRIMARY_INDIGO,
      bold: true,
      align: "right",
    });
  }

  // ───────────────────────────────────────────────────────────────────────────
  // SLIDE 2 — PERFORMANCE OVERVIEW
  // ───────────────────────────────────────────────────────────────────────────
  {
    const slide = pptx.addSlide();
    addSlideHeader(slide, "PERFORMANCE OVERVIEW", `Key Performance Indicators · Week of ${periodDisplay}`);

    const kpiCards = [
      { label: "TASKS ASSIGNED", val: String(data.kpis.assignedTasks), sub: "Due in selected week", col: C.PRIMARY_INDIGO },
      { label: "COMPLETED", val: String(data.kpis.completedTasks), sub: `of ${data.kpis.assignedTasks} assigned`, col: C.STATUS_DONE },
      { label: "COMPLETION RATE", val: `${data.kpis.completionRate}%`, sub: data.kpis.completionRate >= 80 ? "On Target" : "Under Target", col: data.kpis.completionRate >= 80 ? C.STATUS_DONE : C.STATUS_LATE },
      { label: "OVERDUE TASKS", val: String(data.kpis.overdueTasks), sub: data.kpis.overdueTasks === 0 ? "Zero Overdue" : "Requires Attention", col: data.kpis.overdueTasks === 0 ? C.STATUS_DONE : C.STATUS_OVERDUE },
      { label: "ON-TIME RATE", val: `${data.kpis.onTimeRate}%`, sub: "Deliveries on schedule", col: data.kpis.onTimeRate >= 80 ? C.STATUS_DONE : C.STATUS_LATE },
      { label: "DELIVERABLES", val: String(data.kpis.deliverablesTouched), sub: "Deliverables in scope", col: C.PRIMARY_INDIGO },
      { label: "TIME LOGGED", val: fmtMins(data.kpis.timeLoggedMinutes), sub: "Production time", col: C.BRAND_BLUE },
      { label: "ATTENDANCE", val: `${data.kpis.attendanceDays} Days`, sub: "Days present this week", col: C.PRIMARY_INDIGO },
    ];

    const cardW = 2.76;
    const cardH = 2.15;
    const startX = 0.8;
    const startY = 1.35;
    const gapX = 0.23;
    const gapY = 0.25;

    kpiCards.forEach((kpi, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      // Card Background
      slide.addShape(pptx.ShapeType.roundRect, {
        x,
        y,
        w: cardW,
        h: cardH,
        rectRadius: 0.12,
        fill: { color: C.CARD_BG },
        line: { color: C.BORDER_LIGHT, width: 1.2 },
      });

      // Top colored indicator line
      slide.addShape(pptx.ShapeType.roundRect, {
        x: x + 0.15,
        y: y + 0.12,
        w: cardW - 0.3,
        h: 0.06,
        rectRadius: 0.03,
        fill: { color: kpi.col },
      });

      // Label
      slide.addText(kpi.label, {
        x: x + 0.2,
        y: y + 0.3,
        w: cardW - 0.4,
        h: 0.3,
        fontSize: 10,
        fontFace: FONT_PRIMARY,
        color: C.TEXT_MUTED,
        bold: true,
      });

      // Big Value
      slide.addText(kpi.val, {
        x: x + 0.2,
        y: y + 0.65,
        w: cardW - 0.4,
        h: 0.8,
        fontSize: 26,
        fontFace: FONT_PRIMARY,
        color: C.BRAND_NAVY,
        bold: true,
      });

      // Subtitle
      slide.addText(kpi.sub, {
        x: x + 0.2,
        y: y + 1.55,
        w: cardW - 0.4,
        h: 0.35,
        fontSize: 9.5,
        fontFace: FONT_PRIMARY,
        color: C.TEXT_LIGHT,
      });
    });

    // Bottom Summary Note Box
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.8,
      y: 6.2,
      w: 11.73,
      h: 0.85,
      rectRadius: 0.1,
      fill: { color: "EEF2FF" },
      line: { color: "C7D2FE", width: 1 },
    });

    slide.addText(
      [
        { text: "Weekly Summary: ", options: { bold: true, color: C.PRIMARY_INDIGO, fontSize: 11 } },
        {
          text: `${data.staffName} was assigned ${data.kpis.assignedTasks} tasks this week, completing ${data.kpis.completedTasks} (${data.kpis.completionRate}% completion rate, ${data.kpis.onTimeRate}% on-time). Across ${data.kpis.deliverablesTouched} active deliverables, logged ${fmtMins(data.kpis.timeLoggedMinutes)} with ${data.kpis.overdueTasks} overdue tasks.`,
          options: { color: C.TEXT_MAIN, fontSize: 10.5 },
        },
      ],
      {
        x: 1.0,
        y: 6.25,
        w: 11.33,
        h: 0.75,
        fontFace: FONT_PRIMARY,
      }
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // SLIDE 3+ — TASK ACHIEVEMENT (PAGINATED: 8-10 rows per slide)
  // ───────────────────────────────────────────────────────────────────────────
  {
    const tasks = data.tasks || [];
    const PAGE_SIZE = 8;
    const totalPages = Math.max(1, Math.ceil(tasks.length / PAGE_SIZE));

    for (let page = 0; page < totalPages; page++) {
      const slide = pptx.addSlide();
      const pageTasks = tasks.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

      addSlideHeader(
        slide,
        totalPages > 1 ? `TASK ACHIEVEMENT (${page + 1}/${totalPages})` : "TASK ACHIEVEMENT",
        `Assigned & Progressed Tasks · Week of ${periodDisplay}`,
        `Page ${page + 1} of ${totalPages}`
      );

      // Table Header + Rows
      const tableRows: pptxgen.TableRow[] = [];

      // Header row
      tableRows.push([
        { text: "#", options: { fill: { color: C.PRIMARY_INDIGO }, color: C.WHITE, bold: true, fontSize: 9.5, align: "center", fontFace: FONT_PRIMARY } },
        { text: "Task Title", options: { fill: { color: C.PRIMARY_INDIGO }, color: C.WHITE, bold: true, fontSize: 9.5, align: "left", fontFace: FONT_PRIMARY } },
        { text: "Client / Project", options: { fill: { color: C.PRIMARY_INDIGO }, color: C.WHITE, bold: true, fontSize: 9.5, align: "left", fontFace: FONT_PRIMARY } },
        { text: "Due Date", options: { fill: { color: C.PRIMARY_INDIGO }, color: C.WHITE, bold: true, fontSize: 9.5, align: "center", fontFace: FONT_PRIMARY } },
        { text: "Status", options: { fill: { color: C.PRIMARY_INDIGO }, color: C.WHITE, bold: true, fontSize: 9.5, align: "center", fontFace: FONT_PRIMARY } },
      ]);

      if (pageTasks.length === 0) {
        tableRows.push([
          { text: "—", options: { align: "center", fontSize: 9, fontFace: FONT_PRIMARY } },
          { text: "No tasks assigned for this period", options: { color: C.TEXT_MUTED, fontSize: 9, fontFace: FONT_PRIMARY } },
          { text: "—", options: { align: "center", fontSize: 9, fontFace: FONT_PRIMARY } },
          { text: "—", options: { align: "center", fontSize: 9, fontFace: FONT_PRIMARY } },
          { text: "—", options: { align: "center", fontSize: 9, fontFace: FONT_PRIMARY } },
        ]);
      } else {
        pageTasks.forEach((t, idx) => {
          const globalIdx = page * PAGE_SIZE + idx + 1;
          const isDone = ["done", "completed"].includes(String(t.status).toLowerCase());
          const statusText = isDone
            ? (t.is_on_time === true ? "Done (On Time)" : t.is_on_time === false ? "Done (Late)" : "Completed")
            : t.status === "in_progress" || t.status === "in-progress" || t.status === "review"
            ? "In Progress"
            : t.status === "cancelled"
            ? "Cancelled"
            : "Pending";

          const statusColor = isDone
            ? (t.is_on_time === false ? C.STATUS_LATE : C.STATUS_DONE)
            : t.status === "cancelled"
            ? C.TEXT_LIGHT
            : C.STATUS_PROGRESS;

          const clientProject = t.client_company || t.contract_title || t.deliverable_title || "—";
          const rowBg = idx % 2 === 0 ? C.WHITE : C.BG_LIGHT;

          tableRows.push([
            { text: String(globalIdx), options: { align: "center", fontSize: 9, color: C.TEXT_MUTED, fill: { color: rowBg }, fontFace: FONT_PRIMARY } },
            { text: t.title || "Untitled Task", options: { bold: isDone, color: isDone ? C.BRAND_NAVY : C.TEXT_MAIN, fontSize: 9, fill: { color: rowBg }, fontFace: FONT_PRIMARY } },
            { text: clientProject, options: { color: C.TEXT_MUTED, fontSize: 8.5, fill: { color: rowBg }, fontFace: FONT_PRIMARY } },
            { text: t.due_date ? fmtDateDisplay(t.due_date) : "—", options: { align: "center", color: C.TEXT_MAIN, fontSize: 8.5, fill: { color: rowBg }, fontFace: FONT_PRIMARY } },
            { text: statusText, options: { align: "center", bold: true, color: statusColor, fontSize: 8.5, fill: { color: rowBg }, fontFace: FONT_PRIMARY } },
          ]);
        });
      }

      // Add Table
      slide.addTable(tableRows, {
        x: 0.8,
        y: 1.3,
        w: 11.73,
        colW: [0.55, 5.58, 2.80, 1.40, 1.40],
        border: { color: C.BORDER_LIGHT, pt: 0.75 },
        autoPage: false,
      });

      // Bottom KPI bar
      slide.addText(
        `Total: ${tasks.length} tasks  ·  Completed: ${data.kpis.completedTasks}  ·  Completion Rate: ${data.kpis.completionRate}%  ·  Overdue: ${data.kpis.overdueTasks}`,
        {
          x: 0.8,
          y: 6.8,
          w: 11.73,
          h: 0.35,
          fontSize: 9.5,
          fontFace: FONT_PRIMARY,
          color: C.TEXT_MUTED,
        }
      );
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // SLIDE — DELIVERABLE ACHIEVEMENT SUMMARY
  // ───────────────────────────────────────────────────────────────────────────
  {
    const deliverables = data.deliverables || [];
    const completedDeliv = deliverables.filter(d => ["completed", "done"].includes(String(d.status).toLowerCase())).length;
    const inProgressDeliv = deliverables.filter(d => ["in_progress", "in-progress", "review"].includes(String(d.status).toLowerCase())).length;
    const overdueDeliv = deliverables.filter(d => String(d.status).toLowerCase() === "overdue").length;
    const pendingDeliv = Math.max(0, deliverables.length - completedDeliv - inProgressDeliv - overdueDeliv);

    // Summary Metric Badges (KPI cards)
    const sumCards = [
      { label: "TOTAL DELIVERABLES", val: String(deliverables.length), col: C.PRIMARY_INDIGO },
      { label: "COMPLETED", val: String(completedDeliv), col: C.STATUS_DONE },
      { label: "IN PROGRESS", val: String(inProgressDeliv), col: C.STATUS_PROGRESS },
      { label: "PENDING", val: String(pendingDeliv), col: C.TEXT_MUTED },
      { label: "OVERDUE", val: String(overdueDeliv), col: overdueDeliv > 0 ? C.STATUS_OVERDUE : C.STATUS_DONE },
    ];

    const DELIV_PER_PAGE = 7;
    const totalDelivPages = Math.max(1, Math.ceil(deliverables.length / DELIV_PER_PAGE));

    for (let pageIdx = 0; pageIdx < totalDelivPages; pageIdx++) {
      const chunk = deliverables.slice(pageIdx * DELIV_PER_PAGE, (pageIdx + 1) * DELIV_PER_PAGE);
      const slide = pptx.addSlide();
      const pageSuffix = totalDelivPages > 1 ? ` (${pageIdx + 1}/${totalDelivPages})` : "";
      const pageBadge = totalDelivPages > 1 ? `Page ${pageIdx + 1} of ${totalDelivPages}` : `${data.staffName} · ${periodDisplay}`;

      addSlideHeader(
        slide,
        `DELIVERABLE ACHIEVEMENT${pageSuffix}`,
        `Deliverable Summary · Week of ${periodDisplay}`,
        pageBadge
      );

      // Top KPI Badge Cards
      const sumW = 2.22;
      const sumH = 0.95;
      const sumGap = 0.15;
      sumCards.forEach((c, idx) => {
        const x = 0.8 + idx * (sumW + sumGap);
        const y = 1.25;

        slide.addShape(pptx.ShapeType.roundRect, {
          x,
          y,
          w: sumW,
          h: sumH,
          rectRadius: 0.08,
          fill: { color: C.CARD_BG },
          line: { color: C.BORDER_LIGHT, width: 1.2 },
        });

        slide.addText(c.label, {
          x: x + 0.1,
          y: y + 0.1,
          w: sumW - 0.2,
          h: 0.25,
          fontSize: 8.5,
          fontFace: FONT_PRIMARY,
          color: C.TEXT_MUTED,
          bold: true,
        });

        slide.addText(c.val, {
          x: x + 0.1,
          y: y + 0.35,
          w: sumW - 0.2,
          h: 0.45,
          fontSize: 18,
          fontFace: FONT_PRIMARY,
          color: c.col,
          bold: true,
        });
      });

      // Deliverables Summary Table: Standardized column widths with Result / Outcome at ~18% width
      const tableRows: pptxgen.TableRow[] = [];
      tableRows.push([
        { text: "#", options: { fill: { color: C.PRIMARY_INDIGO }, color: C.WHITE, bold: true, fontSize: 9.5, align: "center", fontFace: FONT_PRIMARY } },
        { text: "Deliverable", options: { fill: { color: C.PRIMARY_INDIGO }, color: C.WHITE, bold: true, fontSize: 9.5, align: "left", fontFace: FONT_PRIMARY } },
        { text: "Role", options: { fill: { color: C.PRIMARY_INDIGO }, color: C.WHITE, bold: true, fontSize: 9.5, align: "left", fontFace: FONT_PRIMARY } },
        { text: "Client / Contract", options: { fill: { color: C.PRIMARY_INDIGO }, color: C.WHITE, bold: true, fontSize: 9.5, align: "left", fontFace: FONT_PRIMARY } },
        { text: "Due Date", options: { fill: { color: C.PRIMARY_INDIGO }, color: C.WHITE, bold: true, fontSize: 9.5, align: "center", fontFace: FONT_PRIMARY } },
        { text: "Status", options: { fill: { color: C.PRIMARY_INDIGO }, color: C.WHITE, bold: true, fontSize: 9.5, align: "center", fontFace: FONT_PRIMARY } },
        { text: "Result / Outcome", options: { fill: { color: C.PRIMARY_INDIGO }, color: C.WHITE, bold: true, fontSize: 9.5, align: "left", fontFace: FONT_PRIMARY } },
      ]);

      if (chunk.length === 0) {
        tableRows.push([
          { text: "—", options: { align: "center", fontSize: 9, fontFace: FONT_PRIMARY } },
          { text: "No deliverables touched during this week", options: { color: C.TEXT_MUTED, fontSize: 9, fontFace: FONT_PRIMARY } },
          { text: "—", options: { align: "center", fontSize: 9, fontFace: FONT_PRIMARY } },
          { text: "—", options: { align: "center", fontSize: 9, fontFace: FONT_PRIMARY } },
          { text: "—", options: { align: "center", fontSize: 9, fontFace: FONT_PRIMARY } },
          { text: "—", options: { align: "center", fontSize: 9, fontFace: FONT_PRIMARY } },
          { text: "", options: { fontSize: 9, fontFace: FONT_PRIMARY } },
        ]);
      } else {
        chunk.forEach((d, idx) => {
          const globalIdx = pageIdx * DELIV_PER_PAGE + idx;
          const isDone = ["completed", "done"].includes(String(d.status).toLowerCase());
          const isOverdue = String(d.status).toLowerCase() === "overdue";
          const statusLabel = isDone ? "COMPLETED" : isOverdue ? "OVERDUE" : "IN PROGRESS";
          const statusCol = isDone ? C.STATUS_DONE : isOverdue ? C.STATUS_OVERDUE : C.STATUS_PROGRESS;
          const role = d.role || "Production Specialist";
          const clientContract = [d.client_name, d.contract_title].filter(Boolean).join(" / ") || "—";
          const rowBg = idx % 2 === 0 ? C.WHITE : C.BG_LIGHT;
          const delivTitle = d.title || d.name || `Deliverable #${d.id}`;

          tableRows.push([
            { text: String(globalIdx + 1), options: { align: "center", fontSize: 9, color: C.TEXT_MUTED, fill: { color: rowBg }, fontFace: FONT_PRIMARY } },
            { text: `#${d.id} - ${delivTitle}`, options: { bold: true, fontSize: 9, color: C.BRAND_NAVY, fill: { color: rowBg }, fontFace: FONT_PRIMARY } },
            { text: role, options: { fontSize: 8.5, color: C.TEXT_MAIN, fill: { color: rowBg }, fontFace: FONT_PRIMARY } },
            { text: clientContract, options: { fontSize: 8.5, color: C.TEXT_MUTED, fill: { color: rowBg }, fontFace: FONT_PRIMARY } },
            { text: d.due_date ? fmtDateDisplay(d.due_date) : "—", options: { align: "center", fontSize: 8.5, color: C.TEXT_MAIN, fill: { color: rowBg }, fontFace: FONT_PRIMARY } },
            { text: statusLabel, options: { align: "center", bold: true, fontSize: 8.5, color: statusCol, fill: { color: rowBg }, fontFace: FONT_PRIMARY } },
            { text: d.result_outcome || "", options: { fontSize: 8.5, fill: { color: rowBg }, fontFace: FONT_PRIMARY } }, // Compact editable one-line result
          ]);
        });
      }

      slide.addTable(tableRows, {
        x: 0.8,
        y: 2.35,
        w: 11.73,
        colW: [0.45, 3.28, 1.70, 2.00, 1.10, 1.10, 2.10], // Result / Outcome is 2.10" (17.9% ~ 18% width)
        border: { color: C.BORDER_LIGHT, pt: 0.75 },
        autoPage: false,
      });
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // INDIVIDUAL DELIVERABLE SLIDES (ONE SLIDE PER DELIVERABLE)
  // ───────────────────────────────────────────────────────────────────────────
  {
    const deliverables = data.deliverables || [];
    deliverables.forEach((d, idx) => {
      const slide = pptx.addSlide();
      const numStr = String(idx + 1).padStart(2, "0");
      const totalStr = String(deliverables.length).padStart(2, "0");
      const delivTitle = d.title || d.name || `Deliverable #${d.id}`;

      addSlideHeader(
        slide,
        "DELIVERABLE ACHIEVEMENT — DETAIL",
        `Detailed Deliverable Execution · Deliverable ${numStr} of ${totalStr}`,
        `${numStr} / ${totalStr}`
      );

      // Top Title Bar Card: Strictly fixed dimensions across 100% of deliverable detail slides
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.8,
        y: 1.20,
        w: 11.73,
        h: 0.80,
        rectRadius: 0.08,
        fill: { color: C.CARD_BG },
        line: { color: C.PRIMARY_INDIGO, width: 1.5 },
      });

      // Long Title Handling: Dynamically scale font if title is long (English or Khmer), inside fixed 0.70h box
      const titleLen = delivTitle.length;
      const titleFontSize = titleLen > 80 ? 12 : titleLen > 45 ? 13.5 : 15.5;

      slide.addText(`DELIVERABLE #${d.id}: ${delivTitle}`, {
        x: 0.95,
        y: 1.25,
        w: 11.43,
        h: 0.70,
        fontSize: titleFontSize,
        fontFace: FONT_PRIMARY,
        bold: true,
        color: C.BRAND_NAVY,
        valign: "middle",
      });

      // Left Column: Metadata Specifications Card (x: 0.80, y: 2.10, w: 4.80, h: 4.60)
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.80,
        y: 2.10,
        w: 4.80,
        h: 4.60,
        rectRadius: 0.08,
        fill: { color: C.CARD_BG },
        line: { color: C.BORDER_LIGHT, width: 1.2 },
      });

      slide.addText("DELIVERABLE DETAILS", {
        x: 1.0,
        y: 2.22,
        w: 4.4,
        h: 0.28,
        fontSize: 11,
        fontFace: FONT_PRIMARY,
        bold: true,
        color: C.PRIMARY_INDIGO,
      });

      const isDone = ["completed", "done"].includes(String(d.status).toLowerCase());
      const isOverdue = String(d.status).toLowerCase() === "overdue";
      const statusLabel = isDone ? "COMPLETED" : isOverdue ? "OVERDUE" : "IN PROGRESS";

      const metaFields = [
        { label: "CLIENT / CONTRACT", val: [d.client_name, d.contract_title].filter(Boolean).join(" / ") || "—" },
        { label: "ROLE", val: d.role || "Production Specialist" },
        { label: "OWNER / ASSIGNED TO", val: d.owner_name || data.staffName || "—" },
        { label: "DUE DATE", val: d.due_date ? fmtDateDisplay(d.due_date) : "—" },
        { label: "STATUS", val: statusLabel, col: isDone ? C.STATUS_DONE : isOverdue ? C.STATUS_OVERDUE : C.STATUS_PROGRESS },
        { label: "COMPLETED DATE", val: d.completed_at ? fmtDateDisplay(d.completed_at) : (isDone ? fmtDateDisplay(d.due_date) : "In Progress") },
        { label: "COMPLETED BY", val: d.completed_by_name || (isDone ? (d.owner_name || data.staffName) : "—") },
      ];

      let metaY = 2.52;
      metaFields.forEach(f => {
        slide.addText(
          [
            { text: `${f.label}\n`, options: { fontSize: 8.5, bold: true, color: C.TEXT_MUTED, fontFace: FONT_PRIMARY } },
            { text: f.val, options: { fontSize: 10.5, bold: true, color: f.col || C.BRAND_NAVY, fontFace: FONT_PRIMARY } },
          ],
          {
            x: 1.0,
            y: metaY,
            w: 4.4,
            h: 0.55,
            fontFace: FONT_PRIMARY,
          }
        );
        metaY += 0.58;
      });

      // Right Column: 3 Structured Native Editable Meeting Fields (x: 5.80, w: 6.73)
      // Standardized across 100% of deliverable detail slides
      const rightX = 5.80;
      const rightW = 6.73;

      // 1. Result / Outcome (Large editable box: ~39% of 4.60h area)
      slide.addShape(pptx.ShapeType.roundRect, {
        x: rightX,
        y: 2.10,
        w: rightW,
        h: 1.90,
        rectRadius: 0.08,
        fill: { color: C.CARD_BG },
        line: { color: C.BORDER_INPUT, width: 1.2 },
      });

      slide.addText("Result / Outcome", {
        x: rightX + 0.20,
        y: 2.18,
        w: rightW - 0.40,
        h: 0.25,
        fontSize: 10,
        fontFace: FONT_PRIMARY,
        bold: true,
        color: C.PRIMARY_INDIGO,
      });

      // Native editable text area - pre-filled if system outcome exists, otherwise left blank (never status)
      slide.addText(d.result_outcome || "", {
        x: rightX + 0.20,
        y: 2.45,
        w: rightW - 0.40,
        h: 1.45,
        fontSize: 10.5,
        fontFace: FONT_PRIMARY,
        color: C.TEXT_MAIN,
      });

      // 2. Evidence / KPI (Medium editable box: ~25% of 4.60h area)
      slide.addShape(pptx.ShapeType.roundRect, {
        x: rightX,
        y: 4.15,
        w: rightW,
        h: 1.20,
        rectRadius: 0.08,
        fill: { color: C.CARD_BG },
        line: { color: C.BORDER_INPUT, width: 1.2 },
      });

      slide.addText("Evidence / KPI", {
        x: rightX + 0.20,
        y: 4.23,
        w: rightW - 0.40,
        h: 0.25,
        fontSize: 10,
        fontFace: FONT_PRIMARY,
        bold: true,
        color: C.PRIMARY_INDIGO,
      });

      // Native editable text area - blank for meeting evidence notes
      slide.addText("", {
        x: rightX + 0.20,
        y: 4.50,
        w: rightW - 0.40,
        h: 0.75,
        fontSize: 10.5,
        fontFace: FONT_PRIMARY,
        color: C.TEXT_MAIN,
      });

      // 3. Follow-up / Next Action (Medium editable box: ~25% of 4.60h area)
      slide.addShape(pptx.ShapeType.roundRect, {
        x: rightX,
        y: 5.50,
        w: rightW,
        h: 1.20,
        rectRadius: 0.08,
        fill: { color: C.CARD_BG },
        line: { color: C.BORDER_INPUT, width: 1.2 },
      });

      slide.addText("Follow-up / Next Action", {
        x: rightX + 0.20,
        y: 5.58,
        w: rightW - 0.40,
        h: 0.25,
        fontSize: 10,
        fontFace: FONT_PRIMARY,
        bold: true,
        color: C.PRIMARY_INDIGO,
      });

      // Native editable text area - blank for next week action items
      slide.addText("", {
        x: rightX + 0.20,
        y: 5.85,
        w: rightW - 0.40,
        h: 0.75,
        fontSize: 10.5,
        fontFace: FONT_PRIMARY,
        color: C.TEXT_MAIN,
      });
    });
  }

  // ───────────────────────────────────────────────────────────────────────────
  // SLIDE — WEEKLY COMMENTARY
  // ───────────────────────────────────────────────────────────────────────────
  {
    const slide = pptx.addSlide();
    addSlideHeader(slide, "WEEKLY COMMENTARY", `Staff Self-Reflection & Next Week Planning · ${periodDisplay}`);

    const commCards = [
      {
        title: "ACHIEVEMENTS & WHAT WENT WELL",
        content: data.commentary.whatWentWell || data.commentary.whatHappened || "No specific achievements recorded for this period.",
        col: C.STATUS_DONE,
      },
      {
        title: "CHALLENGES / ISSUES & ROOT CAUSE",
        content: [
          data.commentary.whatWentWrong,
          data.commentary.whyItWentWrong ? `Root Cause: ${data.commentary.whyItWentWrong}` : null,
          data.commentary.rootCauseCategory ? `Category: ${data.commentary.rootCauseCategory}` : null,
        ].filter(Boolean).join("\n\n") || "No blockers or issues reported for this period.",
        col: C.STATUS_LATE,
      },
      {
        title: "SUPPORT NEEDED",
        content: data.commentary.supportNeeded || "No additional support requested at this time.",
        col: C.PRIMARY_INDIGO,
      },
      {
        title: "NEXT WEEK PRIORITIES & PLAN",
        content: data.commentary.nextWeekPlan || "Priorities to be aligned during weekly management meeting.",
        col: C.BRAND_BLUE,
      },
    ];

    const cardW = 5.76;
    const cardH = 2.6;
    const gapX = 0.21;
    const gapY = 0.25;
    const startX = 0.8;
    const startY = 1.35;

    commCards.forEach((c, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      slide.addShape(pptx.ShapeType.roundRect, {
        x,
        y,
        w: cardW,
        h: cardH,
        rectRadius: 0.1,
        fill: { color: C.CARD_BG },
        line: { color: C.BORDER_LIGHT, width: 1.2 },
      });

      slide.addShape(pptx.ShapeType.roundRect, {
        x: x + 0.15,
        y: y + 0.15,
        w: 0.1,
        h: 0.35,
        rectRadius: 0.05,
        fill: { color: c.col },
      });

      slide.addText(c.title, {
        x: x + 0.35,
        y: y + 0.15,
        w: cardW - 0.5,
        h: 0.35,
        fontSize: 10,
        fontFace: FONT_PRIMARY,
        bold: true,
        color: C.BRAND_NAVY,
      });

      slide.addText(c.content, {
        x: x + 0.25,
        y: y + 0.6,
        w: cardW - 0.5,
        h: cardH - 0.75,
        fontSize: 9.5,
        fontFace: FONT_PRIMARY,
        color: C.TEXT_MAIN,
      });
    });
  }

  // ───────────────────────────────────────────────────────────────────────────
  // SLIDE — FINAL MANAGEMENT REVIEW SLIDE
  // ───────────────────────────────────────────────────────────────────────────
  {
    const slide = pptx.addSlide();
    addSlideHeader(slide, "WEEKLY MANAGEMENT REVIEW", `Executive Meeting Sign-off & Action Items · ${periodDisplay}`);

    // Top Summary Strip
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.8,
      y: 1.2,
      w: 11.73,
      h: 0.8,
      rectRadius: 0.1,
      fill: { color: C.CARD_BG },
      line: { color: C.PRIMARY_INDIGO, width: 1.5 },
    });

    const snapItems = [
      { label: "Tasks Assigned", val: String(data.kpis.assignedTasks) },
      { label: "Completed", val: String(data.kpis.completedTasks) },
      { label: "Completion Rate", val: `${data.kpis.completionRate}%` },
      { label: "On-Time Rate", val: `${data.kpis.onTimeRate}%` },
      { label: "Deliverables", val: String(data.kpis.deliverablesTouched) },
      { label: "Time Logged", val: fmtMins(data.kpis.timeLoggedMinutes) },
    ];

    const snapW = 1.95;
    snapItems.forEach((s, idx) => {
      const x = 0.8 + idx * snapW;
      slide.addText(
        [
          { text: `${s.label}\n`, options: { fontSize: 8.5, bold: true, color: C.TEXT_MUTED } },
          { text: s.val, options: { fontSize: 13, bold: true, color: C.BRAND_NAVY } },
        ],
        {
          x,
          y: 1.28,
          w: snapW,
          h: 0.65,
          align: "center",
          fontFace: FONT_PRIMARY,
        }
      );
    });

    // 3 Large Editable Sections
    const secDefs = [
      { title: "MANAGER COMMENTS / FEEDBACK", y: 2.15, h: 1.5 },
      { title: "KEY RESULTS / MEETING DECISIONS", y: 3.8, h: 1.5 },
      { title: "FOLLOW-UP NEXT WEEK / ACTION ITEMS", y: 5.45, h: 1.55 },
    ];

    secDefs.forEach(sec => {
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.8,
        y: sec.y,
        w: 11.73,
        h: sec.h,
        rectRadius: 0.1,
        fill: { color: C.CARD_BG },
        line: { color: C.BORDER_INPUT, width: 1.2 },
      });

      slide.addText(sec.title, {
        x: 1.0,
        y: sec.y + 0.12,
        w: 11.33,
        h: 0.25,
        fontSize: 10,
        fontFace: FONT_PRIMARY,
        bold: true,
        color: C.PRIMARY_INDIGO,
      });

      // Native editable text area for meeting notes
      slide.addText("", {
        x: 1.0,
        y: sec.y + 0.4,
        w: 11.33,
        h: sec.h - 0.5,
        fontSize: 10.5,
        fontFace: FONT_PRIMARY,
        color: C.TEXT_MAIN,
      });
    });
  }

  return { pptx, fileName };
}

export async function generateWeeklyReportPptx(data: PptxWeeklyReportData): Promise<string> {
  const { pptx, fileName } = buildWeeklyReportPptx(data);
  await pptx.writeFile({ fileName });
  return fileName;
}

export async function generateWeeklyReportPptxBuffer(data: PptxWeeklyReportData): Promise<{ buffer: Buffer; fileName: string }> {
  const { pptx, fileName } = buildWeeklyReportPptx(data);
  const buffer = (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
  return { buffer, fileName };
}
