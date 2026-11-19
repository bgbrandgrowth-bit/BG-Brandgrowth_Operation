import ExcelJS from 'exceljs';
import type { DailyTaskExportItem, DailyTaskExportResponse } from './task-reports-api';

export interface ExportReportOptions {
  data: DailyTaskExportResponse['data'];
  activeFilters: {
    selectedUserName?: string | null;
    selectedUserCount?: number | null;
    teamName?: string | null;
    date_from?: string;
    date_to?: string;
    status?: string;
    priority?: string;
  };
}

/**
 * Clean and sanitize a string to make it safe for file names.
 */
function sanitizeFileNamePart(text: string): string {
  return text
    .trim()
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_');
}

/**
 * Generate a standardized, meaningful filename for the Daily To-Do report.
 */
export function generateDailyReportFileName(
  options: ExportReportOptions,
  extension: 'xlsx' | 'csv'
): string {
  const { data, activeFilters } = options;
  const todayStr = new Date().toISOString().split('T')[0];

  let employeePart = 'All_Employees';
  if (data.employee?.name) {
    employeePart = sanitizeFileNamePart(data.employee.name);
  } else if (activeFilters.selectedUserName) {
    employeePart = sanitizeFileNamePart(activeFilters.selectedUserName);
  } else if (data.selected_user_count && data.selected_user_count > 1) {
    employeePart = 'Selected_Employees';
  } else if (activeFilters.selectedUserCount && activeFilters.selectedUserCount > 1) {
    employeePart = 'Selected_Employees';
  }

  let datePart = todayStr;
  if (activeFilters.date_from && activeFilters.date_to) {
    datePart = `${activeFilters.date_from}_to_${activeFilters.date_to}`;
  } else if (activeFilters.date_from) {
    datePart = `from_${activeFilters.date_from}`;
  } else if (activeFilters.date_to) {
    datePart = `to_${activeFilters.date_to}`;
  }

  return `Daily_ToDo_Report_${employeePart}_${datePart}.${extension}`;
}

/**
 * Export Daily Tasks data into a beautifully formatted, professional Excel (.xlsx) file.
 */
