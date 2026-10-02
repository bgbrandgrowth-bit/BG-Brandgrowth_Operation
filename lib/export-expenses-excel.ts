import ExcelJS from "exceljs"
import { formatCurrency } from "@/lib/utils"
import type { ExpenseRecord } from "@/lib/finance-api"
import {
  checkIsPayrollGroup,
  getSortedPayrollDepartments,
  type PayrollDeptSortMode,
  type PayrollStaffSortMode,
} from "@/lib/expenses-payroll-sort"

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
const COMPANY_NAME = "Brand Growth Digital Marketing"
const REPORT_DEPARTMENT = "Finance Division"
const to2 = (n: number) => String(n).padStart(2, "0")
const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"

export interface ExportExpensesExcelParams {
  filterMonth: string
  filterYear: number
  records: ExpenseRecord[]
  grandTotal: number
  reportRows: Array<{
    id: number
    date?: string | null
    title?: string
    positionOrService?: string
    vendor?: string
    paymentMethod?: string
    approval?: string
    paid?: string
    amount?: number
    total?: number
    [key: string]: any
  }>
  categoryGroups: Array<{
    name: string
    items: ExpenseRecord[]
    total: number
  }>
  payrollDeptSort: PayrollDeptSortMode
  payrollSortMode: PayrollStaffSortMode
  customPayrollDeptOrder?: string[]
  customPayrollStaffOrder?: Record<string, number[]>
}

