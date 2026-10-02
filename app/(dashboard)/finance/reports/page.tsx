"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import {
  FileText, Plus, RefreshCw, Loader2, ChevronDown, ChevronRight,
  Lock, Sparkles, Edit2, CheckCircle2, X, Trash2,
  TrendingUp, TrendingDown, Minus, BarChart3, Building2,
  Target, AlertTriangle, Calendar, Shield, ClipboardList,
  FileSpreadsheet, Printer,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn, formatCurrency } from "@/lib/utils"
import { appConfirm, appAlert } from "@/lib/app-dialog"
import { financeApi, type MonthlyFinanceReport, type FinanceAction, type FinanceKpi, type IncomeRecord, type ExpenseRecord } from "@/lib/finance-api"

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
const COMPANY_NAME = "BG Operation"

const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"

function kpiColorScheme(kpi: FinanceKpi) {
  const n = `${kpi.kpi_name} ${kpi.kpi_key} ${kpi.section_key ?? ""}`.toLowerCase()
  if (/income|revenue|earned|received/.test(n))
    return { bg: "bg-emerald-50 dark:bg-emerald-950/30", text: "text-emerald-700 dark:text-emerald-300", border: "border-emerald-200 dark:border-emerald-800" }
  if (/expense|cost|spent/.test(n))
    return { bg: "bg-rose-50 dark:bg-rose-950/30", text: "text-rose-700 dark:text-rose-300", border: "border-rose-200 dark:border-rose-800" }
  if (/profit|net|margin/.test(n))
    return { bg: "bg-sky-50 dark:bg-sky-950/30", text: "text-sky-700 dark:text-sky-300", border: "border-sky-200 dark:border-sky-800" }
  if (/payable/.test(n))
    return { bg: "bg-amber-50 dark:bg-amber-950/30", text: "text-amber-700 dark:text-amber-300", border: "border-amber-200 dark:border-amber-800" }
  if (/receiv/.test(n))
    return { bg: "bg-blue-50 dark:bg-blue-950/30", text: "text-blue-700 dark:text-blue-300", border: "border-blue-200 dark:border-blue-800" }
  if (/staff|headcount|employee/.test(n))
    return { bg: "bg-violet-50 dark:bg-violet-950/30", text: "text-violet-700 dark:text-violet-300", border: "border-violet-200 dark:border-violet-800" }
  return { bg: "bg-slate-50 dark:bg-slate-900/30", text: "text-slate-700 dark:text-slate-300", border: "border-slate-200 dark:border-slate-700" }
}

function fmtKpiValue(value: string | null, unit: string | null): string {
  if (value === null || value === undefined || value === "") return "—"
  const n = Number(value)
  if (isNaN(n)) return value
  if (unit === "%" || unit?.includes("%")) return `${n.toFixed(1)}%`
  return formatCurrency(n)
}

const PRIORITY_CONFIG: Record<string, string> = {
  low:      "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/60 dark:text-slate-300",
  medium:   "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300",
  high:     "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300",
  critical: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300",
}

// ── Ledger helpers ────────────────────────────────────────────────────────────
function pad2L(n: number) { return String(n).padStart(2, "0") }
function monthRng(year: number, month: number) {
  const start = `${year}-${pad2L(month)}-01`
  const last = new Date(year, month, 0).getDate()
  return { start, end: `${year}-${pad2L(month)}-${pad2L(last)}` }
}

function buildExpGroups(expenses: ExpenseRecord[]) {
  const map = new Map<string, { name: string; isPayroll: boolean; items: ExpenseRecord[] }>()
  for (const e of expenses) {
    const name = e.category?.name ?? "Other"
    if (!map.has(name)) map.set(name, { name, isPayroll: /salary|payroll|wage/i.test(name), items: [] })
    map.get(name)!.items.push(e)
  }
  return Array.from(map.values()).sort((a, b) => {
    if (a.isPayroll && !b.isPayroll) return -1
    if (!a.isPayroll && b.isPayroll) return 1
    return a.name.localeCompare(b.name)
  })
}