export async function exportDailyTasksToExcel(options: ExportReportOptions): Promise<string> {
  const { data, activeFilters } = options;
  const tasks = data.tasks || [];

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Brand Growth Operations System';
  workbook.lastModifiedBy = 'Brand Growth Operations System';
  workbook.created = new Date();
  workbook.modified = new Date();

  // Primary Sheet
  const ws = workbook.addWorksheet('Daily To-Do Report', {
    views: [{ showGridLines: true, state: 'frozen', ySplit: 11 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  // Explicit Column Definitions
  ws.columns = [
    { key: 'no', width: 6 },               // Col A: No.
    { key: 'employee', width: 22 },         // Col B: Employee
    { key: 'department', width: 22 },       // Col C: Department / Team
    { key: 'task', width: 60 },             // Col D: Task / To-Do
    { key: 'task_type', width: 16 },        // Col E: Task Type
    { key: 'priority', width: 14 },         // Col F: Priority
    { key: 'status', width: 16 },           // Col G: Status
    { key: 'due_date', width: 16 },         // Col H: Due Date
    { key: 'completed_at', width: 18 },     // Col I: Completed Date
    { key: 'created_at', width: 16 },       // Col J: Created Date
    { key: 'assigned_by', width: 20 },      // Col K: Assigned By
    { key: 'task_id', width: 12 },          // Col L: Task ID
  ];

  // Borders definition
  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  };

  const cardBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'medium', color: { argb: 'FF94A3B8' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'medium', color: { argb: 'FF94A3B8' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  };

  // ── ROW 1 & 2: REPORT HEADER BANNER ─────────────────────────────────
  ws.mergeCells('A2:L2');
  const r2 = ws.getCell('A2');
  r2.value = 'BRAND GROWTH';
  r2.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF4338CA' } };
  r2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 18;

  ws.mergeCells('A3:L3');
  const r3 = ws.getCell('A3');
  r3.value = 'DAILY TO-DO REPORT';
  r3.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FF1E3A8A' } };
  r3.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(3).height = 28;

  // ── ROW 4 & 5: METADATA ──────────────────────────────────────────────
  let employeeDisplay = 'All Employees';
  if (data.employee?.name) {
    employeeDisplay = data.employee.name;
  } else if (activeFilters.selectedUserName) {
    employeeDisplay = activeFilters.selectedUserName;
  } else if (data.selected_user_count && data.selected_user_count > 1) {
    employeeDisplay = `${data.selected_user_count} Selected`;
  }

  const deptDisplay = data.employee?.department || activeFilters.teamName || 'All Departments';
  const exportDateDisplay = new Date().toISOString().split('T')[0];
  let dateRangeDisplay = 'All History';
  if (activeFilters.date_from && activeFilters.date_to) {
    dateRangeDisplay = `${activeFilters.date_from} → ${activeFilters.date_to}`;
  } else if (activeFilters.date_from) {
    dateRangeDisplay = `From ${activeFilters.date_from}`;
  } else if (activeFilters.date_to) {
    dateRangeDisplay = `Up to ${activeFilters.date_to}`;
  }

  // Row 4
  ws.getCell('A4').value = `Employee:`;
  ws.getCell('A4').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF64748B' } };
  ws.getCell('B4').value = employeeDisplay;
  ws.getCell('B4').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };

  ws.getCell('D4').value = `Department / Team:`;
  ws.getCell('D4').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF64748B' } };
  ws.getCell('E4').value = deptDisplay;
  ws.getCell('E4').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };

  // Row 5
  ws.getCell('A5').value = `Export Date:`;
  ws.getCell('A5').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF64748B' } };
  ws.getCell('B5').value = exportDateDisplay;
  ws.getCell('B5').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };

  ws.getCell('D5').value = `Date Range:`;
  ws.getCell('D5').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF64748B' } };
  ws.getCell('E5').value = dateRangeDisplay;
  ws.getCell('E5').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };

  ws.getRow(4).height = 18;
  ws.getRow(5).height = 18;

  // ── ROW 7 & 8: SUMMARY KPI SECTION ──────────────────────────────────
  const summary = data.summary || {
    total: tasks.length,
    completed: tasks.filter((t) => t.is_completed || t.status === 'completed').length,
    in_progress: tasks.filter((t) => t.status === 'in-progress').length,
    pending: tasks.filter((t) => t.status === 'pending').length,
    overdue: tasks.filter((t) => {
      if (!t.due_date) return false;
      return new Date(t.due_date) < new Date() && !t.is_completed;
    }).length,
    blocked: tasks.filter((t) => t.status === 'blocked').length,
  };

  const kpiItems = [
    { title: 'Total Tasks', value: summary.total, color: 'FF1E293B', bg: 'FFF1F5F9', colSpan: ['A', 'B'] },
    { title: 'Completed', value: summary.completed, color: 'FF15803D', bg: 'FFDCFCE7', colSpan: ['C', 'D'] },
    { title: 'In Progress', value: summary.in_progress, color: 'FF1D4ED8', bg: 'FFDBEAFE', colSpan: ['E', 'F'] },
    { title: 'Pending', value: summary.pending, color: 'FFB45309', bg: 'FFFEF3C7', colSpan: ['G', 'H'] },
    { title: 'Overdue', value: summary.overdue, color: 'FFDC2626', bg: 'FFFEE2E2', colSpan: ['I', 'J'] },
    { title: 'Blocked', value: summary.blocked, color: 'FF991B1B', bg: 'FFFEE2E2', colSpan: ['K', 'L'] },
  ];

  kpiItems.forEach((k) => {
    const [c1, c2] = k.colSpan;
    ws.mergeCells(`${c1}7:${c2}7`);
    ws.mergeCells(`${c1}8:${c2}8`);

    const headerCell = ws.getCell(`${c1}7`);
    headerCell.value = k.title.toUpperCase();
    headerCell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FF64748B' } };
    headerCell.alignment = { vertical: 'middle', horizontal: 'center' };
    headerCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: k.bg } };

    const valCell = ws.getCell(`${c1}8`);
    valCell.value = k.value;
    valCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: k.color } };
    valCell.alignment = { vertical: 'middle', horizontal: 'center' };
    valCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: k.bg } };

    [ws.getCell(`${c1}7`), ws.getCell(`${c2}7`), ws.getCell(`${c1}8`), ws.getCell(`${c2}8`)].forEach((cell) => {
      cell.border = cardBorder;
    });
  });

  ws.getRow(7).height = 18;
  ws.getRow(8).height = 24;

  // ── ROW 11: TABLE HEADERS ───────────────────────────────────────────
  const headerRowIndex = 11;
  const headers = [
    { text: 'No.', col: 'A', width: 6, align: 'center' },
    { text: 'Employee', col: 'B', width: 22, align: 'left' },
    { text: 'Department / Team', col: 'C', width: 22, align: 'left' },
    { text: 'Task / To-Do', col: 'D', width: 60, align: 'left' },
    { text: 'Task Type', col: 'E', width: 16, align: 'center' },
    { text: 'Priority', col: 'F', width: 14, align: 'center' },
    { text: 'Status', col: 'G', width: 16, align: 'center' },
    { text: 'Due Date', col: 'H', width: 16, align: 'center' },
    { text: 'Completed Date', col: 'I', width: 18, align: 'center' },
    { text: 'Created Date', col: 'J', width: 16, align: 'center' },
    { text: 'Assigned By', col: 'K', width: 20, align: 'left' },
    { text: 'Task ID', col: 'L', width: 12, align: 'center' },
  ];

  const headerRow = ws.getRow(headerRowIndex);
  headerRow.height = 28;

  headers.forEach((h, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = h.text;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E3A8A' }, // Deep Indigo / Navy
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: (h.align as 'center' | 'left' | 'right') || 'left',
    };
    cell.border = thinBorder;
  });

  // Enable AutoFilter on Table Header
  ws.autoFilter = {
    from: { row: headerRowIndex, column: 1 },
    to: { row: headerRowIndex, column: 12 },
  };

  // ── ROW 12+: DATA ROWS ──────────────────────────────────────────────
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  tasks.forEach((t: DailyTaskExportItem, index: number) => {
    const rowNum = headerRowIndex + 1 + index;
    const row = ws.getRow(rowNum);

    const isOverdue = t.due_date && new Date(t.due_date) < today && !t.is_completed;
    const formattedStatus = t.status ? t.status.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()) : 'Pending';
    const formattedPriority = t.priority ? t.priority.replace(/\b\w/g, (l) => l.toUpperCase()) : 'Medium';

    row.getCell(1).value = index + 1;
    row.getCell(2).value = t.user_name || 'Unknown';
    row.getCell(3).value = t.department || '—';
    row.getCell(4).value = t.title || 'Untitled Task';
    row.getCell(5).value = t.task_type || 'General';
    row.getCell(6).value = formattedPriority;
    row.getCell(7).value = isOverdue ? `${formattedStatus} (Overdue)` : formattedStatus;
    row.getCell(8).value = t.due_date || '—';
    row.getCell(9).value = t.completed_at || (t.is_completed ? 'Completed' : '—');
    row.getCell(10).value = t.created_at || '—';
    row.getCell(11).value = t.assigned_by_name || 'Self';
    row.getCell(12).value = t.task_code || `#${t.id}`;

    // Row styles & formatting
    const isEven = index % 2 === 1;
    const baseRowBg = isEven ? 'FFF8FAFC' : 'FFFFFFFF'; // Subtle alternating zebra striping

    for (let col = 1; col <= 12; col++) {
      const cell = row.getCell(col);
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
      cell.border = thinBorder;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: baseRowBg } };

      if (col === 1 || col === 5 || col === 8 || col === 9 || col === 10 || col === 12) {
        cell.alignment = { vertical: 'top', horizontal: 'center' };
      } else if (col === 4) {
        cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
      } else {
        cell.alignment = { vertical: 'top', horizontal: 'left' };
      }
    }

    // Status Cell Styling (Badge appearance)
    const statusCell = row.getCell(7);
    statusCell.alignment = { vertical: 'top', horizontal: 'center' };
    const statusLower = t.status.toLowerCase();
    if (statusLower === 'completed' || t.is_completed) {
      statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF15803D' } };
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
    } else if (isOverdue) {
      statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFDC2626' } };
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
    } else if (statusLower === 'in-progress' || statusLower === 'in_progress') {
      statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1D4ED8' } };
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
    } else if (statusLower === 'blocked') {
      statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB91C1C' } };
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
    } else if (statusLower === 'cancelled') {
      statusCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF6B7280' } };
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
    } else {
      statusCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF475569' } };
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    }

    // Priority Cell Styling
    const priorityCell = row.getCell(6);
    priorityCell.alignment = { vertical: 'top', horizontal: 'center' };
    const pLower = (t.priority || '').toLowerCase();
    if (pLower === 'urgent') {
      priorityCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF991B1B' } };
      priorityCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
    } else if (pLower === 'high') {
      priorityCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB91C1C' } };
      priorityCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFE4E6' } };
    } else if (pLower === 'medium') {
      priorityCell.font = { name: 'Calibri', size: 10, color: { argb: 'FFB45309' } };
      priorityCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
    } else {
      priorityCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF475569' } };
      priorityCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    }

    // Dynamic row height based on task title length
    const taskLength = (t.title || '').length;
    row.height = taskLength > 80 ? 38 : 22;
  });

  // Generate binary buffer & trigger download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = window.URL.createObjectURL(blob);
  const fileName = generateDailyReportFileName(options, 'xlsx');

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.URL.revokeObjectURL(url);

  return fileName;
}