export async function exportExpensesExcel({
  filterMonth,
  filterYear,
  records,
  grandTotal,
  reportRows,
  categoryGroups,
  payrollDeptSort,
  payrollSortMode,
  customPayrollDeptOrder = [],
  customPayrollStaffOrder = {},
}: ExportExpensesExcelParams) {
  try {
    const monthTitle = filterMonth === "all" ? `All Months ${filterYear}` : `${MONTHS[Number(filterMonth) - 1]} ${filterYear}`
    const monthTag   = filterMonth === "all" ? "all-months" : `${filterYear}-${to2(Number(filterMonth))}`
    const now        = new Date().toLocaleString()
    const rlu        = new Map(reportRows.map(r => [r.id, r]))

    const approvedTotal = records.filter(r => r.approval_status === "approved").reduce((s, r) => s + Number(r.amount || 0), 0)
    const pendingTotal  = records.filter(r => r.approval_status === "pending").reduce((s, r) => s + Number(r.amount || 0), 0)

    const workbook = new ExcelJS.Workbook()
    workbook.creator = COMPANY_NAME
    workbook.created = new Date()

    const ws = workbook.addWorksheet("Expense Ledger", {
      views: [{ showGridLines: true }]
    })

    ws.columns = [
      { key: "colA", width: 14 }, // Date
      { key: "colB", width: 26 }, // Title / Staff
      { key: "colC", width: 24 }, // Description / Position
      { key: "colD", width: 20 }, // Vendor / Department
      { key: "colE", width: 18 }, // Method / Remark
      { key: "colF", width: 16 }, // Amount
      { key: "colG", width: 15 }, // Approval
      { key: "colH", width: 15 }, // Paid
      { key: "colI", width: 16 }, // Record No
    ]

    const thinBorder: Partial<ExcelJS.Borders> = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    }

    // Title Banner
    const titleRow = ws.addRow([`EXPENSE REPORT — ${monthTitle.toUpperCase()}`])
    ws.mergeCells(`A${titleRow.number}:I${titleRow.number}`)
    titleRow.height = 36
    titleRow.getCell(1).font = { name: "Calibri", size: 16, bold: true, color: { argb: "FFFFFFFF" } }
    titleRow.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E1B4B" } }
    titleRow.getCell(1).alignment = { vertical: "middle", horizontal: "center" }

    ws.addRow([]) // blank space

    // Metadata Block
    const metaRows = [
      ["Company Name", COMPANY_NAME],
      ["Department", REPORT_DEPARTMENT],
      ["Report Period", monthTitle],
      ["Exported At", now],
    ]
    metaRows.forEach(([lbl, val]) => {
      const r = ws.addRow([lbl, val])
      r.height = 20
      r.getCell(1).font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF475569" } }
      r.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } }
      r.getCell(1).border = thinBorder
      r.getCell(2).font = { name: "Calibri", size: 10, bold: false, color: { argb: "FF0F172A" } }
      r.getCell(2).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } }
      r.getCell(2).border = thinBorder
      ws.mergeCells(`B${r.number}:I${r.number}`)
    })

    ws.addRow([]) // space

    // KPI Section
    const kpiSec = ws.addRow(["KEY PERFORMANCE INDICATORS"])
    ws.mergeCells(`A${kpiSec.number}:I${kpiSec.number}`)
    kpiSec.height = 24
    kpiSec.getCell(1).font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF312E81" } }
    kpiSec.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF2FF" } }
    kpiSec.getCell(1).alignment = { vertical: "middle", horizontal: "left" }

    const kpiHead = ws.addRow(["Categories", "Records", "Total Expense", "Approved", "Pending"])
    kpiHead.height = 20
    for (let c = 1; c <= 5; c++) {
      const cell = kpiHead.getCell(c)
      cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FF475569" } }
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } }
      cell.alignment = { vertical: "middle", horizontal: "center" }
      cell.border = thinBorder
    }

    const kpiVals = ws.addRow([categoryGroups.length, records.length, grandTotal, approvedTotal, pendingTotal])
    kpiVals.height = 28
    for (let c = 1; c <= 5; c++) {
      const cell = kpiVals.getCell(c)
      cell.font = { name: "Calibri", size: 13, bold: true, color: c === 3 ? { argb: "FFDC2626" } : c === 4 ? { argb: "FF16A34A" } : c === 5 ? { argb: "FFD97706" } : { argb: "FF0F172A" } }
      cell.alignment = { vertical: "middle", horizontal: "center" }
      cell.border = thinBorder
      if (c >= 3) cell.numFmt = "$#,##0.00"
    }

    ws.addRow([]) // space

    // Breakdown Section
    const bdSec = ws.addRow(["BREAKDOWN BY CATEGORY"])
    ws.mergeCells(`A${bdSec.number}:I${bdSec.number}`)
    bdSec.height = 24
    bdSec.getCell(1).font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF312E81" } }
    bdSec.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF2FF" } }
    bdSec.getCell(1).alignment = { vertical: "middle", horizontal: "left" }

    const bdHead = ws.addRow(["#", "Category Name", "", "", "Total Records", "Amount ($)"])
    bdHead.height = 20
    ws.mergeCells(`B${bdHead.number}:D${bdHead.number}`)
    bdHead.getCell(1).font = { name: "Calibri", size: 9, bold: true, color: { argb: "FF475569" } }
    bdHead.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } }
    bdHead.getCell(1).border = thinBorder
    bdHead.getCell(2).font = { name: "Calibri", size: 9, bold: true, color: { argb: "FF475569" } }
    bdHead.getCell(2).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } }
    bdHead.getCell(2).border = thinBorder
    bdHead.getCell(5).font = { name: "Calibri", size: 9, bold: true, color: { argb: "FF475569" } }
    bdHead.getCell(5).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } }
    bdHead.getCell(5).border = thinBorder
    bdHead.getCell(6).font = { name: "Calibri", size: 9, bold: true, color: { argb: "FF475569" } }
    bdHead.getCell(6).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } }
    bdHead.getCell(6).border = thinBorder

    categoryGroups.forEach((g, idx) => {
      const r = ws.addRow([idx + 1, g.name, "", "", g.items.length, g.total])
      r.height = 20
      ws.mergeCells(`B${r.number}:D${r.number}`)
      const bg = idx % 2 === 1 ? "FFF8FAFC" : "FFFFFFFF"
      r.getCell(1).font = { name: "Calibri", size: 10, color: { argb: "FF64748B" } }
      r.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } }
      r.getCell(1).border = thinBorder
      r.getCell(1).alignment = { horizontal: "center" }

      r.getCell(2).font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } }
      r.getCell(2).fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } }
      r.getCell(2).border = thinBorder

      r.getCell(5).font = { name: "Calibri", size: 10, color: { argb: "FF475569" } }
      r.getCell(5).fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } }
      r.getCell(5).border = thinBorder
      r.getCell(5).alignment = { horizontal: "center" }

      r.getCell(6).font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF4F46E5" } }
      r.getCell(6).fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } }
      r.getCell(6).border = thinBorder
      r.getCell(6).alignment = { horizontal: "right" }
      r.getCell(6).numFmt = "$#,##0.00"
    })

    const bdTot = ws.addRow(["", "TOTAL", "", "", records.length, grandTotal])
    bdTot.height = 22
    ws.mergeCells(`B${bdTot.number}:D${bdTot.number}`)
    for (let c = 1; c <= 6; c++) {
      const cell = bdTot.getCell(c)
      cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } }
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F46E5" } }
      cell.border = thinBorder
    }
    bdTot.getCell(5).alignment = { horizontal: "center" }
    bdTot.getCell(6).alignment = { horizontal: "right" }
    bdTot.getCell(6).numFmt = "$#,##0.00"

    ws.addRow([]) // space

    // Transaction Detail Section
    const txSec = ws.addRow(["TRANSACTION DETAILS"])
    ws.mergeCells(`A${txSec.number}:I${txSec.number}`)
    txSec.height = 24
    txSec.getCell(1).font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF312E81" } }
    txSec.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF2FF" } }

    categoryGroups.forEach((group) => {
      const isPay = checkIsPayrollGroup(group.name, group.items)

      // Category Banner
      const catBanner = ws.addRow([`${group.name}  ·  ${group.items.length} records  ·  ${formatCurrency(group.total)}`])
      ws.mergeCells(`A${catBanner.number}:I${catBanner.number}`)
      catBanner.height = 22
      catBanner.getCell(1).font = { name: "Calibri", size: 10, bold: true, color: isPay ? { argb: "FF5B21B6" } : { argb: "FF3730A3" } }
      catBanner.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: isPay ? { argb: "FFF5F3FF" } : { argb: "FFEEF2FF" } }
      catBanner.getCell(1).border = thinBorder

      if (isPay) {
        const sortedDepts = getSortedPayrollDepartments(group.items, payrollDeptSort, payrollSortMode, customPayrollDeptOrder, customPayrollStaffOrder)

        sortedDepts.forEach(({ dept, members: items }) => {
          const deptRow = ws.addRow([`◆ ${dept} · ${items.length} staff`])
          ws.mergeCells(`A${deptRow.number}:I${deptRow.number}`)
          deptRow.height = 18
          deptRow.getCell(1).font = { name: "Calibri", size: 9, bold: true, color: { argb: "FF6D28D9" } }
          deptRow.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEDE9FE" } }

          const hRow = ws.addRow(["Date", "Staff Name", "Department", "Position", "Remark", "Amount ($)", "Approval", "Paid", "Record No"])
          hRow.height = 20
          for (let c = 1; c <= 9; c++) {
            const cell = hRow.getCell(c)
            cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FF5B21B6" } }
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF5F3FF" } }
            cell.border = thinBorder
            if (c === 6) cell.alignment = { horizontal: "right" }
            else if (c >= 7 && c <= 8) cell.alignment = { horizontal: "center" }
          }

          items.forEach((item, idx) => {
            const bg = idx % 2 === 1 ? "FFF8FAFC" : "FFFFFFFF"
            const r = ws.addRow([
              fmtDate(item.expense_date),
              item.title || "—",
              item.vendor_name || dept,
              item.notes || "—",
              item.description || "—",
              Number(item.amount || 0),
              (item.approval_status || "pending").toUpperCase(),
              (item.paid_status || "unpaid").toUpperCase(),
              item.record_no || "—"
            ])
            r.height = 20
            for (let c = 1; c <= 9; c++) {
              const cell = r.getCell(c)
              cell.font = { name: "Calibri", size: 9, bold: c === 2, color: { argb: "FF0F172A" } }
              cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } }
              cell.border = thinBorder
              if (c === 6) {
                cell.numFmt = "$#,##0.00"
                cell.alignment = { horizontal: "right" }
                cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FFDC2626" } }
              } else if (c === 7) {
                cell.alignment = { horizontal: "center" }
                const s = item.approval_status
                cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: s === "approved" ? "FFDCFCE7" : s === "rejected" ? "FFFEE2E2" : "FFFEF3C7" } }
                cell.font = { name: "Calibri", size: 8, bold: true, color: { argb: s === "approved" ? "FF15803D" : s === "rejected" ? "FFB91C1C" : "FFB45309" } }
              } else if (c === 8) {
                cell.alignment = { horizontal: "center" }
                const p = item.paid_status
                cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: p === "paid" ? "FFDCFCE7" : "FFF1F5F9" } }
                cell.font = { name: "Calibri", size: 8, bold: true, color: { argb: p === "paid" ? "FF15803D" : "FF64748B" } }
              }
            }
          })
        })
      } else {
        const hRow = ws.addRow(["Date", "Title / Service", "Description", "Vendor", "Method", "Amount ($)", "Approval", "Paid", "Record No"])
        hRow.height = 20
        for (let c = 1; c <= 9; c++) {
          const cell = hRow.getCell(c)
          cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FF475569" } }
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } }
          cell.border = thinBorder
          if (c === 6) cell.alignment = { horizontal: "right" }
          else if (c >= 7 && c <= 8) cell.alignment = { horizontal: "center" }
        }

        group.items.forEach((item, idx) => {
          const r2 = rlu.get(item.id)
          const bg = idx % 2 === 1 ? "FFF8FAFC" : "FFFFFFFF"
          const r = ws.addRow([
            fmtDate(item.expense_date),
            r2?.positionOrService || item.title || "—",
            item.description || "—",
            r2?.vendor || item.vendor_name || "—",
            r2?.paymentMethod || item.payment_method || "—",
            Number(item.amount || 0),
            (item.approval_status || "pending").toUpperCase(),
            (item.paid_status || "unpaid").toUpperCase(),
            item.record_no || "—"
          ])
          r.height = 20
          for (let c = 1; c <= 9; c++) {
            const cell = r.getCell(c)
            cell.font = { name: "Calibri", size: 9, bold: c === 2, color: { argb: "FF0F172A" } }
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } }
            cell.border = thinBorder
            if (c === 6) {
              cell.numFmt = "$#,##0.00"
              cell.alignment = { horizontal: "right" }
              cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FFDC2626" } }
            } else if (c === 7) {
              cell.alignment = { horizontal: "center" }
              const s = item.approval_status
              cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: s === "approved" ? "FFDCFCE7" : s === "rejected" ? "FFFEE2E2" : "FFFEF3C7" } }
              cell.font = { name: "Calibri", size: 8, bold: true, color: { argb: s === "approved" ? "FF15803D" : s === "rejected" ? "FFB91C1C" : "FFB45309" } }
            } else if (c === 8) {
              cell.alignment = { horizontal: "center" }
              const p = item.paid_status
              cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: p === "paid" ? "FFDCFCE7" : "FFF1F5F9" } }
              cell.font = { name: "Calibri", size: 8, bold: true, color: { argb: p === "paid" ? "FF15803D" : "FF64748B" } }
            }
          }
        })
      }

      const subRow = ws.addRow(["", `Subtotal — ${group.name}`, "", "", "", group.total])
      subRow.height = 20
      ws.mergeCells(`B${subRow.number}:E${subRow.number}`)
      for (let c = 1; c <= 9; c++) {
        const cell = subRow.getCell(c)
        cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FF4F46E5" } }
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF2FF" } }
        cell.border = thinBorder
      }
      subRow.getCell(6).alignment = { horizontal: "right" }
      subRow.getCell(6).numFmt = "$#,##0.00"

      ws.addRow([]) // space between groups
    })

    // Grand Total Row
    const grandRow = ws.addRow(["", "GRAND TOTAL", "", "", "", grandTotal])
    grandRow.height = 26
    ws.mergeCells(`B${grandRow.number}:E${grandRow.number}`)
    for (let c = 1; c <= 9; c++) {
      const cell = grandRow.getCell(c)
      cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } }
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F46E5" } }
      cell.border = thinBorder
    }
    grandRow.getCell(6).alignment = { horizontal: "right" }
    grandRow.getCell(6).numFmt = "$#,##0.00"

    const buffer = await workbook.xlsx.writeBuffer()
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `expenses-report-${monthTag}.xlsx`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  } catch (err) {
    console.error("Excel export error:", err)
  }
}