// ── PDF Print Export ────────────────────────────────────────────────────────────
function printReportPDF(report: MonthlyFinanceReport, income: IncomeRecord[], expenses: ExpenseRecord[]) {
  const expGroups = buildExpGroups(expenses)
  const totalInc  = income.reduce((s, r) => s + Number(r.amount ?? 0), 0)
  const totalExp  = expenses.reduce((s, e) => s + Number(e.amount ?? 0), 0)
  const net       = totalInc - totalExp
  const isProfit  = net >= 0
  const mo        = MONTHS[report.month - 1]
  const f = (n: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 }).format(n)

  // ─ Section header: float-based (print-safe, no flex)
  const sHdr = (label: string, count: string, cls = "") =>
    `<div class="sec-hdr ${cls}"><span class="sh-left">${label}</span><span class="sh-right">${count}</span><div class="cf"></div></div>`

  // ─ Income rows
  const incRows = income.map((r, i) => `
    <tr class="${i % 2 === 1 ? "alt" : ""}">
      <td class="tc w32">${pad2L(i + 1)}</td>
      <td><strong>${r.service_name ?? r.income_type ?? ""}</strong>${r.client?.company_name ? `<br><span class="sub">${r.client.company_name}</span>` : ""}</td>
      <td>${r.invoice_number ?? "—"}</td>
      <td class="tr money">${f(Number(r.amount))}</td>
      <td class="tc">${r.payment_status ?? ""}</td>
    </tr>`).join("")

  // ─ Expense sections
  const expSections = expGroups.map(g => {
    const gt   = g.items.reduce((s, e) => s + Number(e.amount ?? 0), 0)
    const rows = g.items.map((e, i) => `
      <tr class="${i % 2 === 1 ? "alt" : ""}">
        <td class="tc w32">${pad2L(i + 1)}</td>
        ${g.isPayroll
          ? `<td>${e.department?.name ?? "—"}</td><td>${e.title}</td><td>${e.notes ?? "—"}</td>`
          : `<td>${e.title}</td><td>${e.vendor_name ?? "—"}</td><td>${e.notes ?? "—"}</td>`
        }
        <td class="tr money">${f(Number(e.amount))}</td>
      </tr>`).join("")
    const hdr = g.isPayroll
      ? `<col style="width:32px"><col style="width:18%"><col style="width:28%"><col><col style="width:22%">`
      : `<col style="width:32px"><col style="width:32%"><col style="width:22%"><col><col style="width:22%">`
    return `
      ${sHdr(g.name, `${g.items.length} item${g.items.length !== 1 ? "s" : ""}`, g.isPayroll ? "payroll" : "")}
      <table><colgroup>${hdr}</colgroup>
        <thead><tr>
          <th class="tc">#</th>
          ${g.isPayroll
            ? "<th>Department</th><th>Name / Title</th><th>Notes</th>"
            : "<th>Description</th><th>Vendor</th><th>Notes</th>"
          }
          <th class="tr">Amount (USD)</th>
        </tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr class="subtotal">
          <td colspan="4" class="tr"><strong>Subtotal — ${g.name}</strong></td>
          <td class="tr money"><strong>${f(gt)}</strong></td>
        </tr></tfoot>
      </table>`
  }).join("")

  const netColor  = isProfit ? "#065f46" : "#7c2d12"
  const netBg     = isProfit ? "#d1fae5" : "#fef3c7"
  const netBorder = isProfit ? "#059669" : "#d97706"

  const css = `
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap');
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Inter',Arial,Helvetica,sans-serif;color:#111;font-size:10.5pt;line-height:1.5;padding:24pt 32pt}
    h1,p,small{display:block}
    strong{font-weight:700}
    .cf{clear:both}

    /* ── Page header */
    .page-hdr{text-align:center;padding-bottom:12pt;border-bottom:2pt solid #1e3a5f;margin-bottom:18pt}
    .page-hdr h1{font-size:17pt;font-weight:700;color:#1e3a5f;margin-bottom:3pt}
    .page-hdr .subtitle{font-size:10pt;color:#444;margin-bottom:2pt}
    .page-hdr .meta{font-size:8.5pt;color:#666}

    /* ── Section headers (float-based for print safety) */
    .sec-hdr{background:#1e3a5f;color:#fff;padding:5pt 8pt;margin-top:10pt;margin-bottom:0;overflow:hidden}
    .sec-hdr.payroll{background:#1d4ed8}
    .sec-hdr.income-hdr{background:#047857}
    .sh-left{float:left;font-size:9pt;font-weight:700;text-transform:uppercase;letter-spacing:.07em}
    .sh-right{float:right;font-size:8.5pt;opacity:.8}

    /* ── Tables */
    table{width:100%;border-collapse:collapse;margin-bottom:10pt;font-size:9.5pt;table-layout:fixed}
    thead th{background:#eef1f7;color:#1e3a5f;padding:5pt 7pt;text-align:left;font-size:8.5pt;font-weight:700;text-transform:uppercase;letter-spacing:.05em;border-bottom:1.5pt solid #1e3a5f;border-top:none;white-space:nowrap}
    thead th.tr{text-align:right}
    thead th.tc{text-align:center}
    tbody td{padding:4.5pt 7pt;border-bottom:.75pt solid #e5e7eb;vertical-align:top;word-wrap:break-word}
    tbody tr.alt td{background:#f8fafc}
    tfoot td{padding:5pt 7pt;border-top:1.5pt solid #1e3a5f}
    .subtotal td{background:#f1f5f9;font-weight:700}
    .tc{text-align:center}
    .tr{text-align:right}
    .money{font-family:'Courier New',Courier,monospace;font-size:9pt;letter-spacing:.01em}
    .w32{width:28pt}
    .sub{font-size:8pt;color:#666}

    /* ── Summary table rows */
    .row-inc td{background:#ecfdf5}
    .row-exp td{background:#fff1f2}
    .row-net td{background:${netBg};font-weight:700;font-size:11pt;color:${netColor}}

    /* ── Grand total box (float-based for print safety) */
    .grand-box{margin-top:14pt;background:${netBg};border:1.5pt solid ${netBorder};padding:10pt 14pt;overflow:hidden;page-break-inside:avoid}
    .grand-left{float:left}
    .grand-lbl{font-size:8.5pt;font-weight:700;text-transform:uppercase;letter-spacing:.09em;color:${netColor}}
    .grand-sub{font-size:8pt;color:#555;margin-top:2pt}
    .grand-right{float:right;text-align:right}
    .grand-amt{font-size:18pt;font-weight:700;color:${netColor};font-family:'Courier New',Courier,monospace;line-height:1.2}

    .no-print{margin-top:18pt;text-align:center;padding-top:12pt;border-top:.75pt solid #ddd}
    @page{margin:1.5cm 2cm;size:A4 portrait}
    @media print{.no-print{display:none}body{padding:0}}
  `

  const html = `<!DOCTYPE html>
<html lang="en"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Finance Report — ${mo} ${report.year}</title>
  <style>${css}</style>
</head><body>

  <div class="page-hdr">
    <h1>${COMPANY_NAME}</h1>
    <p class="subtitle">Monthly Income &amp; Expense Report &mdash; ${mo} ${report.year}</p>
    <small class="meta">Currency: USD &nbsp;&middot;&nbsp; Generated: ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}${report.generated_by ? " &nbsp;&middot;&nbsp; Prepared by: " + report.generated_by.name : ""}</small>
  </div>

  ${sHdr("Summary", "")}
  <table>
    <colgroup><col style="width:28pt"><col style="width:28%"><col><col style="width:24%"></colgroup>
    <thead><tr><th class="tc">#</th><th>Description</th><th>Detail</th><th class="tr">Amount (USD)</th></tr></thead>
    <tbody>
      <tr class="row-inc"><td class="tc">1</td><td>Income</td><td>${income.length} record${income.length !== 1 ? "s" : ""}</td><td class="tr money">${f(totalInc)}</td></tr>
      <tr class="row-exp"><td class="tc">2</td><td>Total Expenses</td><td>${expGroups.map(g => g.name).join(", ") || "—"}</td><td class="tr money">(${f(totalExp)})</td></tr>
    </tbody>
    <tfoot><tr class="row-net">
      <td class="tc">3</td><td colspan="2"><strong>${isProfit ? "Net Profit" : "Net Loss"}</strong></td>
      <td class="tr money"><strong>${isProfit ? "" : "("}${f(Math.abs(net))}${isProfit ? "" : ")"}</strong></td>
    </tr></tfoot>
  </table>

  ${income.length > 0 ? `
  ${sHdr("Income", `${income.length} record${income.length !== 1 ? "s" : ""}`, "income-hdr")}
  <table>
    <colgroup><col style="width:28pt"><col><col style="width:18%"><col style="width:22%"><col style="width:14%"></colgroup>
    <thead><tr><th class="tc">#</th><th>Service / Project</th><th>Invoice #</th><th class="tr">Amount (USD)</th><th class="tc">Status</th></tr></thead>
    <tbody>${incRows}</tbody>
    <tfoot><tr class="subtotal">
      <td colspan="3" class="tr"><strong>Total Income</strong></td>
      <td class="tr money"><strong>${f(totalInc)}</strong></td>
      <td></td>
    </tr></tfoot>
  </table>` : ""}

  ${expSections}

  <div class="grand-box">
    <div class="grand-left">
      <div class="grand-lbl">${isProfit ? "Net Profit" : "Net Loss"} &nbsp;&middot;&nbsp; ${mo} ${report.year}</div>
      <div class="grand-sub">Income ${f(totalInc)} &minus; Expenses ${f(totalExp)}</div>
    </div>
    <div class="grand-right">
      <div class="grand-amt">${isProfit ? "" : "("}${f(Math.abs(net))}${isProfit ? "" : ")"}</div>
    </div>
    <div class="cf"></div>
  </div>

  <div class="no-print">
    <button onclick="window.print()" style="padding:8pt 22pt;background:#1e3a5f;color:#fff;border:none;border-radius:4pt;cursor:pointer;font-size:10pt;font-family:Inter,Arial,sans-serif;letter-spacing:.03em">
      &#128438;&nbsp; Print / Save as PDF
    </button>
  </div>

</body></html>`

  const w = window.open("", "_blank", "width=1000,height=760,scrollbars=yes")
  if (!w) return
  w.document.open()
  w.document.write(html)
  w.document.close()
}

