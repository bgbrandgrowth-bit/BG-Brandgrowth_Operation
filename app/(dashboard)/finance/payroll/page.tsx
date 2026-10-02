"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
// @react-pdf/renderer is ESM-only — loaded dynamically inside exportPayrollSummaryPdf
import { Wallet, RefreshCw, Loader2, Users, Clock3, CalendarDays, Download, Send, ArrowUp, ArrowDown, FileDown } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { cn, formatCurrency } from "@/lib/utils"
import { attendanceApi, leaveRequestsApi } from "@/lib/people-api"
import { financeApi, type ExpenseCategory, type PayrollStaffMember } from "@/lib/finance-api"
import { appAlert } from "@/lib/app-dialog"
import { registerKhmerPdfFont, KHMER_PDF_FONT } from "@/lib/pdf-khmer-font"

type PayrollRow = {
  id: number
  name: string
  department?: string | null
  position?: string | null
  salaryPeriod?: string | null
  baseMonthly: number
  workdays: number
  presentDays: number
  lateDays: number
  approvedLeaveDays: number
  perDayRate: number
  lateDeduction: number
  leaveDeduction: number
  suggestedNet: number
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const COMPANY_NAME = "Growth-BG Digital Marketing"

function pad2(n: number): string {
  return String(n).padStart(2, "0")
}

function monthRange(year: number, month: number) {
  const start = `${year}-${pad2(month)}-01`
  const last = new Date(year, month, 0).getDate()
  const end = `${year}-${pad2(month)}-${pad2(last)}`
  return { start, end }
}

function getWorkdays(year: number, month: number): number {
  const lastDay = new Date(year, month, 0).getDate()
  let total = 0
  for (let d = 1; d <= lastDay; d++) {
    const day = new Date(year, month - 1, d).getDay()
    if (day !== 0 && day !== 6) total += 1
  }
  return total
}

function deriveMonthly(amount: number, period: string | null): number {
  if (!amount) return 0
  switch (period) {
    case "annual":
      return Math.round(amount / 12)
    case "daily":
      return Math.round(amount * 22)
    case "hourly":
      return Math.round(amount * 22 * 8)
    default:
      return amount
  }
}

function overlapDaysInclusive(startStr: string, endStr: string, rangeStart: string, rangeEnd: string): number {
  const s = new Date(startStr)
  const e = new Date(endStr)
  const rs = new Date(rangeStart)
  const re = new Date(rangeEnd)
  const start = s > rs ? s : rs
  const end = e < re ? e : re
  if (end < start) return 0
  return Math.floor((end.getTime() - start.getTime()) / 86400000) + 1
}

function fmtDate(value?: string | null): string {
  if (!value) return "-"
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return "-"
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
}

function normalizeGroupLabel(value?: string | null): string {
  const normalized = String(value ?? "").trim().replace(/\s+/g, " ")
  if (!normalized) return ""
  return normalized.replace(/\bproductio\b/gi, "Production")
}

function deptPriority(name: string): number {
  if (/management|executive|leadership|admin|president|board/i.test(name)) return 0
  return 1
}

function rolePriority(pos: string | null | undefined): number {
  if (/\b(ceo|coo|cfo|cto|president|chairman|director|chief|head|manager|lead|supervisor)\b/i.test(pos ?? "")) return 0
  return 1
}

export default function FinancePayrollPage() {
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [rows, setRows] = useState<PayrollRow[]>([])
  const [staffComp, setStaffComp] = useState<PayrollStaffMember[]>([])
  const [categories, setCategories] = useState<ExpenseCategory[]>([])
  const [salaryCategoryId, setSalaryCategoryId] = useState<number | "">("")

  const [latePenaltyPerDay, setLatePenaltyPerDay] = useState("5")
  const [deductLeaveAsUnpaid, setDeductLeaveAsUnpaid] = useState(false)
  const [manualAdjustments, setManualAdjustments] = useState<Record<number, string>>({})
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [finalAmounts, setFinalAmounts] = useState<Record<number, string>>({})
  const prevSuggestedByIdRef = useRef<Record<number, number>>({})
  const [posting, setPosting] = useState(false)
  const [payrollPreviewOpen, setPayrollPreviewOpen] = useState(false)
  const [payrollPreviewStaff, setPayrollPreviewStaff] = useState<{ user_id: number; name: string; amount: number; department?: string | null; position?: string | null }[]>([])
  const [payrollPreviewDate, setPayrollPreviewDate] = useState("")
  const [previewDeptOrder, setPreviewDeptOrder] = useState<string[]>([])
  const [previewStaffOrder, setPreviewStaffOrder] = useState<Record<string, number[]>>({})
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false)
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState("")
  const [pdfPreviewName, setPdfPreviewName] = useState("")
  const [pdfGenerating, setPdfGenerating] = useState(false)
  const [savingSalary, setSavingSalary] = useState<Record<number, boolean>>({})
  const [savedSalary, setSavedSalary] = useState<Record<number, boolean>>({})
  const [salarySearch, setSalarySearch] = useState("")
  const [payrollRoleSort, setPayrollRoleSort] = useState<"none" | "asc" | "desc">("asc")
  const [salaryRoleSort, setSalaryRoleSort] = useState<"none" | "asc" | "desc">("asc")
  const [payrollGroupBy, setPayrollGroupBy] = useState<"department" | "position">("department")
  const [payrollSortDir, setPayrollSortDir] = useState<"asc" | "desc">("asc")
  const [salaryGroupBy, setSalaryGroupBy] = useState<"department" | "position">("department")
  const [salarySortDir, setSalarySortDir] = useState<"asc" | "desc">("asc")

  const range = useMemo(() => monthRange(year, month), [year, month])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [staffRes, attendanceRes, leavesRes, catRes] = await Promise.all([
        financeApi.getPayrollStaff(),
        attendanceApi.getRecords({ start_date: range.start, end_date: range.end }),
        leaveRequestsApi.getAll(),
        financeApi.getCategories(),
      ])

      const users: PayrollStaffMember[] = staffRes?.success ? (staffRes?.data ?? []) : []
      setStaffComp(users.sort((a, b) => String(a.name ?? "").localeCompare(String(b.name ?? ""))))
      const attendance: any[] = attendanceRes?.data ?? []
      const leaves: any[] = leavesRes?.data ?? []
      const cats: ExpenseCategory[] = catRes?.success ? (catRes.data ?? []) : []
      setCategories(cats)
      if (!salaryCategoryId) {
        const salaryCat = cats.find((c) => c.name.toLowerCase().includes("salary"))
        setSalaryCategoryId(salaryCat?.id ?? (cats[0]?.id ?? ""))
      }

      const lateMap: Record<number, number> = {}
      const presentMap: Record<number, number> = {}
      attendance.forEach((r: any) => {
        const userId = Number(r?.user_id)
        if (!userId) return
        const status = String(r?.status ?? "")
        if (["present", "late", "overtime", "holiday"].includes(status)) {
          presentMap[userId] = (presentMap[userId] ?? 0) + 1
        }
        if (status === "late") {
          lateMap[userId] = (lateMap[userId] ?? 0) + 1
        }
      })

      const leaveMap: Record<number, number> = {}
      leaves.forEach((l: any) => {
        if (String(l?.status) !== "approved") return
        const uid = Number(l?.employee_id ?? l?.user_id)
        if (!uid) return
        const overlap = overlapDaysInclusive(String(l.start_date), String(l.end_date), range.start, range.end)
        if (overlap > 0) leaveMap[uid] = (leaveMap[uid] ?? 0) + overlap
      })

      const workdays = getWorkdays(year, month)
      const mapped: PayrollRow[] = users
        .map((u: any) => {
          const baseMonthly = deriveMonthly(Number(u.salary ?? 0), u.salary_period ?? "monthly")
          const perDayRate = workdays > 0 ? baseMonthly / workdays : 0
          return {
            id: Number(u.id),
            name: String(u.name ?? ""),
            department: u.department ?? u.department_name ?? null,
            position: u.position ?? u.position_name ?? null,
            salaryPeriod: u.salary_period ?? "monthly",
            baseMonthly,
            workdays,
            presentDays: presentMap[Number(u.id)] ?? 0,
            lateDays: lateMap[Number(u.id)] ?? 0,
            approvedLeaveDays: leaveMap[Number(u.id)] ?? 0,
            perDayRate,
            lateDeduction: 0,
            leaveDeduction: 0,
            suggestedNet: baseMonthly,
          }
        })
        .filter((u) => u.id > 0)
        .sort((a, b) => a.name.localeCompare(b.name))

      setRows(mapped)
      const defaultSelected = new Set(mapped.filter((r) => r.baseMonthly > 0).map((r) => r.id))
      setSelected(defaultSelected)
    } catch (e: any) {
      setError(e?.message ?? "Failed to load payroll data")
    } finally {
      setLoading(false)
    }
  }, [month, range.end, range.start, salaryCategoryId, year])

  useEffect(() => {
    load()
  }, [load])

  const computedRows = useMemo(() => {
    const latePenalty = Number(latePenaltyPerDay) || 0
    const applyDeductions = deductLeaveAsUnpaid
    return rows.map((r) => {
      const lateDeduction = applyDeductions ? r.lateDays * latePenalty : 0
      const leaveDeduction = applyDeductions ? r.approvedLeaveDays * r.perDayRate : 0
      const adjustment = Number(manualAdjustments[r.id] ?? 0)
      const suggestedNet = Math.max(0, r.baseMonthly - lateDeduction - leaveDeduction + adjustment)
      return { ...r, lateDeduction, leaveDeduction, suggestedNet }
    })
  }, [rows, latePenaltyPerDay, deductLeaveAsUnpaid, manualAdjustments])

  const selectedRows = computedRows.filter((r) => selected.has(r.id))
  useEffect(() => {
    const latestSuggested = Object.fromEntries(computedRows.map((r) => [r.id, r.suggestedNet])) as Record<number, number>
    const prevSuggested = prevSuggestedByIdRef.current

    setFinalAmounts((prev) => {
      if (Object.keys(prev).length === 0) return prev

      let changed = false
      const next = { ...prev }

      computedRows.forEach((row) => {
        const currentRaw = prev[row.id]
        if (currentRaw == null || currentRaw === "") return

        const currentValue = Number(currentRaw)
        const previousSuggested = prevSuggested[row.id]
        if (!Number.isFinite(currentValue) || !Number.isFinite(previousSuggested)) return

        // Keep explicit manual overrides, but refresh values that were auto-suggested.
        if (Math.abs(currentValue - previousSuggested) < 0.005) {
          const nextValue = row.suggestedNet > 0 ? row.suggestedNet.toFixed(2) : ""
          if (next[row.id] !== nextValue) {
            next[row.id] = nextValue
            changed = true
          }
        }
      })

      return changed ? next : prev
    })

    prevSuggestedByIdRef.current = latestSuggested
  }, [computedRows])

  const groupedComputedRows = useMemo(() => {
    const factor = payrollSortDir === "asc" ? 1 : -1
    const getGroupValue = (row: PayrollRow) => payrollGroupBy === "position"
      ? normalizeGroupLabel(row.position ?? "Unassigned Position")
      : normalizeGroupLabel(row.department ?? "Unassigned Department")

    const sorted = [...computedRows].sort((a, b) => {
      const groupA = getGroupValue(a)
      const groupB = getGroupValue(b)
      const g = groupA.localeCompare(groupB)
      if (g !== 0) return g * factor
      if (payrollRoleSort !== "none") {
        const roleA = normalizeGroupLabel(a.position ?? "Unassigned Position")
        const roleB = normalizeGroupLabel(b.position ?? "Unassigned Position")
        const roleFactor = payrollRoleSort === "asc" ? 1 : -1
        const roleCmp = roleA.localeCompare(roleB)
        if (roleCmp !== 0) return roleCmp * roleFactor
      }
      return String(a.name ?? "").localeCompare(String(b.name ?? ""))
    })

    const groups = new Map<string, typeof computedRows>()
    sorted.forEach((r) => {
      const groupKey = getGroupValue(r)
      if (!groups.has(groupKey)) groups.set(groupKey, [])
      groups.get(groupKey)!.push(r)
    })

    return Array.from(groups.entries()).map(([groupName, items]) => ({ groupName, items }))
  }, [computedRows, payrollGroupBy, payrollSortDir, payrollRoleSort])

  const filteredStaffComp = useMemo(() => {
    const q = salarySearch.trim().toLowerCase()
    if (!q) return staffComp
    return staffComp.filter((s) => (
      String(s.name ?? "").toLowerCase().includes(q)
      || String(s.department ?? "").toLowerCase().includes(q)
      || String(s.position ?? "").toLowerCase().includes(q)
    ))
  }, [salarySearch, staffComp])

  const groupedSalaryStaff = useMemo(() => {
    const factor = salarySortDir === "asc" ? 1 : -1
    const getGroupValue = (staff: PayrollStaffMember) => salaryGroupBy === "position"
      ? normalizeGroupLabel(staff.position ?? "Unassigned Position")
      : normalizeGroupLabel(staff.department ?? "Unassigned Department")

    const sorted = [...filteredStaffComp].sort((a, b) => {
      const groupA = getGroupValue(a)
      const groupB = getGroupValue(b)
      const g = groupA.localeCompare(groupB)
      if (g !== 0) return g * factor
      if (salaryRoleSort !== "none") {
        const roleA = normalizeGroupLabel(a.position ?? "Unassigned Position")
        const roleB = normalizeGroupLabel(b.position ?? "Unassigned Position")
        const roleFactor = salaryRoleSort === "asc" ? 1 : -1
        const roleCmp = roleA.localeCompare(roleB)
        if (roleCmp !== 0) return roleCmp * roleFactor
      }
      return String(a.name ?? "").localeCompare(String(b.name ?? ""))
    })

    const groups = new Map<string, PayrollStaffMember[]>()
    sorted.forEach((s) => {
      const groupKey = getGroupValue(s)
      if (!groups.has(groupKey)) groups.set(groupKey, [])
      groups.get(groupKey)!.push(s)
    })

    return Array.from(groups.entries()).map(([groupName, items]) => ({
      groupName,
      items,
    }))
  }, [filteredStaffComp, salaryGroupBy, salarySortDir, salaryRoleSort])

  const selectedTotal = selectedRows.reduce((sum, r) => {
    const finalValue = Number(finalAmounts[r.id] ?? "")
    return sum + (finalValue > 0 ? finalValue : r.suggestedNet)
  }, 0)

  const configuredSalaryCount = staffComp.filter((staff) => Number(staff.salary ?? 0) > 0).length
  const departmentCount = new Set(
    staffComp.map((staff) => normalizeGroupLabel(staff.department ?? "Unassigned Department"))
  ).size
  const roleCount = new Set(
    staffComp.map((staff) => normalizeGroupLabel(staff.position ?? "Unassigned Position"))
  ).size

  const payrollGroupSummary = useMemo(() => {
    return groupedComputedRows.map((group) => {
      const staffCount = group.items.length
      const baseTotal = group.items.reduce((sum, row) => sum + row.baseMonthly, 0)
      const deductionTotal = group.items.reduce((sum, row) => sum + row.lateDeduction + row.leaveDeduction, 0)
      const suggestedTotal = group.items.reduce((sum, row) => sum + row.suggestedNet, 0)
      const finalTotal = group.items.reduce((sum, row) => {
        const customFinal = Number(finalAmounts[row.id] ?? "")
        return sum + (customFinal > 0 ? customFinal : row.suggestedNet)
      }, 0)
      return {
        groupName: group.groupName,
        staffCount,
        baseTotal,
        deductionTotal,
        suggestedTotal,
        finalTotal,
      }
    })
  }, [groupedComputedRows, finalAmounts])

  const exportPayrollSummaryCsv = useCallback(() => {
    if (payrollGroupSummary.length === 0) return

    const monthTag = `${year}-${pad2(month)}`
    const rows: Array<Array<string | number>> = [
      ["PAYROLL SUMMARY REPORT"],
      ["Period", `${MONTHS[month - 1]} ${year}`],
      ["Grouped By", payrollGroupBy === "position" ? "Position" : "Department"],
      ["Generated At", new Date().toLocaleString("en-GB")],
      [],
      ["Group", "Staff", "Base Total", "Deductions", "Suggested Total", "Final Total"],
      ...payrollGroupSummary.map((group) => [
        group.groupName,
        group.staffCount,
        group.baseTotal.toFixed(2),
        group.deductionTotal.toFixed(2),
        group.suggestedTotal.toFixed(2),
        group.finalTotal.toFixed(2),
      ]),
      [],
      [
        "Grand Total",
        payrollGroupSummary.reduce((sum, group) => sum + group.staffCount, 0),
        payrollGroupSummary.reduce((sum, group) => sum + group.baseTotal, 0).toFixed(2),
        payrollGroupSummary.reduce((sum, group) => sum + group.deductionTotal, 0).toFixed(2),
        payrollGroupSummary.reduce((sum, group) => sum + group.suggestedTotal, 0).toFixed(2),
        payrollGroupSummary.reduce((sum, group) => sum + group.finalTotal, 0).toFixed(2),
      ],
    ]

    const csv = rows.map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\n")
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `payroll-summary-${monthTag}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }, [month, payrollGroupBy, payrollGroupSummary, year])

  const exportPayrollSummaryPdf = useCallback(async () => {
    if (payrollGroupSummary.length === 0) return
    const { pdf, Document, Page, Text, View, StyleSheet, Font } = await import("@react-pdf/renderer")
    registerKhmerPdfFont(Font)

    const monthTag = `${year}-${pad2(month)}`
    const periodTitle = `${MONTHS[month - 1]} ${year}`
    const generatedOn = new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })

    const C = {
      navy:      "#0A1628",
      navyMid:   "#0F2044",
      blue:      "#1E40AF",
      blueMid:   "#2563EB",
      blueLight: "#DBEAFE",
      bluePale:  "#EFF6FF",
      accent:    "#DC2626",
      slate50:   "#F8FAFC",
      slate100:  "#F1F5F9",
      slate200:  "#E2E8F0",
      slate500:  "#64748B",
      slate700:  "#374151",
      white:     "#FFFFFF",
      black:     "#0F172A",
    }

    const S = StyleSheet.create({
      page: { padding: 0, fontSize: 9, fontFamily: KHMER_PDF_FONT, backgroundColor: C.white },

      header: { backgroundColor: C.navy, paddingTop: 22, paddingBottom: 18, paddingHorizontal: 30 },
      headerTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
      tagline: { color: "#60A5FA", fontSize: 6.5, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", letterSpacing: 2, marginBottom: 4 },
      companyName: { color: C.white, fontSize: 17, fontFamily: KHMER_PDF_FONT, fontWeight: "bold" },
      companyDept: { color: "#94A3B8", fontSize: 8, marginTop: 3, fontFamily: KHMER_PDF_FONT },
      headerRight: { alignItems: "flex-end" },
      reportType: { color: "#60A5FA", fontSize: 7, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", letterSpacing: 1.5, marginBottom: 3 },
      reportPeriod: { color: C.white, fontSize: 11, fontFamily: KHMER_PDF_FONT, fontWeight: "bold" },
      reportDate: { color: "#94A3B8", fontSize: 7, marginTop: 3, fontFamily: KHMER_PDF_FONT },
      headerDivider: { borderBottomWidth: 1, borderBottomColor: "#1E3A5F", marginTop: 14 },
      headerStrip: { backgroundColor: C.blueMid, height: 3 },

      body: { paddingHorizontal: 28, paddingTop: 18, paddingBottom: 60 },

      kpiRow: { flexDirection: "row", gap: 10, marginBottom: 18 },
      kpiCard: { flex: 1, borderRadius: 6, borderWidth: 1, borderColor: C.slate200, backgroundColor: C.slate50, paddingVertical: 10, paddingHorizontal: 12 },
      kpiDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.blueMid, marginBottom: 5 },
      kpiLabel: { fontSize: 6.5, color: C.slate500, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", letterSpacing: 0.8 },
      kpiValue: { fontSize: 13, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.black, marginTop: 4 },
      kpiSub: { fontSize: 6.5, color: C.slate500, marginTop: 3, fontFamily: KHMER_PDF_FONT },

      sectionLabel: { flexDirection: "row", alignItems: "center", marginBottom: 8, gap: 6 },
      sectionBar: { width: 3, height: 12, backgroundColor: C.blueMid, borderRadius: 2 },
      sectionTxt: { fontSize: 8, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.black, letterSpacing: 0.5 },

      tableWrap: { borderWidth: 1, borderColor: C.slate200, borderRadius: 5, overflow: "hidden" },
      tableHead: { flexDirection: "row", backgroundColor: C.blueMid, paddingVertical: 5, paddingHorizontal: 10 },
      thTxt: { fontSize: 7, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.white },
      tableRow: { flexDirection: "row", paddingVertical: 4.5, paddingHorizontal: 10, borderTopWidth: 1, borderTopColor: C.slate200 },
      tableRowAlt: { backgroundColor: C.slate50 },
      tdTxt: { fontSize: 7.5, color: C.slate700, fontFamily: KHMER_PDF_FONT },
      tdBold: { fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.black },
      tdRed: { fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.accent },
      totalRow: { flexDirection: "row", paddingVertical: 5, paddingHorizontal: 10, backgroundColor: C.blueLight, borderTopWidth: 1.5, borderTopColor: C.blueMid },
      totalTxt: { fontSize: 7.5, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.blue },

      grandBlock: { flexDirection: "row", justifyContent: "flex-end", marginTop: 18 },
      grandInner: { backgroundColor: C.navy, borderRadius: 6, paddingVertical: 10, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", gap: 16 },
      grandLbl: { fontSize: 8, color: "#93C5FD", fontFamily: KHMER_PDF_FONT, fontWeight: "bold", letterSpacing: 0.5 },
      grandAmt: { fontSize: 14, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.white },

      footer: { position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: C.slate50, borderTopWidth: 1, borderTopColor: C.slate200, paddingVertical: 7, paddingHorizontal: 28, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
      footerTxt: { color: C.slate500, fontSize: 7, fontFamily: KHMER_PDF_FONT },
    })

    const totals = {
      staffCount: payrollGroupSummary.reduce((sum, g) => sum + g.staffCount, 0),
      baseTotal: payrollGroupSummary.reduce((sum, g) => sum + g.baseTotal, 0),
      deductionTotal: payrollGroupSummary.reduce((sum, g) => sum + g.deductionTotal, 0),
      suggestedTotal: payrollGroupSummary.reduce((sum, g) => sum + g.suggestedTotal, 0),
      finalTotal: payrollGroupSummary.reduce((sum, g) => sum + g.finalTotal, 0),
    }

    const colW = { group: "30%", staff: "10%", num: "15%" }

    const doc = (
      <Document title={`Payroll Summary — ${periodTitle}`} author={COMPANY_NAME}>
        <Page size="A4" style={S.page}>

          {/* Header */}
          <View style={S.header}>
            <View style={S.headerTop}>
              <View>
                <Text style={S.tagline}>PAYROLL DOCUMENT</Text>
                <Text style={S.companyName}>{COMPANY_NAME}</Text>
                <Text style={S.companyDept}>Finance Division · Human Resources</Text>
              </View>
              <View style={S.headerRight}>
                <Text style={S.reportType}>PAYROLL SUMMARY</Text>
                <Text style={S.reportPeriod}>{periodTitle}</Text>
                <Text style={S.reportDate}>Generated: {generatedOn}</Text>
              </View>
            </View>
            <View style={S.headerDivider} />
          </View>
          <View style={S.headerStrip} />

          <View style={S.body}>

            {/* KPI Row */}
            <View style={S.kpiRow}>
              <View style={S.kpiCard}>
                <View style={S.kpiDot} />
                <Text style={S.kpiLabel}>GROUPS</Text>
                <Text style={S.kpiValue}>{String(payrollGroupSummary.length)}</Text>
                <Text style={S.kpiSub}>{payrollGroupBy === "position" ? "positions" : "departments"}</Text>
              </View>
              <View style={S.kpiCard}>
                <View style={S.kpiDot} />
                <Text style={S.kpiLabel}>TOTAL STAFF</Text>
                <Text style={S.kpiValue}>{String(totals.staffCount)}</Text>
                <Text style={S.kpiSub}>selected for payroll</Text>
              </View>
              <View style={S.kpiCard}>
                <View style={S.kpiDot} />
                <Text style={S.kpiLabel}>TOTAL DEDUCTIONS</Text>
                <Text style={[S.kpiValue, { color: C.accent }]}>{totals.deductionTotal.toFixed(2)}</Text>
                <Text style={S.kpiSub}>late + unpaid leave</Text>
              </View>
              <View style={S.kpiCard}>
                <View style={S.kpiDot} />
                <Text style={S.kpiLabel}>FINAL PAYROLL</Text>
                <Text style={S.kpiValue}>{totals.finalTotal.toFixed(2)}</Text>
                <Text style={S.kpiSub}>USD net payout</Text>
              </View>
            </View>

            {/* Table */}
            <View style={S.sectionLabel}>
              <View style={S.sectionBar} />
              <Text style={S.sectionTxt}>BREAKDOWN BY {payrollGroupBy === "position" ? "POSITION" : "DEPARTMENT"}</Text>
            </View>

            <View style={S.tableWrap}>
              <View style={S.tableHead}>
                <Text style={[S.thTxt, { width: colW.group }]}>Group</Text>
                <Text style={[S.thTxt, { width: colW.staff, textAlign: "center" }]}>Staff</Text>
                <Text style={[S.thTxt, { width: colW.num, textAlign: "right" }]}>Base Total</Text>
                <Text style={[S.thTxt, { width: colW.num, textAlign: "right" }]}>Deductions</Text>
                <Text style={[S.thTxt, { width: colW.num, textAlign: "right" }]}>Suggested</Text>
                <Text style={[S.thTxt, { width: colW.num, textAlign: "right" }]}>Final</Text>
              </View>

              {payrollGroupSummary.map((group, i) => (
                <View key={group.groupName} style={[S.tableRow, i % 2 === 1 ? S.tableRowAlt : {}]}>
                  <Text style={[S.tdTxt, S.tdBold, { width: colW.group }]}>{group.groupName}</Text>
                  <Text style={[S.tdTxt, { width: colW.staff, textAlign: "center" }]}>{group.staffCount}</Text>
                  <Text style={[S.tdTxt, { width: colW.num, textAlign: "right" }]}>{group.baseTotal.toFixed(2)}</Text>
                  <Text style={[S.tdTxt, S.tdRed, { width: colW.num, textAlign: "right" }]}>{group.deductionTotal.toFixed(2)}</Text>
                  <Text style={[S.tdTxt, { width: colW.num, textAlign: "right" }]}>{group.suggestedTotal.toFixed(2)}</Text>
                  <Text style={[S.tdTxt, S.tdBold, { width: colW.num, textAlign: "right" }]}>{group.finalTotal.toFixed(2)}</Text>
                </View>
              ))}

              <View style={S.totalRow}>
                <Text style={[S.totalTxt, { width: colW.group }]}>TOTAL</Text>
                <Text style={[S.totalTxt, { width: colW.staff, textAlign: "center" }]}>{totals.staffCount}</Text>
                <Text style={[S.totalTxt, { width: colW.num, textAlign: "right" }]}>{totals.baseTotal.toFixed(2)}</Text>
                <Text style={[S.totalTxt, { width: colW.num, textAlign: "right" }]}>{totals.deductionTotal.toFixed(2)}</Text>
                <Text style={[S.totalTxt, { width: colW.num, textAlign: "right" }]}>{totals.suggestedTotal.toFixed(2)}</Text>
                <Text style={[S.totalTxt, { width: colW.num, textAlign: "right" }]}>{totals.finalTotal.toFixed(2)}</Text>
              </View>
            </View>

            {/* Grand Total Block */}
            <View style={S.grandBlock}>
              <View style={S.grandInner}>
                <Text style={S.grandLbl}>GRAND TOTAL PAYROLL</Text>
                <Text style={S.grandAmt}>{totals.finalTotal.toFixed(2)}</Text>
              </View>
            </View>

          </View>

          {/* Footer */}
          <View style={S.footer} fixed>
            <Text style={S.footerTxt}>{COMPANY_NAME} · Finance Division · {periodTitle} · Payroll Summary</Text>
            <Text style={S.footerTxt} render={({ pageNumber, totalPages }: { pageNumber: number; totalPages: number }) => `Page ${pageNumber} / ${totalPages}`} />
          </View>

        </Page>
      </Document>
    )

    const blob = await pdf(doc).toBlob()
    const url = URL.createObjectURL(blob)
    setPdfPreviewUrl(url)
    setPdfPreviewName(`payroll-summary-${monthTag}.pdf`)
    setPdfPreviewOpen(true)
  }, [month, payrollGroupBy, payrollGroupSummary, year])

  function toggleSelect(id: number) {
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function applySuggestedToAll() {
    const next: Record<number, string> = {}
    computedRows.forEach((r) => {
      next[r.id] = r.suggestedNet > 0 ? r.suggestedNet.toFixed(2) : ""
    })
    setFinalAmounts(next)
  }

  async function openPayrollPreview() {
    if (!salaryCategoryId) {
      await appAlert("Please select a salary category.")
      return
    }
    const expenseDate = `${year}-${pad2(month)}-${pad2(new Date(year, month, 0).getDate())}`
    const staffWithMeta = selectedRows
      .map((r) => {
        const chosen = Number(finalAmounts[r.id] ?? "")
        const amount = chosen > 0 ? chosen : r.suggestedNet
        return { user_id: r.id, name: r.name, amount, department: r.department, position: r.position }
      })
      .filter((r) => r.amount > 0)

    if (staffWithMeta.length === 0) {
      await appAlert("Select at least one payroll row with amount greater than 0.")
      return
    }

    setPayrollPreviewDate(expenseDate)
    setPayrollPreviewStaff(staffWithMeta)

    // Build smart initial ordering
    const deptMap = new Map<string, number[]>()
    staffWithMeta.forEach(u => {
      const dept = (u.department ?? "No Department").trim() || "No Department"
      if (!deptMap.has(dept)) deptMap.set(dept, [])
      deptMap.get(dept)!.push(u.user_id)
    })
    const orderedDepts = Array.from(deptMap.keys()).sort((a, b) => {
      const pa = deptPriority(a), pb = deptPriority(b)
      if (pa !== pb) return pa - pb
      return a.localeCompare(b)
    })
    const staffOrderMap: Record<string, number[]> = {}
    orderedDepts.forEach(dept => {
      const ids = deptMap.get(dept)!
      staffOrderMap[dept] = ids
        .map(id => staffWithMeta.find(u => u.user_id === id)!)
        .sort((a, b) => {
          const pa = rolePriority(a.position), pb = rolePriority(b.position)
          if (pa !== pb) return pa - pb
          return a.name.localeCompare(b.name)
        })
        .map(u => u.user_id)
    })
    setPreviewDeptOrder(orderedDepts)
    setPreviewStaffOrder(staffOrderMap)
    setPayrollPreviewOpen(true)
  }

  async function confirmPayrollExpenses() {
    setPosting(true)
    // Honour current reorder: flatten depts in display order
    const orderedStaff = previewDeptOrder.flatMap(dept =>
      (previewStaffOrder[dept] ?? [])
        .map(id => payrollPreviewStaff.find(u => u.user_id === id))
        .filter((u): u is NonNullable<typeof u> => !!u)
    )
    try {
      const res = await financeApi.bulkSalaryExpenses({
        expense_date: payrollPreviewDate,
        expense_category_id: Number(salaryCategoryId),
        staff: orderedStaff.map(({ user_id, name, amount, department, position }) => ({ user_id, name, amount, department, position })),
      })
      if (res?.success) {
        setPayrollPreviewOpen(false)
        await appAlert(`Created ${orderedStaff.length} salary expense(s) for ${MONTHS[month - 1]} ${year}.`)
      } else {
        await appAlert(res?.message ?? "Failed to create payroll expenses")
      }
    } catch {
      await appAlert("Failed to create payroll expenses")
    } finally {
      setPosting(false)
    }
  }

  function moveDept(dept: string, dir: "up" | "down") {
    setPreviewDeptOrder(prev => {
      const idx = prev.indexOf(dept)
      if (idx === -1) return prev
      const next = [...prev]
      const swap = dir === "up" ? idx - 1 : idx + 1
      if (swap < 0 || swap >= next.length) return prev
      ;[next[idx], next[swap]] = [next[swap], next[idx]]
      return next
    })
  }

  function moveStaff(dept: string, userId: number, dir: "up" | "down") {
    setPreviewStaffOrder(prev => {
      const ids = [...(prev[dept] ?? [])]
      const idx = ids.indexOf(userId)
      if (idx === -1) return prev
      const swap = dir === "up" ? idx - 1 : idx + 1
      if (swap < 0 || swap >= ids.length) return prev
      ;[ids[idx], ids[swap]] = [ids[swap], ids[idx]]
      return { ...prev, [dept]: ids }
    })
  }

  function exportPayrollCsv() {
    const cat = categories.find(c => c.id === Number(salaryCategoryId))
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`
    const grandTotal = previewDeptOrder.reduce((s, dept) => {
      return s + (previewStaffOrder[dept] ?? []).reduce((ds, id) => {
        return ds + (payrollPreviewStaff.find(u => u.user_id === id)?.amount ?? 0)
      }, 0)
    }, 0)
    const allRows: unknown[][] = [
      ["Payroll Export", `${MONTHS[month - 1]} ${year}`],
      ["Category", cat?.name ?? ""],
      ["Expense Date", payrollPreviewDate],
      ["Total", grandTotal.toFixed(2)],
      [],
      ["Department", "Name", "Position", "Amount (USD)"],
    ]
    previewDeptOrder.forEach(dept => {
      const ids = previewStaffOrder[dept] ?? []
      let deptTotal = 0
      ids.forEach(id => {
        const u = payrollPreviewStaff.find(s => s.user_id === id)
        if (!u) return
        deptTotal += u.amount
        allRows.push([dept, u.name, u.position ?? "", u.amount.toFixed(2)])
      })
      allRows.push(["", "", `${dept} — Subtotal`, deptTotal.toFixed(2)])
      allRows.push([])
    })
    allRows.push(["", "", "Grand Total", grandTotal.toFixed(2)])
    const csv = allRows.map(r => r.map(esc).join(",")).join("\n")
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `payroll-${year}-${pad2(month)}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  function setCompField(id: number, key: "salary" | "salary_currency" | "salary_period", value: string) {
    setStaffComp((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [key]: key === "salary" ? (value === "" ? null : Number(value)) : value } : s))
    )
  }

  async function saveCompRow(row: PayrollStaffMember) {
    setSavingSalary((prev) => ({ ...prev, [row.id]: true }))
    try {
      const res = await financeApi.updatePayrollStaffSalary(row.id, {
        salary: row.salary == null ? null : Number(row.salary),
        salary_currency: row.salary_currency ?? "KHR",
        salary_period: row.salary_period ?? "monthly",
      })
      if (!res?.success) {
        await appAlert(res?.message ?? `Failed to update salary for ${row.name}`)
      } else {
        const updated = res?.data
        setStaffComp((prev) => prev.map((s) => (
          s.id === row.id
            ? {
                ...s,
                salary: updated?.salary ?? s.salary,
                salary_currency: updated?.salary_currency ?? s.salary_currency,
                salary_period: updated?.salary_period ?? s.salary_period,
                hire_date: updated?.hire_date ?? s.hire_date,
                contract_start_date: updated?.contract_start_date ?? s.contract_start_date,
                contract_end_date: updated?.contract_end_date ?? s.contract_end_date,
              }
            : s
        )))
        setSavedSalary((prev) => ({ ...prev, [row.id]: true }))
        setTimeout(() => {
          setSavedSalary((prev) => ({ ...prev, [row.id]: false }))
        }, 1600)
      }
    } catch {
      await appAlert(`Failed to update salary for ${row.name}`)
    } finally {
      setSavingSalary((prev) => ({ ...prev, [row.id]: false }))
    }
  }

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div>
          <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Payroll Control Center</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">Manage staff compensation, benefits and deductions for {MONTHS[month - 1]} {year}</p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="rounded-lg border bg-muted px-2 py-1 text-xs font-semibold tabular-nums">{MONTHS[month - 1]} {year}</span>
          <Button variant="outline" size="sm" onClick={load} disabled={loading} className="h-7 px-2.5 text-xs gap-1.5">
            <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />Refresh
          </Button>
        </div>
      </div>

      <div className="space-y-3">
          {/* ─ KPI strip ─ */}
          <div className="flex gap-0 overflow-hidden rounded-xl border bg-card shadow-sm divide-x">
            <div className="relative flex flex-1 items-center gap-3 px-4 py-3">
              <div className="absolute inset-y-0 left-0 w-0.5 bg-blue-500" />
              <div className="rounded-lg bg-blue-50 p-1.5 dark:bg-blue-950/30">
                <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Active Staff</p>
                <p className="text-lg font-bold tabular-nums leading-tight">{computedRows.length}</p>
              </div>
            </div>
            <div className="relative flex flex-1 items-center gap-3 px-4 py-3">
              <div className="absolute inset-y-0 left-0 w-0.5 bg-violet-500" />
              <div className="rounded-lg bg-violet-50 p-1.5 dark:bg-violet-950/30">
                <Clock3 className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Selected</p>
                <p className="text-lg font-bold tabular-nums leading-tight">{selected.size} <span className="text-xs font-normal text-muted-foreground">selected</span></p>
              </div>
            </div>
            <div className="relative flex flex-1 items-center gap-3 px-4 py-3">
              <div className="absolute inset-y-0 left-0 w-0.5 bg-amber-500" />
              <div className="rounded-lg bg-amber-50 p-1.5 dark:bg-amber-950/30">
                <CalendarDays className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Structure</p>
                <p className="text-lg font-bold tabular-nums leading-tight">{departmentCount}<span className="text-xs font-normal text-muted-foreground"> dept / </span>{roleCount}<span className="text-xs font-normal text-muted-foreground"> pos</span></p>
              </div>
            </div>
            <div className="relative flex flex-1 items-center gap-3 px-4 py-3">
              <div className="absolute inset-y-0 left-0 w-0.5 bg-emerald-500" />
              <div className="rounded-lg bg-emerald-50 p-1.5 dark:bg-emerald-950/30">
                <Wallet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Salary Config</p>
                <p className="text-lg font-bold tabular-nums leading-tight">{configuredSalaryCount} <span className="text-xs font-normal text-muted-foreground">staff</span></p>
              </div>
            </div>
            <div className="flex items-center gap-3 px-4 py-3 bg-primary/5 border-l-2 border-primary/20">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Total Payroll</p>
                <p className="text-lg font-bold tabular-nums text-primary leading-tight">{formatCurrency(selectedTotal)}</p>
              </div>
            </div>
          </div>

          <Tabs defaultValue="payroll" className="space-y-3">
            <TabsList className="grid h-auto grid-cols-2 gap-1 rounded-xl border bg-card p-1 shadow-sm">
              <TabsTrigger value="payroll" className="rounded-lg py-1.5 text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm">
                Payroll Run
              </TabsTrigger>
              <TabsTrigger value="salary" className="rounded-lg py-1.5 text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm">
                Salary Setup
              </TabsTrigger>
            </TabsList>

            <TabsContent value="payroll" className="space-y-3">
              {/* ─ Toolbar row: controls + posting setup ─ */}
              <div className="rounded-xl border bg-card shadow-sm">
                <div className="flex flex-wrap items-end gap-3 p-3">
                  {/* Period */}
                  <div className="grid gap-1 min-w-[80px]">
                    <Label className="text-[10px] text-muted-foreground">Month</Label>
                    <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
                      <SelectTrigger className="h-8 bg-background text-xs w-[90px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {MONTHS.map((item, index) => (
                          <SelectItem key={item} value={String(index + 1)}>{item}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-[10px] text-muted-foreground">Year</Label>
                    <Input className="h-8 bg-background text-xs w-[80px]" type="number" min="2024" max="2099" value={year} onChange={(e) => setYear(Number(e.target.value))} />
                  </div>

                  <div className="h-8 w-px bg-border mx-1" />

                  {/* Deductions */}
                  <div className="grid gap-1">
                    <Label className="text-[10px] text-muted-foreground">Late Penalty/Day</Label>
                    <Input className="h-8 bg-background text-xs w-[90px]" type="number" min="0" step="0.01" value={latePenaltyPerDay} onChange={(e) => setLatePenaltyPerDay(e.target.value)} />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-[10px] text-muted-foreground">Leave Rule</Label>
                    <Select value={deductLeaveAsUnpaid ? "deduct" : "ignore"} onValueChange={(v) => setDeductLeaveAsUnpaid(v === "deduct")}>
                      <SelectTrigger className="h-8 bg-background text-xs w-[160px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="deduct">Apply deductions</SelectItem>
                        <SelectItem value="ignore">Do not deduct</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="h-8 w-px bg-border mx-1" />

                  {/* Grouping */}
                  <div className="grid gap-1">
                    <Label className="text-[10px] text-muted-foreground">Group By</Label>
                    <Select value={payrollGroupBy} onValueChange={(v) => setPayrollGroupBy(v as "department" | "position")}>
                      <SelectTrigger className="h-8 bg-background text-xs w-[120px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="department">Department</SelectItem>
                        <SelectItem value="position">Position</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-[10px] text-muted-foreground">Sort</Label>
                    <Select value={payrollRoleSort} onValueChange={(v) => setPayrollRoleSort(v as "none" | "asc" | "desc")}>
                      <SelectTrigger className="h-8 bg-background text-xs w-[80px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Default</SelectItem>
                        <SelectItem value="asc">A–Z</SelectItem>
                        <SelectItem value="desc">Z–A</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="h-8 w-px bg-border mx-1" />

                  {/* Posting: category */}
                  <div className="grid gap-1">
                    <Label className="text-[10px] text-muted-foreground">Expense Category</Label>
                    <Select value={String(salaryCategoryId)} onValueChange={(v) => setSalaryCategoryId(Number(v))}>
                      <SelectTrigger className="h-8 bg-background text-xs w-[130px]"><SelectValue placeholder="Category" /></SelectTrigger>
                      <SelectContent>
                        {categories.map((c) => (
                          <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Spacer + export buttons pushed right */}
                  <div className="ml-auto flex items-end gap-2">
                    <Button variant="outline" size="sm" onClick={exportPayrollSummaryCsv} disabled={payrollGroupSummary.length === 0} className="h-8 gap-1 px-2.5 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400">
                      <Download className="h-3.5 w-3.5" />Excel
                    </Button>
                    <Button variant="outline" size="sm" onClick={async () => { setPdfGenerating(true); try { await exportPayrollSummaryPdf() } finally { setPdfGenerating(false) } }} disabled={payrollGroupSummary.length === 0 || pdfGenerating} className="h-8 gap-1 px-2.5 text-xs border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400">
                      {pdfGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
                      {pdfGenerating ? "Generating…" : "PDF"}
                    </Button>
                  </div>
                </div>
              </div>

              {error && <p className="text-sm text-destructive">{error}</p>}

              {loading ? (
                    <div className="flex h-40 items-center justify-center">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : groupedComputedRows.length === 0 ? (
                    <div className="rounded-xl border p-10 text-center text-sm text-muted-foreground">
                      No payroll-ready staff records found for the selected period.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {groupedComputedRows.map((group) => {
                        const groupBaseTotal = group.items.reduce((sum, row) => sum + row.baseMonthly, 0)
                        const groupDeductionTotal = group.items.reduce((sum, row) => sum + row.lateDeduction + row.leaveDeduction, 0)
                        const groupFinalTotal = group.items.reduce((sum, row) => {
                          const customFinal = Number(finalAmounts[row.id] ?? "")
                          return sum + (customFinal > 0 ? customFinal : row.suggestedNet)
                        }, 0)

                        return (
                          <section key={group.groupName} className="overflow-hidden rounded-2xl border bg-card shadow-sm">
                            <div className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur">
                              <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-start lg:justify-between">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                                      {payrollGroupBy === "position" ? "Position Group" : "Department Group"}
                                    </p>
                                    <Badge variant="secondary" className="text-[10px]">{group.items.length} staff</Badge>
                                  </div>
                                  <p className="mt-1 text-lg font-semibold tracking-tight">{group.groupName}</p>
                                </div>

                                <div className="grid gap-2 sm:grid-cols-3">
                                  <div className="rounded-xl border bg-muted/10 px-3 py-2.5">
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Base Total</p>
                                    <p className="mt-1 text-sm font-semibold tabular-nums">{formatCurrency(groupBaseTotal)}</p>
                                  </div>
                                  <div className="rounded-xl border bg-muted/10 px-3 py-2.5">
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Deductions</p>
                                    <p className="mt-1 text-sm font-semibold tabular-nums text-red-600">{formatCurrency(groupDeductionTotal)}</p>
                                  </div>
                                  <div className="rounded-xl border bg-muted/10 px-3 py-2.5">
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Final Payout</p>
                                    <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">{formatCurrency(groupFinalTotal)}</p>
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="hidden lg:grid lg:grid-cols-[1.3fr_1fr_1.05fr_1fr_1fr_1.1fr] gap-4 border-b bg-muted/15 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                              <p>Employee</p>
                              <p>Position</p>
                              <p className="text-right">Attendance</p>
                              <p className="text-right">Earnings</p>
                              <p className="text-right">Adjustments</p>
                              <p className="text-right">Final Pay</p>
                            </div>

                            <div className="divide-y">
                              {group.items.map((row, index) => {
                                const finalValue = Number(finalAmounts[row.id] ?? "")
                                const resolvedFinal = finalValue > 0 ? finalValue : row.suggestedNet
                                return (
                                  <div
                                    key={row.id}
                                    className={cn(
                                      "grid items-center gap-3 px-4 py-3 transition-colors lg:grid-cols-[1.3fr_1fr_1.05fr_1fr_1fr_1.1fr]",
                                      selected.has(row.id) ? "bg-primary/5" : index % 2 === 1 ? "bg-muted/5" : "bg-background"
                                    )}
                                  >
                                    <div className="flex gap-3">
                                      <div className="pt-0.5">
                                        <input
                                          type="checkbox"
                                          className="h-4 w-4 accent-primary"
                                          checked={selected.has(row.id)}
                                          onChange={() => toggleSelect(row.id)}
                                        />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-sm font-semibold tracking-tight">{row.name}</p>
                                      </div>
                                    </div>

                                    <div className="lg:text-left">
                                      <Badge variant="outline" className="w-fit rounded-full px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                        {row.position ?? "No position assigned"}
                                      </Badge>
                                    </div>

                                    <div className="lg:text-right">
                                      <p className="text-[12px] font-medium tabular-nums text-foreground">
                                        {row.presentDays}/{row.workdays} days • L:{row.lateDays} • Lv:{row.approvedLeaveDays}
                                      </p>
                                    </div>

                                    <div className="lg:text-right">
                                      <p className="text-[13px] font-semibold tabular-nums text-foreground">
                                        {formatCurrency(row.baseMonthly)} <span className="font-normal text-muted-foreground">({formatCurrency(row.perDayRate)}/day)</span>
                                      </p>
                                    </div>

                                    <div className="flex items-center gap-2 lg:justify-end">
                                      <p className="text-[12px] font-medium tabular-nums text-red-600">-{formatCurrency(row.lateDeduction + row.leaveDeduction)}</p>
                                      <Input
                                        type="number"
                                        step="0.01"
                                        className="h-8 bg-background lg:ml-auto lg:w-32 lg:text-right"
                                        value={manualAdjustments[row.id] ?? ""}
                                        placeholder="Manual adj."
                                        onChange={(e) => setManualAdjustments((prev) => ({ ...prev, [row.id]: e.target.value }))}
                                      />
                                    </div>

                                    <div className="flex items-center gap-2 lg:justify-end">
                                      <p className="text-[13px] font-semibold tabular-nums text-emerald-700">{formatCurrency(resolvedFinal)}</p>
                                      <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        className="h-8 bg-background lg:ml-auto lg:w-32 lg:text-right"
                                        value={finalAmounts[row.id] ?? ""}
                                        placeholder={row.suggestedNet.toFixed(2)}
                                        onChange={(e) => setFinalAmounts((prev) => ({ ...prev, [row.id]: e.target.value }))}
                                      />
                                      <span className="hidden text-[11px] text-muted-foreground xl:inline">Suggested {formatCurrency(row.suggestedNet)}</span>
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </section>
                        )
                      })}
                    </div>
                  )}

              <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                <Button variant="outline" onClick={applySuggestedToAll} disabled={loading || posting || computedRows.length === 0}>
                  Use Suggested Amounts
                </Button>
                <Button onClick={openPayrollPreview} disabled={loading || posting || selected.size === 0}>
                  <Send className="mr-2 h-4 w-4" />
                  Send to Expenses
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="salary" className="space-y-3">
              {/* ── Salary toolbar ── */}
              <div className="rounded-xl border bg-card shadow-sm">
                <div className="flex flex-wrap items-end gap-3 p-3">
                  <div className="grid gap-1 flex-1 min-w-[160px]">
                    <Label className="text-[10px] text-muted-foreground">Search</Label>
                    <Input
                      className="h-8 bg-background text-xs"
                      placeholder="Staff, department, position…"
                      value={salarySearch}
                      onChange={(e) => setSalarySearch(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-[10px] text-muted-foreground">Group By</Label>
                    <Select value={salaryGroupBy} onValueChange={(v) => setSalaryGroupBy(v as "department" | "position")}>
                      <SelectTrigger className="h-8 bg-background text-xs w-[120px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="department">Department</SelectItem>
                        <SelectItem value="position">Position</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-[10px] text-muted-foreground">Sort</Label>
                    <Select value={salaryRoleSort} onValueChange={(v) => setSalaryRoleSort(v as "none" | "asc" | "desc")}>
                      <SelectTrigger className="h-8 bg-background text-xs w-[80px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Default</SelectItem>
                        <SelectItem value="asc">A–Z</SelectItem>
                        <SelectItem value="desc">Z–A</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Snapshot stats */}
                  <div className="ml-auto flex items-center gap-px overflow-hidden rounded-lg border bg-muted/10">
                    <div className="relative px-4 py-2 border-r">
                      <div className="absolute inset-y-0 left-0 w-[3px] bg-blue-500 rounded-l-lg" />
                      <p className="text-[10px] text-muted-foreground pl-1">Visible</p>
                      <p className="text-base font-bold tabular-nums pl-1">{filteredStaffComp.length}</p>
                    </div>
                    <div className="relative px-4 py-2 border-r">
                      <div className="absolute inset-y-0 left-0 w-[3px] bg-emerald-500" />
                      <p className="text-[10px] text-muted-foreground pl-1">Configured</p>
                      <p className="text-base font-bold tabular-nums pl-1">{configuredSalaryCount}</p>
                    </div>
                    <div className="relative px-4 py-2">
                      <div className="absolute inset-y-0 left-0 w-[3px] bg-amber-500" />
                      <p className="text-[10px] text-muted-foreground pl-1">Grouped by</p>
                      <p className="text-sm font-semibold capitalize pl-1">{salaryGroupBy}</p>
                    </div>
                  </div>
                </div>
              </div>

              {loading ? (
                    <div className="flex h-40 items-center justify-center">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : groupedSalaryStaff.length === 0 ? (
                    <div className="rounded-xl border p-10 text-center text-sm text-muted-foreground">
                      No salary records match the current search or grouping.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {groupedSalaryStaff.map((group) => (
                        <section key={group.groupName} className="overflow-hidden rounded-2xl border bg-card shadow-sm">
                          <div className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur">
                            <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                                    {salaryGroupBy === "position" ? "Position Group" : "Department Group"}
                                  </p>
                                  <Badge variant="secondary" className="text-[10px]">{group.items.length} staff</Badge>
                                </div>
                                <p className="mt-1 text-lg font-semibold tracking-tight">{group.groupName}</p>
                              </div>
                              <Badge variant="outline" className="text-[10px]">Compensation Ready</Badge>
                            </div>
                          </div>

                          <div className="hidden lg:grid lg:grid-cols-[1.25fr_0.95fr_1.15fr_1.6fr_auto] gap-4 border-b bg-muted/15 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                            <p>Employee</p>
                            <p>Position</p>
                            <p>Contract</p>
                            <p>Compensation</p>
                            <p className="text-right">Action</p>
                          </div>

                          <div className="divide-y">
                            {group.items.map((staff, index) => (
                              <div
                                key={staff.id}
                                className={cn(
                                  "grid items-center gap-3 px-4 py-3 transition-colors lg:grid-cols-[1.25fr_0.95fr_1.15fr_1.6fr_auto]",
                                  index % 2 === 1 ? "bg-muted/5" : "bg-background"
                                )}
                              >
                                <div>
                                  <p className="text-sm font-semibold tracking-tight">{staff.name}</p>
                                </div>

                                <div>
                                  <Badge variant="outline" className="w-fit rounded-full px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                    {normalizeGroupLabel(staff.position ?? "—")}
                                  </Badge>
                                </div>

                                <div className="space-y-1">
                                  <p className="text-[12px] font-medium text-foreground">Hire: {fmtDate(staff.hire_date)}</p>
                                  <p className="text-[11px] text-muted-foreground">{fmtDate(staff.contract_start_date)} – {fmtDate(staff.contract_end_date)}</p>
                                </div>

                                <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_112px_88px]">
                                  <Input
                                    type="number"
                                    min="0"
                                    step="10"
                                    className="h-9 bg-background"
                                    value={staff.salary ?? ""}
                                    placeholder="Salary amount"
                                    onChange={(e) => setCompField(staff.id, "salary", e.target.value)}
                                  />
                                  <Select
                                    value={staff.salary_period ?? "monthly"}
                                    onValueChange={(v) => setCompField(staff.id, "salary_period", v)}
                                  >
                                    <SelectTrigger className="h-9 bg-background">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="monthly">Monthly</SelectItem>
                                      <SelectItem value="annual">Annual</SelectItem>
                                      <SelectItem value="daily">Daily</SelectItem>
                                      <SelectItem value="hourly">Hourly</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  <Select
                                    value={staff.salary_currency ?? "KHR"}
                                    onValueChange={(v) => setCompField(staff.id, "salary_currency", v)}
                                  >
                                    <SelectTrigger className="h-9 bg-background">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="KHR">KHR</SelectItem>
                                      <SelectItem value="USD">USD</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>

                                <div className="flex items-start justify-end">
                                  <Button size="sm" className="min-w-24 rounded-lg" onClick={() => saveCompRow(staff)} disabled={savingSalary[staff.id]}>
                                    {savingSalary[staff.id] ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : savedSalary[staff.id] ? (
                                      "Saved!"
                                    ) : (
                                      "Save"
                                    )}
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </section>
                      ))}
                    </div>
                  )}
            </TabsContent>
          </Tabs>
        </div>

      {/* ── Payroll Preview Dialog ──────────────────────────────────────── */}
      <Dialog open={payrollPreviewOpen} onOpenChange={open => !open && setPayrollPreviewOpen(false)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Send className="h-5 w-5 text-primary" />
              Confirm Payroll Expenses
            </DialogTitle>
            <DialogDescription>
              Review and reorder departments and staff before sending. This will create {payrollPreviewStaff.length} expense record{payrollPreviewStaff.length !== 1 ? "s" : ""} for {MONTHS[month - 1]} {year}.
            </DialogDescription>
          </DialogHeader>

          {/* Summary tiles */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg border bg-muted/20 px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Period</p>
              <p className="mt-1 text-sm font-semibold tabular-nums">{MONTHS[month - 1]} {year}</p>
            </div>
            <div className="rounded-lg border bg-muted/20 px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Expense Date</p>
              <p className="mt-1 text-sm font-semibold tabular-nums">{payrollPreviewDate}</p>
            </div>
            <div className="rounded-lg border bg-primary/5 px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Total Payroll</p>
              <p className="mt-1 text-sm font-bold text-primary tabular-nums">
                {formatCurrency(payrollPreviewStaff.reduce((s, r) => s + r.amount, 0))}
              </p>
            </div>
          </div>

          {/* Hint */}
          <p className="text-[11px] text-muted-foreground px-0.5">
            Use <ArrowUp className="inline h-3 w-3" /> <ArrowDown className="inline h-3 w-3" /> arrows to reorder departments or individual staff rows. Order is preserved on export and submission.
          </p>

          {/* Dept-grouped, reorderable */}
          <div className="space-y-3">
            {previewDeptOrder.map((dept, deptIdx) => {
              const ids = previewStaffOrder[dept] ?? []
              const deptTotal = ids.reduce((s, id) => s + (payrollPreviewStaff.find(u => u.user_id === id)?.amount ?? 0), 0)
              return (
                <div key={dept} className="overflow-hidden rounded-md border">
                  {/* Dept header with up/down */}
                  <div className="flex items-center gap-2 border-b bg-muted/30 px-3 py-2.5">
                    <div className="flex flex-col">
                      <button
                        type="button"
                        disabled={deptIdx === 0}
                        onClick={() => moveDept(dept, "up")}
                        className="rounded p-0.5 hover:bg-muted disabled:opacity-30"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={deptIdx === previewDeptOrder.length - 1}
                        onClick={() => moveDept(dept, "down")}
                        className="rounded p-0.5 hover:bg-muted disabled:opacity-30"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="flex-1 text-sm font-semibold">{dept}</span>
                    <Badge variant="secondary" className="text-[10px]">{ids.length} staff</Badge>
                    <span className="text-xs font-semibold tabular-nums text-primary">{formatCurrency(deptTotal)}</span>
                  </div>

                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/10">
                        <th className="w-12 p-2"></th>
                        <th className="p-2.5 text-left text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Name</th>
                        <th className="p-2.5 text-left text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Position</th>
                        <th className="p-2.5 text-right text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Amount (USD)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ids.map((id, staffIdx) => {
                        const u = payrollPreviewStaff.find(s => s.user_id === id)
                        if (!u) return null
                        return (
                          <tr key={id} className={cn("border-b last:border-0", staffIdx % 2 === 1 ? "bg-muted/5" : "bg-background")}>
                            <td className="p-2">
                              <div className="flex flex-col items-center">
                                <button
                                  type="button"
                                  disabled={staffIdx === 0}
                                  onClick={() => moveStaff(dept, id, "up")}
                                  className="rounded p-0.5 hover:bg-muted disabled:opacity-30"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={staffIdx === ids.length - 1}
                                  onClick={() => moveStaff(dept, id, "down")}
                                  className="rounded p-0.5 hover:bg-muted disabled:opacity-30"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </button>
                              </div>
                            </td>
                            <td className="p-2.5 font-medium">{u.name}</td>
                            <td className="p-2.5 text-xs text-muted-foreground">{u.position ?? "—"}</td>
                            <td className="p-2.5 text-right font-semibold tabular-nums text-primary">{formatCurrency(u.amount)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )
            })}
          </div>

          <DialogFooter className="flex-wrap gap-2 pt-2">
            <Button variant="outline" onClick={exportPayrollCsv} className="mr-auto" disabled={posting}>
              <FileDown className="mr-2 h-4 w-4" />Export CSV
            </Button>
            <Button variant="outline" onClick={() => setPayrollPreviewOpen(false)} disabled={posting}>Cancel</Button>
            <Button onClick={confirmPayrollExpenses} disabled={posting}>
              {posting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              Confirm & Send to Expenses
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* ── PDF Preview Dialog ─────────────────────────────────────────── */}
      <Dialog open={pdfPreviewOpen} onOpenChange={open => {
        if (!open) {
          setPdfPreviewOpen(false)
          if (pdfPreviewUrl) { URL.revokeObjectURL(pdfPreviewUrl); setPdfPreviewUrl("") }
        }
      }}>
        <DialogContent className="max-w-6xl w-[96vw] h-[94vh] flex flex-col p-0 gap-0 overflow-hidden rounded-xl shadow-2xl">

          {/* Toolbar */}
          <div className="flex-none flex items-center justify-between gap-3 border-b bg-gradient-to-r from-slate-900 to-slate-800 px-5 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/20 flex-shrink-0">
                <FileDown className="h-4 w-4 text-rose-400" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{pdfPreviewName}</p>
                <p className="text-[10px] text-slate-400">{COMPANY_NAME} · Payroll Summary</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 h-8 border-slate-600 text-slate-200 hover:bg-slate-700 hover:text-white"
                onClick={() => {
                  const a = document.createElement("a")
                  a.href = pdfPreviewUrl
                  a.download = pdfPreviewName
                  document.body.appendChild(a)
                  a.click()
                  a.remove()
                }}
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </Button>
              <button
                onClick={() => {
                  setPdfPreviewOpen(false)
                  if (pdfPreviewUrl) { URL.revokeObjectURL(pdfPreviewUrl); setPdfPreviewUrl("") }
                }}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-700 hover:text-white transition-colors"
              >
                <Download className="h-4 w-4 hidden" />
                <span className="text-lg leading-none">&times;</span>
              </button>
            </div>
          </div>

          {/* PDF frame */}
          <div className="flex-1 overflow-hidden bg-slate-700">
            {pdfPreviewUrl ? (
              <iframe src={pdfPreviewUrl} className="w-full h-full border-0" title="PDF Preview" />
            ) : (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
              </div>
            )}
          </div>

          {/* Status bar */}
          <div className="flex-none flex items-center justify-between border-t bg-slate-800 px-5 py-2">
            <span className="text-[10px] text-slate-400 font-medium">Preview — document ready</span>
            <span className="text-[10px] text-slate-500">{MONTHS[month - 1]} {year} payroll</span>
          </div>

        </DialogContent>
      </Dialog>
    </div>
  )
}