/**
 * Export Daily Tasks data into a clean, UTF-8 encoded CSV with BOM.
 * Correctly escapes quotes, commas, and multiline values, and preserves Khmer/Chinese Unicode strings.
 */
export function exportDailyTasksToCSV(options: ExportReportOptions): string {
  const { data } = options;
  const tasks = data.tasks || [];

  const headers = [
    'No.',
    'Employee',
    'Department / Team',
    'Task / To-Do',
    'Task Type',
    'Priority',
    'Status',
    'Due Date',
    'Completed Date',
    'Created Date',
    'Assigned By',
    'Task ID',
  ];

  const escapeCSV = (val: any): string => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = tasks.map((t, idx) => {
    const formattedStatus = t.status ? t.status.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()) : 'Pending';
    const formattedPriority = t.priority ? t.priority.replace(/\b\w/g, (l) => l.toUpperCase()) : 'Medium';
    return [
      idx + 1,
      t.user_name || 'Unknown',
      t.department || '—',
      t.title || '',
      t.task_type || 'General',
      formattedPriority,
      formattedStatus,
      t.due_date || '—',
      t.completed_at || (t.is_completed ? 'Completed' : '—'),
      t.created_at || '—',
      t.assigned_by_name || 'Self',
      t.task_code || `#${t.id}`,
    ].map(escapeCSV);
  });

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');

  // Prepend UTF-8 BOM (\uFEFF) for Excel compatibility on Windows
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const fileName = generateDailyReportFileName(options, 'csv');

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.URL.revokeObjectURL(url);

  return fileName;
}