// ── Excel Export ────────────────────────────────────────────────────────────
function exportReportExcel(report: MonthlyFinanceReport, income: IncomeRecord[], expenses: ExpenseRecord[]) {
  const expGroups = buildExpGroups(expenses)
  const totalInc  = income.reduce((s, r) => s + Number(r.amount ?? 0), 0)
  const totalExp  = expenses.reduce((s, e) => s + Number(e.amount ?? 0), 0)
  const net = totalInc - totalExp
  const isProfit = net >= 0
  const mo = MONTHS[report.month - 1]

  const th = (txt: string, right = false) =>
    `<td style="background:#1e3a5f;color:#fff;font-weight:700;padding:6px 10px;border:1px solid #1e3a5f;font-size:11px;${right ? "text-align:right" : ""}">${txt}</td>`
  const td = (txt: string, bold = false, right = false, bg = "") =>
    `<td style="padding:5px 10px;border:1px solid #d1d5db;font-size:11px;${bold ? "font-weight:700;" : ""}${right ? "text-align:right;font-variant-numeric:tabular-nums;" : ""}${bg ? `background:${bg};` : ""}">${txt}</td>`
  const hdr = (label: string, count: string, isPayroll = false) =>
    `<tr><td colspan="5" style="background:${isPayroll ? "#1d4ed8" : "#334155"};color:#fff;padding:7px 10px;font-weight:700;font-size:11px;text-transform:uppercase;border:1px solid #1e3a5f">${label}<span style="fontWeight:400;font-size:10px;margin-left:12px;opacity:.7">${count}</span></td></tr>`

  const incRows = income.map((r, i) => `<tr>
    ${td(pad2L(i + 1), false, true, i % 2 === 1 ? "#f8fafc" : "")}
    ${td((r.service_name ?? r.income_type ?? "") + (r.client?.company_name ? ` (${r.client.company_name})` : ""), false, false, i % 2 === 1 ? "#f8fafc" : "")}
    ${td(r.invoice_number ?? "", false, false, i % 2 === 1 ? "#f8fafc" : "")}
    ${td(Number(r.amount).toFixed(2), true, true, i % 2 === 1 ? "#f8fafc" : "")}
    ${td(r.payment_status, false, false, i % 2 === 1 ? "#f8fafc" : "")}
  </tr>`).join("")

  const expSections = expGroups.map(g => {
    const gt = g.items.reduce((s, e) => s + Number(e.amount ?? 0), 0)
    const rows = g.items.map((e, i) => `<tr>
      ${td(pad2L(i + 1), false, true, i % 2 === 1 ? "#f8fafc" : "")}
      ${g.isPayroll
        ? td(e.department?.name ?? "", false, false, i % 2 === 1 ? "#f8fafc" : "") + td(e.title, false, false, i % 2 === 1 ? "#f8fafc" : "") + td(e.notes ?? "", false, false, i % 2 === 1 ? "#f8fafc" : "")
        : td(e.title, false, false, i % 2 === 1 ? "#f8fafc" : "") + td(e.vendor_name ?? "", false, false, i % 2 === 1 ? "#f8fafc" : "") + td(e.notes ?? "", false, false, i % 2 === 1 ? "#f8fafc" : "")
      }
      ${td(Number(e.amount).toFixed(2), true, true, i % 2 === 1 ? "#f8fafc" : "")}
    </tr>`).join("")
    return `
      ${hdr(g.name, `${g.items.length} items`, g.isPayroll)}
      <tr>${th("#")}${g.isPayroll ? th("Department") + th("Name / Title") + th("Notes") : th("Description") + th("Vendor") + th("Notes")}${th("Amount (USD)", true)}</tr>
      ${rows}
      <tr>${td("", false, false, "#f1f5f9")}${td("Subtotal — " + g.name, true, true, "#f1f5f9")}${td("", false, false, "#f1f5f9")}${td("", false, false, "#f1f5f9")}${td(gt.toFixed(2), true, true, "#f1f5f9")}</tr>
      <tr><td colspan="5" style="padding:4px"></td></tr>`
  }).join("")

  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
<head><meta charset="UTF-8">
  <xml><x:ExcelWorkbook><x:ExcelWorksheets>
    <x:ExcelWorksheet><x:Name>Finance Report ${mo} ${report.year}</x:Name>
    <x:WorksheetOptions><x:Print><x:FitWidth/></x:Print></x:WorksheetOptions>
    </x:ExcelWorksheet>
  </x:ExcelWorksheets></x:ExcelWorkbook></xml>
</head>
<body style="font-family:Arial;font-size:11px">
<h2 style="color:#1e3a5f;font-size:16px;margin-bottom:4px">${COMPANY_NAME} — Monthly Finance Report — ${mo} ${report.year}</h2>
<p style="font-size:10px;color:#666;margin-bottom:16px">Currency: USD &nbsp;·&nbsp; Generated: ${new Date().toLocaleDateString("en-US")}${report.generated_by ? " &nbsp;·&nbsp; By: " + report.generated_by.name : ""}</p>

<h3 style="color:#1e3a5f;font-size:12px;margin-bottom:4px">Summary</h3>
<table style="width:100%;border-collapse:collapse;margin-bottom:16px">
  <thead><tr>${th("#")}${th("Description")}${th("Detail")}${th("Amount (USD)", true)}</tr></thead>
  <tbody>
    <tr>${td("1", false, true, "#ecfdf5")}${td("Income", true, false, "#ecfdf5")}${td(income.length + " records", false, false, "#ecfdf5")}${td(totalInc.toFixed(2), true, true, "#ecfdf5")}</tr>
    <tr>${td("2", false, true, "#fff1f2")}${td("Total Expenses", true, false, "#fff1f2")}${td(expGroups.map(g => g.name).join(", ") || "", false, false, "#fff1f2")}${td("(" + totalExp.toFixed(2) + ")", true, true, "#fff1f2")}</tr>
    <tr>${td("3", true, true, isProfit ? "#d1fae5" : "#fef3c7")}${td(isProfit ? "Net Profit" : "Net Loss", true, false, isProfit ? "#d1fae5" : "#fef3c7")}${td("", false, false, isProfit ? "#d1fae5" : "#fef3c7")}${td((isProfit ? "" : "(") + Math.abs(net).toFixed(2) + (isProfit ? "" : ")"), true, true, isProfit ? "#d1fae5" : "#fef3c7")}</tr>
  </tbody>
</table>

<h3 style="color:#047857;font-size:12px;margin-bottom:4px">Income Records</h3>
<table style="width:100%;border-collapse:collapse;margin-bottom:16px">
  <thead><tr>${th("#")}${th("Service / Project")}${th("Invoice #")}${th("Amount (USD)", true)}${th("Status")}</tr></thead>
  <tbody>${incRows}</tbody>
  <tfoot><tr>${td("", false, false, "#ecfdf5")}${td("Total Income", true, true, "#ecfdf5")}${td("", false, false, "#ecfdf5")}${td(totalInc.toFixed(2), true, true, "#ecfdf5")}${td("", false, false, "#ecfdf5")}</tr></tfoot>
</table>

<h3 style="color:#991b1b;font-size:12px;margin-bottom:4px">Expense Records</h3>
<table style="width:100%;border-collapse:collapse;margin-bottom:16px">${expSections}</table>

<table style="width:100%;border-collapse:collapse">
  <thead><tr><td colspan="2" style="background:${isProfit ? "#047857" : "#92400e"};color:#fff;padding:8px 12px;font-weight:700;font-size:12px;text-transform:uppercase;border:1px solid #1e3a5f">${isProfit ? "NET PROFIT" : "NET LOSS"} — ${mo.toUpperCase()} ${report.year}</td></tr></thead>
  <tbody>
    <tr>${td("Total Income", true, false, "#ecfdf5")}${td(totalInc.toFixed(2), true, true, "#ecfdf5")}</tr>
    <tr>${td("Total Expenses", true, false, "#fff1f2")}${td("(" + totalExp.toFixed(2) + ")", true, true, "#fff1f2")}</tr>
    <tr>${td(isProfit ? "Net Profit" : "Net Loss", true, false, isProfit ? "#d1fae5" : "#fef3c7")}${td((isProfit ? "" : "(") + Math.abs(net).toFixed(2) + (isProfit ? "" : ")"), true, true, isProfit ? "#d1fae5" : "#fef3c7")}</tr>
  </tbody>
</table>
</body></html>`

  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `Finance-${mo}-${report.year}-${COMPANY_NAME.replace(/\s+/g, "-")}.xls`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// ── Generate Modal ────────────────────────────────────────────────────────────
function GenerateModal({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: () => void }) {
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setError(null)
    try {
      const res = await financeApi.generateReport(month, year)
      if (res?.success) { onSave(); onClose() }
      else setError(res?.message ?? "Failed to generate")
    } finally { setSaving(false) }
  }

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Generate Monthly Report</DialogTitle>
          <DialogDescription>Compute a KPI snapshot from all finance data for the selected period.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit}>
          <div className="grid gap-4 py-2">
            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label>Month</Label>
                <Select value={String(month)} onValueChange={v => setMonth(Number(v))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MONTHS.map((m, i) => <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Year</Label>
                <Select value={String(year)} onValueChange={v => setYear(Number(v))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[2024,2025,2026].map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}Generate Report
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ── Report Detail Panel ───────────────────────────────────────────────────────
function ReportDetail({ report, onReload }: { report: MonthlyFinanceReport; onReload: () => void }) {
  // ─ Narrative state
  const [editNotes, setEditNotes] = useState(false)
  const [notes, setNotes] = useState({
    executive_summary: report.executive_summary ?? "",
    income_summary: report.income_summary ?? "",
    expense_summary: report.expense_summary ?? "",
    risk_notes: report.risk_notes ?? "",
    next_month_focus: report.next_month_focus ?? "",
  })
  const [saving, setSaving] = useState(false)
  const [newAction, setNewAction] = useState<any>(null)

  // ─ Ledger state
  const [ledgerLoading, setLedgerLoading] = useState(false)
  const [ledgerLoaded, setLedgerLoaded]   = useState(false)
  const [income, setIncome]               = useState<IncomeRecord[]>([])
  const [expenses, setExpenses]           = useState<ExpenseRecord[]>([])
  const [ledgerHasMore, setLedgerHasMore] = useState(false)
  const [exporting, setExporting]         = useState<"pdf" | "excel" | null>(null)
  const range = useMemo(() => monthRng(report.year, report.month), [report.year, report.month])

  const loadLedger = useCallback(async () => {
    setLedgerLoading(true)
    try {
      const [incRes, expRes] = await Promise.all([
        financeApi.getIncome({ date_from: range.start, date_to: range.end }),
        financeApi.getExpenses({ date_from: range.start, date_to: range.end }),
      ])
      const inc: IncomeRecord[] = incRes?.data?.data ?? []
      const exp: ExpenseRecord[] = expRes?.data?.data ?? []
      setIncome(inc); setExpenses(exp)
      setLedgerHasMore(
        inc.length < (incRes?.data?.total ?? inc.length) ||
        exp.length < (expRes?.data?.total ?? exp.length)
      )
      setLedgerLoaded(true)
      return { inc, exp }
    } finally { setLedgerLoading(false) }
  }, [range])

  const expGroups   = useMemo(() => buildExpGroups(expenses), [expenses])
  const totalIncome = useMemo(() => income.reduce((s, r)   => s + Number(r.amount ?? 0), 0), [income])
  const totalExp    = useMemo(() => expenses.reduce((s, e) => s + Number(e.amount ?? 0), 0), [expenses])
  const net = totalIncome - totalExp
  const isProfit = net >= 0
  const isFinal = report.status === "final"

  async function saveNotes() {
    setSaving(true)
    await financeApi.updateReport(report.id, notes)
    setSaving(false); setEditNotes(false); onReload()
  }

  async function finalizeReport() {
    if (!await appConfirm("Finalize this report? It cannot be edited afterwards.")) return
    const res = await financeApi.finalizeReport(report.id)
    if (res?.success) onReload()
    else await appAlert(res?.message ?? "Failed to finalize")
  }

  async function deleteAction(actionId: number) {
    if (!await appConfirm("Remove this action?")) return
    await financeApi.deleteAction(report.id, actionId)
    onReload()
  }

  async function saveAction() {
    if (!newAction?.title) return
    await financeApi.addAction(report.id, newAction)
    setNewAction(null); onReload()
  }

  async function handleExport(type: "pdf" | "excel") {
    setExporting(type)
    let inc = income
    let exp = expenses
    if (!ledgerLoaded) {
      const res = await loadLedger()
      if (res) { inc = res.inc; exp = res.exp }
    }
    if (type === "pdf") printReportPDF(report, inc, exp)
    else exportReportExcel(report, inc, exp)
    setExporting(null)
  }

  return (
    <div className="py-4 space-y-4">

      {/* ─── Action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/10 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          {report.generated_by && (
            <span className="flex items-center gap-1"><Building2 className="h-3 w-3" />Generated by {report.generated_by.name}</span>
          )}
          {report.approved_by && (
            <span className="flex items-center gap-1"><Shield className="h-3 w-3" />Finalized by {report.approved_by.name}</span>
          )}
          {report.approved_at && (
            <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{fmtDate(report.approved_at)}</span>
          )}
          <span className="hidden sm:flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300">
            Currency: USD
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs"
            disabled={!!exporting} onClick={() => handleExport("excel")}>
            {exporting === "excel"
              ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
              : <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            }Excel
          </Button>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs"
            disabled={!!exporting} onClick={() => handleExport("pdf")}>
            {exporting === "pdf"
              ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
              : <Printer className="h-3.5 w-3.5 text-blue-600" />
            }PDF
          </Button>
          {!isFinal && (
            <Button size="sm" variant="outline" onClick={finalizeReport}
              className="h-8 gap-1.5 text-xs border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
              <Lock className="h-3.5 w-3.5" />Finalize
            </Button>
          )}
        </div>
      </div>

      {/* ─── Tabs */}
      <Tabs defaultValue="ledger">
        <TabsList className="h-9 w-full justify-start gap-0.5 rounded-xl border bg-muted/20 p-1">
          <TabsTrigger value="ledger" className="h-7 rounded-lg text-xs gap-1.5">
            <ClipboardList className="h-3.5 w-3.5" />Ledger
          </TabsTrigger>
          {(report.kpis?.length ?? 0) > 0 && (
            <TabsTrigger value="kpi" className="h-7 rounded-lg text-xs gap-1.5">
              <BarChart3 className="h-3.5 w-3.5" />KPI Summary
            </TabsTrigger>
          )}
          <TabsTrigger value="narrative" className="h-7 rounded-lg text-xs gap-1.5">
            <FileText className="h-3.5 w-3.5" />Narrative
          </TabsTrigger>
          <TabsTrigger value="actions" className="h-7 rounded-lg text-xs gap-1.5">
            <Target className="h-3.5 w-3.5" />Actions
            {(report.actions?.length ?? 0) > 0 && (
              <span className="ml-0.5 inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                {report.actions!.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ── LEDGER TAB */}
        <TabsContent value="ledger" className="mt-4 space-y-4">
          {!ledgerLoaded && !ledgerLoading && (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/10 py-12">
              <ClipboardList className="h-9 w-9 text-muted-foreground/40" />
              <p className="text-sm font-medium">Load records for {MONTHS[report.month - 1]} {report.year}</p>
              <p className="text-xs text-muted-foreground">Fetches income &amp; expense records for this period</p>
              <Button size="sm" onClick={loadLedger} className="gap-1.5">
                <RefreshCw className="h-3.5 w-3.5" />Load Ledger Data
              </Button>
            </div>
          )}
          {ledgerLoading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
            </div>
          )}
          {ledgerLoaded && !ledgerLoading && (
            <div className="space-y-4">
              {ledgerHasMore && (
                <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-700 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
                  Showing first page only. See Income / Expenses pages for the full record.
                </div>
              )}

              {/* Summary */}
              <div className="overflow-hidden rounded-xl border">
                <div className="flex items-center justify-between bg-slate-700 px-4 py-2.5 dark:bg-slate-800">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white">
                    Summary · {MONTHS[report.month - 1]} {report.year}
                  </span>
                  <span className="text-[10px] font-medium text-white/60">Currency: USD</span>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/15">
                      <th className="w-10 px-4 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">#</th>
                      <th className="px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Description</th>
                      <th className="hidden px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground md:table-cell">Detail</th>
                      <th className="px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Amount (USD)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b">
                      <td className="px-4 py-3 text-center font-mono text-xs text-muted-foreground">1</td>
                      <td className="px-4 py-3 font-medium">Income</td>
                      <td className="hidden px-4 py-3 text-xs text-muted-foreground md:table-cell">
                        {income.map(r => r.service_name ?? r.income_type).filter(Boolean).slice(0, 3).join(", ") || "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {totalIncome > 0 ? formatCurrency(totalIncome) : "—"}
                      </td>
                    </tr>
                    <tr className="border-b">
                      <td className="px-4 py-3 text-center font-mono text-xs text-muted-foreground">2</td>
                      <td className="px-4 py-3 font-medium">Total Expenses</td>
                      <td className="hidden px-4 py-3 text-xs text-muted-foreground md:table-cell">
                        {expGroups.map(g => g.name).join(" + ") || "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-rose-700 dark:text-rose-400">
                        {totalExp > 0 ? `(${formatCurrency(totalExp)})` : "—"}
                      </td>
                    </tr>
                    <tr className={cn(isProfit ? "bg-emerald-50 dark:bg-emerald-950/20" : "bg-amber-50 dark:bg-amber-950/20")}>
                      <td className="px-4 py-3 text-center font-mono text-xs text-muted-foreground">3</td>
                      <td className="px-4 py-3 font-bold">{isProfit ? "Net Profit" : "Net Loss"}</td>
                      <td className="hidden px-4 py-3 md:table-cell" />
                      <td className={cn("px-4 py-3 text-right text-base font-bold tabular-nums",
                        isProfit ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"
                      )}>
                        {isProfit ? "" : "("}{formatCurrency(Math.abs(net))}{isProfit ? "" : ")"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Income */}
              {income.length > 0 && (
                <div className="overflow-hidden rounded-xl border">
                  <div className="flex items-center gap-2 bg-emerald-700 px-4 py-2.5 dark:bg-emerald-800">
                    <TrendingUp className="h-3.5 w-3.5 text-white" />
                    <span className="text-[11px] font-bold uppercase tracking-wider text-white">Income</span>
                    <span className="ml-auto text-[10px] text-white/60">{income.length} records</span>
                  </div>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/15">
                        <th className="w-10 px-4 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">#</th>
                        <th className="px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Service / Client</th>
                        <th className="hidden px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground md:table-cell">Invoice #</th>
                        <th className="hidden px-4 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground md:table-cell">Status</th>
                        <th className="px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Amount (USD)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {income.map((r, i) => (
                        <tr key={r.id} className={cn("border-b last:border-0 transition-colors hover:bg-muted/10", i % 2 === 1 && "bg-muted/5")}>
                          <td className="px-4 py-2.5 text-center font-mono text-[11px] text-muted-foreground">{pad2L(i + 1)}</td>
                          <td className="px-4 py-2.5">
                            <p className="font-medium">{r.service_name ?? r.income_type}</p>
                            {r.client?.company_name && <p className="text-[10px] text-muted-foreground">{r.client.company_name}</p>}
                          </td>
                          <td className="hidden px-4 py-2.5 text-xs text-muted-foreground md:table-cell">{r.invoice_number ?? "—"}</td>
                          <td className="hidden px-4 py-2.5 text-center md:table-cell">
                            <Badge variant="outline" className="text-[10px] capitalize">{r.payment_status}</Badge>
                          </td>
                          <td className="px-4 py-2.5 text-right font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                            {formatCurrency(Number(r.amount))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t bg-emerald-50/60 dark:bg-emerald-950/20">
                        <td colSpan={4} className="px-4 py-2.5 text-right text-xs font-semibold text-emerald-700 dark:text-emerald-400">Total Income (USD)</td>
                        <td className="px-4 py-2.5 text-right font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{formatCurrency(totalIncome)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}

              {/* Expense categories */}
              {expGroups.map(group => {
                const groupTotal = group.items.reduce((s, e) => s + Number(e.amount ?? 0), 0)
                return (
                  <div key={group.name} className="overflow-hidden rounded-xl border">
                    <div className={cn("flex items-center gap-2 px-4 py-2.5", group.isPayroll ? "bg-blue-700 dark:bg-blue-800" : "bg-slate-700 dark:bg-slate-800")}>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-white">{group.name}</span>
                      <span className="ml-auto text-[10px] text-white/70">{group.items.length} item{group.items.length !== 1 ? "s" : ""}</span>
                    </div>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/15">
                          <th className="w-10 px-4 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">#</th>
                          {group.isPayroll ? (
                            <>
                              <th className="px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Department</th>
                              <th className="px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Name / Title</th>
                              <th className="hidden px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground md:table-cell">Notes</th>
                            </>
                          ) : (
                            <>
                              <th className="px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Description</th>
                              <th className="hidden px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground md:table-cell">Vendor</th>
                              <th className="hidden px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground md:table-cell">Notes</th>
                            </>
                          )}
                          <th className="px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Amount (USD)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.items.map((e, i) => (
                          <tr key={e.id} className={cn("border-b last:border-0 transition-colors hover:bg-muted/10", i % 2 === 1 && "bg-muted/5")}>
                            <td className="px-4 py-2.5 text-center font-mono text-[11px] text-muted-foreground">{pad2L(i + 1)}</td>
                            {group.isPayroll ? (
                              <>
                                <td className="px-4 py-2.5 text-xs text-muted-foreground">{e.department?.name ?? "—"}</td>
                                <td className="px-4 py-2.5 font-medium">{e.title}</td>
                                <td className="hidden px-4 py-2.5 text-xs text-muted-foreground md:table-cell">{e.notes ?? "—"}</td>
                              </>
                            ) : (
                              <>
                                <td className="px-4 py-2.5 font-medium">{e.title}</td>
                                <td className="hidden px-4 py-2.5 text-xs text-muted-foreground md:table-cell">{e.vendor_name ?? "—"}</td>
                                <td className="hidden px-4 py-2.5 text-xs text-muted-foreground md:table-cell">{e.notes ?? "—"}</td>
                              </>
                            )}
                            <td className="px-4 py-2.5 text-right font-bold tabular-nums text-rose-700 dark:text-rose-400">
                              {formatCurrency(Number(e.amount))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t bg-muted/10">
                          <td colSpan={4} className="px-4 py-2.5 text-right text-xs font-semibold text-muted-foreground">Subtotal {group.name} (USD)</td>
                          <td className="px-4 py-2.5 text-right font-bold tabular-nums text-rose-700 dark:text-rose-400">{formatCurrency(groupTotal)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )
              })}

              {/* Grand total */}
              {(totalIncome > 0 || totalExp > 0) && (
                <div className={cn(
                  "flex items-center justify-between rounded-xl border px-5 py-4",
                  isProfit
                    ? "border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/20"
                    : "border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/20"
                )}>
                  <div>
                    <p className={cn("text-[10px] font-semibold uppercase tracking-[0.14em]",
                      isProfit ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"
                    )}>
                      {isProfit ? "Net Profit" : "Net Loss"} · {MONTHS[report.month - 1]} {report.year} · USD
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Income {formatCurrency(totalIncome)} &minus; Expenses {formatCurrency(totalExp)}
                    </p>
                  </div>
                  <p className={cn("text-2xl font-bold tabular-nums",
                    isProfit ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"
                  )}>
                    {isProfit ? "" : "("}{formatCurrency(Math.abs(net))}{isProfit ? "" : ")"}
                  </p>
                </div>
              )}

              {income.length === 0 && expenses.length === 0 && (
                <div className="rounded-xl border border-dashed bg-muted/20 px-5 py-8 text-center">
                  <p className="text-sm italic text-muted-foreground">No income or expense records found for this period.</p>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        {/* ── KPI TAB */}
        {(report.kpis?.length ?? 0) > 0 && (
          <TabsContent value="kpi" className="mt-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
              {report.kpis!.map(k => {
                const scheme = kpiColorScheme(k)
                const delta = k.delta_value != null ? Number(k.delta_value) : null
                const isUp = delta !== null && delta > 0
                const isDown = delta !== null && delta < 0
                return (
                  <div key={k.id} className={cn("rounded-xl border p-4 space-y-2", scheme.bg, scheme.border)}>
                    <p className={cn("text-[10px] font-semibold uppercase tracking-[0.14em] leading-tight", scheme.text)}>{k.kpi_name}</p>
                    <p className={cn("text-2xl font-bold tabular-nums leading-none", scheme.text)}>{fmtKpiValue(k.value, k.unit)}</p>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {k.previous_value && (
                        <span className="text-[10px] text-muted-foreground">vs {fmtKpiValue(k.previous_value, k.unit)}</span>
                      )}
                      {delta !== null && (
                        <span className={cn(
                          "ml-auto flex items-center gap-0.5 text-[10px] font-semibold",
                          isUp ? "text-emerald-600" : isDown ? "text-red-500" : "text-muted-foreground"
                        )}>
                          {isUp ? <TrendingUp className="h-3 w-3" /> : isDown ? <TrendingDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                          {Math.abs(delta).toFixed(1)}{k.unit?.includes("%") ? "%" : ""}
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </TabsContent>
        )}

        {/* ── NARRATIVE TAB */}
        <TabsContent value="narrative" className="mt-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Executive Narrative</span>
            {!isFinal && (
              <Button variant="outline" size="sm" className="h-7 gap-1.5 text-xs" onClick={() => setEditNotes(!editNotes)}>
                {editNotes ? <><X className="h-3 w-3" />Cancel</> : <><Edit2 className="h-3 w-3" />Edit Notes</>}
              </Button>
            )}
          </div>
          {editNotes ? (
            <div className="rounded-xl border bg-card p-4 space-y-4">
              {(["executive_summary","income_summary","expense_summary","risk_notes","next_month_focus"] as const).map(key => (
                <div key={key} className="grid gap-1.5">
                  <Label className="text-xs font-semibold capitalize text-muted-foreground">{key.replace(/_/g, " ")}</Label>
                  <Textarea value={notes[key]} onChange={e => setNotes(n => ({ ...n, [key]: e.target.value }))} rows={2} className="resize-none" />
                </div>
              ))}
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setEditNotes(false)}>Cancel</Button>
                <Button size="sm" disabled={saving} onClick={saveNotes}>
                  {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}Save Notes
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 xl:grid-cols-2">
              <div className="xl:col-span-2 rounded-xl border bg-card p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground mb-2">Executive Summary</p>
                <p className="text-sm leading-relaxed">
                  {notes.executive_summary || <span className="italic text-muted-foreground">No executive summary. Click <strong>Edit Notes</strong> to add one.</span>}
                </p>
              </div>
              {notes.income_summary && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-800 dark:bg-emerald-950/20">
                  <div className="mb-2 flex items-center gap-1.5"><TrendingUp className="h-3.5 w-3.5 text-emerald-600" /><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-400">Income Summary</p></div>
                  <p className="text-sm leading-relaxed">{notes.income_summary}</p>
                </div>
              )}
              {notes.expense_summary && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4 dark:border-rose-800 dark:bg-rose-950/20">
                  <div className="mb-2 flex items-center gap-1.5"><TrendingDown className="h-3.5 w-3.5 text-rose-600" /><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-rose-700 dark:text-rose-400">Expense Summary</p></div>
                  <p className="text-sm leading-relaxed">{notes.expense_summary}</p>
                </div>
              )}
              {notes.risk_notes && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-800 dark:bg-amber-950/20">
                  <div className="mb-2 flex items-center gap-1.5"><AlertTriangle className="h-3.5 w-3.5 text-amber-600" /><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-400">Risk Notes</p></div>
                  <p className="text-sm leading-relaxed">{notes.risk_notes}</p>
                </div>
              )}
              {notes.next_month_focus && (
                <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4 dark:border-sky-800 dark:bg-sky-950/20">
                  <div className="mb-2 flex items-center gap-1.5"><Target className="h-3.5 w-3.5 text-sky-600" /><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-sky-700 dark:text-sky-400">Next Month Focus</p></div>
                  <p className="text-sm leading-relaxed">{notes.next_month_focus}</p>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        {/* ── ACTIONS TAB */}
        <TabsContent value="actions" className="mt-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Action Items</span>
            {!isFinal && (
              <Button variant="outline" size="sm" className="h-7 gap-1.5 text-xs"
                onClick={() => setNewAction({ title: "", priority: "medium", status: "open" })}>
                <Plus className="h-3 w-3" />Add Action
              </Button>
            )}
          </div>
          {newAction && (
            <div className="mb-3 rounded-xl border bg-card p-4 space-y-3">
              <Input placeholder="Action title *" value={newAction.title}
                onChange={e => setNewAction((a: any) => ({ ...a, title: e.target.value }))} />
              <div className="grid grid-cols-2 gap-3">
                <Select value={newAction.priority} onValueChange={v => setNewAction((a: any) => ({ ...a, priority: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["low","medium","high","critical"].map(p => <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>)}</SelectContent>
                </Select>
                <Input type="date" value={newAction.due_date ?? ""}
                  onChange={e => setNewAction((a: any) => ({ ...a, due_date: e.target.value }))} />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setNewAction(null)}>Cancel</Button>
                <Button size="sm" onClick={saveAction}>Save Action</Button>
              </div>
            </div>
          )}
          {!report.actions?.length && !newAction ? (
            <div className="rounded-xl border border-dashed bg-muted/20 px-5 py-8 text-center">
              <p className="text-sm italic text-muted-foreground">No action items recorded for this period.</p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/15">
                    <th className="px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Action</th>
                    <th className="hidden px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground md:table-cell">Due Date</th>
                    <th className="px-4 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Priority</th>
                    <th className="px-4 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Status</th>
                    {!isFinal && <th className="w-10 px-4 py-2.5" />}
                  </tr>
                </thead>
                <tbody>
                  {report.actions?.map((a, idx) => (
                    <tr key={a.id} className={cn("border-b last:border-0 transition-colors hover:bg-muted/10", idx % 2 === 1 && "bg-muted/5")}>
                      <td className="px-4 py-3">
                        <p className="font-medium">{a.title}</p>
                        {a.description && <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{a.description}</p>}
                      </td>
                      <td className="hidden px-4 py-3 text-xs text-muted-foreground md:table-cell">
                        {a.due_date ? <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{fmtDate(a.due_date)}</span> : "—"}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant="outline" className={cn("text-[10px] capitalize", PRIORITY_CONFIG[a.priority])}>{a.priority}</Badge>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant="outline" className={cn("text-[10px] capitalize",
                          a.status === "done"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400"
                            : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400"
                        )}>
                          {a.status === "done" && <CheckCircle2 className="mr-0.5 inline-block h-2.5 w-2.5" />}
                          {a.status}
                        </Badge>
                      </td>
                      {!isFinal && (
                        <td className="px-4 py-3 text-right">
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => deleteAction(a.id!)}>
                            <Trash2 className="h-3 w-3 text-red-400" />
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

      </Tabs>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function MonthlyReportsPage() {
  const now = new Date()
  const [reports, setReports] = useState<MonthlyFinanceReport[]>([])
  const [detailMap, setDetailMap] = useState<Record<number, MonthlyFinanceReport>>({})
  const [expanded, setExpanded] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filterMonth, setFilterMonth] = useState<string>("all")
  const [filterYear, setFilterYear] = useState<number>(now.getFullYear())
  const [showGenerate, setShowGenerate] = useState(false)
  const [loadingDetail, setLoadingDetail] = useState<number | null>(null)

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      const monthOk = filterMonth === "all" || r.month === Number(filterMonth)
      const yearOk = r.year === filterYear
      return monthOk && yearOk
    })
  }, [filterMonth, filterYear, reports])

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await financeApi.getMonthlyReports()
      if (res?.success) setReports(res.data ?? [])
      else setError(res?.message ?? "Failed to load")
    } catch { setError("Failed to load") }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  async function toggleExpand(id: number) {
    if (expanded === id) { setExpanded(null); return }
    setExpanded(id)
    if (!detailMap[id]) {
      setLoadingDetail(id)
      const res = await financeApi.getReport(id)
      if (res?.success) setDetailMap(m => ({ ...m, [id]: res.data }))
      setLoadingDetail(null)
    }
  }

  async function reloadDetail(id: number) {
    const res = await financeApi.getReport(id)
    if (res?.success) setDetailMap(m => ({ ...m, [id]: res.data }))
  }

  const countFinal = filteredReports.filter(r => r.status === "final").length
  const countDraft = filteredReports.filter(r => r.status === "draft").length
  const countReview = filteredReports.filter(r => r.status === "review").length

  const STATUS_BADGE: Record<string, string> = {
    draft:  "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/60 dark:text-slate-300",
    review: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300",
    final:  "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400",
  }

  const STATUS_BAR: Record<string, string> = {
    draft:  "bg-slate-300 dark:bg-slate-600",
    review: "bg-amber-400",
    final:  "bg-emerald-500",
  }

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div>
          <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Executive Finance Reports</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">Monthly KPI snapshots &amp; management-ready summaries</p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button variant="outline" size="sm" onClick={load} disabled={loading} className="h-7 px-2.5 text-xs gap-1.5">
            <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />Refresh
          </Button>
          <Button size="sm" onClick={() => setShowGenerate(true)} className="h-7 px-2.5 text-xs gap-1.5">
            <Sparkles className="h-3 w-3" />Generate Report
          </Button>
        </div>
      </div>

      <div className="space-y-3">

          {/* Error */}
          {error && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 flex items-center justify-between">
              <span className="text-sm text-destructive">{error}</span>
              <Button variant="ghost" size="sm" onClick={load}>Retry</Button>
            </div>
          )}

          {/* ─── Filter + Stats strip ──────────────────────────────────── */}
          <div className="flex flex-wrap items-center gap-3">
            <Select value={filterMonth} onValueChange={setFilterMonth}>
              <SelectTrigger className="h-9 w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Months</SelectItem>
                {MONTHS.map((m, i) => <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input
              type="number" min={2020} max={2100}
              className="h-9 w-24"
              value={filterYear}
              onChange={e => setFilterYear(Number(e.target.value || now.getFullYear()))}
            />
            <div className="ml-auto flex items-center gap-2">
              <div className="rounded-lg border bg-card px-3 py-1.5 text-center min-w-[52px]">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Total</p>
                <p className="text-sm font-bold tabular-nums">{filteredReports.length}</p>
              </div>
              {countFinal > 0 && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-center min-w-[52px] dark:border-emerald-800 dark:bg-emerald-950/30">
                  <p className="text-[10px] uppercase tracking-wide text-emerald-600 dark:text-emerald-400">Final</p>
                  <p className="text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{countFinal}</p>
                </div>
              )}
              {countReview > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-center min-w-[52px] dark:border-amber-800 dark:bg-amber-950/30">
                  <p className="text-[10px] uppercase tracking-wide text-amber-600 dark:text-amber-400">Review</p>
                  <p className="text-sm font-bold tabular-nums text-amber-700 dark:text-amber-300">{countReview}</p>
                </div>
              )}
              {countDraft > 0 && (
                <div className="rounded-lg border bg-muted/30 px-3 py-1.5 text-center min-w-[52px]">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Draft</p>
                  <p className="text-sm font-bold tabular-nums text-muted-foreground">{countDraft}</p>
                </div>
              )}
            </div>
          </div>

          {/* Loading */}
          {loading && (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          )}

          {/* Empty state */}
          {!loading && filteredReports.length === 0 && !error && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card py-16 gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/50">
                <FileText className="h-7 w-7 text-muted-foreground" />
              </div>
              <div className="text-center">
                <p className="font-semibold">No reports found for selected period</p>
                <p className="text-xs text-muted-foreground mt-1">Generate a monthly report to build your executive record.</p>
              </div>
              <Button size="sm" onClick={() => setShowGenerate(true)} className="gap-1.5">
                <Sparkles className="h-4 w-4" />Generate First Report
              </Button>
            </div>
          )}

          {/* ─── Report List ────────────────────────────────────────────── */}
          {!loading && filteredReports.length > 0 && (
            <div className="space-y-3">
              {filteredReports.map(r => (
                <div key={r.id} className="overflow-hidden rounded-2xl border bg-card shadow-sm">

                  {/* Collapsed row */}
                  <div
                    className="flex cursor-pointer items-center gap-4 px-5 py-4 transition-colors hover:bg-muted/20"
                    onClick={() => toggleExpand(r.id)}
                  >
                    {/* Status bar */}
                    <div className={cn("h-12 w-1 flex-shrink-0 rounded-full", STATUS_BAR[r.status] ?? STATUS_BAR.draft)} />

                    {/* Month tile */}
                    <div className="flex h-12 w-14 flex-shrink-0 flex-col items-center justify-center rounded-xl border bg-muted/20">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                        {MONTHS[r.month - 1]}
                      </span>
                      <span className="text-base font-bold leading-tight">{r.year}</span>
                    </div>

                    {/* Title + meta */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold leading-tight">
                          {r.title ?? `${MONTHS[r.month - 1]} ${r.year} Finance Report`}
                        </p>
                        <Badge variant="outline" className={cn("text-[10px] capitalize", STATUS_BADGE[r.status] ?? STATUS_BADGE.draft)}>
                          {r.status}
                        </Badge>
                        {r.status === "final" && <Lock className="h-3 w-3 text-emerald-500" />}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Generated {fmtDate(r.generated_at)}
                        {r.approved_at && ` · Finalized ${fmtDate(r.approved_at)}`}
                        {r.generated_by && ` · by ${r.generated_by.name}`}
                      </p>
                    </div>

                    {/* Chevron */}
                    <div className="flex flex-shrink-0 items-center gap-2">
                      {loadingDetail === r.id && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                      {expanded === r.id
                        ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        : <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      }
                    </div>
                  </div>

                  {/* Expanded detail */}
                  {expanded === r.id && (
                    loadingDetail === r.id ? (
                      <div className="flex items-center justify-center border-t py-10">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : detailMap[r.id] ? (
                      <div className="border-t bg-muted/5 px-5 pb-2">
                        <ReportDetail report={detailMap[r.id]} onReload={() => reloadDetail(r.id)} />
                      </div>
                    ) : null
                  )}
                </div>
              ))}
            </div>
          )}

        </div>

      <GenerateModal open={showGenerate} onClose={() => setShowGenerate(false)} onSave={load} />
    </div>
  )
}
